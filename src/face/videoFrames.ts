import type { CSSProperties } from 'react';

/**
 * The camera <video> is never shown, but it must stay "rendered": iPhone Safari stops handing out
 * frames (and frame callbacks) for a video with display:none, so the pet would never move.
 */
export const HIDDEN_VIDEO_STYLE: CSSProperties = {
  position: 'fixed', left: 0, top: 0, width: 1, height: 1, opacity: 0, pointerEvents: 'none', zIndex: -1,
};

/** How long to wait for the first frame callback before falling back to the display clock. */
export const FRAME_CALLBACK_GRACE_MS = 1000;

/** Track decoded frames at a bounded rate, with a display callback on older browsers. */
export function watchVideoFrames(video: HTMLVideoElement, maxFps: number, process: (time: number) => void) {
  const interval = 1 / maxFps;
  // Allow small camera timestamp variations around exactly 30 fps.
  const tolerance = interval * 0.12;
  let decoded = typeof video.requestVideoFrameCallback === 'function' && typeof video.cancelVideoFrameCallback === 'function';
  let callback = 0;
  let active = true;
  let ticked = false;
  let lastMediaTime = -1;
  let nextMediaTime = 0;
  const schedule = () => {
    callback = decoded
      ? video.requestVideoFrameCallback((time, metadata) => tick(time, metadata.mediaTime))
      : requestAnimationFrame(time => tick(time, video.currentTime));
  };
  const tick = (time: number, mediaTime: number) => {
    if (!active) return;
    ticked = true;
    schedule();
    if (video.readyState < 2 || mediaTime === lastMediaTime) return;
    // If playback restarts or drops frames, resume from the newest frame instead of catching up.
    if (mediaTime < lastMediaTime || mediaTime - nextMediaTime > interval) nextMediaTime = mediaTime;
    lastMediaTime = mediaTime;
    if (mediaTime + tolerance < nextMediaTime) return;
    nextMediaTime += interval;
    process(time);
  };
  schedule();
  // Some browsers (iPhone Safari) offer frame callbacks but never call them for a camera stream.
  // If none has arrived after a second, poll the video on the display clock instead.
  const watchdog = decoded ? setTimeout(() => {
    if (!active || ticked) return;
    video.cancelVideoFrameCallback(callback);
    decoded = false;
    schedule();
  }, FRAME_CALLBACK_GRACE_MS) : undefined;
  return () => {
    active = false;
    clearTimeout(watchdog);
    if (decoded) video.cancelVideoFrameCallback(callback);
    else cancelAnimationFrame(callback);
  };
}
