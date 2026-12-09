// The guide: answers only from vetted cards, each with its source. Not a counsellor.
// Everything goes through guardedLLM, so anything that sounds like a crisis goes straight to people.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { guardedLLM } from '../safety/crisisFilter';
import type { SafetyLevel } from '../contracts';
import { byId, TOPICS, type GuideCard } from './library';
import { isGreeting, retrieve } from './retrieve';
import { LANGS, detectLanguage, setLanguage, useLanguage, type Lang } from './languages';
import { UI, localizeCard } from './translations';
import './languages.css';

// Messages store what was said, not the words, so the whole chat follows the chosen language (P5).
type Msg =
  | { id: number; who: 'me'; text: string }
  | { id: number; who: 'me'; topic: string }
  | { id: number; who: 'pet'; kind: 'card'; card: GuideCard; concern: boolean }
  | { id: number; who: 'pet'; kind: 'say'; say: 'welcome' | 'hello' | 'unsure' }
  | { id: number; who: 'pet'; kind: 'handoff' };

interface Quote { title: string; url: string; site: string; quote: string }

let nextId = 1;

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

const cardTitle = (id: string, lang: Lang) => { const c = byId(id); return c ? localizeCard(c, lang).title : id; };

function Card({ card: english, concern, onTopic, onReach, search, lang }: { card: GuideCard; concern: boolean; onTopic: (id: string) => void; onReach: () => void; search: boolean; lang: Lang }) {
  const card = localizeCard(english, lang), ui = UI[lang];
  return (
    <div className="gd-card">
      <p>{card.intro}</p>
      <h3>{card.title}</h3>
      <ol>{card.steps.map(s => <li key={s}>{s}</li>)}</ol>
      <p className="gd-source">{ui.source} <a href={card.source.url} target="_blank" rel="noreferrer">{card.source.name}</a></p>
      {search && <TrustedQuotes topic={card.id} />}
      {concern && (
        <div className="gd-concern">
          <p>{ui.concern}</p>
          <button className="ui-btn primary" onClick={onReach}>{ui.talk}</button>
        </div>
      )}
      {card.next && <div className="gd-next">{card.next.map(id => <button key={id} className="ui-chip" onClick={() => onTopic(id)}>{cardTitle(id, lang)}</button>)}</div>}
    </div>
  );
}

export function GuidePage({ header, petName, onReach, onCrisis }: { header: ReactNode; petName: string; onReach: () => void; onCrisis: (l: SafetyLevel) => void }) {
  const lang = useLanguage(), ui = UI[lang];
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, who: 'pet', kind: 'say', say: 'welcome' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs]);
  // Show "More from trusted sites" only when the search server is running with a key.
  useEffect(() => { fetch('/api/search/status').then(r => (r.ok ? r.json() : { enabled: false })).then(j => setSearch(!!j.enabled)).catch(() => setSearch(false)); }, []);

  const push = (...m: Msg[]) => setMsgs(x => [...x, ...m]);
  const showTopic = (id: string) => { const c = byId(id); if (c) push({ id: nextId++, who: 'me', topic: id }, { id: nextId++, who: 'pet', kind: 'card', card: c, concern: false }); };

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setText(''); setBusy(true);
    push({ id: nextId++, who: 'me', text: t });
    // Reply in the language they wrote in (stays put for Singlish, dialect or a word or two).
    const wrote = detectLanguage(t);
    if (wrote && wrote !== lang) setLanguage(wrote);
    // The "model" is retrieval: it can only return a card id, never new advice.
    const g = await guardedLLM(t, async q => retrieve(q)?.card.id ?? '');
    if (g.kind === 'handoff') { onCrisis('crisis'); push({ id: nextId++, who: 'pet', kind: 'handoff' }); }
    else {
      const card = g.text ? byId(g.text) : undefined;
      if (card) push({ id: nextId++, who: 'pet', kind: 'card', card, concern: g.safety.level === 'concern' });
      else push({ id: nextId++, who: 'pet', kind: 'say', say: isGreeting(t) ? 'hello' : 'unsure' });
    }
    setBusy(false);
  };

  return (
    <div className="ui-stack gd-page">
      {header}
      <div className="ui-seg gd-lang" role="radiogroup" aria-label={ui.language}>
        {(Object.keys(LANGS) as Lang[]).map(l => (
          <button key={l} lang={l} role="radio" aria-checked={lang === l} className={`ui-seg-btn ${lang === l ? 'on' : ''}`} onClick={() => setLanguage(l)}>{LANGS[l]}</button>
        ))}
      </div>
      <p className="gd-banner" lang={lang}><strong>{ui.bannerStrong}</strong> {ui.banner}</p>
      <div className="gd-thread" aria-live="polite" lang={lang}>
        {msgs.map(m => (
          <div key={m.id} className={`gd-msg ${m.who}`}>
            {m.who === 'me' ? <p className="gd-bubble">{'topic' in m ? ui.topics[m.topic] ?? cardTitle(m.topic, lang) : m.text}</p>
              : m.kind === 'say' ? <p className="gd-bubble">{m.say === 'welcome' ? ui.welcome(petName) : ui[m.say]}</p>
              : m.kind === 'handoff' ? (
                <div className="gd-card gd-handoff">
                  <h3>{ui.handoffTitle}</h3>
                  <p>{ui.handoffBody}</p>
                  <button className="ui-btn primary lg" onClick={onReach}>{ui.handoffButton}</button>
                </div>
              ) : <Card card={m.card} concern={m.concern} onTopic={showTopic} onReach={onReach} search={search} lang={lang} />}
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="gd-topics" lang={lang}>{TOPICS.map(id => <button key={id} className="ui-chip" onClick={() => showTopic(id)}>{ui.topics[id]}</button>)}</div>
      <form className="gd-ask" onSubmit={ask} lang={lang}>
        <label className="sr-only" htmlFor="gd-in">{ui.placeholder}</label>
        <input id="gd-in" value={text} onChange={e => setText(e.target.value)} placeholder={ui.placeholder} maxLength={300} autoComplete="off" />
        <button className="ui-btn primary" disabled={!text.trim() || busy}>{ui.ask}</button>
      </form>
      <p className="gd-small gd-privacy" lang={lang}>{ui.privacy}</p>
    </div>
  );
}
