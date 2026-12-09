// The help chat. Type or speak; Alter answers ONLY with checked self-help cards (NHS, WHO, Singapore MOH),
// always with the source. Several judges vote on which card fits (src/guide/consensus.ts); none of them writes
// advice. Any sign of crisis goes straight to people. Nothing typed or said here is saved.
// Also in Chinese, Malay and Tamil (languages.ts): the chat answers in the language people write in.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SafetyLevel } from '../contracts';
import { VoiceNote } from '../checkin/VoiceNote';
import { byId, CHECKED_ON, TOPICS, type GuideCard } from './library';
import { rank, smallTalk } from './retrieve';
import { cloudVotes, decide, localVotes, type Decision, type Vote } from './consensus';
import { VOICES, canSpeak, hasVoice, looksCantonese, speak, stopSpeaking, useSpeaking, type Gender } from './voice';
import { load, save } from '../storage';
import { LANGS, detectLanguage, setLanguage, useLanguage, type Lang } from './languages';
import { UI, localizeCard } from './translations';
import './languages.css';

type Msg =
  | { id: number; who: 'me'; text: string; voice?: boolean }
  | { id: number; who: 'pet'; kind: 'text'; text: string }
  | { id: number; who: 'pet'; kind: 'say'; say: 'welcome' }
  | { id: number; who: 'pet'; kind: 'card'; card: GuideCard; concern: boolean; decision?: Decision }
  | { id: number; who: 'pet'; kind: 'unsure'; options: string[]; decision: Decision }
  | { id: number; who: 'pet'; kind: 'handoff'; decision?: Decision };

interface Quote { title: string; url: string; site: string; quote: string }
let nextId = 1;

const STOP: Record<Lang, string> = { en: 'Stop talking', zh: '停止说话', ms: 'Berhenti bercakap', ta: 'பேசுவதை நிறுத்து' };
const PANEL: Record<Lang, { topics: string; people: string; friend: string }> = {
  en: { topics: 'Pick a topic', people: 'Rather talk to a person?', friend: 'Call a friend' },
  zh: { topics: '选一个话题', people: '想和真人聊聊？', friend: '打给朋友' },
  ms: { topics: 'Pilih topik', people: 'Mahu bercakap dengan seseorang?', friend: 'Hubungi kawan' },
  ta: { topics: 'ஒரு தலைப்பைத் தேர்ந்தெடுங்கள்', people: 'ஒருவரிடம் பேச விரும்புகிறீர்களா?', friend: 'நண்பரை அழையுங்கள்' },
};
const VOICE_LABEL: Record<Lang, string> = { en: 'Voice', zh: '声音', ms: 'Suara', ta: 'குரல்' };

const SMALL_REPLY: Record<string, (pet: string) => string> = {
  greeting: () => 'Hello! How are you feeling today? You can type, or tap the mic and just talk.',
  thanks: () => 'You’re welcome. I’m here whenever you want to talk again.',
  bye: () => 'Take care of yourself. If things get heavy, a friend or mindline 1771 is always a call away.',
  about: pet => `I’m ${pet}. I share self-help tips from trusted health sources, and help you reach real people. I’m not a counsellor and I don’t make up advice.`,
};


function TrustedQuotes({ topic }: { topic: string }) {
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [items, setItems] = useState<Quote[]>([]);
  const load = async () => {
    setState('loading');
    try {
      const r = await fetch(`/api/search?topic=${encodeURIComponent(topic)}`);
      if (!r.ok) throw new Error(String(r.status));
      setItems((await r.json()).results ?? []); setState('done');
    } catch { setState('error'); }
  };
  if (state === 'idle') return <button className="ui-chip gd-more" onClick={load}>More from trusted sites</button>;
  if (state === 'loading') return <p className="gd-small">Searching NHS, WHO, HealthHub and mindline…</p>;
  if (state === 'error') return <p className="gd-small">Couldn’t reach trusted search just now. The tip above still stands.</p>;
  if (!items.length) return <p className="gd-small">Nothing new found on the trusted sites.</p>;
  return (
    <div className="gd-quotes">
      <p className="gd-small">Quoted word for word from trusted health sites. Searched by topic only, never your message.</p>
      {items.map(q => (
        <figure key={q.url} className="gd-quote">
          <blockquote>{q.quote}</blockquote>
          <figcaption><a href={q.url} target="_blank" rel="noreferrer">{q.title}</a> <span>{q.site}</span></figcaption>
        </figure>
      ))}
    </div>
  );
}

/** "How I checked this": every judge's vote and the safety check, so people (and judges) can see the reasoning. */
function HowChecked({ decision }: { decision: Decision }) {
  const voters = decision.votes.filter(v => v.weight > 0 || v.error);
  const counted = voters.filter(v => !v.error);
  const safety = decision.votes.find(v => v.judge === 'Crisis filter');
  const summary = decision.kind === 'card'
    ? `${counted.filter(v => v.topic === decision.id).length} of ${counted.length} judges chose this`
    : decision.kind === 'unsure' ? (decision.options.length ? 'The judges didn’t agree, so I didn’t guess' : 'No checked card fits, so I didn’t guess') : 'Safety override';
  return (
    <details className="gd-how">
      <summary>How I checked this · {summary}</summary>
      <ul>
        <li className={safety?.risk === 'crisis' ? 'bad' : safety?.risk === 'concern' ? 'warn' : 'ok'}>
          <b>Safety check</b> (on this device): {safety?.risk === 'crisis' ? 'crisis words found → people first' : safety?.risk === 'concern' ? 'signs of distress → suggests talking to someone' : 'no crisis signs'}
        </li>
        {voters.map((v: Vote) => (
          <li key={v.judge} className={v.error ? 'off' : v.risk === 'crisis' ? 'bad' : ''}>
            <b>{v.judge}</b> <span className="gd-tag">{v.kind === 'cloud' ? 'cloud AI' : 'on device'}</span>{' '}
            {v.error ? `unavailable (${v.error}), not counted` : v.topic ? `→ ${byId(v.topic)?.title ?? v.topic}` : '→ no match'}
            {!v.error && v.risk !== 'none' && ` · sees ${v.risk}`}
          </li>
        ))}
      </ul>
      <p>The judges only pick from checked cards. None of them writes advice.</p>
    </details>
  );
}

const cardIn = (id: string, lang: Lang) => { const c = byId(id); return c ? localizeCard(c, lang) : undefined; };

function Card({ m, onTopic, onReach, search, lang }: { m: Extract<Msg, { kind: 'card' }>; onTopic: (id: string) => void; onReach: () => void; search: boolean; lang: Lang }) {
  const { concern, decision } = m, card = localizeCard(m.card, lang), ui = UI[lang];
  return (
    <div className="gd-card">
      <p>{card.intro}</p>
      <h3>{card.title}</h3>
      <ol>{card.steps.map(s => <li key={s}>{s}</li>)}</ol>
      <p className="gd-source">{ui.source} <a href={card.source.url} target="_blank" rel="noreferrer">{card.source.name}</a> · checked {CHECKED_ON}</p>
      {search && <TrustedQuotes topic={card.id} />}
      {concern && (
        <div className="gd-concern">
          <p>{ui.concern}</p>
          <button className="ui-btn primary" onClick={onReach}>{ui.talk}</button>
        </div>
      )}
      {card.next && <div className="gd-next">{card.next.map(id => <button key={id} className="ui-chip" onClick={() => onTopic(id)}>{cardIn(id, lang)?.title}</button>)}</div>}
      {decision && <HowChecked decision={decision} />}
    </div>
  );
}

export function GuidePage({ header, petName, petVoice = 'female', pet, onReach, onCrisis, onFriends }: {
  header: ReactNode; petName: string; onReach: () => void; onCrisis: (l: SafetyLevel) => void; onFriends?: () => void;
  /** Which voice the pet reads replies in (set in the avatar studio). */
  petVoice?: Gender;
  /** The pet, shown beside the chat; it moves its mouth while it talks. */
  pet?: (talking: boolean) => ReactNode;
}) {
  const lang = useLanguage(), ui = UI[lang];
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, who: 'pet', kind: 'say', say: 'welcome' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState(false);
  const [judges, setJudges] = useState<string[]>([]);
  const [useCloud, setUseCloud] = useState(false);
  // Replies are spoken by default (a gentle voice, on this device). The choice is remembered.
  const [readAloud, setReadAloud] = useState(() => canSpeak() && load('chat-voice', true));
  // Which voice speaks each language: dialects (Cantonese) and local accents (Singapore English). Remembered.
  const [dialects, setDialects] = useState<Record<string, string>>(() => load('chat-dialect', {} as Record<string, string>));
  const dialectOf = (l: Lang) => { const d = dialects[l]; return VOICES[l]?.some(v => v.id === d) ? d : VOICES[l]?.[0]?.id ?? l; };
  const chooseDialect = (l: Lang, d: string) => { const next = { ...dialects, [l]: d }; setDialects(next); save('chat-dialect', next); };
  const speaking = useSpeaking();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs]);
  useEffect(() => () => stopSpeaking(), []);
  // Optional extras, only shown when the server has them set up.
  useEffect(() => { fetch('/api/search/status').then(r => (r.ok ? r.json() : { enabled: false })).then(j => setSearch(!!j.enabled)).catch(() => setSearch(false)); }, []);
  useEffect(() => { fetch('/api/classify/status').then(r => (r.ok ? r.json() : { judges: [] })).then(j => setJudges(Array.isArray(j.judges) ? j.judges : [])).catch(() => setJudges([])); }, []);

  const push = (...m: Msg[]) => setMsgs(x => [...x, ...m]);
  const say = (t: string, l: Lang = lang, d?: string) => { if (readAloud) speak(t, d ?? dialectOf(l), petVoice); };
  const chip = (id: string) => (lang === 'en' ? byId(id)?.chip : ui.topics[id] ?? cardIn(id, lang)?.title) ?? id;
  const showCard = (card: GuideCard, concern: boolean, decision?: Decision, l: Lang = lang, d?: string) => {
    push({ id: nextId++, who: 'pet', kind: 'card', card, concern, decision });
    const c = localizeCard(card, l);
    say(`${c.intro} ${c.steps.join(' ')}`, l, d);
  };
  const showTopic = (id: string, label?: string) => {
    const c = byId(id);
    if (!c) return;
    push({ id: nextId++, who: 'me', text: label ?? chip(id) });
    showCard(c, false);
  };

  const ask = async (raw: string, voice = false) => {
    const t = raw.trim();
    if (!t || busy) return;
    setText(''); setBusy(true);
    push({ id: nextId++, who: 'me', text: t, voice });
    // Reply in the language they wrote in (stays put for Singlish, dialect or a word or two).
    const wrote = detectLanguage(t), l: Lang = wrote ?? lang, u = UI[l];
    if (wrote && wrote !== lang) setLanguage(wrote);
    // Written Cantonese (冇, 唔, 嘅...) gets a Cantonese voice back.
    const cantonese = l === 'zh' && looksCantonese(t), d = cantonese ? 'yue' : dialectOf(l);
    if (cantonese && dialectOf('zh') !== 'yue') chooseDialect('zh', 'yue');
    try {
      const local = localVotes(t);
      // Safety first: a crisis on-device never waits for (or goes to) the cloud.
      const early = decide(local);
      if (early.kind === 'handoff') { onCrisis('crisis'); push({ id: nextId++, who: 'pet', kind: 'handoff', decision: early }); say(l === 'en' ? 'What you said matters. Please talk to a person now. People are ready to listen.' : u.handoffBody, l, d); return; }
      const small = smallTalk(t);
      if (small && !early.votes.some(v => v.topic)) { const r = l !== 'en' && small === 'greeting' ? u.hello : SMALL_REPLY[small](petName); push({ id: nextId++, who: 'pet', kind: 'text', text: r }); say(r, l, d); return; }
      const cloud = useCloud && judges.length ? await cloudVotes(t) : [];
      const dec = decide([...local, ...cloud]);
      if (dec.kind === 'handoff') { onCrisis('crisis'); push({ id: nextId++, who: 'pet', kind: 'handoff', decision: dec }); say(l === 'en' ? 'What you said matters. Please talk to a person now.' : u.handoffBody, l, d); }
      else if (dec.kind === 'card') showCard(byId(dec.id)!, dec.concern, dec, l, d);
      else {
        // No votes at all: still offer the closest checked topics, so there's always a next step.
        const options = dec.options.length ? dec.options : rank(t).filter(r => r.score >= 0.8).slice(0, 3).map(r => r.id);
        push({ id: nextId++, who: 'pet', kind: 'unsure', options, decision: dec });
        say(l === 'en' ? 'I want to get this right, so I won’t guess. Did you mean one of these?' : u.unsure, l, d);
      }
    } finally { setBusy(false); }
  };

  return (
    <div className="ui-stack gd-page">
      {header}
      <div className={`gd-layout${pet ? ' has-pet' : ''}`}>
      {pet && (
        <aside className={`gd-side${speaking ? ' talking' : ''}`} aria-label={`${petName}, your pet`}>
          {pet(speaking)}
          <p className="gd-side-name">{speaking ? `${petName} is talking…` : petName}</p>
        </aside>
      )}
      <div className="gd-main ui-stack">
      <div className="ui-seg gd-lang" role="radiogroup" aria-label={ui.language}>
        {(Object.keys(LANGS) as Lang[]).map(l => (
          <button key={l} lang={l} role="radio" aria-checked={lang === l} className={`ui-seg-btn ${lang === l ? 'on' : ''}`} onClick={() => setLanguage(l)}>{LANGS[l]}</button>
        ))}
      </div>
      <p className="gd-banner" lang={lang}>{lang === 'en'
        ? <><strong>Not a counsellor.</strong> Tips come only from the NHS, WHO and Singapore’s Ministry of Health, with the source shown. In an emergency, call 995. In crisis, call SOS on 1767.</>
        : <><strong>{ui.bannerStrong}</strong> {ui.banner} SOS 1767.</>}</p>
      <div className="gd-thread" aria-live="polite" lang={lang}>
        {msgs.map(m => (
          <div key={m.id} className={`gd-msg ${m.who}`}>
            {m.who === 'me' ? <p className="gd-bubble">{m.voice && <span className="gd-voice" aria-label="Said aloud">🎤 </span>}{m.text}</p>
              : m.kind === 'text' ? <p className="gd-bubble">{m.text}</p>
              : m.kind === 'say' ? <p className="gd-bubble">{lang === 'en' ? `Hi, I’m ${petName}. Tell me how you’re feeling, by typing or tapping the mic. I only share tips from trusted health sources, and I always show where they’re from.` : ui.welcome(petName)}</p>
              : m.kind === 'handoff' ? (
                <div className="gd-card gd-handoff">
                  <h3>{ui.handoffTitle}</h3>
                  <p>{ui.handoffBody}</p>
                  <div className="gd-actions">
                    <a className="ui-btn primary lg" href="tel:1767">Call SOS 1767</a>
                    <a className="ui-btn lg" href="tel:1771">Call mindline 1771</a>
                    <button className="ui-btn ghost lg" onClick={onReach}>{ui.handoffButton}</button>
                  </div>
                  {m.decision && <HowChecked decision={m.decision} />}
                </div>
              ) : m.kind === 'unsure' ? (
                <div className="gd-card">
                  <p>{lang === 'en' ? `I want to get this right, and I’d rather not guess.${m.options.length ? ' Did you mean one of these?' : ' Could you tell me a bit more, or pick a topic below?'}` : ui.unsure}</p>
                  {m.options.length > 0 && <div className="gd-next">{m.options.map(id => <button key={id} className="ui-chip" onClick={() => showTopic(id)}>{chip(id)}</button>)}</div>}
                  <div className="gd-next"><button className="ui-chip" onClick={onReach}>{ui.talk}</button>{onFriends && <button className="ui-chip" onClick={onFriends}>Call a friend</button>}</div>
                  <HowChecked decision={m.decision} />
                </div>
              ) : <Card m={m} onTopic={id => showTopic(id, cardIn(id, lang)?.title)} onReach={onReach} search={search} lang={lang} />}
          </div>
        ))}
        {busy && <div className="gd-msg pet"><p className="gd-bubble gd-typing" aria-label="Checking">•••</p></div>}
        <div ref={end} />
      </div>
      {speaking && <button type="button" className="ui-btn gd-stop" onClick={stopSpeaking} lang={lang}>■ {STOP[lang]}</button>}
      <form className="gd-ask" onSubmit={e => { e.preventDefault(); ask(text); }} lang={lang}>
        <label className="sr-only" htmlFor="gd-in">{ui.placeholder}</label>
        <input id="gd-in" value={text} onChange={e => setText(e.target.value)} placeholder={ui.placeholder} maxLength={300} autoComplete="off" />
        <button className="ui-btn primary" disabled={!text.trim() || busy}>{ui.ask}</button>
      </form>
      </div>
      <aside className="gd-extra" aria-label="Topics and settings">
        <section className="gd-panel">
          <h3 className="gd-panel-title" lang={lang}>{PANEL[lang].topics}</h3>
          <div className="gd-topics" lang={lang} aria-label="Topics">{TOPICS.map(id => <button key={id} className="ui-chip" onClick={() => showTopic(id)}>{chip(id)}</button>)}</div>
        </section>
        <section className="gd-panel">
          <div className="gd-tools">
        {/* Voice: on-device Whisper. What you said appears as your message, then gets the same checks as typing. */}
        {/* Starting to talk stops the pet talking, so the mic doesn't hear it. */}
        <span onClickCapture={stopSpeaking}><VoiceNote onText={t => ask(t, true)} /></span>
        {canSpeak() && <label className="gd-toggle"><input type="checkbox" checked={readAloud} onChange={e => { setReadAloud(e.target.checked); save('chat-voice', e.target.checked); if (!e.target.checked) stopSpeaking(); }} /> Speak replies aloud</label>}
        {canSpeak() && readAloud && (VOICES[lang]?.length ?? 0) > 1 && (
          <label className="gd-toggle" lang={lang}>{VOICE_LABEL[lang]}
            <select className="gd-dialect" value={dialectOf(lang)} onChange={e => { chooseDialect(lang, e.target.value); stopSpeaking(); }}>
              {VOICES[lang].map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
            {!hasVoice(dialectOf(lang)) && <span className="gd-small">(this device has no {VOICES[lang].find(v => v.id === dialectOf(lang))?.label} voice yet; add one in your system’s speech settings)</span>}
          </label>
        )}
        {judges.length > 0 && (
          <label className="gd-toggle"><input type="checkbox" checked={useCloud} onChange={e => setUseCloud(e.target.checked)} /> Smarter understanding with {judges.join(', ')} <span className="gd-small">(sends your message, not your name, to these AI services)</span></label>
        )}
      </div>
      <p className="gd-small gd-privacy" lang={lang}>{useCloud ? 'Your message goes to the AI services above only to pick a topic. Nothing is saved.' : lang === 'en' ? 'Your words stay on this device. Nothing you type or say here is saved or sent.' : ui.privacy}</p>
        </section>
        <section className="gd-panel gd-people">
          <h3 className="gd-panel-title" lang={lang}>{PANEL[lang].people}</h3>
          <div className="gd-people-btns">
            <a className="ui-btn primary" href="tel:1771">mindline 1771</a>
            <a className="ui-btn" href="tel:1767">SOS 1767 (24h)</a>
            {onFriends && <button type="button" className="ui-btn ghost" onClick={onFriends}>{PANEL[lang].friend}</button>}
          </div>
        </section>
      </aside>
      </div>
    </div>
  );
}
