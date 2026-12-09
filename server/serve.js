// One-port server for demos and hosting: the built app + call/friends server + trusted search.
//   npm run build && npm run serve        → http://localhost:8080 (PORT to change)
// Friends on other networks: tunnel this port (cloudflared tunnel --url http://localhost:8080)
// or host it (e.g. Render: build "npm install && npm run build", start "npm run serve").
// Reuses server/signal.js and server/search.js unchanged; they run on internal ports behind this one.
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT ?? 8080);
process.env.SIGNAL_PORT ??= '8787';
process.env.SEARCH_PORT ??= '8788';
const SIGNAL = Number(process.env.SIGNAL_PORT), SEARCH = Number(process.env.SEARCH_PORT);
await import('./signal.js');
await import('./search.js');

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.wasm': 'application/wasm', '.onnx': 'application/octet-stream', '.task': 'application/octet-stream', '.bin': 'application/octet-stream', '.txt': 'text/plain',
};

async function file(path) {
  const safe = normalize(join(DIST, decodeURIComponent(path))).replace(/\\/g, '/');
  if (!safe.startsWith(DIST.replace(/\\/g, '/'))) return null;
  try { const s = await stat(safe); if (s.isFile()) return safe; } catch { /* not found */ }
  return null;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/healthz') { res.end('ok'); return; }
  if (url.pathname.startsWith('/api/search') || url.pathname === '/api/turn') {
    const up = request({ host: '127.0.0.1', port: SEARCH, path: req.url, method: req.method, headers: req.headers }, r => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
    up.on('error', () => { res.writeHead(502); res.end(); });
    req.pipe(up);
    return;
  }
  const found = (await file(url.pathname)) ?? (extname(url.pathname) ? null : await file('/index.html'));
  if (!found) { res.writeHead(404); res.end('Not found'); return; }
  const type = TYPES[extname(found)] ?? 'application/octet-stream';
  const cache = found.endsWith('index.html') ? 'no-cache' : url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600';
  res.writeHead(200, { 'content-type': type, 'cache-control': cache });
  res.end(await readFile(found));
});

// WebSocket upgrades on /signal are piped to the signalling server as raw TCP.
server.on('upgrade', (req, socket, head) => {
  if (!req.url?.startsWith('/signal')) { socket.destroy(); return; }
  const up = connect(SIGNAL, '127.0.0.1', () => {
    const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    up.write(lines.join('\r\n') + '\r\n\r\n');
    if (head?.length) up.write(head);
    up.pipe(socket); socket.pipe(up);
  });
  const end = () => { up.destroy(); socket.destroy(); };
  up.on('error', end); socket.on('error', end);
});

server.listen(PORT, () => console.log(`[serve] Mirrorpet on http://localhost:${PORT}  (friends + calls on /signal)`));
