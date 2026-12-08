/** Track decoded frames at a bounded rate, with a display callback on older browsers. */
export function watchVideoFrames(video: HTMLVideoElement, maxFps: number, process: (time: number) => void) {
  const interval = 1 / maxFps;
  // Allow small camera timestamp variations around exactly 30 fps.
  const tolerance = interval * 0.12;
  const decoded = typeof video.requestVideoFrameCallback === 'function' && typeof video.cancelVideoFrameCallback === 'function';
  let callback = 0;
  let active = true;
  let lastMediaTime = -1;
  let nextMediaTime = 0;
  const schedule = () => {
    callback = decoded
      ? video.requestVideoFrameCallback((time, metadata) => tick(time, metadata.mediaTime))
      : requestAnimationFrame(time => tick(time, video.currentTime));
  };
  const tick = (time: number, mediaTime: number) => {
    if (!active) return;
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
  return () => {
    active = false;
    if (decoded) video.cancelVideoFrameCallback(callback);
    else cancelAnimationFrame(callback);
  };
}
