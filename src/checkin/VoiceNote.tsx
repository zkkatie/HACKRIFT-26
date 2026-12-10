// "Say it instead": record a voice note and turn it into text with Whisper, on this device.
// The text lands in the note box, so the person can read and fix it before saving, and the crisis
// filter checks it exactly like typed text.
import { useEffect, useRef, useState } from 'react';
import { cleanTranscript, loadSpeechModel, MAX_NOTE_SECONDS, recordNote, transcribe, type NoteRecording } from '../voice/speechToText';
import { voiceNoteHelp, type VoiceNoteFailure } from './voiceNoteHelp';

type Phase = { k: 'idle' } | { k: 'loading'; pct: number } | { k: 'recording'; secs: number; level: number }
  | { k: 'writing' } | { k: 'error'; msg: string };

export function VoiceNote({ onText }: { onText: (text: string) => void }) {
  const [phase, setPhase] = useState<Phase>({ k: 'idle' });
  const rec = useRef<NoteRecording | null>(null);
  useEffect(() => () => rec.current?.cancel(), []);

  const finish = async () => {
    const r = rec.current;
    if (!r) return;
    rec.current = null;
    setPhase({ k: 'writing' });
    try {
      const text = cleanTranscript(await transcribe(await r.stop()));
      if (text) onText(text);
      setPhase(text ? { k: 'idle' } : { k: 'error', msg: "Didn't catch any words. Try again a bit closer to the mic." });
    } catch {
      setPhase({ k: 'error', msg: "Couldn't turn that into text. You can type instead." });
    }
  };

  const start = async () => {
    if (rec.current) { finish(); return; }
    let stage: VoiceNoteFailure = 'model';
    try {
      setPhase({ k: 'loading', pct: 0 });
      // Load the model first so the recording isn't waiting on a download.
      await loadSpeechModel(pct => setPhase({ k: 'loading', pct }));
      stage = 'mic';
      rec.current = await recordNote(
        (level, secs) => setPhase({ k: 'recording', secs, level }),
        () => { finish(); },
      );
      setPhase({ k: 'recording', secs: 0, level: 0 });
    } catch (e) {
      rec.current = null;
      console.warn(`[voice note] ${stage} failed`, e);
      const secure = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
      setPhase({ k: 'error', msg: voiceNoteHelp(stage, e, secure) });
    }
  };

  const label = phase.k === 'loading' ? `Getting the speech model ready... ${Math.round(phase.pct)}%`
    : phase.k === 'recording' ? `Listening ${Math.floor(phase.secs)}s, tap to finish`
    : phase.k === 'writing' ? 'Writing it down...'
    : '🎤 Say it instead';

  return (
    <div className="voice-note">
      <button onClick={start} disabled={phase.k === 'loading' || phase.k === 'writing'} aria-live="polite"
        className={phase.k === 'recording' ? 'recording' : ''}>{label}</button>
      {phase.k === 'recording' && <span className="voice-level"><span style={{ width: `${Math.round(phase.level * 100)}%` }} /></span>}
      {phase.k === 'error' && <span className="muted small" role="status">{phase.msg}</span>}
      <p className="muted small">
        Speech-to-text AI (Whisper) runs on this device. Your recording is turned into text here, then deleted.
        Max {MAX_NOTE_SECONDS} s.
      </p>
    </div>
  );
}
