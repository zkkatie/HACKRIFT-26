import type { CSSProperties } from 'react';

/**
 * The camera <video> is never meant to be seen, but Safari must believe it is visible:
 * - display:none: iPhone Safari never hands out frames.
 * - opacity 0 or 1x1 px: Safari's power saving pauses a muted video it thinks is invisible, a moment after
 *   it starts. Tracking then freezes at 0 fps while the camera light stays on.
 * So: a 4x3 px square in the bottom corner at 1% opacity. Nobody can see it; Safari counts it as on screen.
 */
export const HIDDEN_VIDEO_STYLE: CSSProperties = {
  position: 'fixed', right: 0, bottom: 0, width: 4, height: 3, opacity: 0.01, pointerEvents: 'none', zIndex: 2147483000,
};

/** No processed frame for this long while active = stalled: restart the video and change how we wait. */
export const STALL_MS = 1000;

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
  let lastProcessed = performance.now();
  let lastProgress = performance.now();
  const tick = (time: number, mediaTime: number) => {
    if (!active) return;
    ticked = true;
    schedule();
    if (video.readyState < 2) return;
    if (mediaTime === lastMediaTime) {
      // Display-clock mode: if Safari stops advancing currentTime but the video is still playing, don't
      // freeze. Keep processing at the target rate (the model sees the newest frame the video has).
      if (decoded || performance.now() - lastProgress < STALL_MS || performance.now() - lastProcessed < interval * 1000) return;
    } else lastProgress = performance.now();
    // If playback restarts or drops frames, resume from the newest frame instead of catching up.
    if (mediaTime < lastMediaTime || mediaTime - nextMediaTime > interval) nextMediaTime = mediaTime;
    lastMediaTime = mediaTime;
    if (mediaTime + tolerance < nextMediaTime) return;
    nextMediaTime += interval;
    lastProcessed = performance.now();
    try { process(time); } catch (e) { console.warn('[face] frame failed', e); }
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
  // Ongoing stall guard (not just at start): iPhone Safari can pause the video or stop frame callbacks
  // later on. If nothing was processed for a second, restart playback and switch to the display clock.
  const guard = setInterval(() => {
    if (!active || performance.now() - lastProcessed < STALL_MS) return;
    if (video.paused) video.play().catch(() => { /* needs a tap: the next tap anywhere resumes it */ });
    if (decoded) { video.cancelVideoFrameCallback(callback); decoded = false; schedule(); }
    lastProcessed = performance.now(); // give the restart a moment before trying again
    stalls++;
  }, 500);
  let stalls = 0;
  const resumeOnTap = () => { if (active && video.paused) video.play().catch(() => {}); };
  const win = typeof window === 'undefined' ? undefined : window;
  win?.addEventListener('pointerdown', resumeOnTap, true);
  return () => {
    active = false;
    clearInterval(guard);
    win?.removeEventListener('pointerdown', resumeOnTap, true);
    clearTimeout(watchdog);
    if (decoded) video.cancelVideoFrameCallback(callback);
    else cancelAnimationFrame(callback);
  };
}
