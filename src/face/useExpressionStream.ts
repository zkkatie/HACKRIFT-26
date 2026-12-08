// P1: webcam -> on-device MediaPipe FaceLandmarker -> ExpressionFrame stream.
// Falls back to a synthetic "mock" stream if the camera is denied, so P2/P4 can work without a webcam.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import type { ExpressionFrame } from '../contracts';
import { NEUTRAL_FRAME } from '../contracts';
import { load, save } from '../storage';
import {
  applyCalibration, computeCalibration, ExpressionFilter, INITIAL_AWAY, isLookingAway, NO_CALIBRATION, steadyAway, toFrame,
  type Calibration,
} from './blendshapes';
import { DEFAULT_TUNING, loadTuning, saveTuning, type FaceTuning } from './tuning';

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
const CALIBRATE_MS = 1500;       // how long to record the neutral face
const AUTO_CALIBRATE_DELAY = 800; // let the camera's exposure settle first
// v2: calibrations saved before the direction fixes are wrong, so start fresh.
const CALIBRATION_KEY = 'face-calibration-v2';
const MIN_CALIBRATION_FRAMES = 10; // ~1/3 of the window must actually see a face

export type StreamStatus = 'idle' | 'loading' | 'live' | 'mock' | 'error';
type Listener = (f: ExpressionFrame) => void;

async function createLandmarker(): Promise<{ landmarker: FaceLandmarker; info: string }> {
  const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
  let lastErr: unknown;
  for (const src of SOURCES) {
    for (const delegate of ['GPU', 'CPU'] as const) {
      try {
        const fileset = await FilesetResolver.forVisionTasks(src.wasm);
        const landmarker = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: src.model, delegate },
          runningMode: 'VIDEO',
          numFaces: 1,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
        });
        return { landmarker, info: `${src.name} ${delegate}` };
      } catch (e) {
        lastErr = e;
        console.warn(`[face] ${src.name} ${delegate} failed`, e);
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Could not load the face model');
}

export function useExpressionStream() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [frame, setFrame] = useState<ExpressionFrame>(NEUTRAL_FRAME);
  const [status, setStatus] = useState<StreamStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [engine, setEngine] = useState<string | null>(null);
  const [calibrating, setCalibrating] = useState(false);
  const [calibration, setCalibration] = useState<Calibration | null>(() => load<Calibration | null>(CALIBRATION_KEY, null));
  const listeners = useRef(new Set<Listener>());
  const stopRef = useRef<() => void>(() => {});
  const calibRef = useRef<Calibration>(calibration ?? NO_CALIBRATION);
  const [tuning, setTuningState] = useState<FaceTuning>(loadTuning);
  const tuningRef = useRef<FaceTuning>(tuning);
  const liveRef = useRef(false); // calibration only runs on a real camera
  // Raw frames collected while calibrating; null when not calibrating.
  const collectRef = useRef<{ until: number; frames: ExpressionFrame[]; auto: boolean } | null>(null);

  const emit = useCallback((f: ExpressionFrame) => {
    setFrame(f);
    listeners.current.forEach(l => l(f));
  }, []);

  /** Subscribe without re-rendering (used by the call to send frames). */
  const subscribe = useCallback((l: Listener) => {
    listeners.current.add(l);
    return () => { listeners.current.delete(l); };
  }, []);

  /** Record the user's neutral face for ~1.5 s. Ask them to look at the screen normally. */
  const calibrate = useCallback((auto = false) => {
    collectRef.current = { until: performance.now() + CALIBRATE_MS, frames: [], auto };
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
      save<Calibration | null>(CALIBRATION_KEY, null);
      if (liveRef.current) calibrate();
    }
  }, [calibrate]);

  const resetTuning = useCallback(() => setTuning(DEFAULT_TUNING), [setTuning]);

  const resetCalibration = useCallback(() => {
    calibRef.current = NO_CALIBRATION;
    setCalibration(null);
    save<Calibration | null>(CALIBRATION_KEY, null);
  }, []);

  const startMock = useCallback(() => {
    stopRef.current();
    setStatus('mock'); setEngine('mock');
    let raf = 0;
    const loop = () => {
      const t = performance.now(), s = t / 1000;
      const f: ExpressionFrame = {
        ...NEUTRAL_FRAME, t, faceFound: true,
        smile: (Math.sin(s * 0.7) + 1) / 2,
        mouthOpen: Math.max(0, Math.sin(s * 2.1)) * 0.3,
        blinkL: s % 4 < 0.15 ? 1 : 0, blinkR: s % 4 < 0.15 ? 1 : 0,
        gazeX: Math.sin(s * 0.5) * 0.6, headRoll: Math.sin(s * 0.3) * 0.2,
      };
      emit({ ...f, lookingAway: isLookingAway(f, tuningRef.current) });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    stopRef.current = () => cancelAnimationFrame(raf);
  }, [emit]);

  const start = useCallback(async () => {
    stopRef.current();
    setStatus('loading'); setError(null);
    // Browsers only expose the camera on https or localhost. On a plain http LAN address
    // navigator.mediaDevices is undefined, so say that clearly instead of hanging on "loading".
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError('Camera needs https or localhost. Open http://localhost:5173, or run with HTTPS=1 for other devices');
      startMock();
      return;
    }
    // Load the model and open the camera at the same time.
    const camPromise = navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
    camPromise.catch(() => {}); // handled below; avoids an "unhandled rejection" if the model fails first
    try {
      const [{ landmarker, info }, stream] = await Promise.all([createLandmarker(), camPromise]);
      const video = videoRef.current ?? document.createElement('video');
      video.srcObject = stream; video.muted = true; video.playsInline = true;
      await video.play();
      setStatus('live'); setEngine(info);
      liveRef.current = true;

      const liveStream = stream;
      const startedAt = performance.now();
      let autoCalibrated = calibRef.current !== NO_CALIBRATION;
      let prev = NEUTRAL_FRAME, away = INITIAL_AWAY, raf = 0, lastTs = -1, lastVideoTime = -1;
      const filter = new ExpressionFilter();

      const loop = () => {
        raf = requestAnimationFrame(loop);
        const ts = performance.now();
        // Skip if no new camera frame yet (running the model twice on one frame wastes time), or over the fps cap.
        if (video.readyState < 2 || video.currentTime === lastVideoTime || ts - lastTs < 1000 / MAX_FPS) return;
        lastTs = ts; lastVideoTime = video.currentTime;

        const res = landmarker.detectForVideo(video, ts);
        const cats = res.faceBlendshapes?.[0]?.categories;

        // First time a face is seen with no saved calibration, calibrate automatically.
        if (cats && !autoCalibrated && ts - startedAt > AUTO_CALIBRATE_DELAY && !collectRef.current) {
          autoCalibrated = true;
          calibrate(true);
        }
        const col = collectRef.current;
        if (col && ts >= col.until) {
          collectRef.current = null;
          setCalibrating(false);
          if (col.frames.length >= MIN_CALIBRATION_FRAMES) {
            const c = computeCalibration(col.frames);
            calibRef.current = c;
            setCalibration(c);
            save(CALIBRATION_KEY, c);
          } else if (col.auto) {
            autoCalibrated = false; // face was mostly missing; try again when it's back
          }
        }

        if (!cats) {
          filter.reset();
          away = steadyAway(away, true, ts);
          prev = { ...prev, t: ts, faceFound: false, lookingAway: away.away };
          emit(prev);
          return;
        }
        const bs: Record<string, number> = {};
        for (const c of cats) bs[c.categoryName] = c.score;
        const tune = tuningRef.current;
        const raw = toFrame(bs, res.facialTransformationMatrixes?.[0]?.data, ts, tune);
        collectRef.current?.frames.push(raw);

        const next = filter.apply(applyCalibration(raw, calibRef.current, tune));
        away = steadyAway(away, isLookingAway(next, tune), ts);
        prev = { ...next, lookingAway: away.away };
        emit(prev);
      };
      raf = requestAnimationFrame(loop);
      stopRef.current = () => {
        liveRef.current = false;
        cancelAnimationFrame(raf);
        liveStream.getTracks().forEach(tr => tr.stop());
        landmarker.close();
        collectRef.current = null;
        setCalibrating(false);
      };
    } catch (e) {
      // Release the camera if it opened but the model (or playback) failed.
      camPromise.then(s => s.getTracks().forEach(tr => tr.stop())).catch(() => {});
      setError(e instanceof Error ? e.message : String(e));
      startMock(); // demo never dies: fall back to the synthetic stream
    }
  }, [emit, startMock, calibrate]);

  const stop = useCallback(() => { stopRef.current(); stopRef.current = () => {}; setStatus('idle'); setEngine(null); }, []);

  useEffect(() => () => stopRef.current(), []);

  return {
    frame, status, error, videoRef, start, startMock, stop, subscribe,
    /** Which model source/delegate loaded, e.g. "local GPU". For the debug panel. */
    engine,
    calibrate, calibrating, calibration, resetCalibration,
    tuning, setTuning, resetTuning,
  };
}

export type ExpressionStream = ReturnType<typeof useExpressionStream>;
