import { describe, expect, it } from 'vitest';
import { NEUTRAL_FRAME, type ExpressionFrame } from '../contracts';
import { applyCalibration, computeCalibration, gazeTrust, isLookingAway, NO_CALIBRATION } from './blendshapes';
import { assessLighting } from './lighting';
import { GestureSmoother, WaveDetector } from './gestures';
import { ArmSmoother, matchGestureHand } from './pose';
import { clipDuration, frameAt, makeClip, parseClip } from './clips';
import { demoClip } from './demoClip';
import { CueDetector } from './cues';
import { FaceSignalAccumulator } from './wellbeing';
import { MouthFromVoice } from '../voice/voiceDisguise';
import { closestFace } from './useExpressionStream';
import { computeTrend } from '../checkin/baseline';
import { mockHistory } from '../checkin/mockHistory';

const frame = (p: Partial<ExpressionFrame>): ExpressionFrame => ({ ...NEUTRAL_FRAME, faceFound: true, ...p });

describe('glasses support', () => {
  it('learns a half-closed resting eyelid and rebases it to open', () => {
    const c = computeCalibration(Array.from({ length: 20 }, () => frame({ blinkL: 0.35, blinkR: 0.3 })));
    expect(c.blinkL).toBeCloseTo(0.35);
    const open = applyCalibration(frame({ blinkL: 0.35, blinkR: 0.3 }), c);
    expect(open.blinkL).toBeCloseTo(0);
    expect(applyCalibration(frame({ blinkL: 1, blinkR: 1 }), c).blinkL).toBeCloseTo(1);
  });

  it('caps the resting eyelid so a blink during calibration cannot break closing', () => {
    expect(computeCalibration([frame({ blinkL: 0.9 })]).blinkL).toBe(0.5);
  });

  it('trusts the eyes less when they were jumpy while holding still', () => {
    const steady = computeCalibration(Array.from({ length: 20 }, () => frame({ gazeX: 0.1 })));
    const jumpy = computeCalibration(Array.from({ length: 20 }, (_, i) => frame({ gazeX: i % 2 ? 0.4 : -0.4 })));
    expect(gazeTrust(steady)).toBe(1);
    expect(gazeTrust(jumpy)).toBe(0);
    // With zero trust, an eyes-only glance doesn't count as looking away.
    expect(isLookingAway(frame({ gazeX: 0.9 }), undefined, 0)).toBe(false);
    expect(isLookingAway(frame({ gazeX: 0.9 }), undefined, 1)).toBe(true);
  });

  it('old saved calibrations without the new fields still work', () => {
    expect(gazeTrust({ ...NO_CALIBRATION })).toBe(1);
  });
});

describe('assessLighting', () => {
  it('flags dark rooms and bright windows behind you', () => {
    expect(assessLighting(40, 45)).toBe('dark');
    expect(assessLighting(90, 220)).toBe('backlit');
    expect(assessLighting(130, 140)).toBe('ok');
  });
});

describe('GestureSmoother', () => {
  it('needs a steady, confident gesture before showing it', () => {
    const g = new GestureSmoother();
    expect(g.update('Thumb_Up', 0.9, 0)).toBeUndefined();
    expect(g.update('Thumb_Up', 0.4, 100)).toBeUndefined(); // low confidence resets
    expect(g.update('Thumb_Up', 0.9, 200)).toBeUndefined();
    expect(g.update('Thumb_Up', 0.9, 500)).toBe('Thumb_Up');
  });

  it('lingers briefly after the hand drops, then clears', () => {
    const g = new GestureSmoother();
    g.update('Open_Palm', 0.9, 0);
    g.update('Open_Palm', 0.9, 300);
    expect(g.update('None', 0.9, 600)).toBe('Open_Palm');
    expect(g.update('None', 0.9, 1400)).toBeUndefined();
  });
});

describe('natural hand tracking', () => {
  it('requires a reversal for a wave and resets when the selected hand changes', () => {
    const wave = new WaveDetector();
    for (const t of [0, 100, 200, 300]) expect(wave.update('l', 0.2, t)).toBe(false);
    expect(wave.update('l', 0.45, 400)).toBe(false);
    expect(wave.update('l', 0.19, 500)).toBe(true);
    expect(wave.update('r', 0.43, 600)).toBe(false);
  });

  it('uses the posed wrist when the hands cross', () => {
    const points = Array.from({ length: 17 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
    points[15] = { x: 0.25, y: 0.58, z: 0, visibility: 1 };
    points[16] = { x: 0.70, y: 0.50, z: 0, visibility: 1 };
    expect(matchGestureHand({ x: 0.26, y: 0.57 }, points)).toBe('l');
    expect(matchGestureHand({ x: 0.70, y: 0.50 }, points)).toBe('r');
  });

  it('holds a bent elbow through a briefly hidden wrist, then eases it straight', () => {
    const points = Array.from({ length: 17 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
    points[11] = { x: 0.6, y: 0.3, z: 0, visibility: 1 };
    points[13] = { x: 0.6, y: 0.45, z: 0, visibility: 1 };
    points[15] = { x: 0.75, y: 0.45, z: 0, visibility: 1 };
    const tracker = new ArmSmoother();
    const bent = tracker.fromLandmarks(points, 1, 0)?.l;
    expect(bent?.[1]).toBeCloseTo(-Math.PI / 2);
    points[15].visibility = 0;
    expect(tracker.fromLandmarks(points, 1, 100)?.l?.[1]).toBeCloseTo(bent![1]);
    for (const t of [300, 500, 650, 750, 850, 950]) tracker.fromLandmarks(points, 1, t);
    expect(Math.abs(tracker.fromLandmarks(points, 1, 1050)?.l?.[1] ?? Infinity)).toBeLessThan(0.07);
  });
});

describe('clips', () => {
  const frames = Array.from({ length: 30 }, (_, i) => frame({ t: 1000 + i * 33, smile: i / 30 }));
  const clip = makeClip(frames, 'Happy');

  it('stores times from zero and rounds values', () => {
    expect(clip.frames[0].t).toBe(0);
    expect(clipDuration(clip)).toBe(29 * 33);
  });

  it('finds the frame for any moment', () => {
    expect(frameAt(clip, 0)?.t).toBe(0);
    expect(frameAt(clip, 50)?.t).toBe(33);
    expect(frameAt(clip, 99999)?.t).toBe(29 * 33);
  });

  it('round-trips through a file and rejects other files', () => {
    expect(parseClip(JSON.stringify(clip))?.frames.length).toBe(30);
    expect(parseClip('{"hello":1}')).toBeNull();
    expect(parseClip('not json')).toBeNull();
  });

  it('preserves mouth shapes, arms and hand-to-face cues in demo clips', () => {
    const recorded = makeClip([frame({
      t: 1000, mouthPucker: 0.6, mouthWide: 0.2, arms: { r: [1.2, 0.5] }, handToFace: true,
    })], 'Demo');
    expect(frameAt(parseClip(JSON.stringify(recorded))!, 0)).toMatchObject({
      mouthPucker: 0.6, mouthWide: 0.2, arms: { r: [1.2, 0.5] }, handToFace: true,
    });
  });

  it('preserves hand side and movement in clips', () => {
    const recorded = makeClip([frame({ gesture: 'Open_Palm', gestureSide: 'l', waving: true })], 'Wave');
    expect(parseClip(JSON.stringify(recorded))?.frames[0]).toMatchObject({
      gesture: 'Open_Palm', gestureSide: 'l', waving: true,
    });
  });

  it('rejects clips with damaged or out-of-order frames anywhere in the recording', () => {
    expect(parseClip(JSON.stringify({ ...clip, frames: [...clip.frames, null] }))).toBeNull();
    expect(parseClip(JSON.stringify({ ...clip, frames: [...clip.frames].reverse() }))).toBeNull();
  });

  it('includes winks, distinct mouth shapes, arm motion and cues in the bundled demo', () => {
    expect(demoClip).not.toBeNull();
    const frames = demoClip!.frames;
    expect(frames.some(f => f.blinkL === 1 && f.blinkR === 0)).toBe(true);
    expect(frames.some(f => f.blinkR === 1 && f.blinkL === 0)).toBe(true);
    expect(frames.some(f => f.mouthWide && f.mouthOpen)).toBe(true);
    expect(frames.some(f => f.mouthPucker && f.mouthOpen)).toBe(true);
    expect(frames.some(f => f.arms?.r)).toBe(true);
    expect(frames.some(f => f.gesture === 'Thumb_Up' && !f.arms)).toBe(true);
    const detector = new CueDetector();
    const last = frames.map(f => detector.update(f)).at(-1);
    expect(last?.counts).toMatchObject({ smiling: 1, talking: 1, lookingAway: 1 });
  });
});

describe('FaceSignalAccumulator', () => {
  it('counts blinks once each, with hysteresis', () => {
    const acc = new FaceSignalAccumulator();
    // 10 s at 30 fps with a blink every 2 s.
    for (let i = 0; i < 300; i++) {
      const lid = i % 60 < 4 ? 0.9 : i % 60 < 5 ? 0.4 : 0.05; // 0.4 must not count as reopening + reblinking
      acc.add(frame({ t: i * 33, blinkL: lid, blinkR: lid }));
    }
    const r = acc.result()!;
    expect(r.blinkRate).toBeGreaterThan(28);
    expect(r.blinkRate).toBeLessThan(32);
  });

  it('sees a still face as less expressive than an animated one, and tracks head-down', () => {
    const still = new FaceSignalAccumulator(), lively = new FaceSignalAccumulator();
    for (let i = 0; i < 200; i++) {
      still.add(frame({ t: i * 33, smile: 0.2, headPitch: -0.3 }));
      lively.add(frame({ t: i * 33, smile: (Math.sin(i / 5) + 1) / 2, browUp: i % 20 < 10 ? 0.6 : 0 }));
    }
    expect(still.result()!.expressiveness).toBeLessThan(lively.result()!.expressiveness);
    expect(still.result()!.headDownRatio).toBe(1);
    expect(lively.result()!.headDownRatio).toBe(0);
  });

  it('says nothing if the face was barely visible', () => {
    const acc = new FaceSignalAccumulator();
    for (let i = 0; i < 10; i++) acc.add(frame({ t: i * 33 }));
    expect(acc.result()).toBeNull();
  });
});

describe('trend uses the face signals', () => {
  it('explains the demo dip with the new signals', () => {
    const reasons = computeTrend(mockHistory(14)).reasons.join(' ');
    expect(reasons).toMatch(/less animated/);
    expect(reasons).toMatch(/head was down/i);
  });
});

describe('MouthFromVoice', () => {
  it('stays shut in a quiet room and opens when talking', () => {
    const m = new MouthFromVoice();
    let v = 0;
    for (let i = 0; i < 10; i++) v = m.update(0.005);
    expect(v).toBe(0);
    for (let i = 0; i < 5; i++) v = m.update(0.08);
    expect(v).toBeGreaterThan(0.8);
  });
});

describe('closestFace', () => {
  it('follows the biggest face, so someone leaning in behind you is ignored', () => {
    const small = [{ x: 0.1 }, { x: 0.2 }], big = [{ x: 0.4 }, { x: 0.8 }];
    expect(closestFace([small, big])).toBe(1);
    expect(closestFace([big, small])).toBe(0);
    expect(closestFace([small])).toBe(0);
    expect(closestFace(undefined)).toBe(0);
  });
});
