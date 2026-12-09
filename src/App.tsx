// P2 owns layout/screens. Each screen is owned by the workstream noted beside it.
import { useMemo, useState } from 'react';
import type { CheckInEntry, SafetyLevel, SafetyResult } from './contracts';
import { useExpressionStream } from './face/useExpressionStream'; // P1
import { FaceDebug } from './face/FaceDebug';                      // P1 (?debug or press d)
import { TrackedCues } from './face/CuePanel';
import { demoClip } from './face/demoClip';
import { LIGHTING_HINT } from './face/lighting';                   // P1
import { CharacterEditor } from './pet3d/CharacterEditor';
import { SmileSoundToggle, useSmileChime } from './pet3d/smileChime';          // P1 add-on: custom characters
import { TrackedPet, PetStyleToggle, clearAvatarCache } from './pet3d/PetView';
import { CheckIn } from './checkin/CheckIn';                        // P3
import { Timeline, TrendCard } from './checkin/Timeline';           // P3
import { computeTrend } from './checkin/baseline';                  // P3
import { mockHistory } from './checkin/mockHistory';                // P3
import { CallRoom } from './call/CallRoom';                         // P4
import { ReachOut } from './safety/ReachOut';                       // P5
import { Consent, PrivacySettings } from './safety/Consent';        // P5
import { giveConsent, hasConsent } from './safety/consentRecord';   // P5
import { routeLevel } from './safety/routing';                      // P5
import { load, save } from './storage';
import { Shell } from './ui/Shell';                                // P2: new responsive UI

// ?classic keeps the original layout reachable while the new UI settles in.
const CLASSIC = typeof location !== 'undefined' && new URLSearchParams(location.search).has('classic');

type Screen = 'home' | 'checkin' | 'timeline' | 'call' | 'reach' | 'privacy' | 'character';

export function App() {
  const [consented, setConsented] = useState(hasConsent);
  if (!consented) {
    const consent = <Consent onAccept={() => { giveConsent(); setConsented(true); }} />;
    return CLASSIC ? <main>{consent}</main> : <div className="ui"><main className="ui-main">{consent}</main></div>;
  }
  return CLASSIC ? <Mirrorpet onDeleted={() => setConsented(false)} /> : <Shell onDeleted={() => setConsented(false)} />;
}

function Mirrorpet({ onDeleted }: { onDeleted: () => void }) {
  const face = useExpressionStream();
  useSmileChime(face.frames);
  const [screen, setScreen] = useState<Screen>('home');
  const [entries, setEntries] = useState<CheckInEntry[]>(() => load('entries', []));
  const [safetyFlag, setSafetyFlag] = useState<SafetyLevel>('ok');
  const trend = useMemo(() => computeTrend(entries), [entries]);
  const level = routeLevel(safetyFlag, trend.status);
  const suggestTalking = level !== 'ok' || trend.status === 'lower';
  const offlineDemo = demoClip;
  const showingDemo = offlineDemo !== null && face.playing === offlineDemo.id;
  const navigate = (next: Screen) => {
    if (showingDemo && next !== 'home') face.stop();
    setScreen(next);
  };

  const setAndSave = (e: CheckInEntry[]) => { setEntries(e); save('entries', e); };

  const finishCheckIn = (e: CheckInEntry, safety: SafetyResult) => {
    setAndSave([...entries.filter(x => x.date !== e.date), e]);
    setSafetyFlag(safety.level);
    navigate(safety.level === 'crisis' ? 'reach' : 'home');
  };
  const helpNow = () => { setSafetyFlag('crisis'); navigate('reach'); };
  const afterDelete = () => { face.stop(); clearAvatarCache(); onDeleted(); };

  const nav: [Screen, string][] = [['home', 'Pet'], ['checkin', 'Check-in'], ['timeline', 'Timeline'], ['call', 'Call'], ['character', 'Character'], ['reach', 'Reach out'], ['privacy', 'Privacy']];

  return (
    <main>
      <header>
        <h1>Mirrorpet</h1>
        <nav>{nav.map(([id, label]) => (
          <button key={id} className={screen === id ? 'on' : ''} aria-current={screen === id ? 'page' : undefined}
            // On phones the nav scrolls sideways: keep the current tab in view.
            ref={el => { if (el && screen === id) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }}
            onClick={() => navigate(id)}>{label}</button>
        ))}</nav>
        <button className="help-now" onClick={helpNow}>Help now</button>
      </header>

      {/* Hidden video element feeds the tracker. Never displayed, never sent. */}
      <video ref={face.videoRef} style={{ display: 'none' }} playsInline muted />

      <section className="cam-bar">
        <span className={`pill ${face.status}`}>camera: {face.status}</span>
        {(face.status === 'idle' || face.status === 'error') && <button onClick={face.start}>{face.status === 'error' ? 'Restart camera' : 'Start camera'}</button>}
        {(face.status === 'idle' || face.status === 'error') && <button onClick={() => { face.stop(); face.startMock(); }}>Use mock face</button>}
        {face.status !== 'idle' && <button onClick={face.stop}>Stop</button>}
        {face.status === 'replay' && <span className="muted small" role="status">{showingDemo ? 'Recorded demo · sample expressions' : 'Playing a recorded clip'}</span>}
        {face.recording && <span className="rec-dot">REC</span>}
        {LIGHTING_HINT[face.lighting] && <span className="light-hint">{LIGHTING_HINT[face.lighting]}</span>}
        {face.error && <span className="muted small">({face.error}{face.status === 'mock' ? ', using mock' : ''})</span>}
        {face.calibrating && <span className="muted small">Look at the screen normally for a sec...</span>}
        <PetStyleToggle />
        <SmileSoundToggle />
      </section>
      <FaceDebug face={face} />

      {screen === 'home' && (
        <div className="home">
          <TrackedPet source={face.frames} />
          {offlineDemo && !showingDemo && <button onClick={() => face.playClip(offlineDemo)} disabled={face.recording}>Play offline demo</button>}
          {showingDemo && <TrackedCues source={face.frames} title="Demo cues" />}
          <TrendCard trend={trend} />
          {suggestTalking
            ? <button className="primary" onClick={() => navigate('reach')}>Maybe talk to someone?</button>
            : <button className="primary" onClick={() => navigate('checkin')}>Do today's check-in</button>}
        </div>
      )}
      {screen === 'checkin' && (
        <div className="home">
          <TrackedPet source={face.frames} size={180} />
          <CheckIn subscribe={face.subscribe} onDone={finishCheckIn} />
        </div>
      )}
      {screen === 'timeline' && (
        <>
          <TrendCard trend={trend} />
          <Timeline entries={entries} />
          <button onClick={() => setAndSave(mockHistory())}>Load demo 2-week history</button>
        </>
      )}
      {screen === 'call' && <CallRoom source={face.frames} cameraStatus={face.status} />}
      {screen === 'reach' && <ReachOut level={level} onCallAsPet={() => navigate('call')} onSafe={() => setSafetyFlag('ok')} />}
      {screen === 'character' && <CharacterEditor source={face.frames} onDone={() => navigate('home')} />}
      {screen === 'privacy' && <PrivacySettings onDeleted={afterDelete} />}
    </main>
  );
}
