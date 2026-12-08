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
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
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
  const dest = ctx.createMediaStreamDestination();
  src.connect(node).connect(comp).connect(dest);
  const setPreset = (p: VoicePreset) => node!.port.postMessage(VOICE_PRESETS[p]);
  setPreset(preset);
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});

  return {
    stream: dest.stream, disguised: true, setPreset, mouth,
    stop: () => { dest.stream.getTracks().forEach(t => t.stop()); stop(); },
  };
}

/** Record 3 s of the disguised voice and play it back, so people can hear themselves safely (no feedback). */
export async function testVoice(preset: VoicePreset, seconds = 3): Promise<void> {
  const v = await createVoice(preset);
  try {
    const rec = new MediaRecorder(v.stream);
    const chunks: Blob[] = [];
    rec.ondataavailable = e => chunks.push(e.data);
    const done = new Promise<void>(r => (rec.onstop = () => r()));
    rec.start();
    await new Promise(r => setTimeout(r, seconds * 1000));
    rec.stop();
    await done;
    const url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }));
    const audio = new Audio(url);
    await audio.play();
    audio.onended = () => URL.revokeObjectURL(url);
  } finally {
    v.stop();
  }
}
