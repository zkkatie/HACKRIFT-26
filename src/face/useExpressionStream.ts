// P1: webcam -> on-device MediaPipe FaceLandmarker -> ExpressionFrame stream.
// Falls back to a synthetic "mock" stream if the camera is denied, so P2/P4 can work without a webcam.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExpressionFrame } from '../contracts';
import { NEUTRAL_FRAME } from '../contracts';
import { smooth, toFrame } from './blendshapes';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export type StreamStatus = 'idle' | 'loading' | 'live' | 'mock' | 'error';
type Listener = (f: ExpressionFrame) => void;

export function useExpressionStream() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [frame, setFrame] = useState<ExpressionFrame>(NEUTRAL_FRAME);
  const [status, setStatus] = useState<StreamStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const listeners = useRef(new Set<Listener>());
  const stopRef = useRef<() => void>(() => {});

  const emit = useCallback((f: ExpressionFrame) => {
    setFrame(f);
    listeners.current.forEach(l => l(f));
  }, []);

  /** Subscribe without re-rendering (used by the call to send frames). */
  const subscribe = useCallback((l: Listener) => {
    listeners.current.add(l);
    return () => { listeners.current.delete(l); };
  }, []);

  const startMock = useCallback(() => {
    stopRef.current();
    setStatus('mock');
    let raf = 0;
    const loop = () => {
      const t = performance.now(), s = t / 1000;
      emit({
        ...NEUTRAL_FRAME, t, faceFound: true,
        smile: (Math.sin(s * 0.7) + 1) / 2,
        mouthOpen: Math.max(0, Math.sin(s * 2.1)) * 0.3,
        blinkL: s % 4 < 0.15 ? 1 : 0, blinkR: s % 4 < 0.15 ? 1 : 0,
        gazeX: Math.sin(s * 0.5) * 0.6, headRoll: Math.sin(s * 0.3) * 0.2,
        lookingAway: Math.sin(s * 0.5) > 0.9,
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    stopRef.current = () => cancelAnimationFrame(raf);
  }, [emit]);

  const start = useCallback(async () => {
    stopRef.current();
    setStatus('loading'); setError(null);
    try {
      const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(WASM);
      const landmarker = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
      const video = videoRef.current ?? document.createElement('video');
      video.srcObject = stream; video.muted = true; video.playsInline = true;
      await video.play();
      setStatus('live');

      let prev = NEUTRAL_FRAME, raf = 0, lastTs = -1;
      const loop = () => {
        const ts = performance.now();
        if (video.readyState >= 2 && ts !== lastTs) {
          lastTs = ts;
          const res = landmarker.detectForVideo(video, ts);
          const cats = res.faceBlendshapes?.[0]?.categories;
          if (cats) {
            const bs: Record<string, number> = {};
            for (const c of cats) bs[c.categoryName] = c.score;
            prev = smooth(prev, toFrame(bs, res.facialTransformationMatrixes?.[0]?.data, ts));
          } else {
            prev = { ...prev, t: ts, faceFound: false, lookingAway: true };
          }
          emit(prev);
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      stopRef.current = () => {
        cancelAnimationFrame(raf);
        stream.getTracks().forEach(tr => tr.stop());
        landmarker.close();
      };
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      startMock(); // demo never dies: fall back to the synthetic stream
    }
  }, [emit, startMock]);

  const stop = useCallback(() => { stopRef.current(); stopRef.current = () => {}; setStatus('idle'); }, []);

  useEffect(() => () => stopRef.current(), []);

  return { frame, status, error, videoRef, start, startMock, stop, subscribe };
}

export type ExpressionStream = ReturnType<typeof useExpressionStream>;
