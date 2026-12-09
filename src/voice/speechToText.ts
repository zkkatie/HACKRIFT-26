// Voice notes for the check-in: record a few seconds, turn speech into text with Whisper on this device.
// The recording uses the raw microphone (no voice disguise: this is just for you) and is thrown away
// as soon as it has been turned into text. Nothing is uploaded.

export const MAX_NOTE_SECONDS = 20;
const SAMPLE_RATE = 16000; // what Whisper expects

type Pending = { resolve: (t: string) => void; reject: (e: Error) => void };
let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();
let progressListener: ((pct: number) => void) | null = null;

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./speechToText.worker.ts', import.meta.url), { type: 'module' });
  const fileProgress = new Map<string, number>();
  worker.onmessage = (e: MessageEvent) => {
    const m = e.data;
    if (m.type === 'progress') {
      fileProgress.set(m.file, m.progress);
      const vals = [...fileProgress.values()];
      progressListener?.(vals.reduce((a, b) => a + b, 0) / Math.max(2, vals.length)); // 2 model files
    } else if (m.type === 'result' || m.type === 'error') {
      const p = pending.get(m.id);
      if (!p) return;
      pending.delete(m.id);
      if (m.type === 'result') p.resolve(m.text); else p.reject(new Error(m.message));
    }
  };
  return worker;
}

/** Load the model (first time: ~41 MB download). onProgress gets 0..100. */
export function loadSpeechModel(onProgress?: (pct: number) => void): Promise<void> {
  progressListener = onProgress ?? null;
  return (ready ??= new Promise<void>((resolve, reject) => {
    const w = getWorker();
    const onMsg = (e: MessageEvent) => {
      if (e.data.type === 'ready') { w.removeEventListener('message', onMsg); resolve(); }
      if (e.data.type === 'error' && e.data.id === -1) { w.removeEventListener('message', onMsg); ready = null; reject(new Error(e.data.message)); }
    };
    w.addEventListener('message', onMsg);
    w.postMessage({ type: 'load' });
  }));
}

export function transcribe(audio: Float32Array): Promise<string> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ type: 'transcribe', id, audio }, [audio.buffer]);
  });
}

/** Whisper sometimes "hears" these in silence or noise. Treat them as nothing said. */
export function cleanTranscript(text: string): string {
  const t = text.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(you|thank you\.?|thanks for watching!?|\.+)$/i.test(t)) return '';
  return t;
}

export interface NoteRecording {
  /** Stop and return 16 kHz mono audio for Whisper. */
  stop(): Promise<Float32Array>;
  cancel(): void;
}

/** Start recording the raw mic. onLevel gets 0..1 for a level bar. */
export async function recordNote(onLevel: (level: number, seconds: number) => void, onAutoStop: () => void): Promise<NoteRecording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(m => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>(r => (rec.onstop = () => r()));
  rec.start(250);

  // Level meter
  const ctx = new AudioContext();
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser(); an.fftSize = 512; src.connect(an);
  const buf = new Float32Array(an.fftSize);
  const t0 = performance.now();
  const meter = setInterval(() => {
    an.getFloatTimeDomainData(buf);
    let sum = 0; for (const v of buf) sum += v * v;
    const secs = (performance.now() - t0) / 1000;
    onLevel(Math.min(1, Math.sqrt(sum / buf.length) * 6), secs);
    if (secs >= MAX_NOTE_SECONDS) onAutoStop();
  }, 80);
  const cleanup = () => { clearInterval(meter); stream.getTracks().forEach(t => t.stop()); ctx.close().catch(() => {}); };

  return {
    cancel() { try { rec.stop(); } catch { /* already stopped */ } cleanup(); },
    async stop() {
      await new Promise(r => setTimeout(r, 200)); // keep the end of the last word
      rec.stop(); await stopped; cleanup();
      const bytes = await new Blob(chunks, { type: rec.mimeType || 'audio/webm' }).arrayBuffer();
      // Decoding into a 16 kHz context resamples for us.
      const dec = new AudioContext({ sampleRate: SAMPLE_RATE });
      try {
        const audio = await dec.decodeAudioData(bytes);
        return audio.getChannelData(0).slice();
      } finally { dec.close().catch(() => {}); }
    },
  };
}
