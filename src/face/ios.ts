// P1: iPhone / iPad camera helpers. Every browser on iOS (Safari, Chrome, Firefox) is Apple's WebKit,
// which has camera rules Android doesn't:
// - A <video> only plays without a tap if it starts soon after one. Low Power Mode is stricter still.
// - Sending a <video> straight to the GPU model can give blank frames on some iOS versions; copying each
//   frame to a canvas first is the reliable path.
// - Many in-app browsers (Instagram, Facebook, TikTok, LINE, WeChat) have no camera at all.
// - Switching apps stops or pauses the camera.

export function isIOS(ua = navigator.userAgent, platform = navigator.platform, touch = navigator.maxTouchPoints): boolean {
  // iPadOS 13+ pretends to be a Mac; a Mac with a touch screen is an iPad.
  return /iP(hone|ad|od)/.test(ua) || (platform === 'MacIntel' && touch > 1);
}

/** In-app browsers that usually block the camera. (Telegram and WhatsApp open Safari's own view, which works.) */
export function inAppBrowser(ua = navigator.userAgent): string | null {
  const known: [RegExp, string][] = [
    [/Instagram/i, 'Instagram'], [/FBAN|FBAV|FB_IAB/i, 'Facebook'], [/musical_ly|TikTok|BytedanceWebview/i, 'TikTok'],
    [/\bLine\//i, 'LINE'], [/MicroMessenger/i, 'WeChat'], [/Snapchat/i, 'Snapchat'],
  ];
  return known.find(([re]) => re.test(ua))?.[1] ?? null;
}

/** Plain-words camera errors, with the exact steps for iPhone where they differ. */
export function cameraErrorMessage(e: unknown, ios = isIOS()): string {
  const name = (e as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return ios
      ? 'Camera is blocked. In Safari tap "aA" in the address bar > Website Settings > Camera > Allow, then try again. (Settings > Apps > Safari > Camera also controls this.)'
      : 'Camera is blocked. Click the camera icon in the address bar, allow it, then try again.';
  }
  if (name === 'NotReadableError' || name === 'AbortError') return 'The camera is busy in another app (FaceTime, Zoom, another tab). Close it and try again.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No front camera was found on this device.';
  const msg = e instanceof Error ? e.message : String(e);
  // Never show MediaPipe's internal stack traces to people.
  if (/CalculatorGraph|RET_CHECK|INTERNAL:|mediapipe/i.test(msg)) return 'Face tracking hit a problem on this device. Tap "Turn on" to try again.';
  return msg.length > 160 ? `${msg.slice(0, 157)}...` : msg;
}

/**
 * Start a <video>. If the browser refuses because too long has passed since the tap (iPhone, Low Power
 * Mode), call onNeedTap and wait for the next tap anywhere, then try again.
 */
export async function playVideo(video: HTMLVideoElement, onNeedTap: () => void, signal?: AbortSignal): Promise<void> {
  try { await video.play(); return; }
  catch (e) {
    if ((e as { name?: string })?.name !== 'NotAllowedError') throw e;
  }
  onNeedTap();
  await new Promise<void>((resolve, reject) => {
    const onTap = () => {
      video.play().then(() => { cleanup(); resolve(); }).catch(() => { /* keep waiting for another tap */ });
    };
    const cleanup = () => { window.removeEventListener('pointerdown', onTap, true); window.removeEventListener('touchend', onTap, true); };
    window.addEventListener('pointerdown', onTap, true);
    window.addEventListener('touchend', onTap, true);
    signal?.addEventListener('abort', () => { cleanup(); reject(new Error('stopped')); });
  });
}

/**
 * Copies the current video frame into a canvas and returns it, for browsers where the model can't read the
 * <video> directly (iPhone). About 1 ms a frame at 640x480.
 */
export function makeFrameCopier(video: HTMLVideoElement): () => HTMLCanvasElement | HTMLVideoElement {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
  if (!ctx) return () => video;
  return () => {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) return video;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.drawImage(video, 0, 0, w, h);
    return canvas;
  };
}
