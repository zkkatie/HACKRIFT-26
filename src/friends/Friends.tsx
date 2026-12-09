// Friends: a username, add friends by their code, see who's around, and call them as your avatars.
import { useMemo, useState, type ReactNode } from 'react';
import { DrawnPet } from '../drawn/DrawnPet';
import { generateRig } from '../creator/generate';
import { PRESETS, type CreatorConfig } from '../creator/creatorConfig';
import { NEUTRAL_FRAME } from '../contracts';
import { IconCall } from '../ui/icons';
import { addFriend, cleanRoom, handleOf, removeFriend, roomCode, setProfileName, useFriends, useProfile, type AddResult } from './friendsStore';
import type { PresenceApi } from './usePresence';

const STILL = { ...NEUTRAL_FRAME, faceFound: true, smile: 0.45 };
const HEAD = { x: 190, y: -30, w: 620, h: 620 };

export function Face({ creator, size = 56, seed = '' }: { creator: CreatorConfig | null; size?: number; seed?: string }) {
  // Offline friends show a stand-in picked from their name, so the list still feels like people.
  const c = creator ?? PRESETS[[...seed].reduce((a, ch) => a + ch.charCodeAt(0), 0) % PRESETS.length];
  const rig = useMemo(() => generateRig(c), [JSON.stringify(c)]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span className={`fr-face ${creator ? '' : 'stand-in'}`} style={{ width: size, height: size }}><DrawnPet rig={rig} frame={STILL} size={size} still crop={HEAD} /></span>;
}

const ADD_MSG: Record<AddResult, string> = {
  added: 'Added. They will show as online when they open Alter.',
  invalid: 'That doesn’t look like a code. It should be a name, then #, then 4 digits, like mei#4821.',
  self: 'That’s your own code. Share it with a friend instead.',
  exists: 'They’re already on your list.',
};

export function FriendsPage({ header, me, presence, onRoom, onGuide }: {
  header: ReactNode; me: CreatorConfig; presence: PresenceApi; onRoom: (room: string) => void; onGuide: () => void;
}) {
  const profile = useProfile();
  const friends = useFriends();
  const [nameDraft, setNameDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState(() => (typeof location !== 'undefined' ? new URLSearchParams(location.search).get('add') ?? '' : ''));
  const [nick, setNick] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [made, setMade] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [roomCopied, setRoomCopied] = useState(false);
  const copyRoom = async () => { if (!made) return; try { await navigator.clipboard.writeText(made); setRoomCopied(true); setTimeout(() => setRoomCopied(false), 2000); } catch { /* clipboard blocked */ } };

  const saveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (setProfileName(nameDraft)) { setEditing(false); setNameDraft(''); }
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const r = addFriend(code, nick);
    setMsg({ ok: r === 'added', text: ADD_MSG[r] });
    if (r === 'added') { setCode(''); setNick(''); }
  };
  const handle = profile ? handleOf(profile) : '';
  const copy = async () => {
    const link = `${location.origin}${location.pathname}?add=${encodeURIComponent(handle)}`;
    try { await navigator.clipboard.writeText(`Add me on Alter: ${handle}  ${link}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  };
  const linkLabel = { off: 'Not connected', connecting: 'Connecting…', online: 'Online', offline: 'Can’t reach the call server' }[presence.link];
  const sorted = [...friends].sort((a, b) => Number(presence.online.has(b.handle)) - Number(presence.online.has(a.handle)) || a.nickname.localeCompare(b.nickname));

  return (
    <div className="ui-stack fr-page">
      {header}

      {(!profile || editing) ? (
        <form className="set-group fr-card" onSubmit={saveName}>
          <h2>{profile ? 'Change your username' : 'Pick a username'}</h2>
          <p className="fr-note">Friends add you with your username and a 4-digit number. They only ever see your avatar, never your camera.</p>
          <div className="fr-row">
            <label className="fr-field"><span>Username</span>
              <input value={nameDraft} onChange={e => setNameDraft(e.target.value)} placeholder="e.g. katie" maxLength={20} autoComplete="nickname" autoFocus />
            </label>
            <button className="ui-btn primary" disabled={nameDraft.replace(/[^a-z0-9_]/gi, '').length < 2}>Save</button>
            {profile && <button type="button" className="ui-btn ghost" onClick={() => setEditing(false)}>Cancel</button>}
          </div>
        </form>
      ) : (
        <section className="set-group fr-card fr-me">
          <Face creator={me} size={72} />
          <div className="fr-me-text">
            <span className="fr-eyebrow">Your code</span>
            <strong className="fr-handle">{profile.name}<span>#{profile.tag}</span></strong>
            <span className={`fr-link ${presence.link}`}><i aria-hidden="true" />{linkLabel}</span>
          </div>
          <div className="fr-me-actions">
            <button className="ui-btn primary" onClick={copy}>{copied ? 'Copied' : 'Copy invite'}</button>
            <button className="ui-btn ghost" onClick={() => { setNameDraft(profile.name); setEditing(true); }}>Edit</button>
          </div>
        </section>
      )}

      {profile && presence.link === 'offline' && (
        <p className="fr-msg bad" role="status">Can’t reach the friends server, so nobody shows as online. Start it with <code>npm run dev</code> (or <code>npm run serve</code>). Your friends must use the same server address as you.</p>
      )}

      <form className="set-group fr-card" onSubmit={add}>
        <h2>Add a friend</h2>
        <div className="fr-row">
          <label className="fr-field"><span>Their code</span>
            <input value={code} onChange={e => { setCode(e.target.value); setMsg(null); }} placeholder="mei#4821" autoCapitalize="none" spellCheck={false} />
          </label>
          <label className="fr-field sm"><span>Call them (optional)</span>
            <input value={nick} onChange={e => setNick(e.target.value)} placeholder="Grandma Mei" maxLength={24} />
          </label>
          <button className="ui-btn primary" disabled={!code.trim()}>Add</button>
        </div>
        {msg && <p className={`fr-msg ${msg.ok ? 'ok' : 'bad'}`} role="status">{msg.text}</p>}
      </form>

      <section className="set-group fr-card">
        <div className="fr-list-head">
          <h2>Friends <span className="fr-count">{presence.online.size} online</span></h2>
        </div>
        {sorted.length === 0 ? (
          <div className="fr-empty">
            <p><strong>No friends yet.</strong> Copy your invite and send it to someone you trust, or add their code above.</p>
          </div>
        ) : (
          <ul className="fr-list">
            {sorted.map(f => {
              const on = presence.online.has(f.handle);
              return (
                <li key={f.handle} className={`fr-item ${on ? 'on' : ''}`}>
                  <span className="fr-avatar"><Face creator={on ? presence.looks[f.handle] ?? null : null} seed={f.handle} /><i className="fr-dot" aria-hidden="true" /></span>
                  <div className="fr-who">
                    <strong>{f.nickname}</strong>
                    <span>{f.handle} · {on ? 'Online' : 'Away'}</span>
                  </div>
                  {confirmRemove === f.handle ? (
                    <div className="fr-actions">
                      <button className="ui-btn ghost" onClick={() => setConfirmRemove(null)}>Keep</button>
                      <button className="ui-btn danger" onClick={() => { removeFriend(f.handle); setConfirmRemove(null); }}>Remove</button>
                    </div>
                  ) : (
                    <div className="fr-actions">
                      <button className="ui-btn primary" disabled={!on || presence.link !== 'online' || !profile} onClick={() => presence.ring(f.handle)} aria-label={`Call ${f.nickname} as your avatar`}>
                        <IconCall />{on ? 'Call' : 'Away'}
                      </button>
                      <button className="ui-icon-btn fr-more" aria-label={`Remove ${f.nickname}`} onClick={() => setConfirmRemove(f.handle)}>×</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="set-group fr-card">
        <h2>Call with a room code</h2>
        <p className="fr-note">For someone who isn’t on your list yet, like a counsellor. Share the code, and whoever joins it talks to your avatar.</p>
        <div className="fr-rooms">
          <div className="fr-room">
            <strong>Create a room</strong>
            {made ? (
              <>
                <span className="fr-code" aria-live="polite">{made}</span>
                <div className="fr-actions">
                  <button className="ui-btn ghost" onClick={copyRoom}>{roomCopied ? 'Copied' : 'Copy code'}</button>
                  <button className="ui-btn primary" onClick={() => onRoom(made)}><IconCall />Start</button>
                </div>
              </>
            ) : (
              <button className="ui-btn primary" onClick={() => setMade(roomCode())}>New room code</button>
            )}
          </div>
          <form className="fr-room" onSubmit={e => { e.preventDefault(); const r = cleanRoom(joinCode); if (r) onRoom(r); }}>
            <label className="fr-field"><span>Join a room</span>
              <input value={joinCode} onChange={e => setJoinCode(e.target.value)} placeholder="mochi-4821" autoCapitalize="none" spellCheck={false} />
            </label>
            <button className="ui-btn primary" disabled={!cleanRoom(joinCode)}>Join</button>
          </form>
        </div>
      </section>

      <button className="fr-guide-cta" onClick={onGuide}>
        <span><strong>Not ready to talk to someone?</strong> Talk it through with your pet. Every tip comes from trusted health sources.</span>
        <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}

/** Incoming and outgoing call cards. Lives at the app root so a ring reaches you on any screen. */
export function RingOverlay({ presence, nickname }: { presence: PresenceApi; nickname: (h: string) => string }) {
  const { incoming, outgoing } = presence;
  if (incoming) return (
    <div className="ring-wrap" role="dialog" aria-modal="true" aria-labelledby="ring-t">
      <div className="ring-card">
        <div className="ring-pulse"><Face creator={incoming.creator} size={120} seed={incoming.from} /></div>
        <p className="fr-eyebrow">Incoming call</p>
        <h2 id="ring-t">{nickname(incoming.from)} wants to talk</h2>
        <p className="fr-note">You’ll both appear as your avatars. Your camera stays on this device.</p>
        <div className="ring-actions">
          <button className="ui-btn ghost lg" onClick={() => presence.answer(false)}>Not now</button>
          <button className="ui-btn primary lg" onClick={() => presence.answer(true)} autoFocus><IconCall />Answer</button>
        </div>
      </div>
    </div>
  );
  if (!outgoing) return null;
  const text = {
    ringing: `Calling ${nickname(outgoing.to)}…`,
    declined: `${nickname(outgoing.to)} can’t talk right now.`,
    unavailable: `${nickname(outgoing.to)} just went offline.`,
    'no-answer': `${nickname(outgoing.to)} didn’t answer.`,
  }[outgoing.state];
  return (
    <div className="ring-wrap" role="dialog" aria-modal="true" aria-labelledby="ring-t">
      <div className="ring-card">
        <div className={outgoing.state === 'ringing' ? 'ring-pulse' : ''}><Face creator={presence.looks[outgoing.to] ?? null} size={120} seed={outgoing.to} /></div>
        <h2 id="ring-t">{text}</h2>
        {outgoing.state !== 'ringing' && <p className="fr-note">Try again later, or send them a message to find a good time.</p>}
        <div className="ring-actions">
          <button className="ui-btn lg" onClick={presence.cancel} autoFocus>{outgoing.state === 'ringing' ? 'Cancel' : 'Close'}</button>
        </div>
      </div>
    </div>
  );
}
