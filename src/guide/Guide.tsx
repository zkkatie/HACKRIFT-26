// The guide: answers only from vetted cards, each with its source. Not a counsellor.
// Everything goes through guardedLLM, so anything that sounds like a crisis goes straight to people.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { guardedLLM } from '../safety/crisisFilter';
import type { SafetyLevel } from '../contracts';
import { byId, TOPICS, type GuideCard } from './library';
import { isGreeting, retrieve } from './retrieve';

type Msg =
  | { id: number; who: 'me'; text: string }
  | { id: number; who: 'pet'; kind: 'card'; card: GuideCard; concern: boolean }
  | { id: number; who: 'pet'; kind: 'text'; text: string }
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

function Card({ card, concern, onTopic, onReach, search }: { card: GuideCard; concern: boolean; onTopic: (id: string) => void; onReach: () => void; search: boolean }) {
  return (
    <div className="gd-card">
      <p>{card.intro}</p>
      <h3>{card.title}</h3>
      <ol>{card.steps.map(s => <li key={s}>{s}</li>)}</ol>
      <p className="gd-source">Source: <a href={card.source.url} target="_blank" rel="noreferrer">{card.source.name}</a></p>
      {search && <TrustedQuotes topic={card.id} />}
      {concern && (
        <div className="gd-concern">
          <p>It sounds like a lot right now. Talking to a person can really help.</p>
          <button className="ui-btn primary" onClick={onReach}>Talk to someone</button>
        </div>
      )}
      {card.next && <div className="gd-next">{card.next.map(id => <button key={id} className="ui-chip" onClick={() => onTopic(id)}>{byId(id)?.title}</button>)}</div>}
    </div>
  );
}

const TOPIC_LABEL: Record<string, string> = { breathing: 'I feel anxious', lonely: 'I feel lonely', sleep: 'I can’t sleep', stress: 'Too much to do', 'reach-out': 'I want to talk to someone', 'be-kind': 'I’m being hard on myself' };

export function GuidePage({ header, petName, onReach, onCrisis }: { header: ReactNode; petName: string; onReach: () => void; onCrisis: (l: SafetyLevel) => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, who: 'pet', kind: 'text', text: `Hi, I’m ${petName}. Tell me how you’re feeling, or pick one below. I only share tips from trusted health sources, and I’ll always show you where they’re from.` }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs]);
  // Show "More from trusted sites" only when the search server is running with a key.
  useEffect(() => { fetch('/api/search/status').then(r => (r.ok ? r.json() : { enabled: false })).then(j => setSearch(!!j.enabled)).catch(() => setSearch(false)); }, []);

  const push = (...m: Msg[]) => setMsgs(x => [...x, ...m]);
  const showTopic = (id: string) => { const c = byId(id); if (c) push({ id: nextId++, who: 'me', text: TOPIC_LABEL[id] ?? c.title }, { id: nextId++, who: 'pet', kind: 'card', card: c, concern: false }); };

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setText(''); setBusy(true);
    push({ id: nextId++, who: 'me', text: t });
    // The "model" is retrieval: it can only return a card id, never new advice.
    const g = await guardedLLM(t, async q => retrieve(q)?.card.id ?? '');
    if (g.kind === 'handoff') { onCrisis('crisis'); push({ id: nextId++, who: 'pet', kind: 'handoff' }); }
    else {
      const card = g.text ? byId(g.text) : undefined;
      if (card) push({ id: nextId++, who: 'pet', kind: 'card', card, concern: g.safety.level === 'concern' });
      else push({ id: nextId++, who: 'pet', kind: 'text', text: isGreeting(t) ? 'Hello! How are you feeling today?' : 'I’m not sure I have a good tip for that, and I’d rather not guess. You could pick a topic below, or talk it through with a person you trust.' });
    }
    setBusy(false);
  };

  return (
    <div className="ui-stack gd-page">
      {header}
      <p className="gd-banner"><strong>Not a counsellor.</strong> Tips come only from the NHS and WHO, with the source shown. In an emergency, call 995.</p>
      <div className="gd-thread" aria-live="polite">
        {msgs.map(m => (
          <div key={m.id} className={`gd-msg ${m.who}`}>
            {m.who === 'me' ? <p className="gd-bubble">{m.text}</p>
              : m.kind === 'text' ? <p className="gd-bubble">{m.text}</p>
              : m.kind === 'handoff' ? (
                <div className="gd-card gd-handoff">
                  <h3>Let’s get you to a person</h3>
                  <p>What you said matters, and it’s more than I should help with. People are ready to talk right now.</p>
                  <button className="ui-btn primary lg" onClick={onReach}>See who to call</button>
                </div>
              ) : <Card card={m.card} concern={m.concern} onTopic={showTopic} onReach={onReach} search={search} />}
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="gd-topics">{TOPICS.map(id => <button key={id} className="ui-chip" onClick={() => showTopic(id)}>{TOPIC_LABEL[id]}</button>)}</div>
      <form className="gd-ask" onSubmit={ask}>
        <label className="sr-only" htmlFor="gd-in">How are you feeling?</label>
        <input id="gd-in" value={text} onChange={e => setText(e.target.value)} placeholder="How are you feeling?" maxLength={300} autoComplete="off" />
        <button className="ui-btn primary" disabled={!text.trim() || busy}>Ask</button>
      </form>
      <p className="gd-small gd-privacy">Your words stay on this device. Nothing you type here is sent anywhere.</p>
    </div>
  );
}
