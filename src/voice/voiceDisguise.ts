// On-device voice disguise + a voice level meter for lip-sync.
// The mic is processed in the browser before it reaches the call, so the other side never hears
// your real voice. Nothing is sent to any server for this.
import { load, save } from '../storage';

export type VoicePreset = 'off' | 'cartoon' | 'deep' | 'robot';

export const VOICE_PRESETS: Record<VoicePreset, { label: string; ratio: number; ring: number }> = {
  off: { label: 'My real voice', ratio: 1, ring: 0 },
  cartoon: { label: 'Cartoon (higher)', ratio: 1.45, ring: 0 },
  deep: { label: 'Deep', ratio: 0.72, ring: 0 },
  robot: { label: 'Robot', ratio: 0.92, ring: 55 },
};

const KEY = 'voice-preset';
export const loadVoicePreset = () => load<VoicePreset>(KEY, 'cartoon');
export const saveVoicePreset = (p: VoicePreset) => save(KEY, p);
export const loadNoiseFilter = () => load<boolean>('voice-noise-filter-v2', false); // off by default: it was muting people mid-word
export const saveNoiseFilter = (on: boolean) => save('voice-noise-filter-v2', on);

export interface VoiceHandle {
  /** The disguised audio to send to the call. */
  stream: MediaStream;
  /** False if this browser can't process audio, in which case `stream` is the plain mic. */
  disguised: boolean;
  setPreset(p: VoicePreset): void;
  /** 0..1 "how open should the beak be", smoothed for lip-sync. Call every frame. */
  mouth(): number;
  stop(): void;
}

/** Turns raw mic loudness into a beak opening: opens fast, closes a bit slower so it looks natural. */
export class MouthFromVoice {
  private v = 0;
  static FLOOR = 0.012; // room noise
  static SPAN = 0.07;   // loudness for a fully open beak
  update(rms: number): number {
    const target = Math.min(1, Math.max(0, (rms - MouthFromVoice.FLOOR) / MouthFromVoice.SPAN));
    this.v += (target - this.v) * (target > this.v ? 0.6 : 0.2);
    return this.v;
  }
}

/** raw: switch off all browser voice processing (used by the voice test, where nothing plays while recording). */
export async function createVoice(preset: VoicePreset, opts: { raw?: boolean } = {}): Promise<VoiceHandle> {
  const mic = await navigator.mediaDevices.getUserMedia(opts.raw ? {
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    video: false,
  } : {
    // Windows/Chrome noise suppression sometimes treats a pitch-shifted-sounding or soft voice as noise and
    // mutes it mid-word. It can be switched off in the call screen.
    audio: { echoCancellation: true, noiseSuppression: loadNoiseFilter(), autoGainControl: true },
    video: false,
  });
  const ctx = new AudioContext();
  const src = ctx.createMediaStreamSource(mic);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  src.connect(analyser); // lip-sync reads the raw mic level (more reliable than the shifted one)
  const samples = new Float32Array(analyser.fftSize);
  const meter = new MouthFromVoice();
  const mouth = () => {
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
    return meter.update(Math.sqrt(sum / samples.length));
  };

  let node: AudioWorkletNode | null = null;
  try {
    await ctx.audioWorklet.addModule(`${import.meta.env.BASE_URL}voice/pitch-shifter.js`);
    node = new AudioWorkletNode(ctx, 'pitch-shifter', { outputChannelCount: [1] });
  } catch (e) {
    console.warn('[voice] disguise unavailable, sending plain mic', e);
  }

  const stop = () => { mic.getTracks().forEach(t => t.stop()); ctx.close().catch(() => {}); };

  if (!node) {
    return { stream: mic, disguised: false, setPreset: () => {}, mouth, stop };
  }
  const comp = ctx.createDynamicsCompressor(); // evens out loud/quiet after shifting
  // Gentle settings: the defaults squash hard and "pump", which sounds like the voice dropping out.
  comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.12;
  const dest = ctx.createMediaStreamDestination();
  src.connect(node).connect(comp).connect(dest);
  const setPreset = (p: VoicePreset) => node!.port.postMessage(VOICE_PRESETS[p]);
  setPreset(preset);
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
  ctx.onstatechange = () => { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); };

  return {
    stream: dest.stream, disguised: true, setPreset, mouth,
    stop: () => { dest.stream.getTracks().forEach(t => t.stop()); stop(); },
  };
}

export interface VoiceTest {
  /** Stop recording now and play it back. Resolves when playback has finished. */
  finish(): Promise<void>;
  /** Give up without playing anything. */
  cancel(): void;
}

export const MAX_TEST_SECONDS = 15;

/**
 * Voice test: records your disguised voice until you tap stop (or 15 s), then plays it back.
 * Recording uses the raw mic (no browser echo cancelling / noise filter / auto volume), because those
 * are the usual reason a voice cuts out mid-word, and nothing is playing during recording anyway.
 * onLevel gets 0..1 a few times a second so the screen can show a live level bar.
 */
export async function startVoiceTest(
  preset: VoicePreset,
  onLevel: (level: number, seconds: number) => void,
  onAutoStop: () => void,
): Promise<VoiceTest> {
  const v = await createVoice(preset, { raw: true });
  const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
  await wait(400); // let the mic and audio thread settle
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(m => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(v.stream, mime ? { mimeType: mime, audioBitsPerSecond: 96000 } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>(r => (rec.onstop = () => r()));
  rec.start(250);
  const t0 = performance.now();
  const meter = setInterval(() => {
    const secs = (performance.now() - t0) / 1000;
    onLevel(v.mouth(), secs);
    if (secs >= MAX_TEST_SECONDS) onAutoStop();
  }, 80);
  let done = false;
  const end = () => { if (done) return false; done = true; clearInterval(meter); return true; };

  return {
    cancel() { if (end()) { try { rec.stop(); } catch { /* already stopped */ } v.stop(); } },
    async finish() {
      if (!end()) return;
      await wait(250); // keep the tail of the last word
      rec.stop();
      await stopped;
      v.stop();
      const url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
      try {
        const audio = new Audio(url);
        await new Promise<void>((resolve, reject) => {
          audio.onended = () => resolve();
          audio.onerror = () => reject(new Error('playback failed'));
          audio.play().catch(reject);
        });
      } finally { URL.revokeObjectURL(url); }
    },
  };
}
