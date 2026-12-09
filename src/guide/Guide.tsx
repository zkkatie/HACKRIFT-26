// The help chat. Type or speak; Alter answers ONLY with checked self-help cards (NHS, WHO, Singapore MOH),
// always with the source. Several judges vote on which card fits (src/guide/consensus.ts); none of them writes
// advice. Any sign of crisis goes straight to people. Nothing typed or said here is saved.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SafetyLevel } from '../contracts';
import { VoiceNote } from '../checkin/VoiceNote';
import { byId, CHECKED_ON, TOPICS, type GuideCard } from './library';
import { rank, smallTalk } from './retrieve';
import { cloudVotes, decide, localVotes, type Decision, type Vote } from './consensus';
import { canSpeak, speak, stopSpeaking } from './voice';
import { load, save } from '../storage';

type Msg =
  | { id: number; who: 'me'; text: string; voice?: boolean }
  | { id: number; who: 'pet'; kind: 'text'; text: string }
  | { id: number; who: 'pet'; kind: 'card'; card: GuideCard; concern: boolean; decision?: Decision }
  | { id: number; who: 'pet'; kind: 'unsure'; options: string[]; decision: Decision }
  | { id: number; who: 'pet'; kind: 'handoff'; decision?: Decision };

interface Quote { title: string; url: string; site: string; quote: string }
let nextId = 1;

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

function Card({ m, onTopic, onReach, search }: { m: Extract<Msg, { kind: 'card' }>; onTopic: (id: string) => void; onReach: () => void; search: boolean }) {
  const { card, concern, decision } = m;
  return (
    <div className="gd-card">
      <p>{card.intro}</p>
      <h3>{card.title}</h3>
      <ol>{card.steps.map(s => <li key={s}>{s}</li>)}</ol>
      <p className="gd-source">Source: <a href={card.source.url} target="_blank" rel="noreferrer">{card.source.name}</a> · checked {CHECKED_ON}</p>
      {search && <TrustedQuotes topic={card.id} />}
      {concern && (
        <div className="gd-concern">
          <p>It sounds like a lot right now. Talking to a person can really help.</p>
          <button className="ui-btn primary" onClick={onReach}>Talk to someone</button>
        </div>
      )}
      {card.next && <div className="gd-next">{card.next.map(id => <button key={id} className="ui-chip" onClick={() => onTopic(id)}>{byId(id)?.title}</button>)}</div>}
      {decision && <HowChecked decision={decision} />}
    </div>
  );
}

export function GuidePage({ header, petName, onReach, onCrisis, onFriends }: {
  header: ReactNode; petName: string; onReach: () => void; onCrisis: (l: SafetyLevel) => void; onFriends?: () => void;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, who: 'pet', kind: 'text', text: `Hi, I’m ${petName}. Tell me how you’re feeling, by typing or tapping the mic. I only share tips from trusted health sources, and I always show where they’re from.` }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState(false);
  const [judges, setJudges] = useState<string[]>([]);
  const [useCloud, setUseCloud] = useState(false);
  // Replies are spoken by default (a gentle voice, on this device). The choice is remembered.
  const [readAloud, setReadAloud] = useState(() => canSpeak() && load('chat-voice', true));
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs]);
  useEffect(() => () => stopSpeaking(), []);
  // Optional extras, only shown when the server has them set up.
  useEffect(() => { fetch('/api/search/status').then(r => (r.ok ? r.json() : { enabled: false })).then(j => setSearch(!!j.enabled)).catch(() => setSearch(false)); }, []);
  useEffect(() => { fetch('/api/classify/status').then(r => (r.ok ? r.json() : { judges: [] })).then(j => setJudges(Array.isArray(j.judges) ? j.judges : [])).catch(() => setJudges([])); }, []);

  const push = (...m: Msg[]) => setMsgs(x => [...x, ...m]);
  const say = (t: string) => { if (readAloud) speak(t); };
  const showCard = (card: GuideCard, concern: boolean, decision?: Decision) => {
    push({ id: nextId++, who: 'pet', kind: 'card', card, concern, decision });
    say(`${card.intro} ${card.steps.join(' ')}`);
  };
  const showTopic = (id: string, label?: string) => {
    const c = byId(id);
    if (!c) return;
    push({ id: nextId++, who: 'me', text: label ?? c.chip });
    showCard(c, false);
  };

  const ask = async (raw: string, voice = false) => {
    const t = raw.trim();
    if (!t || busy) return;
    setText(''); setBusy(true);
    push({ id: nextId++, who: 'me', text: t, voice });
    try {
      const local = localVotes(t);
      // Safety first: a crisis on-device never waits for (or goes to) the cloud.
      const early = decide(local);
      if (early.kind === 'handoff') { onCrisis('crisis'); push({ id: nextId++, who: 'pet', kind: 'handoff', decision: early }); say('What you said matters. Please talk to a person now. People are ready to listen.'); return; }
      const small = smallTalk(t);
      if (small && !early.votes.some(v => v.topic)) { const r = SMALL_REPLY[small](petName); push({ id: nextId++, who: 'pet', kind: 'text', text: r }); say(r); return; }
      const cloud = useCloud && judges.length ? await cloudVotes(t) : [];
      const d = decide([...local, ...cloud]);
      if (d.kind === 'handoff') { onCrisis('crisis'); push({ id: nextId++, who: 'pet', kind: 'handoff', decision: d }); say('What you said matters. Please talk to a person now.'); }
      else if (d.kind === 'card') showCard(byId(d.id)!, d.concern, d);
      else {
        // No votes at all: still offer the closest checked topics, so there's always a next step.
        const options = d.options.length ? d.options : rank(t).filter(r => r.score >= 0.8).slice(0, 3).map(r => r.id);
        push({ id: nextId++, who: 'pet', kind: 'unsure', options, decision: d });
        say('I want to get this right, so I won’t guess. Did you mean one of these?');
      }
    } finally { setBusy(false); }
  };

  return (
    <div className="ui-stack gd-page">
      {header}
      <p className="gd-banner"><strong>Not a counsellor.</strong> Tips come only from the NHS, WHO and Singapore’s Ministry of Health, with the source shown. In an emergency, call 995. In crisis, call SOS on 1767.</p>
      <div className="gd-thread" aria-live="polite">
        {msgs.map(m => (
          <div key={m.id} className={`gd-msg ${m.who}`}>
            {m.who === 'me' ? <p className="gd-bubble">{m.voice && <span className="gd-voice" aria-label="Said aloud">🎤 </span>}{m.text}</p>
              : m.kind === 'text' ? <p className="gd-bubble">{m.text}</p>
              : m.kind === 'handoff' ? (
                <div className="gd-card gd-handoff">
                  <h3>Let’s get you to a person</h3>
                  <p>What you said matters, and it’s more than I should help with. People are ready to talk right now, any time.</p>
                  <div className="gd-actions">
                    <a className="ui-btn primary lg" href="tel:1767">Call SOS 1767</a>
                    <a className="ui-btn lg" href="tel:1771">Call mindline 1771</a>
                    <button className="ui-btn ghost lg" onClick={onReach}>More options</button>
                  </div>
                  {m.decision && <HowChecked decision={m.decision} />}
                </div>
              ) : m.kind === 'unsure' ? (
                <div className="gd-card">
                  <p>I want to get this right, and I’d rather not guess.{m.options.length ? ' Did you mean one of these?' : ' Could you tell me a bit more, or pick a topic below?'}</p>
                  {m.options.length > 0 && <div className="gd-next">{m.options.map(id => <button key={id} className="ui-chip" onClick={() => showTopic(id)}>{byId(id)?.chip}</button>)}</div>}
                  <div className="gd-next"><button className="ui-chip" onClick={onReach}>Talk to a person</button>{onFriends && <button className="ui-chip" onClick={onFriends}>Call a friend</button>}</div>
                  <HowChecked decision={m.decision} />
                </div>
              ) : <Card m={m} onTopic={id => showTopic(id, byId(id)?.title)} onReach={onReach} search={search} />}
          </div>
        ))}
        {busy && <div className="gd-msg pet"><p className="gd-bubble gd-typing" aria-label="Checking">•••</p></div>}
        <div ref={end} />
      </div>
      <div className="gd-topics">{TOPICS.map(id => <button key={id} className="ui-chip" onClick={() => showTopic(id)}>{byId(id)?.chip}</button>)}</div>
      <form className="gd-ask" onSubmit={e => { e.preventDefault(); ask(text); }}>
        <label className="sr-only" htmlFor="gd-in">How are you feeling?</label>
        <input id="gd-in" value={text} onChange={e => setText(e.target.value)} placeholder="How are you feeling?" maxLength={300} autoComplete="off" />
        <button className="ui-btn primary" disabled={!text.trim() || busy}>Send</button>
      </form>
      <div className="gd-tools">
        {/* Voice: on-device Whisper. What you said appears as your message, then gets the same checks as typing. */}
        <VoiceNote onText={t => ask(t, true)} />
        {canSpeak() && <label className="gd-toggle"><input type="checkbox" checked={readAloud} onChange={e => { setReadAloud(e.target.checked); save('chat-voice', e.target.checked); if (!e.target.checked) stopSpeaking(); }} /> Speak replies aloud</label>}
        {judges.length > 0 && (
          <label className="gd-toggle"><input type="checkbox" checked={useCloud} onChange={e => setUseCloud(e.target.checked)} /> Smarter understanding with {judges.join(', ')} <span className="gd-small">(sends your message, not your name, to these AI services)</span></label>
        )}
      </div>
      <p className="gd-small gd-privacy">{useCloud ? 'Your message goes to the AI services above only to pick a topic. Nothing is saved.' : 'Your words stay on this device. Nothing you type or say here is saved or sent.'}</p>
    </div>
  );
}
