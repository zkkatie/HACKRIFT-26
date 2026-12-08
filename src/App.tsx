// P2 owns layout/screens. Each screen is owned by the workstream noted beside it.
import { useMemo, useState } from 'react';
import type { CheckInEntry } from './contracts';
import { useExpressionStream } from './face/useExpressionStream'; // P1
import { FaceDebug } from './face/FaceDebug';                      // P1 (?debug or press d)
import { TrackedCues } from './face/CuePanel';
import { demoClip } from './face/demoClip';
import { LIGHTING_HINT } from './face/lighting';                   // P1
import { CharacterEditor } from './pet3d/CharacterEditor';
import { SmileSoundToggle, useSmileChime } from './pet3d/smileChime';          // P1 add-on: custom characters
import { TrackedPet, PetStyleToggle } from './pet3d/PetView';
import { CheckIn } from './checkin/CheckIn';                        // P3
import { Timeline, TrendCard } from './checkin/Timeline';           // P3
import { computeTrend } from './checkin/baseline';                  // P3
import { mockHistory } from './checkin/mockHistory';                // P3
import { CallRoom } from './call/CallRoom';                         // P4
import { ReachOut } from './safety/ReachOut';                       // P5
import { Consent, PrivacySettings } from './safety/Consent';        // P5
import { load, save } from './storage';

type Screen = 'home' | 'checkin' | 'timeline' | 'call' | 'reach' | 'privacy' | 'character';

export function App() {
  const face = useExpressionStream();
  useSmileChime(face.frames);
  const [consented, setConsented] = useState(() => load('consent', false));
  const [screen, setScreen] = useState<Screen>('home');
  const [crisis, setCrisis] = useState(false);
  const [entries, setEntries] = useState<CheckInEntry[]>(() => load('entries', []));
  const trend = useMemo(() => computeTrend(entries), [entries]);
  const offlineDemo = demoClip;
  const showingDemo = offlineDemo !== null && face.playing === offlineDemo.id;
  const navigate = (next: Screen) => {
    if (showingDemo && next !== 'home') face.stop();
    setScreen(next);
  };

  const setAndSave = (e: CheckInEntry[]) => { setEntries(e); save('entries', e); };

  if (!consented) return <main><Consent onAccept={() => { save('consent', true); setConsented(true); }} /></main>;

  const nav: [Screen, string][] = [['home', 'Pet'], ['checkin', 'Check-in'], ['timeline', 'Timeline'], ['call', 'Call'], ['character', 'Character'], ['reach', 'Reach out'], ['privacy', 'Privacy']];

  return (
    <main>
      <header>
        <h1>Mirrorpet</h1>
        <nav>{nav.map(([id, label]) => <button key={id} className={screen === id ? 'on' : ''} onClick={() => navigate(id)}>{label}</button>)}</nav>
      </header>

      {/* Hidden video element feeds the tracker. Never displayed, never sent. */}
      <video ref={face.videoRef} style={{ display: 'none' }} playsInline muted />

      <section className="cam-bar">
        <span className={`pill ${face.status}`}>camera: {face.status}</span>
        {face.status === 'idle' && <button onClick={face.start}>Start camera</button>}
        {face.status === 'idle' && <button onClick={face.startMock}>Use mock face</button>}
        {(face.status === 'loading' || face.status === 'live' || face.status === 'mock' || face.status === 'replay') && <button onClick={face.stop}>Stop</button>}
        {face.status === 'replay' && <span className="muted small" role="status">{showingDemo ? 'Recorded demo · sample expressions' : 'Playing a recorded clip'}</span>}
        {face.recording && <span className="rec-dot">REC</span>}
        {LIGHTING_HINT[face.lighting] && <span className="light-hint">{LIGHTING_HINT[face.lighting]}</span>}
        {face.error && <span className="muted small">({face.error}, using mock)</span>}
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
          {trend.status === 'lower' || trend.status === 'much-lower'
            ? <button className="primary" onClick={() => navigate('reach')}>Maybe talk to someone?</button>
            : <button className="primary" onClick={() => navigate('checkin')}>Do today's check-in</button>}
        </div>
      )}
      {screen === 'checkin' && (
        <div className="home">
          <TrackedPet source={face.frames} size={180} />
          <CheckIn
            subscribe={face.subscribe}
            onCrisis={() => { setCrisis(true); setScreen('reach'); }}
            onDone={e => { setAndSave([...entries.filter(x => x.date !== e.date), e]); if (!crisis) setScreen('home'); }}
          />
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
      {screen === 'reach' && <ReachOut crisis={crisis} onCallAsPet={() => setScreen('call')} />}
      {screen === 'character' && <CharacterEditor source={face.frames} onDone={() => setScreen('home')} />}
      {screen === 'privacy' && <PrivacySettings onDeleted={() => { face.stop(); setEntries([]); setScreen('home'); setConsented(false); }} />}
    </main>
  );
}
