import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRAME_CALLBACK_GRACE_MS, watchVideoFrames } from './videoFrames';

function decodedVideo() {
  let next: VideoFrameRequestCallback | undefined;
  const video = {
    readyState: 2,
    requestVideoFrameCallback(callback: VideoFrameRequestCallback) { next = callback; return 1; },
    cancelVideoFrameCallback() { next = undefined; },
  };
  return {
    video: video as unknown as HTMLVideoElement,
    emit: (mediaTime: number) => next?.(mediaTime * 1000, { mediaTime } as VideoFrameCallbackMetadata),
  };
}

describe('decoded video scheduling', () => {
  it('keeps nearly 30 fps despite timestamp jitter and stops on cancellation', () => {
    const source = decodedVideo();
    const processed: number[] = [];
    const stop = watchVideoFrames(source.video, 30, time => processed.push(time));
    for (let i = 0; i < 30; i++) source.emit(i / 30 + (i % 2) * 0.001);
    expect(processed).toHaveLength(30);
    stop();
    source.emit(1.1);
    expect(processed).toHaveLength(30);
  });

  it('caps high-frame-rate cameras and does not run inference twice on the same frame', () => {
    const source = decodedVideo();
    const processed: number[] = [];
    watchVideoFrames(source.video, 30, time => processed.push(time));
    for (let i = 0; i < 60; i++) {
      source.emit(i / 60);
      source.emit(i / 60);
    }
    expect(processed).toHaveLength(30);
  });
});

describe('browsers that never call the frame callback (iPhone Safari)', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  function displayClock() {
    let next: FrameRequestCallback | undefined;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { next = cb; return 7; });
    vi.stubGlobal('cancelAnimationFrame', () => { next = undefined; });
    return { frame: (time: number) => next?.(time), pending: () => next !== undefined };
  }

  it('switches to the display clock after a second of silence, and keeps tracking', () => {
    vi.useFakeTimers();
    const clock = displayClock();
    const source = decodedVideo();
    const video = source.video as HTMLVideoElement & { currentTime: number };
    const processed: number[] = [];
    watchVideoFrames(video, 30, time => processed.push(time));
    vi.advanceTimersByTime(FRAME_CALLBACK_GRACE_MS - 1);
    expect(clock.pending()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(clock.pending()).toBe(true);
    for (let i = 0; i < 30; i++) { video.currentTime = i / 30; clock.frame(i * 33); }
    expect(processed).toHaveLength(30);
    source.emit(5); // a late frame callback no longer counts twice
    expect(processed).toHaveLength(30);
  });

  it('stays on frame callbacks when they arrive, and stopping early clears the timer', () => {
    vi.useFakeTimers();
    const clock = displayClock();
    const source = decodedVideo();
    const processed: number[] = [];
    watchVideoFrames(source.video, 30, time => processed.push(time));
    source.emit(0);
    vi.advanceTimersByTime(FRAME_CALLBACK_GRACE_MS * 2);
    expect(clock.pending()).toBe(false);
    expect(processed).toHaveLength(1);

    const quiet = decodedVideo();
    const stop = watchVideoFrames(quiet.video, 30, () => {});
    stop();
    vi.advanceTimersByTime(FRAME_CALLBACK_GRACE_MS * 2);
    expect(clock.pending()).toBe(false);
  });
});
