// P4: join a call as your pet (client) or as the listener (counsellor / friend view).
import { useEffect, useRef, useState } from 'react';
import type { ExpressionFrame } from '../contracts';
import { NEUTRAL_FRAME } from '../contracts';
import { PetView as Pet } from '../pet3d/PetView'; // 2D or 3D, same props
import { startPetCall, type CallState } from './petCall';

interface Props {
  myFrame: ExpressionFrame;
  subscribe: (l: (f: ExpressionFrame) => void) => () => void;
}

const SEND_EVERY_MS = 33; // ~30 fps

export function CallRoom({ myFrame, subscribe }: Props) {
  const [room, setRoom] = useState('demo');
  const [role, setRole] = useState<'pet' | 'listener'>('pet');
  const [state, setState] = useState<CallState>('idle');
  const [detail, setDetail] = useState<string>();
  const [remote, setRemote] = useState<ExpressionFrame>(NEUTRAL_FRAME);
  const [muted, setMuted] = useState(false);
  const call = useRef<ReturnType<typeof startPetCall> | null>(null);
  const audio = useRef<HTMLAudioElement>(null);

  const join = () => {
    call.current = startPetCall({
      room, sendAudio: true,
      onState: (s, d) => { setState(s); setDetail(d); },
      onMessage: m => { if (m.type === 'frame') setRemote(m.frame); if (m.type === 'bye') setRemote(NEUTRAL_FRAME); },
      onRemoteAudio: s => { if (audio.current) audio.current.srcObject = s; },
    });
  };

  // Pet role streams expressions (never video).
  useEffect(() => {
    if (role !== 'pet' || !['p2p', 'relay'].includes(state)) return;
    let last = 0;
    return subscribe(f => {
      if (f.t - last < SEND_EVERY_MS) return;
      last = f.t;
      call.current?.send({ type: 'frame', frame: f });
    });
  }, [role, state, subscribe]);

  useEffect(() => () => call.current?.hangUp(), []);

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
      {state === 'error' && <p className="error">{detail}</p>}
      <div className="call-stage">
        {role === 'pet' && <div><Pet frame={myFrame} size={160} /><p className="muted small">You (what they see)</p></div>}
        <div><Pet frame={remote} size={260} color="#c8b6ff" /><p className="muted small">{role === 'pet' ? 'Other side' : 'Their pet'}</p></div>
      </div>
      <audio ref={audio} autoPlay />
    </div>
  );
}
