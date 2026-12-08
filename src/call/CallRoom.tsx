// P4: join a call as your pet (client) or as the listener (counsellor / friend view).
import { useEffect, useRef, useState } from 'react';
import type { ExpressionFrame } from '../contracts';
import { NEUTRAL_FRAME } from '../contracts';
import { PetView as Pet, useMyLook } from '../pet3d/PetView'; // 2D, duck or custom character
import { sanitizeLook, type PetLook } from '../pet3d/avatarConfig';
import { startPetCall, type CallState } from './petCall';
import { CuePanel } from '../face/CuePanel';
import {
  createVoice, loadNoiseFilter, loadVoicePreset, saveNoiseFilter, saveVoicePreset, startVoiceTest, MAX_TEST_SECONDS, VOICE_PRESETS, type VoiceHandle, type VoicePreset,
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
  // What the other side's pet looks like (they send it when the call connects). Default: purple duck.
  const [remoteLook, setRemoteLook] = useState<PetLook | null | undefined>(undefined);
  const myLook = useMyLook();
  const [muted, setMuted] = useState(false);
  const call = useRef<ReturnType<typeof startPetCall> | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  // Voice disguise + lip-sync (P1 add-on). The mic is changed on this device before it is sent.
  const [preset, setPreset] = useState<VoicePreset>(loadVoicePreset);
  const [testing, setTesting] = useState('');
  const [noiseFilter, setNoiseFilter] = useState(loadNoiseFilter);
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
      onMessage: m => {
        if (m.type === 'frame') setRemote(m.frame);
        if (m.type === 'look') setRemoteLook(sanitizeLook(m.look) ?? undefined);
        if (m.type === 'bye') { setRemote(NEUTRAL_FRAME); setRemoteLook(undefined); }
      },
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

  // Tell the other side what my pet looks like (on connect, and again if I change it mid-call).
  useEffect(() => {
    if (role !== 'pet' || !['p2p', 'relay'].includes(state)) return;
    const send = () => call.current?.send({ type: 'look', look: myLook ?? { kind: 'duck' } });
    send();
    const id = setInterval(send, 3000); // cheap resend in case the first one was dropped
    return () => clearInterval(id);
  }, [role, state, JSON.stringify(myLook)]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopVoice = () => { voice.current?.stop(); voice.current = null; };
  useEffect(() => { if (state === 'ended' || state === 'error') stopVoice(); }, [state]);
  useEffect(() => () => { call.current?.hangUp(); stopVoice(); }, []);

  // Voice test: tap to record, tap again to hear it back.
  const testRef = useRef<import('../voice/voiceDisguise').VoiceTest | null>(null);
  const [level, setLevel] = useState(0);
  const finishTest = async () => {
    const t = testRef.current;
    if (!t) return;
    testRef.current = null;
    setTesting('Playing it back...');
    try { await t.finish(); } catch { setVoiceNote('Could not play the recording back.'); }
    setTesting(''); setLevel(0);
  };
  const runTest = async () => {
    if (testRef.current) { finishTest(); return; }
    setVoiceNote('');
    setTesting('Getting the mic ready...');
    try {
      testRef.current = await startVoiceTest(preset, (lv, secs) => {
        setLevel(lv);
        setTesting(`Recording ${Math.floor(secs)}s, tap to hear it`);
      }, () => { finishTest(); });
    } catch { setVoiceNote('Could not use the microphone.'); setTesting(''); }
  };
  useEffect(() => () => testRef.current?.cancel(), []);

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
        {!inCall && (
          <button onClick={runTest} disabled={testing === 'Playing it back...' || testing === 'Getting the mic ready...'}>
            {testing || 'Test my voice'}
          </button>
        )}
        {testRef.current && (
          <span className="voice-level" title={`Max ${MAX_TEST_SECONDS} s`}><span style={{ width: `${Math.round(level * 100)}%` }} /></span>
        )}
        <label className="muted small" title="Turn off if your voice cuts out mid-sentence">
          <input type="checkbox" checked={noiseFilter} disabled={inCall}
            onChange={e => { saveNoiseFilter(e.target.checked); setNoiseFilter(e.target.checked); }} /> Noise filter
        </label>
        <span className="muted small">Changed on this device, before it's sent.</span>
      </div>
      {voiceNote && <p className="muted small">{voiceNote}</p>}
      {state === 'error' && <p className="error">{detail}</p>}
      <div className="call-stage">
        {role === 'pet' && <div><Pet frame={shownMine} size={160} /><p className="muted small">You (what they see)</p></div>}
        <div>
          <Pet frame={remote} size={260} color="#c8b6ff" look={remoteLook ?? { kind: 'duck' }} />
          <p className="muted small">{role === 'pet' ? 'Other side' : remoteLook?.kind === 'avatar' ? remoteLook.avatar.name : 'Their pet'}</p>
        </div>
      </div>
      {/* Cues: the listener sees the other person's cues; the pet side sees exactly what is shared about them. */}
      {inCall && role !== 'pet' && <CuePanel frame={remote} title="Their cues" resetKey={state} />}
      {inCall && role === 'pet' && <CuePanel frame={myFrame} title="What they can see about you" resetKey={state} />}
      <audio ref={audio} autoPlay />
    </div>
  );
}
