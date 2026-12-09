// Presence + ringing for Friends, over the same signalling server as calls (separate socket).
// Only handles, an avatar's settings and room names travel here. Never video, audio or check-ins.
import { useCallback, useEffect, useRef, useState } from 'react';
import { sanitizeCreator } from '../creator/creatorConfig';
import type { CreatorConfig } from '../creator/creatorConfig';
import { friendRoom } from './friendsStore';

export type Link = 'off' | 'connecting' | 'online' | 'offline';
export interface Incoming { from: string; room: string; creator: CreatorConfig | null }
export interface Outgoing { to: string; room: string; state: 'ringing' | 'declined' | 'unavailable' | 'no-answer' }

const RING_TIMEOUT_MS = 30_000;

export function usePresence(me: string | null, creator: CreatorConfig | null, friends: string[], onConnect: (room: string) => void) {
  const [link, setLink] = useState<Link>('off');
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [looks, setLooks] = useState<Record<string, CreatorConfig | null>>({});
  const [incoming, setIncoming] = useState<Incoming | null>(null);
  const [outgoing, setOutgoing] = useState<Outgoing | null>(null);
  const ws = useRef<WebSocket | null>(null);
  const latest = useRef({ creator, friends, onConnect, outgoing, incoming });
  latest.current = { creator, friends, onConnect, outgoing, incoming };

  const send = (m: object) => { if (ws.current?.readyState === 1) ws.current.send(JSON.stringify(m)); };
  const ask = () => { if (latest.current.friends.length) send({ type: 'presence', users: latest.current.friends }); };

  useEffect(() => {
    if (!me || typeof WebSocket === 'undefined') { setLink('off'); return; }
    let stop = false, tries = 0, timer: ReturnType<typeof setTimeout> | undefined, poll: ReturnType<typeof setInterval> | undefined;
    const connect = () => {
      setLink('connecting');
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const s = new WebSocket(`${proto}://${location.host}/signal`);
      ws.current = s;
      s.onopen = () => {
        tries = 0;
        s.send(JSON.stringify({ type: 'hello', user: me, look: latest.current.creator ? { kind: 'drawn', creator: latest.current.creator } : null }));
      };
      s.onmessage = ev => {
        let m: any; try { m = JSON.parse(ev.data); } catch { return; }
        if (m.type === 'hello-ok') { setLink('online'); ask(); }
        else if (m.type === 'presence') {
          setOnline(new Set(Array.isArray(m.online) ? m.online : []));
          const lk: Record<string, CreatorConfig | null> = {};
          for (const [h, l] of Object.entries(m.looks ?? {})) lk[h] = sanitizeCreator((l as any)?.creator);
          setLooks(lk);
        } else if (m.type === 'ring' && typeof m.room === 'string') {
          if (latest.current.outgoing || latest.current.incoming) { send({ type: 'ring-reply', to: m.from, room: m.room, accept: false }); return; }
          setIncoming({ from: m.from, room: m.room, creator: sanitizeCreator(m.look?.creator) });
        } else if (m.type === 'ring-cancel') {
          setIncoming(i => (i?.from === m.from ? null : i));
        } else if (m.type === 'ring-reply') {
          const o = latest.current.outgoing;
          if (!o || o.to !== m.from || o.room !== m.room) return;
          if (m.accept) { setOutgoing(null); latest.current.onConnect(o.room); }
          else setOutgoing({ ...o, state: 'declined' });
        } else if (m.type === 'ring-failed') {
          setOutgoing(o => (o && o.to === m.to ? { ...o, state: 'unavailable' } : o));
        }
      };
      s.onclose = () => {
        if (ws.current === s) ws.current = null;
        if (stop) return;
        setLink('offline'); setOnline(new Set());
        timer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** Math.min(tries++, 5)));
      };
    };
    connect();
    poll = setInterval(ask, 8000);
    return () => { stop = true; clearTimeout(timer); clearInterval(poll); ws.current?.close(); ws.current = null; };
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-announce when the avatar changes, and refresh presence when the friend list changes.
  const look = JSON.stringify(creator);
  useEffect(() => { if (me && link === 'online') send({ type: 'hello', user: me, look: creator ? { kind: 'drawn', creator } : null }); }, [look]); // eslint-disable-line react-hooks/exhaustive-deps
  const fl = friends.join(',');
  useEffect(() => { ask(); }, [fl]); // eslint-disable-line react-hooks/exhaustive-deps

  // Give up ringing after 30 s.
  useEffect(() => {
    if (outgoing?.state !== 'ringing') return;
    const t = setTimeout(() => { send({ type: 'ring-cancel', to: outgoing.to }); setOutgoing(o => (o ? { ...o, state: 'no-answer' } : o)); }, RING_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [outgoing]); // eslint-disable-line react-hooks/exhaustive-deps

  const ring = useCallback((to: string) => {
    const room = friendRoom();
    setOutgoing({ to, room, state: 'ringing' });
    send({ type: 'ring', to, room });
  }, []);
  const cancel = useCallback(() => {
    const o = latest.current.outgoing;
    if (o?.state === 'ringing') send({ type: 'ring-cancel', to: o.to });
    setOutgoing(null);
  }, []);
  const answer = useCallback((accept: boolean) => {
    const i = latest.current.incoming;
    if (!i) return;
    send({ type: 'ring-reply', to: i.from, room: i.room, accept });
    setIncoming(null);
    if (accept) latest.current.onConnect(i.room);
  }, []);

  return { link, online, looks, incoming, outgoing, ring, cancel, answer };
}
export type PresenceApi = ReturnType<typeof usePresence>;
