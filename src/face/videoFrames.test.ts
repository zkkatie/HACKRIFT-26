import { describe, expect, it } from 'vitest';
import { watchVideoFrames } from './videoFrames';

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
