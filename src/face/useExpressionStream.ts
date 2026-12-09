// P1: webcam -> on-device MediaPipe FaceLandmarker -> ExpressionFrame stream.
// Also: hand gestures, a lighting check, record/replay of clips, and a synthetic "mock" stream
// if the camera is denied, so P2/P4 can work without a webcam.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceLandmarker, GestureRecognizer, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { ExpressionFrame } from '../contracts';
import { NEUTRAL_FRAME } from '../contracts';
import { createExpressionStore } from './expressionStore';
import { load, save } from '../storage';
import {
  applyCalibration, computeCalibration, ExpressionFilter, gazeTrust, INITIAL_AWAY, isLookingAway, NO_CALIBRATION, steadyAway, toFrame, type Calibration, plausibleCalibration,
} from './blendshapes';
import { DEFAULT_TUNING, loadTuning, saveTuning, type FaceTuning } from './tuning';
import { measureLighting, type Lighting } from './lighting';
import { createGestureRecognizer, GestureSmoother, WaveDetector } from './gestures';
import { ArmSmoother, createPoseLandmarker, handNearFace, handsInView, matchGestureHand } from './pose';
import { TrackingBudget } from './budget';
import { watchVideoFrames } from './videoFrames';
import { cameraErrorMessage, inAppBrowser, isIOS, makeFrameCopier, playVideo } from './ios';
import { clipDuration, frameAt, loadClips, makeClip, MAX_CLIP_MS, saveClips, type Clip } from './clips';

// Self-hosted first (works without venue wifi), CDN as backup. Keep the CDN version in sync with package.json.
const BASE = import.meta.env.BASE_URL;
const MEDIAPIPE_VERSION = '1.3.0';
const SOURCES = [
  { name: 'local', wasm: `${BASE}mediapipe/wasm`, model: `${BASE}mediapipe/face_landmarker.task` },
  {
    name: 'cdn',
    wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`,
    model: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  },
] as const;

const MAX_FPS = 30;              // plenty for a pet; keeps older laptops cool
const GESTURE_EVERY = 3;         // run the hand model on every 3rd face frame (~10 fps)
const POSE_EVERY = 3;            // arms every 3rd frame too, one frame after gestures (~10 fps)
const LIGHT_CHECK_MS = 1000;
const CALIBRATE_MS = 1500;       // how long to record the neutral face
const AUTO_CALIBRATE_DELAY = 800; // let the camera's exposure settle first
// v3: start fresh (some phones saved a broken neutral face while tracking was crashing).
// Kept separately for upright (portrait) and sideways (landscape) video: a phone held upright sees your
// face from a different angle than a laptop, so one neutral pose can't serve both.
const calibrationKey = (portrait: boolean) => `face-calibration-v3-${portrait ? 'portrait' : 'landscape'}`;
const guessPortrait = () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
function loadCalibration(key: string): Calibration | null {
  const c = load<Partial<Calibration> | null>(key, null);
  const full = c ? { ...NO_CALIBRATION, ...c } : null; // older saves lack the newer fields
  return plausibleCalibration(full) ? full : null;
}
const MIN_CALIBRATION_FRAMES = 10; // a solid neutral face needs ~10 readings
// Slow phones (3–6 fps) can't fit 10 readings into 1.5 s, which used to make calibration retry forever
// (and read "looking away" the whole time). So keep collecting past 1.5 s until there are enough
// readings, up to this long, and accept a smaller sample if that's all the device can do.
const CALIBRATE_MAX_MS = 5000;
const MIN_CALIBRATION_FRAMES_SLOW = 5;

export type StreamStatus = 'idle' | 'loading' | 'live' | 'mock' | 'replay' | 'error';

async function createLandmarker(delegates: readonly ('GPU' | 'CPU')[] = ['GPU', 'CPU']): Promise<{ landmarker: FaceLandmarker; info: string; wasm: string }> {
  const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
  let lastErr: unknown;
  for (const src of SOURCES) {
    for (const delegate of delegates) {
      try {
        const fileset = await FilesetResolver.forVisionTasks(src.wasm);
        const landmarker = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: src.model, delegate },
          runningMode: 'VIDEO',
          // One face. Asking for 2 made MediaPipe's head-pose solver crash on some phones ("multiple faces"
          // RET_CHECK in procrustes_solver), which stopped tracking. With 1, it follows the most prominent face.
          numFaces: 1,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
          // Slightly lower than the 0.5 defaults so tracking holds on through glasses glare and
          // partial occlusion; the One Euro filter cleans up the extra noise.
          minFaceDetectionConfidence: 0.5,
          minFacePresenceConfidence: 0.4,
          minTrackingConfidence: 0.4,
        });
        return { landmarker, info: `${src.name} ${delegate}`, wasm: src.wasm };
      } catch (e) {
        lastErr = e;
        console.warn(`[face] ${src.name} ${delegate} failed`, e);
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Could not load the face model');
}

/** Index of the face nearest the camera (widest on screen). Bystanders behind the user are ignored. */
export function closestFace(faces: { x: number }[][] | undefined): number {
  if (!faces || faces.length < 2) return 0;
  let best = 0, bestW = -1;
  faces.forEach((pts, i) => {
    let lo = 1, hi = 0;
    for (const p of pts) { if (p.x < lo) lo = p.x; if (p.x > hi) hi = p.x; }
    if (hi - lo > bestW) { bestW = hi - lo; best = i; }
  });
  return best;
}

export function useExpressionStream() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [frames] = useState(createExpressionStore);
  const { publish: emit, subscribe } = frames;
  const [status, setStatus] = useState<StreamStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [engine, setEngine] = useState<string | null>(null);
  const [lighting, setLighting] = useState<Lighting>('unknown');
  const [gestureStatus, setGestureStatus] = useState<'off' | 'loading' | 'on' | 'failed'>('off');
  const [calibrating, setCalibrating] = useState(false);
  const [calibration, setCalibration] = useState<Calibration | null>(() => {
    return loadCalibration(calibrationKey(guessPortrait()));
  });
  const calKeyRef = useRef(calibrationKey(guessPortrait()));
  const stopRef = useRef<() => void>(() => {});
  const startRef = useRef<() => void>(() => {});
  const lastAutoRestart = useRef(0);
  const calibRef = useRef<Calibration>(calibration ?? NO_CALIBRATION);
  const [tuning, setTuningState] = useState<FaceTuning>(loadTuning);
  const tuningRef = useRef<FaceTuning>(tuning);
  const liveRef = useRef(false); // calibration only runs on a real camera
  // Raw frames collected while calibrating; null when not calibrating.
  const collectRef = useRef<{ until: number; deadline: number; frames: ExpressionFrame[]; auto: boolean } | null>(null);

  // Recording + clips
  const [clips, setClips] = useState<Clip[]>(loadClips);
  const [recording, setRecording] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const recRef = useRef<{ frames: ExpressionFrame[]; unsub: () => void; timer: ReturnType<typeof setTimeout> } | null>(null);

  /** Record the user's neutral face for ~1.5 s. Ask them to look at the screen normally. */
  const calibrate = useCallback((auto = false) => {
    const now = performance.now();
    collectRef.current = { until: now + CALIBRATE_MS, deadline: now + CALIBRATE_MAX_MS, frames: [], auto };
    setCalibrating(true);
  }, []);

  /** Change tracking knobs live (debug panel). Flipping a head axis invalidates the calibration, so redo it. */
  const setTuning = useCallback((patch: Partial<FaceTuning>) => {
    const prev = tuningRef.current;
    const next = { ...prev, ...patch };
    tuningRef.current = next;
    setTuningState(next);
    saveTuning(next);
    if (next.signYaw !== prev.signYaw || next.signPitch !== prev.signPitch || next.signRoll !== prev.signRoll || next.signGazeX !== prev.signGazeX) {
      // The old neutral pose was measured with the old directions, so it no longer applies.
      calibRef.current = NO_CALIBRATION;
      setCalibration(null);
      save<Calibration | null>(calKeyRef.current, null);
      if (liveRef.current) calibrate();
    }
  }, [calibrate]);

  const resetTuning = useCallback(() => setTuning(DEFAULT_TUNING), [setTuning]);

  const resetCalibration = useCallback(() => {
    calibRef.current = NO_CALIBRATION;
    setCalibration(null);
    save<Calibration | null>(calKeyRef.current, null);
  }, []);

  const startMock = useCallback(() => {
    stopRef.current();
    setStatus('mock'); setEngine('mock'); setPlaying(null);
    let raf = 0, nextFrame = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t < nextFrame) return;
      const interval = 1000 / MAX_FPS;
      nextFrame = t - nextFrame > interval ? t + interval : nextFrame + interval;
      const s = t / 1000;
      const f: ExpressionFrame = {
        ...NEUTRAL_FRAME, t, faceFound: true,
        smile: (Math.sin(s * 0.7) + 1) / 2,
        mouthOpen: Math.max(0, Math.sin(s * 2.1)) * 0.3,
        blinkL: s % 4 < 0.15 ? 1 : 0, blinkR: s % 4 < 0.15 ? 1 : 0,
        gazeX: Math.sin(s * 0.5) * 0.6, headRoll: Math.sin(s * 0.3) * 0.2,
      };
      emit({ ...f, lookingAway: isLookingAway(f, tuningRef.current), synthetic: true });
    };
    raf = requestAnimationFrame(loop);
    stopRef.current = () => cancelAnimationFrame(raf);
  }, [emit]);

  const start = useCallback(async () => {
    stopRef.current();
    setStatus('loading'); setError(null); setPlaying(null);
    // Browsers only expose the camera on https or localhost. On a plain http LAN address
    // navigator.mediaDevices is undefined, so say that clearly instead of hanging on "loading".
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      const app = inAppBrowser();
      setError(app
        ? `${app}'s built-in browser can't use the camera. Tap ••• or the share button and choose "Open in Safari" (or your browser).`
        : 'Camera needs https or localhost. Open http://localhost:5173, or run with HTTPS=1 for other devices');
      startMock();
      return;
    }
    let stream: MediaStream | undefined;
    let video: HTMLVideoElement | undefined;
    let model: FaceLandmarker | undefined;
    let gestures: GestureRecognizer | null = null;
    let pose: PoseLandmarker | null = null;
    let stopped = false;
    let cancelFrames: (() => void) | undefined;
    const trackEvents = new AbortController();
    stopRef.current = () => {
      if (stopped) return;
      stopped = true;
      liveRef.current = false;
      cancelFrames?.();
      trackEvents.abort();
      stream?.getTracks().forEach(track => track.stop());
      if (video?.srcObject === stream && video) video.srcObject = null;
      model?.close();
      gestures?.close();
      pose?.close();
      collectRef.current = null;
      setCalibrating(false);
      setGestureStatus('off');
      setLighting('unknown');
    };
    const fallback = (e: unknown) => {
      setError(cameraErrorMessage(e));
      if (!frames.getLastTracked()) { startMock(); return; }
      stopRef.current();
      setStatus('error');
      setEngine(null);
      emit({ ...NEUTRAL_FRAME, t: performance.now() });
    };
    try {
      const camera = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        audio: false,
      });
      if (stopped) { camera.getTracks().forEach(track => track.stop()); return; }
      stream = camera;
      // iOS ends the camera when another app takes it, or sometimes after switching apps. Restart once
      // by ourselves instead of falling back to the practice face.
      camera.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (stopped) return;
        if (Date.now() - lastAutoRestart.current > 10_000) { lastAutoRestart.current = Date.now(); setTimeout(() => startRef.current(), 600); }
        else fallback(new Error('Camera disconnected'));
      }, { signal: trackEvents.signal });
      // Start the video right away, while we're still close to the tap: iPhones (Low Power Mode especially)
      // refuse to start a video seconds later, after the model has downloaded.
      const input = videoRef.current ?? document.createElement('video');
      video = input;
      input.setAttribute('playsinline', ''); input.setAttribute('muted', '');
      input.srcObject = camera; input.muted = true; input.playsInline = true;
      await playVideo(input, () => setError('Tap anywhere to start the camera.'), trackEvents.signal);
      setError(null);
      if (stopped) return;
      // Now the real video shape is known: use the neutral face saved for this orientation (or make one).
      {
        const key = calibrationKey(input.videoHeight > input.videoWidth);
        if (key !== calKeyRef.current) {
          calKeyRef.current = key;
          const c = loadCalibration(key);
          calibRef.current = c ?? NO_CALIBRATION;
          setCalibration(c);
        }
      }
      // iPhone: keep the GPU for the face model and the 3D pet; the extras run on the (fast) CPU, so Safari
      // doesn't run out of graphics memory with four GPU users at once.
      const ios = isIOS();
      const extras: readonly ('GPU' | 'CPU')[] = ios ? ['CPU'] : ['GPU', 'CPU'];
      let { landmarker, info, wasm } = await createLandmarker();
      if (stopped) { landmarker.close(); return; }
      model = landmarker;
      // iPhone: the model reads a canvas copy of each frame (reading the <video> directly can give blank frames).
      const frameOf = ios ? makeFrameCopier(input) : () => input;
      let cpuRetry = !info.endsWith('GPU'); // true once we've already fallen back (or started) on CPU
      let rebuilding = false, failures = 0, emptyFrames = 0, everSawFace = false;
      const liveSince = performance.now();
      const rebuild = (delegates?: readonly ('GPU' | 'CPU')[]) => {
        if (rebuilding) return;
        rebuilding = true;
        if (delegates?.length === 1) cpuRetry = true;
        const old = landmarker;
        createLandmarker(delegates).then(r => {
          if (stopped) { r.landmarker.close(); return; }
          landmarker = r.landmarker; model = r.landmarker; info = r.info; setEngine(r.info);
          try { old.close(); } catch { /* already broken */ }
          rebuilding = false;
        }).catch(fallback);
      };
      if (stopped) return;
      setStatus('live'); setEngine(info);
      liveRef.current = true;

      // Gestures load in the background; face tracking doesn't wait for them.
      const smoother = new GestureSmoother();
      const wave = new WaveDetector();
      if (tuningRef.current.gestures) {
        setGestureStatus('loading');
        createGestureRecognizer(wasm, extras)
          .then(g => { if (stopped) g.close(); else { gestures = g; setGestureStatus('on'); } })
          .catch(e => { if (!stopped) { console.warn('[face] gestures unavailable', e); setGestureStatus('failed'); } });
      } else setGestureStatus('off');
      // Arm tracking also loads in the background (shares the gestures on/off switch).
      const armSmoother = new ArmSmoother();
      let arms: ExpressionFrame['arms'];
      let handToFace = false;
      if (tuningRef.current.gestures) {
        createPoseLandmarker(wasm, extras)
          .then(p => { if (stopped) p.close(); else pose = p; })
          .catch(e => console.warn('[face] arm tracking unavailable', e));
      }

      const startedAt = performance.now();
      let autoCalibrated = calibRef.current !== NO_CALIBRATION;
      let badCalibrations = 0;
      let prev = NEUTRAL_FRAME, away = INITIAL_AWAY;
      let frameNo = 0, lastLight = 0;
      let gesture: ExpressionFrame['gesture'];
      let gestureSide: ExpressionFrame['gestureSide'];
      let waving = false;
      let posePoints: ReturnType<PoseLandmarker['detectForVideo']>['landmarks'][number] | undefined;
      const filter = new ExpressionFilter();
      const budget = new TrackingBudget();
      let lastPoseAt = -Infinity;

      const loop = (ts: number) => {
        frameNo++;

        if (ts - lastLight > LIGHT_CHECK_MS) { lastLight = ts; setLighting(measureLighting(input)); }

        let res: ReturnType<FaceLandmarker['detectForVideo']>;
        const faceStart = performance.now();
        const img = frameOf();
        if (rebuilding) return; // a fresh model is loading; skip frames until it's ready
        try { res = landmarker.detectForVideo(img, ts); }
        catch (e) {
          // MediaPipe sometimes fails on one odd frame (e.g. its head-pose solver), and after that the graph
          // can stay broken. Don't stop: rebuild the model and carry on. First on the same chip, then on CPU.
          // Give up (practice face + a plain message) only if that keeps failing.
          console.warn('[face] detection failed, rebuilding', e);
          failures++;
          if (failures > 3) { fallback(new Error('Face tracking keeps failing on this device.')); return; }
          rebuild(failures >= 2 || cpuRetry ? ['CPU'] : undefined);
          return;
        }
        failures = 0;
        // iPhone safety net: if the GPU path has seen nothing at all for the first few seconds, the frames are
        // probably reaching it blank. Switch to CPU once (a no-op cost if you simply weren't in view).
        if (!cpuRetry && ios && res.faceLandmarks.length === 0) {
          if (++emptyFrames > 45 && performance.now() - liveSince > 6000 && !everSawFace) { cpuRetry = true; rebuild(['CPU']); return; }
        } else if (res.faceLandmarks.length) everSawFace = true;
        const stride = budget.record(performance.now() - faceStart);
        const who = closestFace(res.faceLandmarks);
        const facePoints = res.faceLandmarks[who];
        const cats = res.faceBlendshapes?.[who]?.categories;

        // The hand model is the most expensive extra. Skip it while the body tracker can see no hands
        // (most of the time), unless a gesture is still showing and needs to wind down normally.
        const poseFresh = pose !== null && ts - lastPoseAt < 1000;
        const handsMayShow = !poseFresh || handsInView(posePoints) || gesture !== undefined;
        if (gestures && tuningRef.current.gestures && frameNo % (GESTURE_EVERY * stride) === 0 && !handsMayShow) {
          gesture = smoother.update(undefined, 0, ts);
          if (!gesture) { gestureSide = undefined; waving = false; }
        } else if (gestures && tuningRef.current.gestures && frameNo % (GESTURE_EVERY * stride) === 0) {
          try {
            const g = gestures.recognizeForVideo(img, ts);
            const top = g.gestures?.[0]?.[0];
            gesture = smoother.update(top?.categoryName, top?.score ?? 0, ts);
            const wrist = g.landmarks?.[0]?.[0];
            const faceX = facePoints?.[1]?.x ?? 0.5;
            const matches = gesture && wrist && top?.categoryName === gesture && top.score >= GestureSmoother.MIN_SCORE;
            if (matches) gestureSide = matchGestureHand(wrist, posePoints, faceX);
            if (!gesture) gestureSide = undefined;
            const palm = matches && gesture === 'Open_Palm';
            const scale = Math.max(0.08, Math.abs((facePoints?.[263]?.x ?? 0.6) - (facePoints?.[33]?.x ?? 0.4)));
            waving = wave.update(gestureSide, palm ? (wrist.x - faceX) / scale : undefined, ts);
          } catch { /* a dropped gesture frame is fine */ }
        } else if (!tuningRef.current.gestures) { gesture = undefined; gestureSide = undefined; waving = false; }
        // Arms: offset by one frame from gestures so the two models don't run on the same frame.
        if (pose && tuningRef.current.gestures && frameNo % (POSE_EVERY * stride) === 1) {
          try {
            const p = pose.detectForVideo(img, ts);
            posePoints = p.landmarks?.[0];
            lastPoseAt = ts;
            const aspect = input.videoWidth / Math.max(1, input.videoHeight);
            arms = armSmoother.fromLandmarks(posePoints, aspect, ts);
            handToFace = handNearFace(posePoints, aspect);
          } catch { /* a dropped pose frame is fine */ }
        } else if (!tuningRef.current.gestures) { arms = undefined; handToFace = false; }

        // First time a face is seen with no saved calibration, calibrate automatically.
        if (cats && !autoCalibrated && ts - startedAt > AUTO_CALIBRATE_DELAY && !collectRef.current) {
          autoCalibrated = true;
          calibrate(true);
        }
        const col = collectRef.current;
        if (col && ts >= col.until && (col.frames.length >= MIN_CALIBRATION_FRAMES || ts >= col.deadline)) {
          collectRef.current = null;
          setCalibrating(false);
          if (col.frames.length >= MIN_CALIBRATION_FRAMES_SLOW) {
            const c = computeCalibration(col.frames);
            if (plausibleCalibration(c) || badCalibrations >= 2) {
              calibRef.current = c;
              setCalibration(c);
              save(calKeyRef.current, c);
            } else {
              badCalibrations++;            // a glitchy moment: ignore it and try again shortly
              autoCalibrated = false;
            }
          } else if (col.auto) {
            autoCalibrated = false; // face was mostly missing; try again when it's back
          }
        }

        if (!cats) {
          filter.reset();
          away = steadyAway(away, true, ts);
          prev = { ...prev, t: ts, faceFound: false, mouthOpen: 0, mouthWide: 0, mouthPucker: 0,
            lookingAway: away.away, gesture, gestureSide, waving, arms, handToFace };
          emit(prev);
          return;
        }
        const bs: Record<string, number> = {};
        for (const c of cats) bs[c.categoryName] = c.score;
        const tune = tuningRef.current;
        const raw = toFrame(bs, res.facialTransformationMatrixes?.[who]?.data, ts, tune,
          facePoints, input.videoWidth / Math.max(1, input.videoHeight));
        collectRef.current?.frames.push(raw);

        const next = filter.apply(applyCalibration(raw, calibRef.current, tune));
        away = steadyAway(away, isLookingAway(next, tune, gazeTrust(calibRef.current)), ts);
        prev = { ...next, lookingAway: away.away, gesture, gestureSide, waving, arms, handToFace };
        emit(prev);
      };
      cancelFrames = watchVideoFrames(input, MAX_FPS, loop);
    } catch (e) {
      if (!stopped) fallback(e);
    }
  }, [frames, emit, startMock, calibrate]);

  startRef.current = () => { void start(); };

  // Coming back to the app (iPhone pauses or ends the camera in the background): resume it.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !liveRef.current) return;
      const v = videoRef.current;
      const track = (v?.srcObject as MediaStream | null)?.getVideoTracks()[0];
      if (!track || track.readyState === 'ended') startRef.current();
      else if (v?.paused) v.play().catch(() => { /* playVideo's tap prompt covers this on the next start */ });
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const stop = useCallback(() => {
    stopRef.current(); stopRef.current = () => {};
    setStatus('idle'); setEngine(null); setPlaying(null);
    emit(NEUTRAL_FRAME); setError(null);
  }, [emit]);

  // ---- Record / replay ------------------------------------------------------------------------

  const stopRecording = useCallback((name?: string): Clip | null => {
    const rec = recRef.current;
    if (!rec) return null;
    rec.unsub(); clearTimeout(rec.timer);
    recRef.current = null;
    setRecording(false);
    if (rec.frames.length < 10) return null;
    const clip = makeClip(rec.frames, name || `Clip ${new Date().toLocaleTimeString()}`);
    setClips(cs => { const next = [clip, ...cs].slice(0, 12); saveClips(next); return next; });
    return clip;
  }, []);

  /** Record what the pet is showing (numbers only) for up to 20 s. */
  const startRecording = useCallback(() => {
    if (recRef.current) return;
    const frames: ExpressionFrame[] = [];
    const unsub = subscribe(f => { if (f.t > 0) frames.push(f); });
    const timer = setTimeout(() => stopRecording(), MAX_CLIP_MS);
    recRef.current = { frames, unsub, timer };
    setRecording(true);
  }, [subscribe, stopRecording]);

  /** Play a clip through the normal stream, so the pet, check-in and calls all see it. */
  const playClip = useCallback((clip: Clip, loop = true) => {
    stopRef.current();
    const dur = Math.max(1, clipDuration(clip));
    const t0 = performance.now();
    let raf = 0;
    let previous: ExpressionFrame | undefined;
    let previousCycle = -1;
    const tick = () => {
      const now = performance.now();
      const elapsed = now - t0;
      if (!loop && elapsed > dur) { stop(); return; }
      const cycle = Math.floor(elapsed / dur);
      const f = frameAt(clip, elapsed % dur);
      if (f && (f !== previous || cycle !== previousCycle)) {
        previous = f; previousCycle = cycle;
        emit({ ...f, t: now, synthetic: true });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    stopRef.current = () => cancelAnimationFrame(raf);
    setStatus('replay'); setEngine(`replay: ${clip.name}`); setPlaying(clip.id); setError(null);
  }, [emit, stop]);

  const deleteClip = useCallback((id: string) => {
    setClips(cs => { const next = cs.filter(c => c.id !== id); saveClips(next); return next; });
  }, []);

  const addClip = useCallback((clip: Clip) => {
    setClips(cs => { const next = [clip, ...cs].slice(0, 12); saveClips(next); return next; });
  }, []);

  useEffect(() => () => {
    stopRef.current();
    if (recRef.current) {
      recRef.current.unsub();
      clearTimeout(recRef.current.timer);
      recRef.current = null;
    }
  }, []);

  return {
    frames, status, error, videoRef, start, startMock, stop, subscribe,
    /** Which model source/delegate loaded, e.g. "local GPU". For the debug panel. */
    engine,
    /** 'dark' / 'backlit' when the light is bad for tracking (show LIGHTING_HINT). */
    lighting,
    gestureStatus,
    calibrate, calibrating, calibration, resetCalibration,
    tuning, setTuning, resetTuning,
    clips, recording, playing, startRecording, stopRecording, playClip, deleteClip, addClip,
  };
}

export type ExpressionStream = ReturnType<typeof useExpressionStream>;
