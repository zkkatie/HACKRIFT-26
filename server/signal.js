// P4: tiny signalling + fallback relay server. Rooms of 2. Relays JSON between peers in a room.
// Never receives video: only SDP/ICE for WebRTC and (fallback) expression frames.
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.SIGNAL_PORT ?? 8787);
const wss = new WebSocketServer({ port: PORT, maxPayload: 64 * 1024 });
const rooms = new Map(); // room -> Set<ws>
// Friends (additive): who is online, so a friend can ring you. Keyed by handle, e.g. "mei#4821".
// Demo-grade: handles are not authenticated. Only presence and ring messages, never media.
const online = new Map(); // handle -> { ws, look }
const HANDLE = /^[a-z0-9_]{2,20}#\d{4}$/;
const sendTo = (handle, msg) => { const o = online.get(handle); if (o && o.ws.readyState === 1) { o.ws.send(JSON.stringify(msg)); return true; } return false; };

wss.on('connection', ws => {
  let room = null;
  let me = null; // presence handle, if this socket said hello

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'join') {
      if (room !== null || typeof msg.room !== 'string') return;
      const requested = msg.room.trim().slice(0, 40) || 'demo';
      const peers = rooms.get(requested) ?? new Set();
      if (peers.size >= 2) { ws.send(JSON.stringify({ type: 'full' })); return; }
      room = requested;
      peers.add(ws); rooms.set(room, peers);
      ws.send(JSON.stringify({ type: 'joined', peers: peers.size }));
      for (const p of peers) if (p !== ws) p.send(JSON.stringify({ type: 'peer-joined' }));
      return;
    }
    // --- Friends: presence and ringing (separate socket from calls; rooms above are unchanged) ---
    if (msg.type === 'hello') {
      if (typeof msg.user !== 'string' || !HANDLE.test(msg.user)) return;
      if (me && me !== msg.user) online.delete(me);
      me = msg.user;
      online.set(me, { ws, look: msg.look && typeof msg.look === 'object' ? msg.look : null });
      ws.send(JSON.stringify({ type: 'hello-ok', user: me }));
      return;
    }
    if (msg.type === 'presence' && Array.isArray(msg.users)) {
      const list = msg.users.filter(u => typeof u === 'string').slice(0, 200);
      ws.send(JSON.stringify({ type: 'presence', online: list.filter(u => online.has(u)), looks: Object.fromEntries(list.filter(u => online.has(u)).map(u => [u, online.get(u).look])) }));
      return;
    }
    if (me && typeof msg.to === 'string' && (msg.type === 'ring' || msg.type === 'ring-reply' || msg.type === 'ring-cancel')) {
      const fwd = { type: msg.type, from: me, room: typeof msg.room === 'string' ? msg.room.slice(0, 40) : undefined, accept: msg.accept === true };
      if (msg.type === 'ring') fwd.look = online.get(me)?.look ?? null;
      if (!sendTo(msg.to, fwd) && msg.type === 'ring') ws.send(JSON.stringify({ type: 'ring-failed', to: msg.to }));
      return;
    }
    // signal (sdp/ice) and relay (fallback CallMessage) go to the other peer as-is
    if (room && (msg.type === 'signal' || msg.type === 'relay')) {
      for (const p of rooms.get(room) ?? []) {
        if (p !== ws && p.readyState === 1 && p.bufferedAmount < 64 * 1024) p.send(JSON.stringify(msg));
      }
    }
  });

  ws.on('close', () => {
    if (me && online.get(me)?.ws === ws) online.delete(me);
    const peers = room && rooms.get(room);
    if (!peers) return;
    peers.delete(ws);
    for (const p of peers) p.send(JSON.stringify({ type: 'peer-left' }));
    if (!peers.size) rooms.delete(room);
  });
});

console.log(`[signal] listening on ws://localhost:${PORT}`);
