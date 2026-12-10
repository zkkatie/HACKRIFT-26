// Runs Whisper (speech-to-text AI) in a background thread, on this device.
// Model: Whisper tiny (English), int8, ~41 MB. Loaded from public/models if `npm run fetch-models` was run,
// otherwise downloaded once from Hugging Face and kept by the browser. Audio never leaves this worker.
import { env, pipeline } from '@huggingface/transformers';

// Minimal shape of the speech pipeline (the library's own type is too complex for TypeScript to check here).
type Asr = (audio: Float32Array, opts?: Record<string, unknown>) => Promise<{ text: string } | { text: string }[]>;
const makePipeline = pipeline as unknown as (task: string, model: string, opts: Record<string, unknown>) => Promise<Asr>;

const MODEL = 'onnx-community/whisper-tiny.en';
const base = new URL('../', self.location.href).pathname.replace(/\/assets\/?$|\/src\/?$/, '/');
env.allowLocalModels = true;
env.localModelPath = `${base}models/`;
env.allowRemoteModels = true;
// Speech runtime files: copied to public/ort for builds. Vite's dev server won't let code import from
// public/, so in dev they come straight from node_modules (still our own server, no CDN).
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.wasmPaths = import.meta.env.DEV ? `${base}node_modules/@huggingface/transformers/dist/` : `${base}ort/`;
}

// /models/ on our own site: on Cloudflare the worker serves it (Hugging Face blocks downloads from
// *.workers.dev pages); in dev only if `npm run fetch-models` was run. Where it's missing, the server answers
// with the app's page and status 200 instead of a 404, and Whisper would try to read that page as its
// settings and hang. So only use it when it really is there; otherwise download from Hugging Face.
const hasLocalModel = () => fetch(`${env.localModelPath}${MODEL}/config.json`)
  .then(r => r.ok && (r.headers.get('content-type') ?? '').includes('json'))
  .catch(() => false);

// Whisper keeps every file it loaded in its own browser cache, and always looks up the local path there
// first. Browsers that tried before the check above saved the app's page as the model's settings and
// would fail forever, so delete any saved web page before loading.
const WHISPER_CACHE = 'transformers-cache'; // fixed name in @huggingface/transformers v3
async function dropSavedPages() {
  if (typeof caches === 'undefined' || !(await caches.has(WHISPER_CACHE))) return;
  const cache = await caches.open(WHISPER_CACHE);
  for (const req of await cache.keys()) {
    const res = await cache.match(req);
    if ((res?.headers.get('content-type') ?? '').includes('text/html')) await cache.delete(req);
  }
}

let asr: Promise<Asr> | null = null;
const load = () => (asr ??= Promise.all([hasLocalModel(), dropSavedPages().catch(() => {})]).then(([local]) => {
  env.allowLocalModels = local;
  return makePipeline('automatic-speech-recognition', MODEL, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p: { status: string; progress?: number; file?: string }) => {
      if (p.status === 'progress' && p.file?.endsWith('.onnx')) self.postMessage({ type: 'progress', file: p.file, progress: p.progress ?? 0 });
    },
  });
}).catch(e => { asr = null; throw e; })); // a failed download can be retried with the next tap

self.onmessage = async (e: MessageEvent<{ type: 'load' } | { type: 'transcribe'; id: number; audio: Float32Array }>) => {
  const m = e.data;
  try {
    if (m.type === 'load') { await load(); self.postMessage({ type: 'ready' }); return; }
    const t0 = performance.now();
    const out = await (await load())(m.audio, { chunk_length_s: 30 });
    const text = (Array.isArray(out) ? out[0]?.text : out.text) ?? '';
    self.postMessage({ type: 'result', id: m.id, text: text.trim(), ms: Math.round(performance.now() - t0) });
  } catch (err) {
    self.postMessage({ type: 'error', id: 'id' in m ? m.id : -1, message: String((err as Error)?.message ?? err) });
  }
};
