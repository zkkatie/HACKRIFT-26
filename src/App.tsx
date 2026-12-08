// P2 owns layout/screens. Each screen is owned by the workstream noted beside it.
import { useMemo, useState } from 'react';
import type { CheckInEntry, SafetyLevel, SafetyResult } from './contracts';
import { useExpressionStream } from './face/useExpressionStream'; // P1
import { Pet } from './pet/Pet';                                    // P2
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

type Screen = 'home' | 'checkin' | 'timeline' | 'call' | 'reach' | 'privacy';

export function App() {
  const face = useExpressionStream();
  const [consented, setConsented] = useState(hasConsent);
  const [screen, setScreen] = useState<Screen>('home');
  const [entries, setEntries] = useState<CheckInEntry[]>(() => load('entries', []));
  const trend = useMemo(() => computeTrend(entries), [entries]);
  // P5 routing: today's crisis-filter verdict (or "Help now") combined with the user's own trend.
  const [safetyFlag, setSafetyFlag] = useState<SafetyLevel>('ok');
  const level = routeLevel(safetyFlag, trend.status);
  const suggestTalking = level !== 'ok' || trend.status === 'lower';

  const setAndSave = (e: CheckInEntry[]) => { setEntries(e); save('entries', e); };

  const finishCheckIn = (e: CheckInEntry, safety: SafetyResult) => {
    setAndSave([...entries.filter(x => x.date !== e.date), e]);
    setSafetyFlag(safety.level);
    setScreen(safety.level === 'crisis' ? 'reach' : 'home'); // crisis goes straight to the hotline handoff
  };
  const helpNow = () => { setSafetyFlag('crisis'); setScreen('reach'); };
  const afterDelete = () => { face.stop(); setEntries([]); setSafetyFlag('ok'); setScreen('home'); setConsented(false); };

  if (!consented) return <main><Consent onAccept={() => { giveConsent(); setConsented(true); }} /></main>;

  const nav: [Screen, string][] = [['home', 'Pet'], ['checkin', 'Check-in'], ['timeline', 'Timeline'], ['call', 'Call'], ['reach', 'Reach out'], ['privacy', 'Privacy']];

  return (
    <main>
      <header>
        <h1>Mirrorpet</h1>
        <nav>{nav.map(([id, label]) => <button key={id} className={screen === id ? 'on' : ''} onClick={() => setScreen(id)}>{label}</button>)}</nav>
        <button className="help-now" onClick={helpNow}>Help now</button>
      </header>

      {/* Hidden video element feeds the tracker. Never displayed, never sent. */}
      <video ref={face.videoRef} style={{ display: 'none' }} playsInline muted />

      <section className="cam-bar">
        <span className={`pill ${face.status}`}>camera: {face.status}</span>
        {face.status === 'idle' && <button onClick={face.start}>Start camera</button>}
        {face.status === 'idle' && <button onClick={face.startMock}>Use mock face</button>}
        {(face.status === 'live' || face.status === 'mock') && <button onClick={face.stop}>Stop</button>}
        {face.error && <span className="muted small">({face.error}, using mock)</span>}
      </section>

      {screen === 'home' && (
        <div className="home">
          <Pet frame={face.frame} />
          <TrendCard trend={trend} />
          {suggestTalking
            ? <button className="primary" onClick={() => setScreen('reach')}>Maybe talk to someone?</button>
            : <button className="primary" onClick={() => setScreen('checkin')}>Do today's check-in</button>}
        </div>
      )}
      {screen === 'checkin' && (
        <div className="home">
          <Pet frame={face.frame} size={180} />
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
      {screen === 'call' && <CallRoom myFrame={face.frame} subscribe={face.subscribe} />}
      {screen === 'reach' && <ReachOut level={level} onCallAsPet={() => setScreen('call')} onSafe={() => setSafetyFlag('ok')} />}
      {screen === 'privacy' && <PrivacySettings onDeleted={afterDelete} />}
    </main>
  );
}
