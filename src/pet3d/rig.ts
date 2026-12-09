// Shared 3D "rig": every character (duck, custom avatars) exposes the same parts, and animate()
// maps an ExpressionFrame onto them. Characters only differ in how they're built and how their
// mouth/beak moves (their own update()).
import * as THREE from 'three';
import { SmileTrigger } from './exaggerate';
import type { ExpressionFrame } from '../contracts';

export const INK = '#2b2b2b';
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export type V3 = [number, number, number];

/** 3-step toon shading so it looks like a cartoon instead of shiny plastic. */
function toonGradient() {
  const tex = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Small toolkit for building characters out of squashed spheres. */
export function makeKit() {
  const grad = toonGradient();
  const sphere = new THREE.SphereGeometry(1, 40, 28);
  const toon = (c: string, extra: Partial<THREE.MeshToonMaterialParameters> = {}) =>
    new THREE.MeshToonMaterial({ color: c, gradientMap: grad, ...extra });
  const blob = (mat: THREE.Material, s: V3, p: V3, geo: THREE.BufferGeometry = sphere) => {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(...s); m.position.set(...p);
    return m;
  };
  return { toon, blob, sphere };
}

export interface Rig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  head: THREE.Group;
  eyeL: { g: THREE.Group; pupil: THREE.Group; lid?: THREE.Object3D };
  eyeR: { g: THREE.Group; pupil: THREE.Group; lid?: THREE.Object3D };
  browL: THREE.Object3D;
  browR: THREE.Object3D;
  browY: number;
  cheekMat: THREE.MeshBasicMaterial;
  /** Wings or arms, used for gestures. */
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  armRest: number;
  /** 1 for wings that pivot at their middle, -1 for arms that pivot at the shoulder. */
  armSign?: number;
  /** Elbows (custom characters only). When present, arms bend and can copy your arm pose. */
  elbowL?: THREE.Object3D;
  elbowR?: THREE.Object3D;
  /** Thumbs, shown for thumbs up/down. */
  thumbL?: THREE.Object3D;
  thumbR?: THREE.Object3D;
  wristL?: THREE.Object3D;
  wristR?: THREE.Object3D;
  fingersL?: THREE.Object3D[];
  fingersR?: THREE.Object3D[];
  wingTipL?: THREE.Object3D;
  wingTipR?: THREE.Object3D;
  /** Smile-hop state (created on first frame). */
  joy?: { trigger: SmileTrigger; start: number };
  /** Character-specific bits (beak or mouth). */
  update(f: ExpressionFrame, ease: (cur: number, target: number) => number): void;
}

/** Eye with a white, a pupil and a highlight. Lives on the head group. */
export function makeEye(kit: ReturnType<typeof makeKit>, head: THREE.Group, pos: V3, size = 1, iris = INK) {
  const white = kit.toon('#ffffff'), ink = kit.toon(iris);
  const g = new THREE.Group();
  g.position.set(...pos);
  g.add(kit.blob(white, [0.17 * size, 0.19 * size, 0.1 * size], [0, 0, 0]));
  const pupil = new THREE.Group();
  pupil.add(kit.blob(ink, [0.09 * size, 0.1 * size, 0.05 * size], [0, 0, 0.07 * size]));
  pupil.add(kit.blob(white, [0.028 * size, 0.028 * size, 0.02 * size], [0.03 * size, 0.04 * size, 0.11 * size]));
  g.add(pupil);
  head.add(g);
  // Eyelid line: a dark curved lash drawn when the eye is shut, so a closed eye (or wink) is obvious.
  const lid = new THREE.Mesh(new THREE.TorusGeometry(0.13 * size, 0.022 * size, 6, 16, Math.PI), kit.toon(INK));
  lid.rotation.z = Math.PI;                       // curve hangs down like a closed, relaxed eye
  lid.position.set(pos[0], pos[1] + 0.02 * size, pos[2] + 0.1 * size);
  lid.visible = false;
  head.add(lid);
  return { g, pupil, lid };
}

export function addShadow(root: THREE.Group, y: number) {
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.9, 32),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.1, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = y;
  shadow.name = 'shadow'; shadow.userData.baseY = y;
  root.add(shadow);
}

/** Map one expression frame onto any rig. `k` is the per-frame easing (0..1). */
/** dozing: you've been gone a while, so the pet nods off (eyes shut, head drooping, slow breaths). */
export function animate(d: Rig, f: ExpressionFrame, away: boolean, t: number, k: number, dozing = false) {
  const ease = (cur: number, target: number) => cur + (target - cur) * k;
  const g = f.gesture;

  // Gesture reactions (hand gestures from the camera)
  const happyHop = g === 'Thumb_Up' || g === 'Victory' || g === 'ILoveYou';
  // Gesture hop: smooth bounce (abs(sin) had a sharp kink at the bottom that looked jerky)
  d.root.position.y = ease(d.root.position.y, happyHop ? (0.5 - 0.5 * Math.cos(t * 12)) * 0.16 : 0);
  poseArms(d, f, t, ease);
  if (g === 'Thumb_Down') f = { ...f, smile: 0, browUp: 0.8, browDown: 0, headPitch: f.headPitch - 0.25 };
  if (g === 'Closed_Fist') f = { ...f, browDown: Math.max(f.browDown, 0.8) };
  if (g === 'Pointing_Up') f = { ...f, gazeY: 1 };
  if (g === 'ILoveYou') f = { ...f, smile: Math.max(f.smile, 0.9) };

  // Mirror-like: turn to your right -> face turns to screen right; tilt right -> top goes right.
  const missing = away && !f.faceFound;
  const yaw = missing ? 0 : clamp(f.headYaw, -0.7, 0.7);
  // Dozing: head droops and slowly bobs, like nodding off.
  const pitch = dozing ? -0.42 + Math.sin(t * 0.9) * 0.05 : missing ? -0.25 : clamp(f.headPitch, -0.5, 0.5);
  const roll = missing ? 0.15 : clamp(f.headRoll, -0.6, 0.6);
  d.head.rotation.y = ease(d.head.rotation.y, yaw);
  d.head.rotation.x = ease(d.head.rotation.x, -pitch);
  d.head.rotation.z = ease(d.head.rotation.z, -roll);
  d.bodyGroup.rotation.y = ease(d.bodyGroup.rotation.y, yaw * 0.25);
  d.bodyGroup.scale.y = dozing ? 1 + Math.sin(t * 1.1) * 0.03 : 1 + Math.sin(t * 2.2) * 0.015; // breathing (slow and deep when asleep)

  // Eyes: blink instantly; smiling squints them; sleepy when away
  const squint = 1 - f.smile * 0.5; // big smile = happy squint
  d.eyeL.g.scale.y = missing ? 0.25 : Math.max(0.08, (1 - f.blinkL * 0.92) * squint);
  d.eyeR.g.scale.y = missing ? 0.25 : Math.max(0.08, (1 - f.blinkR * 0.92) * squint);
  // Shut eyes: hide the eyeball and show the lash line instead (also when asleep).
  for (const [e, b] of [[d.eyeL, f.blinkL], [d.eyeR, f.blinkR]] as const) {
    const shut = dozing || (!missing && b > 0.6);
    e.g.visible = !shut;
    if (e.lid) e.lid.visible = shut;
  }
  const px = clamp(f.gazeX, -1, 1) * 0.06, py = clamp(f.gazeY, -1, 1) * 0.05;
  for (const e of [d.eyeL, d.eyeR]) {
    e.pupil.position.x = ease(e.pupil.position.x, px);
    e.pupil.position.y = ease(e.pupil.position.y, py);
  }

  // Brows: up = surprised/worried, down = frown (inner ends dip)
  const by = d.browY + f.browUp * 0.09 - f.browDown * 0.05;
  const tilt = f.browDown * 0.4 - f.browUp * 0.15;
  d.browL.position.y = ease(d.browL.position.y, by);
  d.browR.position.y = ease(d.browR.position.y, by);
  d.browL.rotation.z = ease(d.browL.rotation.z, -tilt);
  d.browR.rotation.z = ease(d.browR.rotation.z, tilt);

  // Shadow stays on the floor and shrinks while the pet is in the air.
  const sh = d.root.getObjectByName('shadow');
  if (sh) {
    sh.position.y = (sh.userData.baseY as number) - d.root.position.y / Math.max(0.01, d.root.scale.y);
    const k2 = 1 - Math.min(0.4, d.root.position.y * 1.5);
    sh.scale.set(k2, k2, 1);
  }

  d.cheekMat.opacity = ease(d.cheekMat.opacity, 0.12 + f.smile * 0.75);

  // Smile hop: one smooth jump with squash-and-stretch when a smile starts (not a constant wobble).
  const joy = (d.joy ??= { trigger: new SmileTrigger(), start: -10 });
  if (!away && joy.trigger.update(f.smile, t * 1000)) joy.start = t;
  const p = (t - joy.start) / 0.55; // 0..1 over the hop
  if (p >= 0 && p < 1 && !happyHop) {
    const up = Math.sin(Math.PI * p);              // smooth up and down
    d.root.position.y = up * 0.2;
    const squash = Math.sin(Math.PI * 2 * p) * 0.07; // stretch going up, squash on landing
    d.root.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5);
  } else {
    d.root.scale.set(1, 1, 1);
  }
  const mouthEase = 1 - (1 - k) ** 2.5;
  d.update(f, (cur, target) => cur + (target - cur) * mouthEase);
}

const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Arm targets, in screen angles (0 = hanging down, + = towards screen right, PI = straight up).
 * Your real arms win when the camera sees them; otherwise gestures play a short animation.
 */
function armTargets(f: ExpressionFrame, t: number, side: 'l' | 'r', rest: number, handGesture: ExpressionFrame['gesture']): [number, number] {
  const sg = side === 'r' ? 1 : -1;
  const seen = f.arms?.[side];
  if (seen) {
    let [u, w] = seen;
    // Keep the angle continuous when the arm goes overhead (atan2 jumps from +PI to -PI there).
    if (sg * u < -Math.PI / 2) u += sg * 2 * Math.PI;
    w = u + wrapA(w - u);
    return [u, w];
  }
  const g = handGesture;
  if (g === 'Open_Palm') {
    const sway = (f.waving ?? !f.gestureSide) ? Math.sin(t * 9) * 0.32 : 0;
    return [sg * 1.9, sg * (2.6 + sway)];
  }
  if (g === 'Thumb_Up') return [sg * 0.75, sg * 3.0];
  if (g === 'Thumb_Down') return [sg * 0.9, sg * 0.35];
  if (g === 'Pointing_Up') return [sg * 2.1, sg * 2.95];
  if (g === 'Victory' || g === 'ILoveYou')                          // both arms up, cheering
    return [sg * 2.15, sg * 2.9];
  if (g === 'Closed_Fist') return [sg * 0.45, sg * 2.2];
  return [sg * rest, sg * rest];
}

function poseArms(d: Rig, f: ExpressionFrame, t: number, ease: (c: number, tg: number) => number) {
  for (const side of ['l', 'r'] as const) {
    const arm = side === 'r' ? d.armR : d.armL;
    const elbow = side === 'r' ? d.elbowR : d.elbowL;
    const thumb = side === 'r' ? d.thumbR : d.thumbL;
    const wrist = side === 'r' ? d.wristR : d.wristL;
    const fingers = side === 'r' ? d.fingersR : d.fingersL;
    const wingTip = side === 'r' ? d.wingTipR : d.wingTipL;
    const sg = side === 'r' ? 1 : -1;
    const legacyTwoArms = !f.gestureSide && (f.gesture === 'Victory' || f.gesture === 'ILoveYou' || f.gesture === 'Closed_Fist');
    const g = legacyTwoArms || (f.gestureSide ?? 'r') === side ? f.gesture : undefined;
    const [u, w] = armTargets(f, t, side, d.armRest, g);
    const waving = g === 'Open_Palm' && (f.waving ?? !f.gestureSide);
    if (thumb) thumb.visible = g === 'Thumb_Up' || g === 'Thumb_Down' || g === 'ILoveYou';
    fingers?.forEach((finger, index) => {
      finger.visible = g === 'Open_Palm' || (g === 'Victory' && index < 2) ||
        (g === 'Pointing_Up' && index === 0) || (g === 'ILoveYou' && (index === 0 || index === 3));
    });
    if (wrist) wrist.rotation.z = ease(wrist.rotation.z, waving ? Math.sin(t * 9 - 0.8) * 0.2 : 0);
    if (elbow) {
      // Shoulder group hangs down at rotation 0 and rotates towards screen right for +angles.
      arm.rotation.z = ease(arm.rotation.z, arm.rotation.z + wrapA(u - arm.rotation.z));
      elbow.rotation.z = ease(elbow.rotation.z, clamp(wrapA(w - u), -2.65, 2.65));
    } else {
      // Duck wings pivot in the middle: turn "how raised" into a flap angle.
      const raise = clamp(sg * u - d.armRest, -0.3, 1.6) + clamp(sg * (w - u), 0, 1) * 0.3;
      const s = d.armSign ?? 1;
      const target = -s * sg * (d.armRest + raise);
      const followThrough = clamp((target - arm.rotation.z) * -0.65, -0.32, 0.32);
      arm.rotation.z = ease(arm.rotation.z, target);
      if (wingTip) wingTip.rotation.z = ease(wingTip.rotation.z, followThrough + (waving ? Math.sin(t * 9 - 0.7) * 0.18 : 0));
    }
  }
}
