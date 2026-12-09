import { describe, expect, it } from 'vitest';
import { cameraErrorMessage, inAppBrowser, isIOS } from './ios';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD_AS_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

describe('iPhone detection', () => {
  it('spots iPhones and iPads (including iPads that say they are Macs)', () => {
    expect(isIOS(IPHONE, 'iPhone', 5)).toBe(true);
    expect(isIOS(IPAD_AS_MAC, 'MacIntel', 5)).toBe(true);
    expect(isIOS(IPAD_AS_MAC, 'MacIntel', 0)).toBe(false); // a real Mac
    expect(isIOS(ANDROID, 'Linux armv8l', 5)).toBe(false);
  });
  it('spots in-app browsers that block the camera, but not Safari', () => {
    expect(inAppBrowser(IPHONE + ' Instagram 300.0')).toBe('Instagram');
    expect(inAppBrowser(IPHONE + ' [FBAN/FBIOS;FBAV/450.0]')).toBe('Facebook');
    expect(inAppBrowser(IPHONE)).toBeNull();
  });
});

describe('camera error messages', () => {
  const err = (name: string) => Object.assign(new Error('raw'), { name });
  it('gives iPhone-specific steps when the camera is blocked', () => {
    expect(cameraErrorMessage(err('NotAllowedError'), true)).toMatch(/aA.*Website Settings.*Camera/);
    expect(cameraErrorMessage(err('NotAllowedError'), false)).toMatch(/address bar/);
  });
  it('explains a busy or missing camera', () => {
    expect(cameraErrorMessage(err('NotReadableError'), true)).toMatch(/another app/);
    expect(cameraErrorMessage(err('NotFoundError'), true)).toMatch(/No front camera/);
    expect(cameraErrorMessage(new Error('something else'), true)).toBe('something else');
  });
});

describe('raw MediaPipe errors', () => {
  it('are replaced with a plain message', () => {
    const raw = new Error('INTERNAL: CalculatorGraph::Run() failed: Calculator::Process() for node "mediapipe_tasks_vision_face_landmarker" failed: RET_CHECK failure (third_party/mediapipe/tasks/cc/vision/face_geometry/libs/procrustes_solver.cc:207)');
    expect(cameraErrorMessage(raw, false)).toBe('Face tracking hit a problem on this device. Tap "Turn on" to try again.');
  });
});
