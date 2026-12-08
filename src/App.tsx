// P2 owns layout/screens. Each screen is owned by the workstream noted beside it.
import { useMemo, useState } from 'react';
import type { CheckInEntry } from './contracts';
import { useExpressionStream } from './face/useExpressionStream'; // P1
import { FaceDebug } from './face/FaceDebug';                      // P1 (?debug or press d)
import { LIGHTING_HINT } from './face/lighting';                   // P1
import { CharacterEditor } from './pet3d/CharacterEditor';
import { SmileSoundToggle, useSmileChime } from './pet3d/smileChime';          // P1 add-on: custom characters
import { PetView as Pet, PetStyleToggle } from './pet3d/PetView';  // P2 2D pet or 3D duck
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
  useSmileChime(face.frame); // P1: soft chime when you start smiling
  const [consented, setConsented] = useState(() => load('consent', false));
  const [screen, setScreen] = useState<Screen>('home');
  const [crisis, setCrisis] = useState(false);
  const [entries, setEntries] = useState<CheckInEntry[]>(() => load('entries', []));
  const trend = useMemo(() => computeTrend(entries), [entries]);

  const setAndSave = (e: CheckInEntry[]) => { setEntries(e); save('entries', e); };

  if (!consented) return <main><Consent onAccept={() => { save('consent', true); setConsented(true); }} /></main>;

  const nav: [Screen, string][] = [['home', 'Pet'], ['checkin', 'Check-in'], ['timeline', 'Timeline'], ['call', 'Call'], ['character', 'Character'], ['reach', 'Reach out'], ['privacy', 'Privacy']];

  return (
    <main>
      <header>
        <h1>Mirrorpet</h1>
        <nav>{nav.map(([id, label]) => <button key={id} className={screen === id ? 'on' : ''} onClick={() => setScreen(id)}>{label}</button>)}</nav>
      </header>

      {/* Hidden video element feeds the tracker. Never displayed, never sent. */}
      <video ref={face.videoRef} style={{ display: 'none' }} playsInline muted />

      <section className="cam-bar">
        <span className={`pill ${face.status}`}>camera: {face.status}</span>
        {face.status === 'idle' && <button onClick={face.start}>Start camera</button>}
        {face.status === 'idle' && <button onClick={face.startMock}>Use mock face</button>}
        {(face.status === 'live' || face.status === 'mock' || face.status === 'replay') && <button onClick={face.stop}>Stop</button>}
        {face.status === 'replay' && <span className="muted small">Playing a recorded clip</span>}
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
          <Pet frame={face.frame} />
          <TrendCard trend={trend} />
          {trend.status === 'lower' || trend.status === 'much-lower'
            ? <button className="primary" onClick={() => setScreen('reach')}>Maybe talk to someone?</button>
            : <button className="primary" onClick={() => setScreen('checkin')}>Do today's check-in</button>}
        </div>
      )}
      {screen === 'checkin' && (
        <div className="home">
          <Pet frame={face.frame} size={180} />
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
      {screen === 'call' && <CallRoom myFrame={face.frame} subscribe={face.subscribe} />}
      {screen === 'reach' && <ReachOut crisis={crisis} onCallAsPet={() => setScreen('call')} />}
      {screen === 'character' && <CharacterEditor frame={face.frame} onDone={() => setScreen('home')} />}
      {screen === 'privacy' && <PrivacySettings onDeleted={() => { setEntries([]); setConsented(false); }} />}
    </main>
  );
}
