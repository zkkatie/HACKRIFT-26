// P4: join a call as your pet (client) or as the listener (counsellor / friend view).
import { useEffect, useRef, useState } from 'react';
import type { ExpressionFrame } from '../contracts';
import { NEUTRAL_FRAME } from '../contracts';
import { PetView as Pet } from '../pet3d/PetView'; // 2D or 3D, same props
import { startPetCall, type CallState } from './petCall';
import {
  createVoice, loadVoicePreset, saveVoicePreset, testVoice, VOICE_PRESETS, type VoiceHandle, type VoicePreset,
} from '../voice/voiceDisguise';

interface Props {
  myFrame: ExpressionFrame;
  subscribe: (l: (f: ExpressionFrame) => void) => () => void;
}

const SEND_EVERY_MS = 33; // ~30 fps
const inCallNow = (s: CallState) => s === 'p2p' || s === 'relay';

export function CallRoom({ myFrame, subscribe }: Props) {
  const [room, setRoom] = useState('demo');
  const [role, setRole] = useState<'pet' | 'listener'>('pet');
  const [state, setState] = useState<CallState>('idle');
  const [detail, setDetail] = useState<string>();
  const [remote, setRemote] = useState<ExpressionFrame>(NEUTRAL_FRAME);
  const [muted, setMuted] = useState(false);
  const call = useRef<ReturnType<typeof startPetCall> | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  // Voice disguise + lip-sync (P1 add-on). The mic is changed on this device before it is sent.
  const [preset, setPreset] = useState<VoicePreset>(loadVoicePreset);
  const [testing, setTesting] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const voice = useRef<VoiceHandle | null>(null);

  const choosePreset = (p: VoicePreset) => { setPreset(p); saveVoicePreset(p); voice.current?.setPreset(p); };

  const join = () => {
    call.current = startPetCall({
      room, sendAudio: true,
      getMic: async () => {
        const v = await createVoice(preset);
        voice.current = v;
        if (!v.disguised && preset !== 'off') setVoiceNote('Voice disguise not supported in this browser, sending your real voice.');
        return v.stream;
      },
      onState: (s, d) => { setState(s); setDetail(d); },
      onMessage: m => { if (m.type === 'frame') setRemote(m.frame); if (m.type === 'bye') setRemote(NEUTRAL_FRAME); },
      onRemoteAudio: s => { if (audio.current) audio.current.srcObject = s; },
    });
  };

  // Pet role streams expressions (never video). The beak also follows your voice (lip-sync),
  // so it clearly talks even when the camera misses your mouth.
  useEffect(() => {
    if (role !== 'pet' || !['p2p', 'relay'].includes(state)) return;
    let last = 0;
    return subscribe(f => {
      if (f.t - last < SEND_EVERY_MS) return;
      last = f.t;
      const talk = muted ? 0 : voice.current?.mouth() ?? 0;
      call.current?.send({ type: 'frame', frame: { ...f, mouthOpen: Math.max(f.mouthOpen, talk) } });
    });
  }, [role, state, subscribe, muted]);

  const stopVoice = () => { voice.current?.stop(); voice.current = null; };
  useEffect(() => { if (state === 'ended' || state === 'error') stopVoice(); }, [state]);
  useEffect(() => () => { call.current?.hangUp(); stopVoice(); }, []);

  const runTest = async () => {
    setTesting(true);
    try { await testVoice(preset); } catch { setVoiceNote('Could not use the microphone.'); }
    setTesting(false);
  };
  // Show my own pet talking too.
  const myTalk = inCallNow(state) && !muted ? voice.current?.mouth() ?? 0 : 0;
  const shownMine = myTalk > myFrame.mouthOpen ? { ...myFrame, mouthOpen: myTalk } : myFrame;

  const inCall = !['idle', 'ended', 'error'].includes(state);

  return (
    <div className="card">
      <h2>Call as your pet</h2>
      {!inCall ? (
        <div className="row">
          <input value={room} onChange={e => setRoom(e.target.value)} placeholder="room code" />
          <select value={role} onChange={e => setRole(e.target.value as 'pet' | 'listener')}>
            <option value="pet">Join as my pet</option>
            <option value="listener">Join as listener (counsellor / friend)</option>
          </select>
          <button className="primary" onClick={join}>Join</button>
        </div>
      ) : (
        <div className="row">
          <span className={`pill ${state}`}>{state}</span>{detail && <span className="muted small">{detail}</span>}
          <button onClick={() => { setMuted(!muted); call.current?.setMuted(!muted); }}>{muted ? 'Unmute' : 'Mute'}</button>
          <button className="danger" onClick={() => call.current?.hangUp()}>Leave</button>
        </div>
      )}
      <div className="row voice-row">
        <span className="muted small">Your voice on the call:</span>
        <select value={preset} onChange={e => choosePreset(e.target.value as VoicePreset)}>
          {(Object.keys(VOICE_PRESETS) as VoicePreset[]).map(p => <option key={p} value={p}>{VOICE_PRESETS[p].label}</option>)}
        </select>
        {!inCall && <button onClick={runTest} disabled={testing}>{testing ? 'Speak now... (3 s)' : 'Test my voice'}</button>}
        <span className="muted small">Changed on this device, before it's sent.</span>
      </div>
      {voiceNote && <p className="muted small">{voiceNote}</p>}
      {state === 'error' && <p className="error">{detail}</p>}
      <div className="call-stage">
        {role === 'pet' && <div><Pet frame={shownMine} size={160} /><p className="muted small">You (what they see)</p></div>}
        <div><Pet frame={remote} size={260} color="#c8b6ff" /><p className="muted small">{role === 'pet' ? 'Other side' : 'Their pet'}</p></div>
      </div>
      <audio ref={audio} autoPlay />
    </div>
  );
}
