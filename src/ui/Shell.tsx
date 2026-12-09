// New responsive UI (P2). Wraps every teammate's screen without changing their components.
// The original layout is still available at ?classic (see App.tsx).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CheckInEntry, SafetyLevel, SafetyResult } from '../contracts';
import { useExpressionStream } from '../face/useExpressionStream';
import { FaceDebug } from '../face/FaceDebug';
import { TrackedCues } from '../face/CuePanel';
import { demoClip } from '../face/demoClip';
import { LIGHTING_HINT } from '../face/lighting';
import { SmileSoundToggle, useSmileChime } from '../pet3d/smileChime';
import { TrackedPet, clearAvatarCache, usePetStyle } from '../pet3d/PetView';
import { CheckIn } from '../checkin/CheckIn';
import { Timeline, TrendCard } from '../checkin/Timeline';
import { computeTrend } from '../checkin/baseline';
import { mockHistory } from '../checkin/mockHistory';
import { CallRoom } from '../call/CallRoom';
import { ReachOut } from '../safety/ReachOut';
import { PrivacySettings } from '../safety/Consent';
import { routeLevel } from '../safety/routing';
import { load, save } from '../storage';
import { AvatarStudio } from '../creator/AvatarStudio';
import { clearSavedCache, clearStudioCache, useStudioConfig } from '../creator/creatorStore';
import { clearDrawn, initDrawn, useDrawnRig } from '../drawn/drawnStore';
import {
  IconArrow, IconBack, IconBrush, IconCall, IconCamera, IconCheckin, IconHelp, IconHistory, IconHome, IconMe, IconMic, IconPeople,
} from './icons';
import './theme.css';

type Screen = 'home' | 'checkin' | 'timeline' | 'call' | 'reach' | 'me';

const NAV: { id: Screen; label: string; icon: () => ReactNode }[] = [
  { id: 'home', label: 'Home', icon: IconHome },
  { id: 'checkin', label: 'Check-in', icon: IconCheckin },
  { id: 'call', label: 'Call', icon: IconCall },
  { id: 'timeline', label: 'My week', icon: IconHistory },
  { id: 'me', label: 'Me', icon: IconMe },
];

function useWide(query = '(min-width: 1024px)') {
  const [wide, setWide] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(query).matches);
  useEffect(() => {
    const mq = matchMedia(query), on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return wide;
}

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

const today = () => new Date().toISOString().slice(0, 10);

export function Shell({ onDeleted }: { onDeleted: () => void }) {
  // ---- same state and safety routing as the classic App (keep in sync with App.tsx) -------------
  const face = useExpressionStream();
  useSmileChime(face.frames);
  useEffect(() => { initDrawn(); }, []);
  const [screen, setScreen] = useState<Screen>('home');
  const [entries, setEntries] = useState<CheckInEntry[]>(() => load('entries', []));
  const [safetyFlag, setSafetyFlag] = useState<SafetyLevel>('ok');
  const trend = useMemo(() => computeTrend(entries), [entries]);
  const level = routeLevel(safetyFlag, trend.status);
  const suggestTalking = level !== 'ok' || trend.status === 'lower';
  const showingDemo = demoClip !== null && face.playing === demoClip.id;
  const navigate = (next: Screen) => {
    if (showingDemo && next !== 'home') face.stop();
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const setAndSave = (e: CheckInEntry[]) => { setEntries(e); save('entries', e); };
  const finishCheckIn = (e: CheckInEntry, safety: SafetyResult) => {
    setAndSave([...entries.filter(x => x.date !== e.date), e]);
    setSafetyFlag(safety.level);
    navigate(safety.level === 'crisis' ? 'reach' : 'home');
  };
  const helpNow = () => { setSafetyFlag('crisis'); navigate('reach'); };
  const afterDelete = () => { face.stop(); clearAvatarCache(); clearDrawn(); clearStudioCache(); clearSavedCache(); onDeleted(); };
  // -----------------------------------------------------------------------------------------------

  const wide = useWide();
  const petName = usePetName();
  const cameraOn = face.status !== 'idle' && face.status !== 'error';
  const checkedInToday = entries.some(e => e.date === today());

  const camera = (
    <div className="ui-cam">
      <span className={`ui-dot ${face.status}`} aria-hidden="true" />
      <span className="ui-cam-label">{cameraOn ? (face.status === 'live' ? 'Camera on' : face.status === 'mock' ? 'Practice face' : face.status === 'replay' ? 'Demo playing' : 'Starting…') : 'Camera off'}</span>
      {cameraOn
        ? <button className="ui-chip" onClick={face.stop}>Stop</button>
        : <button className="ui-chip strong" onClick={face.start}><IconCamera />Turn on</button>}
    </div>
  );

  const header = (title: string) => (
    <div className="ui-screen-head">
      <button className="ui-icon-btn" onClick={() => navigate('home')} aria-label="Back to home"><IconBack /></button>
      <h1>{title}</h1>
    </div>
  );

  return (
    <div className={`ui ${wide ? 'wide' : ''}`}>
      {/* Hidden video element feeds the tracker. Never displayed, never sent. */}
      <video ref={face.videoRef} style={{ display: 'none' }} playsInline muted />

      <nav className="ui-nav" aria-label="Main">
        <div className="ui-brand"><span className="ui-logo" aria-hidden="true" />Mirrorpet</div>
        {NAV.map(n => (
          <button key={n.id} className={`ui-nav-item ${screen === n.id ? 'on' : ''}`} aria-current={screen === n.id ? 'page' : undefined} onClick={() => navigate(n.id)}>
            <n.icon /><span>{n.label}</span>
          </button>
        ))}
      </nav>

      <div className="ui-main">
        <header className="ui-top">
          {!wide && <div className="ui-brand"><span className="ui-logo" aria-hidden="true" />Mirrorpet</div>}
          {camera}
          <button className="ui-help" onClick={helpNow}><IconHelp />Help now</button>
        </header>
        {(LIGHTING_HINT[face.lighting] || face.calibrating || face.error) && (
          <p className="ui-hint" role="status">
            {face.calibrating ? 'Look at the screen normally for a second…' : LIGHTING_HINT[face.lighting] || face.error}
          </p>
        )}

        {screen === 'home' && (
          <div className="ui-home">
            <h1 className="ui-greet">{greeting()},<br /><span>how are you feeling today?</span></h1>

            <section className={`ui-hero ${suggestTalking ? 'soft-warn' : ''}`}>
              <div className="ui-hero-text">
                <p className="ui-eyebrow">{suggestTalking ? 'A gentle nudge' : checkedInToday ? 'Done for today' : 'Daily check-in · 30 seconds'}</p>
                <h2>{suggestTalking
                  ? 'The last few days have looked heavier than usual.'
                  : checkedInToday ? `Thanks for checking in. ${petName} will see you tomorrow.` : `Talk it out. ${petName} is listening.`}</h2>
                {suggestTalking
                  ? <button className="ui-btn dark" onClick={() => navigate('reach')}><IconPeople />Talk to someone</button>
                  : checkedInToday
                    ? <button className="ui-btn dark" onClick={() => navigate('timeline')}><IconHistory />See my week</button>
                    : <button className="ui-btn dark" onClick={() => navigate('checkin')}><IconMic />Start check-in</button>}
              </div>
              <div className="ui-hero-pet"><TrackedPet source={face.frames} size={wide ? 260 : 170} /></div>
            </section>

            {!cameraOn && (
              <section className="ui-card ui-camera-card">
                <div>
                  <h3>Let {petName} copy your face</h3>
                  <p className="ui-muted">The camera only runs on this device. No video is saved or sent.</p>
                </div>
                <div className="ui-row">
                  <button className="ui-btn primary" onClick={face.start}><IconCamera />Turn on camera</button>
                  <button className="ui-btn" onClick={() => { face.stop(); face.startMock(); }}>Try without camera</button>
                </div>
              </section>
            )}
            {showingDemo && <TrackedCues source={face.frames} title="Demo cues" />}

            <div className="ui-tiles">
              <Tile icon={<IconCall />} title="Call as my pet" sub="Friend or counsellor" onClick={() => navigate('call')} />
              <Tile icon={<IconPeople />} title="Reach out" sub="Helplines, 24/7" onClick={() => navigate('reach')} />
              <Tile icon={<IconBrush />} title="Avatar studio" sub="Build or upload yours" onClick={() => navigate('me')} />
            </div>

            <section className="ui-section">
              <div className="ui-section-head"><h3>This week</h3><button className="ui-link" onClick={() => navigate('timeline')}>See all</button></div>
              <TrendCard trend={trend} />
            </section>
          </div>
        )}

        {screen === 'checkin' && (
          <div className="ui-stack">
            {header('Check-in')}
            <div className="ui-stage">
              <div className="ui-orbit"><TrackedPet source={face.frames} size={wide ? 280 : 210} /></div>
              {!cameraOn && <button className="ui-btn" onClick={face.start}><IconCamera />Turn on camera so {petName} can see you</button>}
            </div>
            <CheckIn subscribe={face.subscribe} onDone={finishCheckIn} />
          </div>
        )}

        {screen === 'timeline' && (
          <div className="ui-stack">
            {header('My week')}
            <TrendCard trend={trend} />
            <Timeline entries={entries} />
            <button className="ui-btn ghost" onClick={() => setAndSave(mockHistory())}>Load demo 2-week history</button>
          </div>
        )}

        {screen === 'call' && <div className="ui-stack">{header('Call as my pet')}<CallRoom source={face.frames} cameraStatus={face.status} /></div>}
        {screen === 'reach' && <div className="ui-stack">{header('Reach out')}<ReachOut level={level} onCallAsPet={() => navigate('call')} onSafe={() => setSafetyFlag('ok')} /></div>}

        {screen === 'me' && (
          <div className="ui-stack">
            {header('Avatar')}
            {/* Me is the avatar studio: upload a picture/PSD on top, build an avatar below, Save applies it. */}
            <AvatarStudio source={face.frames} />
            <section className="ui-card">
              <h3>Sounds</h3>
              <SmileSoundToggle />
            </section>
            <PrivacySettings onDeleted={afterDelete} />
            <section className="ui-card">
              <h3>Demo tools</h3>
              <div className="ui-row">
                {demoClip && !showingDemo && <button className="ui-btn" onClick={() => { face.playClip(demoClip!); navigate('home'); }} disabled={face.recording}>Play offline demo</button>}
                <button className="ui-btn" onClick={() => { face.stop(); face.startMock(); }}>Practice face</button>
                <a className="ui-btn ghost" href="?classic">Classic layout</a>
              </div>
              <p className="ui-muted small">Press <kbd>d</kbd> for the face debug panel.</p>
            </section>
          </div>
        )}
      </div>

      <FaceDebug face={face} />
    </div>
  );
}

function Tile({ icon, title, sub, onClick }: { icon: ReactNode; title: string; sub: string; onClick: () => void }) {
  return (
    <button className="ui-tile" onClick={onClick}>
      <span className="ui-tile-icon">{icon}</span>
      <span className="ui-tile-arrow"><IconArrow /></span>
      <strong>{title}</strong>
      <span className="ui-muted">{sub}</span>
    </button>
  );
}

function usePetName() {
  const [style] = usePetStyle();
  const rig = useDrawnRig();
  const studio = useStudioConfig();
  return style === 'studio' ? studio.name : style === 'drawn' ? rig.name : style === 'duck' ? 'Your duck' : 'Your pet';
}
