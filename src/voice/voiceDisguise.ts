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
export const loadNoiseFilter = () => load<boolean>('voice-noise-filter', true);
export const saveNoiseFilter = (on: boolean) => save('voice-noise-filter', on);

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

export async function createVoice(preset: VoicePreset): Promise<VoiceHandle> {
  const mic = await navigator.mediaDevices.getUserMedia({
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

export type TestPhase = 'warming' | 'recording' | 'playing';

/**
 * Record the disguised voice for a few seconds, then play it back (no live monitoring, so no feedback).
 * Fixes for clips that cut out:
 *  - wait for the mic and audio thread to warm up before recording (the first ~0.5 s is often silent)
 *  - collect audio in small slices so the end of the clip isn't lost when recording stops
 *  - keep the mic open a moment after the countdown so the last word isn't clipped
 *  - only finish once playback has actually ended (the old version stopped tracking it early)
 */
export async function testVoice(
  preset: VoicePreset, seconds = 5,
  onPhase?: (p: TestPhase, secondsLeft?: number) => void,
): Promise<void> {
  onPhase?.('warming');
  const v = await createVoice(preset);
  const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
  let url = '';
  try {
    await wait(500);
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(v.stream, mime ? { mimeType: mime, audioBitsPerSecond: 96000 } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise<void>(r => (rec.onstop = () => r()));
    rec.start(250);
    for (let left = seconds; left > 0; left--) { onPhase?.('recording', left); await wait(1000); }
    await wait(300); // tail
    rec.stop();
    await done;
    v.stop();
    url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
    const audio = new Audio(url);
    onPhase?.('playing');
    await new Promise<void>((resolve, reject) => {
      audio.onended = () => resolve();
      audio.onerror = () => reject(new Error('playback failed'));
      audio.play().catch(reject);
    });
  } finally {
    v.stop();
    if (url) URL.revokeObjectURL(url);
  }
}
