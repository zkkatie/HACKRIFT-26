// Cloudflare version of server/signal.js + server/search.js. Same messages, so the app works unchanged.
// One Durable Object ("Hub") holds every socket. It uses WebSocket Hibernation, so idle connections cost nothing.
// Per-socket state lives in the socket's attachment (room, handle, look) so it survives hibernation.
import { DurableObject } from 'cloudflare:workers';
import { classify, enabledJudges } from '../server/classify.js';

const MAX_PAYLOAD = 64 * 1024;
const HANDLE = /^[a-z0-9_]{2,20}#\d{4}$/;

export class Hub extends DurableObject {
  async fetch() {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ room: null, me: null, look: null });
    return new Response(null, { status: 101, webSocket: client });
  }

  all(except) {
    return this.ctx.getWebSockets().filter(w => w !== except).map(ws => ({ ws, a: ws.deserializeAttachment() ?? {} }));
  }

  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_PAYLOAD) return;
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    const a = ws.deserializeAttachment() ?? {};
    const send = (w, m) => { try { w.send(JSON.stringify(m)); } catch { /* closed */ } };
    const others = this.all(ws);

    // --- calls: rooms of 2 (same as server/signal.js) ---
    if (msg.type === 'join') {
      if (a.room || typeof msg.room !== 'string') return;
      const room = msg.room.trim().slice(0, 40) || 'demo';
      const peers = others.filter(s => s.a.room === room);
      if (peers.length >= 2) { send(ws, { type: 'full' }); return; }
      a.room = room; ws.serializeAttachment(a);
      send(ws, { type: 'joined', peers: peers.length + 1 });
      for (const p of peers) send(p.ws, { type: 'peer-joined' });
      return;
    }
    if (a.room && (msg.type === 'signal' || msg.type === 'relay')) {
      for (const p of others) if (p.a.room === a.room) send(p.ws, msg);
      return;
    }

    // --- friends: presence and ringing ---
    if (msg.type === 'hello') {
      if (typeof msg.user !== 'string' || !HANDLE.test(msg.user)) return;
      let look = msg.look && typeof msg.look === 'object' ? msg.look : null;
      if (look && JSON.stringify(look).length > 1500) look = null; // attachments are capped at 2 KB
      a.me = msg.user; a.look = look; ws.serializeAttachment(a);
      send(ws, { type: 'hello-ok', user: a.me });
      return;
    }
    if (msg.type === 'presence' && Array.isArray(msg.users)) {
      const list = msg.users.filter(u => typeof u === 'string').slice(0, 200);
      const looks = {};
      for (const s of others) if (s.a.me && list.includes(s.a.me)) looks[s.a.me] = s.a.look ?? null;
      send(ws, { type: 'presence', online: Object.keys(looks), looks });
      return;
    }
    if (a.me && typeof msg.to === 'string' && (msg.type === 'ring' || msg.type === 'ring-reply' || msg.type === 'ring-cancel')) {
      const fwd = { type: msg.type, from: a.me, room: typeof msg.room === 'string' ? msg.room.slice(0, 40) : undefined, accept: msg.accept === true };
      if (msg.type === 'ring') fwd.look = a.look ?? null;
      const targets = others.filter(s => s.a.me === msg.to);
      for (const t of targets) send(t.ws, fwd);
      if (!targets.length && msg.type === 'ring') send(ws, { type: 'ring-failed', to: msg.to });
    }
  }

  webSocketClose(ws, code) { this.left(ws); try { ws.close(code === 1005 ? 1000 : code); } catch { /* already closed */ } }
  webSocketError(ws) { this.left(ws); }
  left(ws) {
    const a = ws.deserializeAttachment() ?? {};
    if (!a.room) return;
    for (const p of this.all(ws)) if (p.a.room === a.room) { try { p.ws.send(JSON.stringify({ type: 'peer-left' })); } catch { /* closed */ } }
    a.room = null; ws.serializeAttachment(a);
  }
}

// ---- trusted search (same rules as server/search.js) ----
const ALLOWED = ['nhs.uk', 'who.int', 'healthhub.sg', 'mindline.sg', 'imh.com.sg', 'nhghealth.com.sg', 'moh.gov.sg', 'sos.org.sg'];
const TOPICS = {
  breathing: 'breathing exercise for stress and anxiety',
  grounding: 'grounding technique for overwhelming emotions',
  lonely: 'how to cope with loneliness',
  sleep: 'tips to sleep better',
  'reach-out': 'how to talk to someone about your mental health',
  'be-kind': 'self-compassion being kind to yourself mental health',
  stress: 'ways to manage stress',
};
const hostOk = u => { try { const h = new URL(u).hostname; return ALLOWED.some(d => h === d || h.endsWith('.' + d)); } catch { return false; } };
const excerpt = t => {
  const clean = String(t ?? '').replace(/\s+/g, ' ').trim();
  const two = clean.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
  return two.length > 280 ? two.slice(0, 277).replace(/\s+\S*$/, '') + '…' : two;
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const cache = new Map();

async function search(url, env) {
  if (!env.TAVILY_API_KEY) return json({ error: 'not-configured' }, 503);
  const topic = url.searchParams.get('topic') ?? '';
  if (!(topic in TOPICS)) return json({ error: 'unknown-topic' }, 400);
  const hit = cache.get(topic);
  if (hit && Date.now() - hit.at < 6 * 3600 * 1000) return json(hit.body);
  try {
    const r = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.TAVILY_API_KEY}` },
      body: JSON.stringify({ query: TOPICS[topic], include_domains: ALLOWED, max_results: 5, search_depth: 'basic' }),
    });
    if (!r.ok) throw new Error(String(r.status));
    const data = await r.json();
    const results = (data.results ?? []).filter(x => hostOk(x.url)).slice(0, 3)
      .map(x => ({ title: String(x.title ?? '').slice(0, 140), url: x.url, site: new URL(x.url).hostname.replace(/^www\./, ''), quote: excerpt(x.content) }));
    const body = { topic, results };
    cache.set(topic, { at: Date.now(), body });
    return json(body);
  } catch { return json({ error: 'search-failed' }, 502); }
}

// TURN relay logins for calls across networks (mobile data, school/office wifi). Cloudflare Realtime TURN:
//   npx wrangler secret put TURN_KEY_ID -c cloudflare/wrangler.jsonc
//   npx wrangler secret put TURN_KEY_API_TOKEN -c cloudflare/wrangler.jsonc
// Logins last 24 h. Without the secrets, calls still work wherever a direct connection is possible.
let turnCache = null;
async function turn(env) {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return json({ error: 'not-configured' }, 404);
  if (turnCache && Date.now() - turnCache.at < 3600 * 1000) return json(turnCache.body);
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ttl: 86400 }),
    });
    if (!r.ok) throw new Error(String(r.status));
    const body = { iceServers: (await r.json()).iceServers };
    turnCache = { at: Date.now(), body };
    return json(body);
  } catch { return json({ error: 'turn-failed' }, 502); }
}

// Speech model for "Say it instead" (Whisper, ~41 MB, read-only). Hugging Face refuses downloads made by
// pages on *.workers.dev, so the app asks this site for /models/... and the worker fetches the file from
// Hugging Face itself. Only this one model is served; nothing about the user is sent anywhere.
const SPEECH_MODEL = 'onnx-community/whisper-tiny.en/';
async function speechModel(url) {
  const file = url.pathname.slice('/models/'.length);
  if (!file.startsWith(SPEECH_MODEL) || file.includes('..')) return new Response('Not found', { status: 404 });
  const upstream = await fetch(`https://huggingface.co/${SPEECH_MODEL}resolve/main/${file.slice(SPEECH_MODEL.length)}`, {
    cf: { cacheEverything: true, cacheTtl: 30 * 86400 },
  });
  if (!upstream.ok) return new Response('Not found', { status: upstream.status === 404 ? 404 : 502 });
  const headers = new Headers({
    'content-type': file.endsWith('.json') ? 'application/json' : 'application/octet-stream',
    'cache-control': 'public, max-age=2592000',
  });
  const size = upstream.headers.get('content-length');
  if (size) headers.set('content-length', size); // lets the app show download progress
  return new Response(upstream.body, { headers });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/models/') && req.method === 'GET') return speechModel(url);
    if (url.pathname === '/signal') {
      if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      return env.HUB.get(env.HUB.idFromName('global')).fetch(req);
    }
    if (url.pathname === '/api/search/status') return json({ enabled: !!env.TAVILY_API_KEY });
    if (url.pathname === '/api/classify/status') return json({ judges: enabledJudges(env) });
    if (url.pathname === '/api/classify' && req.method === 'POST') {
      const body = await req.text();
      if (body.length > 4096) return json({ error: 'too-long' }, 413);
      let text = '';
      try { text = String(JSON.parse(body).text ?? ''); } catch { return json({ error: 'bad-json' }, 400); }
      if (!text.trim()) return json({ error: 'empty' }, 400);
      return json({ votes: await classify(env, text) });
    }
    if (url.pathname === '/api/search') return search(url, env);
    if (url.pathname === '/api/turn') return turn(env);
    return env.ASSETS.fetch(req);
  },
};
