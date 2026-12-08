// P4: tiny signalling + fallback relay server. Rooms of 2. Relays JSON between peers in a room.
// Never receives video: only SDP/ICE for WebRTC and (fallback) expression frames.
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.SIGNAL_PORT ?? 8787);
const wss = new WebSocketServer({ port: PORT, maxPayload: 64 * 1024 });
const rooms = new Map(); // room -> Set<ws>

wss.on('connection', ws => {
  let room = null;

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
    // signal (sdp/ice) and relay (fallback CallMessage) go to the other peer as-is
    if (room && (msg.type === 'signal' || msg.type === 'relay')) {
      for (const p of rooms.get(room) ?? []) {
        if (p !== ws && p.readyState === 1 && p.bufferedAmount < 64 * 1024) p.send(JSON.stringify(msg));
      }
    }
  });

  ws.on('close', () => {
    const peers = room && rooms.get(room);
    if (!peers) return;
    peers.delete(ws);
    for (const p of peers) p.send(JSON.stringify({ type: 'peer-left' }));
    if (!peers.size) rooms.delete(room);
  });
});

console.log(`[signal] listening on ws://localhost:${PORT}`);
