// New responsive UI (P2). Wraps every teammate's screen without changing their components.
// The original layout is still available at ?classic (see App.tsx).
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CheckInEntry, SafetyLevel, SafetyResult } from '../contracts';
import { useExpressionStream } from '../face/useExpressionStream';
import { FaceDebug } from '../face/FaceDebug';
import { TrackedCues } from '../face/CuePanel';
import { demoClip } from '../face/demoClip';
import { LIGHTING_HINT } from '../face/lighting';
import { SmileSoundToggle, useSmileChime } from '../pet3d/smileChime';
import { TrackedPet, clearAvatarCache, usePetStyle, type PetStyle } from '../pet3d/PetView';
import { CheckIn } from '../checkin/CheckIn';
import { Timeline, TrendCard } from '../checkin/Timeline';
import { computeTrend } from '../checkin/baseline';
import { mockHistory } from '../checkin/mockHistory';
import { ReachOut } from '../safety/ReachOut';
import { PrivacySettings } from '../safety/Consent';
import { routeLevel } from '../safety/routing';
import { PACKS, detectRegion } from '../safety/resources';
import { ContactLink } from '../safety/ReachOut';
import { DrawnPet } from '../drawn/DrawnPet';
import { generateRig } from '../creator/generate';
import { PRESETS } from '../creator/creatorConfig';
import { NEUTRAL_FRAME } from '../contracts';
import { load, save } from '../storage';
import { FriendsPage, RingOverlay } from '../friends/Friends';
import { usePresence } from '../friends/usePresence';
import { clearFriendsCache, handleOf, useFriends, useProfile } from '../friends/friendsStore';
import { LiveCues } from '../checkin/LiveCues';
import { CheckInResult } from '../checkin/CheckInResult';
import { heavyDay, steadyWeeks } from '../checkin/demoData';
import { clearSavedCache, clearStudioCache, useStudioConfig } from '../creator/creatorStore';
import { clearDrawn, initDrawn, useDrawnRig } from '../drawn/drawnStore';
import { useDrawn3D } from '../drawn/DrawnView';
import type { TrendResult } from '../contracts';
import {
  IconArrow, IconBack, IconBrush, IconCall, IconCamera, IconCheckin, IconHelp, IconHistory, IconHome, IconMe, IconMic, IconPeople, IconSettings,
} from './icons';
import './theme.css';
import { useScrollEffects, useScrollReveal } from './motion';
import { clearLaunchParams, launchAction, type LaunchAction } from '../platform/launch';
import { InstallBanner, InstallSettings } from '../platform/Install';
import { useDailyReminder } from '../reminder/reminderStore';
import { ReminderSettings } from '../reminder/ReminderSettings';
import { TextSizeRow } from '../a11y/TextSizePicker';
import { IdlePet } from './IdlePet';

// Screens most visits never open: downloaded the first time they're shown.
const CallRoom = lazy(() => import('../call/CallRoom').then(m => ({ default: m.CallRoom })));
const AvatarStudio = lazy(() => import('../creator/AvatarStudio').then(m => ({ default: m.AvatarStudio })));
const CharacterEditor = lazy(() => import('../pet3d/CharacterEditor').then(m => ({ default: m.CharacterEditor })));
const GuidePage = lazy(() => import('../guide/Guide').then(m => ({ default: m.GuidePage })));

type Screen = 'home' | 'checkin' | 'timeline' | 'call' | 'reach' | 'me' | 'settings' | 'friends' | 'guide' | 'result';

const NAV: { id: Screen; label: string; icon: () => ReactNode }[] = [
  { id: 'home', label: 'Home', icon: IconHome },
  { id: 'checkin', label: 'Check-in', icon: IconCheckin },
  { id: 'friends', label: 'Friends', icon: IconPeople },
  { id: 'me', label: 'Avatar', icon: IconMe },
  { id: 'settings', label: 'Settings', icon: IconSettings },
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

const LAUNCH_SCREEN: Record<LaunchAction, Screen> = { checkin: 'checkin', help: 'reach', friends: 'friends' };

export function Shell({ onDeleted }: { onDeleted: () => void }) {
  // ---- same state and safety routing as the classic App (keep in sync with App.tsx) -------------
  const face = useExpressionStream();
  useSmileChime(face.frames);
  useEffect(() => { initDrawn(); }, []);
  // Opened from a home-screen shortcut or a reminder (?checkin, ?help, ?friends): start on that screen.
  const [launch] = useState(() => launchAction(location.search));
  useEffect(clearLaunchParams, []);
  const [screen, setScreen] = useState<Screen>(launch ? LAUNCH_SCREEN[launch] : 'home');
  const [entries, setEntries] = useState<CheckInEntry[]>(() => load('entries', []));
  const [safetyFlag, setSafetyFlag] = useState<SafetyLevel>(launch === 'help' ? 'crisis' : 'ok'); // "Help now" shortcut = the Help now button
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
  // After a check-in: show today compared with your usual (unless the note needs a person right away).
  const [result, setResult] = useState<{ today: CheckInEntry; preview?: boolean } | null>(null);
  const finishCheckIn = (e: CheckInEntry, safety: SafetyResult) => {
    setAndSave([...entries.filter(x => x.date !== e.date), e]);
    setSafetyFlag(safety.level);
    setResult({ today: e });
    navigate(safety.level === 'crisis' ? 'reach' : 'result');
  };
  const helpNow = () => { setSafetyFlag('crisis'); navigate('reach'); };
  const afterDelete = () => { face.stop(); clearAvatarCache(); clearDrawn(); clearStudioCache(); clearSavedCache(); clearFriendsCache(); onDeleted(); };
  // -----------------------------------------------------------------------------------------------

  const wide = useWide();
  const petName = usePetName();
  useScrollEffects();
  useScrollReveal('.ui-main', screen);
  // Friends: presence and ringing run app-wide so a call can reach you on any screen.
  const profile = useProfile();
  const friends = useFriends();
  const [petStyle] = usePetStyle();
  const studio = useStudioConfig();
  const [callRoom, setCallRoom] = useState<string | null>(null);
  const presence = usePresence(profile ? handleOf(profile) : null, studio, friends.map(f => f.handle), room => { setCallRoom(room); navigate('call'); });
  const nickname = (h: string) => friends.find(f => f.handle === h)?.nickname ?? h.split('#')[0];
  const cameraOn = face.status !== 'idle' && face.status !== 'error';
  const checkedInToday = entries.some(e => e.date === today());
  const todayEntry = entries.find(e => e.date === today());
  useDailyReminder(checkedInToday, () => navigate('checkin'));
  // Small daily ticks (Finch-style): remembered for today only.
  const [ticks, setTicks] = useState<Record<string, string>>(() => load('ticks', {}));
  const tick = (k: string) => { const t = { ...ticks, [k]: today() }; setTicks(t); save('ticks', t); };
  const talkedToday = ticks.talk === today(), lookedAtWeek = ticks.week === today();
  const markTalked = () => tick('talk'), markWeek = () => tick('week');
  const doneCount = [checkedInToday, talkedToday, lookedAtWeek].filter(Boolean).length;
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  const camera = (
    <div className="ui-cam">
      <span className={`ui-dot ${face.status}`} aria-hidden="true" />
      <span className="ui-cam-label">{cameraOn ? (face.status === 'live' ? 'Camera on' : face.status === 'mock' ? 'Practice face' : face.status === 'replay' ? 'Demo playing' : 'Starting…') : 'Camera off'}</span>
      {cameraOn
        ? <button className="ui-chip" onClick={face.stop}>Stop</button>
        : <button className="ui-chip strong" onClick={face.start}><IconCamera />Turn on</button>}
    </div>
  );

  const header = (title: string, back: Screen = 'home') => (
    <div className="ui-screen-head">
      <button className="ui-icon-btn" onClick={() => navigate(back)} aria-label="Back"><IconBack /></button>
      <h1>{title}</h1>
    </div>
  );

  return (
    <div className={`ui ${wide ? 'wide' : ''}`}>
      {/* Hidden video element feeds the tracker. Never displayed, never sent. */}
      <video ref={face.videoRef} style={{ display: 'none' }} playsInline muted />

      {wide ? (
        <header className="tn">
          <div className="tn-in">
            <button className="ui-brand tn-brand" onClick={() => navigate('home')}><span className="ui-logo" aria-hidden="true" />Mirrorpet</button>
            <nav className="tn-links" aria-label="Main">
              {NAV.map(n => (
                <button key={n.id} className={`tn-link ${screen === n.id ? 'on' : ''}`} aria-current={screen === n.id ? 'page' : undefined} onClick={() => navigate(n.id)}>{n.label}</button>
              ))}
            </nav>
            <div className="tn-right">{camera}<button className="ui-help" onClick={helpNow}><IconHelp />Help now</button></div>
          </div>
        </header>
      ) : (
        <nav className="ui-nav" aria-label="Main">
          {NAV.map(n => (
            <button key={n.id} className={`ui-nav-item ${screen === n.id ? 'on' : ''}`} aria-current={screen === n.id ? 'page' : undefined} onClick={() => navigate(n.id)}>
              <n.icon /><span>{n.label}</span>
            </button>
          ))}
        </nav>
      )}

      <div className="scroll-line" aria-hidden="true" />
      <div className="ui-main" key={screen}>
        {screen !== 'home' && !wide && (
          <header className="ui-top">
            {!wide && <div className="ui-brand"><span className="ui-logo" aria-hidden="true" />Mirrorpet</div>}
            {camera}
            <button className="ui-help" onClick={helpNow}><IconHelp />Help now</button>
          </header>
        )}
        {(LIGHTING_HINT[face.lighting] || face.calibrating || face.error) && (
          <p className="ui-hint" role="status">
            {face.calibrating ? 'Look at the screen normally for a second…' : LIGHTING_HINT[face.lighting] || face.error}
          </p>
        )}

        {screen === 'home' && (
          <HomePage
            wide={wide} petName={petName} dateLabel={dateLabel} greet={greeting()}
            line={petLine({ suggestTalking, checkedInToday, mood: todayEntry?.mood, hour: new Date().getHours() })}
            pet={<IdlePet source={face.frames} size={wide ? 360 : 250} />}
            cues={showingDemo ? <TrackedCues source={face.frames} title="Demo cues" /> : null}
            camera={wide ? null : camera} cameraOn={cameraOn} onCamera={face.start} onHelp={helpNow}
            suggestTalking={suggestTalking} checkedInToday={checkedInToday} mood={todayEntry?.mood}
            trend={trend} entries={entries}
            done={{ talk: talkedToday, week: lookedAtWeek }} doneCount={doneCount}
            go={(sc, mark) => { if (mark === 'talk') markTalked(); if (mark === 'week') markWeek(); navigate(sc); }}
          />
        )}

        {screen === 'checkin' && (
          <div className="ui-stack">
            {header('Check-in')}
            <div className="ci-layout">
              <div className="ci-left">
                <div className="ui-stage">
                  <div className="ui-orbit"><TrackedPet source={face.frames} size={wide ? 260 : 200} /></div>
                </div>
                {/* What the camera notices, live: the same signals that get compared with your usual. */}
                <LiveCues subscribe={face.subscribe} cameraOn={cameraOn} onCamera={face.start} petName={petName} />
              </div>
              <CheckIn subscribe={face.subscribe} onDone={finishCheckIn} />
            </div>
          </div>
        )}

        {screen === 'result' && result && (
          <div className="ui-stack ci-result">
            {header('Your check-in')}
            <CheckInResult entries={entries} today={result.today} preview={result.preview} petName={petName}
              onTalk={() => navigate('reach')} onFriend={() => { markTalked(); navigate('friends'); }} onGuide={() => navigate('guide')}
              onWeek={() => { markWeek(); navigate('timeline'); }} onDone={() => navigate('home')} />
          </div>
        )}

        {screen === 'timeline' && (
          <div className="ui-stack">
            {header('Your week')}
            <TrendCard trend={trend} />
            <Timeline entries={entries} />
          </div>
        )}

        {screen === 'call' && (
          <div className="ui-stack">
            {header('Call as your avatar', 'friends')}
            {/* A friend call opens in its own private room and joins by itself. */}
            <Suspense fallback={<p className="ui-muted">Loading…</p>}><CallRoom key={callRoom ?? 'manual'} source={face.frames} cameraStatus={face.status} initialRoom={callRoom ?? undefined} autoJoin={!!callRoom} entries={entries} /></Suspense>
          </div>
        )}
        {screen === 'reach' && <div className="ui-stack">{header('Reach out')}<ReachOut level={level} onCallAsPet={() => navigate('friends')} onSafe={() => setSafetyFlag('ok')} /></div>}
        {screen === 'friends' && (
          <FriendsPage header={header('Friends')} me={studio} presence={presence}
            onRoom={room => { setCallRoom(room); navigate('call'); }} onGuide={() => navigate('guide')} />
        )}
        {screen === 'guide' && (
          <Suspense fallback={<p className="ui-muted">Loading…</p>}><GuidePage header={header('Ask the guide')} petName={petName} onReach={() => navigate('reach')} onCrisis={l => setSafetyFlag(l)} /></Suspense>
        )}

        {screen === 'me' && (
          <div className="ui-stack">
            {header('Avatar')}
            <LookChooser />
            {/* 2D: the avatar studio (upload a picture/PSD on top, build an avatar below, Save applies it).
                3D: the duck, or a 3D character with its own editor. */}
            <Suspense fallback={<p className="ui-muted">Loading…</p>}>
              {petStyle === 'me' ? <CharacterEditor source={face.frames} />
                : petStyle === 'duck' ? <p className="ui-muted lc-foot">The 3D duck copies your face, mouth shapes, winks and arms. Pick a different look above to build your own.</p>
                : <AvatarStudio source={face.frames} />}
            </Suspense>
          </div>
        )}

        {screen === 'settings' && (
          <SettingsPage
            camera={camera}
            cameraOn={cameraOn}
            onPractice={() => { face.stop(); face.startMock(); }}
            onDemo={demoClip && !showingDemo && !face.recording ? () => { face.playClip(demoClip!); navigate('home'); } : undefined}
            onDemoHistory={() => { setAndSave(mockHistory()); navigate('timeline'); }}
            onDemoBaseline={() => { setAndSave(steadyWeeks()); navigate('checkin'); }}
            onPreviewResult={() => { setResult({ today: heavyDay(), preview: true }); navigate('result'); }}
            header={header('Settings')}
            privacy={<PrivacySettings onDeleted={afterDelete} />}
          />
        )}
      </div>

      <RingOverlay presence={presence} nickname={nickname} />
      <FaceDebug face={face} />
    </div>
  );
}

const TREND_LABEL: Record<TrendResult['status'], string> = {
  'not-enough-data': 'Getting to know you', steady: 'Steady this week', lower: 'A bit lower lately', 'much-lower': 'Heavier lately',
};

function weekLine(t: TrendResult) {
  if (t.status === 'not-enough-data') { const left = Math.max(1, 8 - t.daysOfData); return `${left} more check-in${left === 1 ? '' : 's'} to learn your normal`; }
  return t.reasons[0] ?? TREND_LABEL[t.status];
}

const MOOD_WORD: Record<number, string> = { 1: 'very low', 2: 'low', 3: 'okay', 4: 'good', 5: 'great' };

/** What the pet says: gentle, never pushy. */
function petLine({ suggestTalking, checkedInToday, mood, hour }: { suggestTalking: boolean; checkedInToday: boolean; mood?: number; hour: number }) {
  if (suggestTalking) return "The last few days seemed heavier. I'm here. Want to talk to someone?";
  if (!checkedInToday) return hour < 12 ? 'Morning! How are you feeling today?' : hour < 18 ? 'Hi! How has today been so far?' : 'Evening! How was your day?';
  if ((mood ?? 3) >= 4) return "Lovely to hear you're feeling good today!";
  if ((mood ?? 3) <= 2) return "Thanks for telling me. Go easy on yourself today.";
  return 'Thanks for checking in. Take it gently today.';
}

/** Colour-coded feeling meter for today (inspired by the How We Feel Mood Meter). Tap to check in. */
function FeelingMeter({ mood, onClick }: { mood?: number; onClick: () => void }) {
  const level = mood ? (mood - 1) / 4 : null;
  return (
    <button className="fm" onClick={onClick} aria-label={mood ? `Today you feel ${MOOD_WORD[mood]}. Tap to check in again.` : 'How are you feeling? Tap to check in.'}>
      <span className="fm-label">Feeling</span>
      <span className="fm-track">
        {[5, 4, 3, 2, 1].map(n => <span key={n} className={`fm-step s${n} ${mood === n ? 'on' : ''}`} />)}
        {level !== null && <span className="fm-knob" style={{ bottom: `calc(${level * 100}% - ${level * 44}px)` }}><MoodFace mood={mood!} /></span>}
      </span>
      <span className="fm-word">{mood ? MOOD_WORD[mood] : 'Tap to\ncheck in'}</span>
    </button>
  );
}

function MoodFace({ mood }: { mood: number }) {
  const curve = (mood - 3) * 4;
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <circle cx="9" cy="10" r="1.6" fill="currentColor" /><circle cx="15" cy="10" r="1.6" fill="currentColor" />
      <path d={`M 8 ${15 - curve / 4} Q 12 ${15 + curve / 2} 16 ${15 - curve / 4}`} stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function TodayItem({ done, tone, icon, title, sub, onClick, highlight }: { done: boolean; tone: 'blue' | 'sage' | 'peach' | 'lilac'; icon: ReactNode; title: string; sub: string; onClick: () => void; highlight?: boolean }) {
  return (
    <button className={`td ${done ? 'done' : ''} ${highlight ? 'hi' : ''}`} onClick={onClick}>
      <span className={`td-icon ${tone}`} aria-hidden="true">{icon}</span>
      <span className="ag-text"><strong>{title}</strong><span>{sub}</span></span>
      <span className="td-check" aria-label={done ? 'Done' : 'Not done yet'}>{done ? '✓' : ''}</span>
    </button>
  );
}

/** Friendly 7-day chart (rounded bars, no axes), Gentler Streak style. */
function WeekChart({ entries }: { entries: CheckInEntry[] }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    return { key, label: d.toLocaleDateString(undefined, { weekday: 'narrow' }), e: entries.find(x => x.date === key) };
  });
  return (
    <div className="wk" role="img" aria-label="Your feelings over the last seven days">
      {days.map((d, i) => (
        <div key={d.key} className={`wk-day ${i === 6 ? 'today' : ''}`}>
          <div className="wk-bar">{d.e ? <span className={`fill s${d.e.mood}`} style={{ height: `${20 + ((d.e.mood - 1) / 4) * 80}%` }} /> : <span className="empty" />}</div>
          <span className="wk-label">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Fades sections in as they scroll into view (skipped for reduced motion). */
function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const els = [...root.querySelectorAll<HTMLElement>('.rv')];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || typeof IntersectionObserver === 'undefined') { els.forEach(e => e.classList.add('in')); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, []);
  return ref;
}

const MOOD_COLORS = ['#b7bfe3', '#b9d3ee', '#cfe3c4', '#f3dfa2', '#f6c98f'];

/** Horizontal feeling meter for the hero stage. */
function FeelingBar({ mood, onClick }: { mood?: number; onClick: () => void }) {
  return (
    <button className="fb" onClick={onClick} aria-label={mood ? `Today you feel ${MOOD_WORD[mood]}. Tap to check in again.` : 'How are you feeling? Tap to check in.'}>
      <span className="fb-head"><span>How I feel today</span><strong>{mood ? MOOD_WORD[mood] : 'Tap to check in'}</strong></span>
      <span className="fb-track">
        {[1, 2, 3, 4, 5].map(n => (
          <span key={n} className={`fb-seg ${mood === n ? 'on' : ''}`} style={{ background: MOOD_COLORS[n - 1] }}>
            {mood === n && <span className="fb-knob"><MoodFace mood={n} /></span>}
          </span>
        ))}
      </span>
      <span className="fb-ends"><span>Low</span><span>Great</span></span>
    </button>
  );
}

type Go = (sc: Screen, mark?: 'talk' | 'week') => void;

function HomePage(p: {
  wide: boolean; petName: string; dateLabel: string; greet: string; line: string; pet: ReactNode; cues: ReactNode;
  camera: ReactNode; cameraOn: boolean; onCamera: () => void; onHelp: () => void;
  suggestTalking: boolean; checkedInToday: boolean; mood?: number; trend: TrendResult; entries: CheckInEntry[];
  done: { talk: boolean; week: boolean }; doneCount: number; go: Go;
}) {
  const ref = useReveal();
  const pack = PACKS[detectRegion()];
  const helplines = pack.resources.filter(r => r.tier === 'helpline').slice(0, 2);
  const presetRigs = useMemo(() => PRESETS.slice(0, 5).map(c => ({ c, rig: generateRig(c) })), []);
  const still = { ...NEUTRAL_FRAME, faceFound: true, smile: 0.5 };
  const thisWeek = p.entries.filter(e => (Date.now() - new Date(e.date).getTime()) / 864e5 < 7).length;

  return (
    <div className="hp" ref={ref}>
      {/* ---------- Hero ---------- */}
      <section className="hx">
        <div className="hx-copy">
          {!p.wide && <div className="hx-bar">{p.camera}<button className="ui-help" onClick={p.onHelp}><IconHelp />Help</button></div>}
          <p className="hx-date">{p.dateLabel}</p>
          <h1 className="hx-title">{p.greet}.<br /><em>How are you, really?</em></h1>
          <p className="hx-say"><span className="hx-say-name">{p.petName}</span>{p.line}</p>
          <div className="hx-ctas">
            {p.suggestTalking
              ? <button className="ui-btn dark lg" onClick={() => p.go('reach', 'talk')}><IconPeople />Talk to someone</button>
              : <button className="ui-btn dark lg" onClick={() => p.go('checkin')}><IconMic />{p.checkedInToday ? 'Check in again' : 'Start check-in'}</button>}
            {!p.cameraOn && <button className="ui-btn lg" onClick={p.onCamera}><IconCamera />Copy my face</button>}
          </div>
          <dl className="hx-stats">
            <div><dt>Check-ins this week</dt><dd>{thisWeek}</dd></div>
            <div><dt>Today</dt><dd>{p.doneCount}/3</dd></div>
            <div><dt>Your week</dt><dd className={`hx-trend ${p.trend.status}`}>{TREND_LABEL[p.trend.status]}</dd></div>
          </dl>
        </div>
        <div className={`hx-stage ${p.suggestTalking ? 'warm' : ''}`}>
          <div className="hx-pet">{p.pet}</div>
          <FeelingBar mood={p.mood} onClick={() => p.go('checkin')} />
          {p.cues}
        </div>
      </section>

      <InstallBanner />

      {/* ---------- Today ---------- */}
      <section className="hs rv" aria-labelledby="today-h">
        <div className="hs-head"><div><p className="hs-eyebrow">Today</p><h2 id="today-h">Your checklist</h2></div><span className="hs-meta">{p.doneCount} of 3 done</span></div>
        <div className="tc-row">
          <TodayCard done={p.checkedInToday} tone="blue" icon={<IconMic />} title="Check in" sub={p.checkedInToday ? `Done. You said: ${MOOD_WORD[p.mood ?? 3]}` : `30 seconds with ${p.petName}. Tap or talk.`} onClick={() => p.go('checkin')} />
          <TodayCard done={p.done.talk} tone={p.suggestTalking ? 'peach' : 'lilac'} icon={<IconCall />} title="Reach out" sub={p.suggestTalking ? 'The last few days looked heavier. A chat might help.' : 'A friend, a counsellor or a helpline'} highlight={p.suggestTalking} onClick={() => p.go(p.suggestTalking ? 'reach' : 'friends', 'talk')} />
          <TodayCard done={p.done.week} tone="sage" icon={<IconHistory />} title="Look back" sub={weekLine(p.trend)} onClick={() => p.go('timeline', 'week')} />
        </div>
      </section>

      {/* ---------- Week ---------- */}
      <section className="hs rv" aria-labelledby="week-h">
        <div className="hs-head"><div><p className="hs-eyebrow">Your week</p><h2 id="week-h">How you've been</h2></div>
          <button className="ui-link" onClick={() => p.go('timeline', 'week')}>See details</button></div>
        <div className="wk-grid">
          <div className="wk-card" onClick={() => p.go('timeline', 'week')}><WeekChart entries={p.entries} /></div>
          <div className="wk-insight">
            <span className={`hm-pill ${p.trend.status}`}>{TREND_LABEL[p.trend.status]}</span>
            <ul>{(p.trend.status === 'not-enough-data' ? [`Check in a few more days and ${p.petName} will learn what's normal for you.`] : p.trend.reasons).map(r => <li key={r}>{r}</li>)}</ul>
            <p className="wk-fine">Compared only with your own usual. It's a nudge, never a diagnosis.</p>
          </div>
        </div>
      </section>

      {/* ---------- Reach out ---------- */}
      <section className="hs rv" aria-labelledby="reach-h">
        <div className="hs-head"><div><p className="hs-eyebrow">Reach out</p><h2 id="reach-h">Someone is always there</h2></div>
          <button className="ui-link" onClick={() => p.go('reach', 'talk')}>All options</button></div>
        <div className="ro-row">
          <button className="ro-card feature" onClick={() => p.go('friends', 'talk')}>
            <span className="ro-tag">Only on Mirrorpet</span>
            <strong>Call a friend as your avatar</strong>
            <span>They see {p.petName}'s expressions and hear your voice. Never your face.</span>
            <span className="ro-go"><IconCall />Open friends</span>
          </button>
          <button className="ro-card guide" onClick={() => p.go('guide')}>
            <span className="ro-tag">Sourced from NHS and WHO</span>
            <strong>Ask the guide</strong>
            <span>Quick, trusted tips for stress, loneliness and sleep. Every tip shows where it’s from.</span>
            <span className="ro-go">Get a tip</span>
          </button>
          {helplines.map(r => (
            <div key={r.id} className="ro-card">
              <span className="ro-tag">{r.hours}</span>
              <strong>{r.name}</strong>
              <span>{r.who}</span>
              <div className="ro-links">{r.contacts.slice(0, 2).map(c => <ContactLink key={c.href} contact={c} className="ro-link" />)}</div>
            </div>
          ))}
        </div>
        <p className="ro-emergency">In danger right now? <ContactLink contact={pack.emergency} /></p>
      </section>

      {/* ---------- Make it yours ---------- */}
      <section className="mk rv" aria-labelledby="mk-h">
        <div className="mk-copy">
          <p className="hs-eyebrow">Make it yours</p>
          <h2 id="mk-h">An avatar that feels like you</h2>
          <p>Pick a face, hair and outfit, or upload your own drawing. It copies your expressions live, on this device.</p>
          <button className="ui-btn primary lg" onClick={() => p.go('me')}><IconBrush />Open avatar studio</button>
        </div>
        <div className="mk-faces" aria-hidden="true">
          {presetRigs.map(({ c, rig }) => <span key={c.name} className="mk-face"><DrawnPet rig={rig} frame={still} size={110} still crop={{ x: 190, y: -30, w: 620, h: 620 }} /></span>)}
        </div>
      </section>

      {/* ---------- Privacy ---------- */}
      <section className="pv rv" aria-labelledby="pv-h">
        <h2 id="pv-h" className="sr-only">Your privacy</h2>
        <div><IconCamera /><strong>Your camera stays here</strong><span>Video becomes expression numbers on this device. It is never uploaded.</span></div>
        <div><IconMe /><strong>Seen, but not seen</strong><span>In calls people see your avatar, not your face.</span></div>
        <div><IconSettings /><strong>Yours to delete</strong><span>No account, no cloud. Remove everything any time in Settings.</span></div>
      </section>

      <footer className="ft">Mirrorpet · HACKRIFT'26 · Not a medical service. In an emergency call {pack.emergency.label.replace(/^Emergency: call /, '')}.</footer>
    </div>
  );
}

function TodayCard({ done, tone, icon, title, sub, onClick, highlight }: { done: boolean; tone: 'blue' | 'sage' | 'peach' | 'lilac'; icon: ReactNode; title: string; sub: string; onClick: () => void; highlight?: boolean }) {
  return (
    <button className={`tc ${done ? 'done' : ''} ${highlight ? 'hi' : ''}`} onClick={onClick}>
      <span className="tc-top"><span className={`td-icon ${tone}`} aria-hidden="true">{icon}</span><span className="td-check" aria-label={done ? 'Done' : 'Not done yet'}>{done ? '✓' : ''}</span></span>
      <strong>{title}</strong>
      <span>{sub}</span>
    </button>
  );
}

function AgendaItem({ letter, tone, title, sub, thumb, onClick, done, highlight }: {
  letter: string; tone: 'blue' | 'sage' | 'peach' | 'lilac'; title: string; sub: string; thumb: ReactNode; onClick: () => void; done?: boolean; highlight?: boolean;
}) {
  return (
    <button className={`ag ${highlight ? 'hi' : ''}`} onClick={onClick}>
      <span className={`ag-badge ${tone}`} aria-hidden="true">{done ? '✓' : letter}</span>
      <span className="ag-text"><strong>{title}</strong><span>{sub}</span></span>
      <span className={`ag-thumb ${tone}`} aria-hidden="true">{thumb}</span>
      <span className="ag-go" aria-hidden="true"><IconArrow /></span>
    </button>
  );
}

/** Tiny week chart for the agenda thumbnail. */
function MiniBars({ entries }: { entries: CheckInEntry[] }) {
  const last = [...entries].sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
  const vals = last.length ? last.map(e => (e.mood + e.energy) / 10) : [0.4, 0.55, 0.5, 0.65, 0.6, 0.7, 0.62];
  return (
    <svg viewBox="0 0 70 44" width="60" height="38" aria-hidden="true">
      {vals.map((v, i) => <rect key={i} x={2 + i * 10} y={42 - v * 38} width="7" height={v * 38} rx="3" fill="currentColor" opacity={last.length ? 0.35 + (i / vals.length) * 0.65 : 0.3} />)}
    </svg>
  );
}

function SettingsPage({ header, camera, cameraOn, onPractice, onDemo, onDemoHistory, onDemoBaseline, onPreviewResult, privacy }: {
  header: ReactNode; camera: ReactNode; cameraOn: boolean; onPractice: () => void; onDemo?: () => void; onDemoHistory: () => void;
  onDemoBaseline: () => void; onPreviewResult: () => void; privacy: ReactNode;
}) {
  const [is3D, set3D] = useDrawn3D();
  return (
    <div className="ui-stack st-settings">
      {header}
      <section className="set-group">
        <h2>Camera</h2>
        <div className="set-row">
          <div><strong>Face tracking</strong><span>Runs only on this device. No video is saved or sent.</span></div>
          {camera}
        </div>
        <div className="set-row">
          <div><strong>Practice face</strong><span>{cameraOn ? 'Using the camera now.' : 'Try the app without a camera.'}</span></div>
          <button className="ui-btn" onClick={onPractice}>Start</button>
        </div>
      </section>
      <section className="set-group">
        <h2>Look and sound</h2>
        <TextSizeRow />
        <div className="set-row">
          <div><strong>Avatar style</strong><span>Flat drawing or soft 3D.</span></div>
          <div className="ui-seg" role="group" aria-label="Avatar style">
            <button className={`ui-seg-btn ${!is3D ? 'on' : ''}`} aria-pressed={!is3D} onClick={() => set3D(false)}>Flat</button>
            <button className={`ui-seg-btn ${is3D ? 'on' : ''}`} aria-pressed={is3D} onClick={() => set3D(true)}>3D</button>
          </div>
        </div>
        <div className="set-row">
          <div><strong>Smile sound</strong><span>A soft chime when you smile.</span></div>
          <SmileSoundToggle />
        </div>
      </section>
      <ReminderSettings />
      <InstallSettings />
      {privacy}
      <section className="set-group">
        <h2>Demo</h2>
        <div className="set-row">
          <div><strong>Offline demo</strong><span>Plays recorded expressions, no camera needed.</span></div>
          <button className="ui-btn" onClick={onDemo} disabled={!onDemo}>Play</button>
        </div>
        <div className="set-row">
          <div><strong>Sample week</strong><span>Fills in two weeks of example check-ins.</span></div>
          <button className="ui-btn" onClick={onDemoHistory}>Load</button>
        </div>
        <div className="set-row">
          <div><strong>Live demo</strong><span>Two steady weeks, then today’s check-in is compared with them live. Try a flat face and looking down.</span></div>
          <button className="ui-btn" onClick={onDemoBaseline}>Start</button>
        </div>
        <div className="set-row">
          <div><strong>Preview a result</strong><span>Shows the result card for a heavy day, without saving anything.</span></div>
          <button className="ui-btn" onClick={onPreviewResult}>Show</button>
        </div>
        <div className="set-row">
          <div><strong>Classic layout</strong><span>The first version of the app. Press <kbd>d</kbd> for the face debug panel.</span></div>
          <a className="ui-btn ghost" href="?classic">Open</a>
        </div>
      </section>
    </div>
  );
}

/** Pick how your pet looks: Katie's 2D studio avatar, your own drawing, or the 3D duck / 3D character. */
function LookChooser() {
  const [style, setStyle] = usePetStyle();
  const opts: [PetStyle, string][] = [['studio', 'My avatar'], ['drawn', 'My drawing'], ['me', '3D character'], ['duck', '3D duck']];
  return (
    <div className="look-chooser" role="radiogroup" aria-label="How your pet looks">
      {opts.map(([id, label]) => (
        <button key={id} role="radio" aria-checked={style === id} className={`ui-chip${style === id ? ' on' : ''}`} onClick={() => setStyle(id)}>{label}</button>
      ))}
    </div>
  );
}

function usePetName() {
  const [style] = usePetStyle();
  const rig = useDrawnRig();
  const studio = useStudioConfig();
  return style === 'studio' ? studio.name : style === 'drawn' ? rig.name : style === 'duck' ? 'Your duck' : 'Your pet';
}
