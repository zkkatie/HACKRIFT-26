// Trusted search for the guide. Runs beside the signalling server and keeps the API key off the browser.
// Privacy: the browser only ever sends a TOPIC id (e.g. "lonely"), never what the person typed.
// Safety: results are restricted to an allowlist of health authorities and quoted word for word.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { classify, enabledJudges } from './classify.js';

// Tiny .env reader (no extra dependency). .env is git-ignored.
try {
  for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* no .env: search stays off */ }

const PORT = Number(process.env.SEARCH_PORT ?? 8788);
const KEY = process.env.TAVILY_API_KEY ?? '';

/** Only these sites can appear in answers. */
export const ALLOWED = ['nhs.uk', 'who.int', 'healthhub.sg', 'mindline.sg', 'imh.com.sg', 'nhghealth.com.sg', 'moh.gov.sg', 'sos.org.sg'];

/** Topic ids (same as the guide's cards) → the search we run. Nothing else can be searched. */
const TOPICS = {
  breathing: 'breathing exercise for stress and anxiety',
  grounding: 'grounding technique for overwhelming emotions',
  lonely: 'how to cope with loneliness',
  sleep: 'tips to sleep better',
  'reach-out': 'how to talk to someone about your mental health',
  'be-kind': 'self-compassion being kind to yourself mental health',
  stress: 'ways to manage stress',
};

const cache = new Map(); // topic -> { at, body }
const SIX_HOURS = 6 * 3600 * 1000;
const hostOk = url => { try { const h = new URL(url).hostname; return ALLOWED.some(d => h === d || h.endsWith('.' + d)); } catch { return false; } };

/** Keep quotes short: the first two sentences, at most ~280 characters. */
function excerpt(text) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  const two = clean.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
  return two.length > 280 ? two.slice(0, 277).replace(/\s+\S*$/, '') + '…' : two;
}

async function search(topic) {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ query: TOPICS[topic], include_domains: ALLOWED, max_results: 5, search_depth: 'basic' }),
  });
  if (!res.ok) throw new Error(`search ${res.status}`);
  const data = await res.json();
  return (data.results ?? [])
    .filter(r => hostOk(r.url))
    .slice(0, 3)
    .map(r => ({ title: String(r.title ?? '').slice(0, 140), url: r.url, site: new URL(r.url).hostname.replace(/^www\./, ''), quote: excerpt(r.content) }));
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  if (url.pathname === '/api/search/status') return send(200, { enabled: !!KEY });
  // Help chat: cloud AI judges (topic + risk only, never advice). See server/classify.js.
  if (url.pathname === '/api/classify/status') return send(200, { judges: enabledJudges(process.env) });
  if (url.pathname === '/api/classify' && req.method === 'POST') {
    let body = '';
    for await (const chunk of req) { body += chunk; if (body.length > 4096) return send(413, { error: 'too-long' }); }
    let text = '';
    try { text = String(JSON.parse(body).text ?? ''); } catch { return send(400, { error: 'bad-json' }); }
    if (!text.trim()) return send(400, { error: 'empty' });
    return send(200, { votes: await classify(process.env, text) });
  }
  // TURN relay for calls across networks, when hosted with Node. Either Cloudflare TURN keys
  // (TURN_KEY_ID + TURN_KEY_API_TOKEN) or any TURN server (TURN_URLS comma-separated, TURN_USERNAME, TURN_CREDENTIAL).
  if (url.pathname === '/api/turn') {
    if (process.env.TURN_KEY_ID && process.env.TURN_KEY_API_TOKEN) {
      try {
        const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${process.env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
          method: 'POST', headers: { authorization: `Bearer ${process.env.TURN_KEY_API_TOKEN}`, 'content-type': 'application/json' },
          body: JSON.stringify({ ttl: 86400 }),
        });
        if (!r.ok) throw new Error(String(r.status));
        return send(200, { iceServers: (await r.json()).iceServers });
      } catch { return send(502, { error: 'turn-failed' }); }
    }
    if (process.env.TURN_URLS && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
      return send(200, { iceServers: [{ urls: process.env.TURN_URLS.split(',').map(u => u.trim()), username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL }] });
    }
    return send(404, { error: 'not-configured' });
  }
  if (url.pathname !== '/api/search') return send(404, { error: 'not-found' });
  if (!KEY) return send(503, { error: 'not-configured' });
  const topic = url.searchParams.get('topic') ?? '';
  if (!(topic in TOPICS)) return send(400, { error: 'unknown-topic' });
  const hit = cache.get(topic);
  if (hit && Date.now() - hit.at < SIX_HOURS) return send(200, hit.body);
  try {
    const body = { topic, results: await search(topic) };
    cache.set(topic, { at: Date.now(), body });
    send(200, body);
  } catch (e) {
    send(502, { error: 'search-failed' });
  }
}).listen(PORT, () => console.log(`[search] trusted search + AI judges on http://localhost:${PORT} (search: ${KEY ? 'ready' : 'off, no TAVILY_API_KEY'}; AI judges: ${enabledJudges(process.env).join(', ') || 'none, on-device only'})`));
