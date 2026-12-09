// P4: join a call as your pet (client) or as the listener (counsellor / friend view).
import { useEffect, useRef, useState } from 'react';
import { NEUTRAL_FRAME, type CheckInEntry } from '../contracts';
import { PetView as Pet, TrackedPet, useMyLook } from '../pet3d/PetView';
import type { PetLook } from '../pet3d/avatarConfig';
import { startPetCall, type CallState } from './petCall';
import { TrackedCues } from '../face/CuePanel';
import { createExpressionStore, useExpressionFrame, type ExpressionSource } from '../face/expressionStore';
import type { StreamStatus } from '../face/useExpressionStream';
import { micHelp } from './micHelp';
import { SecurityBadge } from './SecurityBadge';
import { ShareWeekPanel, WeekCard, useWeekShare } from '../share/ShareWeek';
import type { WeekSummary } from '../share/weekSummary';
import {
  createVoice, loadNoiseFilter, loadVoicePreset, saveNoiseFilter, saveVoicePreset, startVoiceTest, MAX_TEST_SECONDS, VOICE_PRESETS, type VoiceHandle, type VoicePreset,
} from '../voice/voiceDisguise';

interface Props {
  source: ExpressionSource;
  cameraStatus: StreamStatus;
  /** Room to start in (e.g. from a friend's call). Defaults to 'demo'. */
  initialRoom?: string;
  /** Join straight away, used when a friend call was accepted. */
  autoJoin?: boolean;
  /** Your check-ins, for "share my week" (P5). Leave out to hide sharing. */
  entries?: CheckInEntry[];
}

const NO_ENTRIES: CheckInEntry[] = [];

const SEND_EVERY_MS = 1000 / 30;
const inCallNow = (s: CallState) => s === 'p2p' || s === 'relay';
const cameraLabels: Record<StreamStatus, string> = {
  idle: 'Off', loading: 'Starting', live: 'On', mock: 'Mock face', replay: 'Recorded clip', error: 'Unavailable',
};

function OwnPet({ source, shared, connected }: { source: ExpressionSource; shared: ExpressionSource; connected: boolean }) {
  const sent = useExpressionFrame(shared, connected);
  const preview = useExpressionFrame(source, !sent.t);
  const displayedSource = sent.t ? shared : source;
  return <div><Pet frame={sent.t ? sent : preview} lastTracked={displayedSource.getLastTracked()} size={160} />
    <p className="muted small">{sent.t ? 'You (what they see)' : 'Your preview'}</p></div>;
}

export function CallRoom({ source, cameraStatus, initialRoom, autoJoin, entries }: Props) {
  const [room, setRoom] = useState(initialRoom ?? 'demo');
  const [role, setRole] = useState<'pet' | 'listener'>('pet');
  const [state, setState] = useState<CallState>('idle');
  const [detail, setDetail] = useState<string>();
  const [remote] = useState(createExpressionStore);
  const [shared] = useState(createExpressionStore);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [callMic, setCallMic] = useState('Waiting for audio setup');
  const lastRemoteTime = useRef(-1);
  // What the other side's pet looks like (they send it when the call connects). Default: purple duck.
  const [remoteLook, setRemoteLook] = useState<PetLook | null | undefined>(undefined);
  const myLook = useMyLook();
  // Share my week (P5): what I choose to share, and what the other side shared with me.
  const share = useWeekShare(entries ?? NO_ENTRIES);
  const [theirWeek, setTheirWeek] = useState<WeekSummary | null>(null);
  const [muted, setMuted] = useState(false);
  const call = useRef<ReturnType<typeof startPetCall> | null>(null);
  const [readSecurity] = useState(() => () => call.current?.security());
  const audio = useRef<HTMLAudioElement>(null);
  // Voice disguise + lip-sync (P1 add-on). The mic is changed on this device before it is sent.
  const [preset, setPreset] = useState<VoicePreset>(loadVoicePreset);
  const [testing, setTesting] = useState('');
  const [noiseFilter, setNoiseFilter] = useState(loadNoiseFilter);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const voice = useRef<VoiceHandle | null>(null);

  const choosePreset = (p: VoicePreset) => {
    if (p !== 'off' && voice.current?.disguised === false) {
      setVoiceNote('Voice disguise unavailable in this browser.');
      return;
    }
    setPreset(p); saveVoicePreset(p); voice.current?.setPreset(p);
  };

  // Venue wifi drops connections. If the call server link drops mid-call, rejoin by itself
  // (2 s, 4 s, 8 s...) instead of making the user notice and press Join again.
  const MAX_RETRIES = 5;
  const retries = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const joinRef = useRef<() => void>(() => {});
  const cancelRetry = () => { if (retryTimer.current) clearTimeout(retryTimer.current); retryTimer.current = null; };
  useEffect(() => cancelRetry, []);

  const join = () => {
    cancelRetry();
    if (call.current) return;
    testRef.current?.cancel();
    testRef.current = null;
    setTesting(''); setLevel(0); setVoiceNote(null); setMuted(false);
    setState('connecting');
    call.current = startPetCall({
      room, sendAudio: true,
      getMic: async signal => {
        try {
          const v = await createVoice(preset, { signal });
          if (signal.aborted) { v.stop(); throw signal.reason; }
          if (!v.disguised && preset !== 'off') {
            v.stop();
            setVoiceNote('Voice disguise unavailable. Rejoin with “My real voice” to send audio.');
            throw new Error('Voice disguise unavailable');
          }
          voice.current = v;
          setCallMic('Ready');
          return { stream: v.stream, stop: () => { v.stop(); if (voice.current === v) voice.current = null; } };
        } catch (error) {
          if (!signal.aborted) {
            setCallMic('Unavailable');
            // Say why, and how to fix it (blocked, busy, no mic, or not a secure page).
            if (!(error instanceof Error && error.message === 'Voice disguise unavailable')) setVoiceNote(micHelp(error));
          }
          throw error;
        }
      },
      onState: (s, d) => {
        if (s === 'waiting' || s === 'p2p' || s === 'relay') retries.current = 0;
        if (s === 'error' && d?.startsWith('Signalling disconnected') && retries.current < MAX_RETRIES) {
          retries.current += 1;
          const wait = 1000 * 2 ** retries.current;
          retryTimer.current = setTimeout(() => joinRef.current(), wait);
          d = `Connection dropped. Reconnecting in ${wait / 1000} s (try ${retries.current} of ${MAX_RETRIES})...`;
          s = 'connecting';
        }
        setState(s); setDetail(d);
        if (s === 'waiting' || s === 'ended' || s === 'error') {
          lastRemoteTime.current = -1;
          remote.publish(NEUTRAL_FRAME); setRemoteLook(undefined); setTheirWeek(null); shared.publish(NEUTRAL_FRAME);
          setCallMic('Waiting for audio setup'); setAudioPlaying(false);
          if (audio.current) audio.current.srcObject = null;
        }
        if (s === 'ended' || s === 'error' || retryTimer.current) call.current = null;
        if (s === 'ended') { cancelRetry(); retries.current = 0; share.setSharing(false); } // sharing is per call: ask again next time
      },
      onMessage: m => {
        if (m.type === 'frame' && m.frame.t > lastRemoteTime.current) {
          lastRemoteTime.current = m.frame.t;
          remote.publish(m.frame);
        }
        if (m.type === 'look') setRemoteLook(m.look);
        if (m.type === 'week') setTheirWeek(m.week);
        if (m.type === 'bye') { remote.publish(NEUTRAL_FRAME); setRemoteLook(undefined); setTheirWeek(null); share.setSharing(false); }
      },
      onRemoteAudio: s => { if (audio.current) audio.current.srcObject = s; },
    });
  };

  // Pet role streams expressions (never video). The beak also follows your voice (lip-sync),
  // so it clearly talks even when the camera misses your mouth.
  useEffect(() => {
    if (role !== 'pet' || !['p2p', 'relay'].includes(state)) return;
    let nextTime = 0;
    return source.subscribe(f => {
      // Keep the 30 fps budget without dropping alternate frames due to timestamp jitter.
      if (!f.t) {
        if (shared.getSnapshot().t) call.current?.send({ type: 'frame', frame: { ...NEUTRAL_FRAME, t: performance.now() } });
        shared.publish(NEUTRAL_FRAME);
        return;
      }
      if (f.t + 3 < nextTime) return;
      nextTime = Math.max(nextTime + SEND_EVERY_MS, f.t + SEND_EVERY_MS - 3);
      const talk = muted ? 0 : voice.current?.mouth() ?? 0;
      const frame = { ...f, mouthOpen: Math.max(f.mouthOpen, talk) };
      if (call.current?.send({ type: 'frame', frame })) shared.publish(frame);
    });
  }, [role, state, source, shared, muted]);

  // Tell the other side what my pet looks like (on connect, and again if I change it mid-call).
  useEffect(() => {
    if (role !== 'pet' || !['p2p', 'relay'].includes(state)) return;
    const send = () => call.current?.send({ type: 'look', look: myLook });
    send();
    const id = setInterval(send, 3000); // cheap resend in case the first one was dropped
    return () => clearInterval(id);
  }, [role, state, JSON.stringify(myLook)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Share my week: send the summary (or null once sharing stops), resent like the look because the data channel can drop messages.
  useEffect(() => {
    if (role !== 'pet' || !['p2p', 'relay'].includes(state)) return;
    const send = () => call.current?.send({ type: 'week', week: share.outgoing });
    send();
    const id = setInterval(send, 3000);
    return () => clearInterval(id);
  }, [role, state, share.outgoing]);

  joinRef.current = join;
  // Friend calls: join once on open. Runs after joinRef is set, so the first render's join is used.
  useEffect(() => { if (autoJoin) joinRef.current(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { call.current?.hangUp(); }, []);

  // Voice test: tap to record, tap again to hear it back.
  const testRef = useRef<import('../voice/voiceDisguise').VoiceTest | null>(null);
  const testRequest = useRef<AbortController | null>(null);
  const [level, setLevel] = useState(0);
  const peak = useRef(0);
  const [micCheck, setMicCheck] = useState('Untested');
  const finishTest = async () => {
    const t = testRef.current;
    if (!t) return;
    setTesting('Playing it back...');
    let result = peak.current > 0.03 ? 'Sound detected' : 'No sound detected';
    try { await t.finish(); } catch {
      setVoiceNote('Could not play the recording back.');
      result = 'Playback unavailable';
    }
    if (testRef.current !== t) return;
    testRef.current = null;
    setTesting(''); setLevel(0); setMicCheck(result);
  };
  const runTest = async () => {
    if (testRef.current) { finishTest(); return; }
    setVoiceNote('');
    setTesting('Getting the mic ready...');
    setMicCheck('Checking');
    peak.current = 0;
    const request = new AbortController();
    testRequest.current = request;
    try {
      const test = await startVoiceTest(preset, (lv, secs) => {
        peak.current = Math.max(peak.current, lv);
        setLevel(lv);
        setTesting(`Recording ${Math.floor(secs)}s, tap to hear it`);
      }, () => { finishTest(); }, request.signal);
      if (request.signal.aborted) test.cancel();
      else testRef.current = test;
    } catch (error) {
      if (!request.signal.aborted) { setVoiceNote(micHelp(error)); setTesting(''); setMicCheck('Unavailable'); }
    }
  };
  useEffect(() => () => { testRequest.current?.abort(); testRef.current?.cancel(); }, []);

  const inCall = !['idle', 'ended', 'error'].includes(state);
  const connected = inCallNow(state);
  const audioPath = audioPlaying
    ? (state === 'relay' ? 'Direct audio · expressions relayed' : 'Direct audio playing')
    : state === 'relay' ? 'Expression-only relay'
    : state === 'p2p' ? 'Direct connection · waiting for audio'
    : state === 'waiting' ? 'Waiting for someone to join'
    : state === 'connecting' ? 'Checking connection'
    : state === 'error' ? 'Connection unavailable' : 'Join to check';

  return (
    <div className="card">
      <h2>Call as your pet</h2>
      <section className="call-readiness" aria-label="Call readiness">
        <h3>Call readiness</h3>
        <dl>
          <div><dt>Camera</dt><dd>{cameraLabels[cameraStatus]}</dd></div>
          <div><dt>Microphone</dt><dd>{inCall ? (muted ? 'Muted' : callMic) : micCheck}</dd></div>
          <div><dt>Room audio</dt><dd role="status">{audioPath}</dd></div>
        </dl>
      </section>
      {!inCall ? (
        <div className="row">
          <input value={room} onChange={e => setRoom(e.target.value)} placeholder="room code" />
          <select value={role} onChange={e => setRole(e.target.value as 'pet' | 'listener')}>
            <option value="pet">Join as my pet</option>
            <option value="listener">Join as listener (counsellor / friend)</option>
          </select>
          <button className="primary" onClick={join} disabled={!!testing}>Join</button>
        </div>
      ) : (
        <div className="row">
          <span className={`pill ${state}`}>{state}</span>{detail && <span className="muted small">{detail}</span>}
          {(state === 'p2p' || state === 'relay') && <SecurityBadge read={readSecurity} state={state} />}
          <button onClick={() => { setMuted(!muted); call.current?.setMuted(!muted); }}>{muted ? 'Unmute' : 'Mute'}</button>
          <button className="danger" onClick={() => {
            cancelRetry(); retries.current = 0;
            if (call.current) call.current.hangUp(); else { setState('idle'); setDetail(undefined); }
          }}>Leave</button>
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
          <span className="voice-level" title={`Max ${MAX_TEST_SECONDS} s`} role="meter" aria-label="Microphone level"
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
            <span style={{ width: `${Math.round(level * 100)}%` }} />
          </span>
        )}
        <label className="muted small" title="Turn off if your voice cuts out mid-sentence">
          <input type="checkbox" checked={noiseFilter} disabled={inCall}
            onChange={e => { saveNoiseFilter(e.target.checked); setNoiseFilter(e.target.checked); }} /> Noise filter
        </label>
        <span className="muted small">Changed on this device, before it's sent.</span>
      </div>
      {voiceNote && <p className="muted small">{voiceNote}</p>}
      {role === 'pet' && entries && <ShareWeekPanel share={share} connected={connected} />}
      {state === 'error' && <p className="error">{detail}</p>}
      {state === 'connecting' && detail && <p className="muted small" role="status">{detail}</p>}
      <div className="call-stage">
        {role === 'pet' && <OwnPet source={source} shared={shared} connected={connected} />}
        <div>
          <TrackedPet source={remote} size={260} color="#c8b6ff" look={remoteLook === undefined ? { kind: 'duck' } : remoteLook} />
          <p className="muted small">{role === 'pet' ? 'Other side' : remoteLook?.kind === 'avatar' ? remoteLook.avatar.name : 'Their pet'}</p>
        </div>
      </div>
      {theirWeek && <WeekCard week={theirWeek} title="They shared their week" />}
      {/* Cues: the listener sees the other person's cues; the pet side sees exactly what is shared about them. */}
      {connected && role !== 'pet' && <TrackedCues source={remote} title="Their cues" />}
      {connected && role === 'pet' && <TrackedCues source={shared} title="What they can see about you" />}
      <audio ref={audio} autoPlay onPlaying={() => setAudioPlaying(true)} onPause={() => setAudioPlaying(false)}
        onWaiting={() => setAudioPlaying(false)} onEmptied={() => setAudioPlaying(false)} />
    </div>
  );
}
