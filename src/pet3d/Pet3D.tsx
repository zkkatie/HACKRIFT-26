// 3D duck pet built from simple shapes with three.js (no model file needed).
// Same props as the 2D Pet, so the two are interchangeable. If a Blender .glb with shape keys
// arrives later, it can replace buildDuck() while keeping the same animate() mapping.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ExpressionFrame } from '../contracts';
import { Pet } from '../pet/Pet';

interface Props {
  frame: ExpressionFrame;
  size?: number;
  color?: string;
  /** Sleepy, dimmed pet when no face is detected / user looks away. */
  showPresence?: boolean;
}

const BEAK = '#ff9f1c';
const INK = '#2b2b2b';
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 3-step toon shading so it looks like a cute cartoon instead of shiny plastic. */
function toonGradient() {
  const tex = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function buildDuck(bodyColor: string) {
  const grad = toonGradient();
  const toon = (c: string) => new THREE.MeshToonMaterial({ color: c, gradientMap: grad });
  const body = toon(bodyColor), beak = toon(BEAK), ink = toon(INK), white = toon('#ffffff');
  const sphere = new THREE.SphereGeometry(1, 40, 28);
  const blob = (mat: THREE.Material, s: [number, number, number], p: [number, number, number]) => {
    const m = new THREE.Mesh(sphere, mat);
    m.scale.set(...s); m.position.set(...p);
    return m;
  };

  const root = new THREE.Group();

  // Body, wings, feet (they sway a little with the head but mostly stay put)
  const bodyGroup = new THREE.Group();
  bodyGroup.add(blob(body, [0.9, 0.78, 0.82], [0, -0.95, 0]));
  const wingL = blob(body, [0.22, 0.45, 0.42], [-0.86, -0.95, 0]); wingL.rotation.z = 0.35;
  const wingR = blob(body, [0.22, 0.45, 0.42], [0.86, -0.95, 0]); wingR.rotation.z = -0.35;
  bodyGroup.add(wingL, wingR);
  bodyGroup.add(blob(beak, [0.22, 0.07, 0.3], [-0.32, -1.7, 0.25]), blob(beak, [0.22, 0.07, 0.3], [0.32, -1.7, 0.25]));
  root.add(bodyGroup);

  // Head pivots at the neck, so nods and tilts look natural
  const head = new THREE.Group();
  head.position.set(0, -0.2, 0);
  head.add(blob(body, [0.82, 0.8, 0.8], [0, 0.62, 0]));
  head.add(blob(body, [0.1, 0.18, 0.1], [0.02, 1.45, 0]), blob(body, [0.08, 0.14, 0.08], [0.15, 1.38, -0.03]));

  const makeEye = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.76, 0.66);
    g.add(blob(white, [0.17, 0.19, 0.1], [0, 0, 0]));
    const pupil = new THREE.Group();
    pupil.add(blob(ink, [0.09, 0.1, 0.05], [0, 0, 0.07]));
    pupil.add(blob(white, [0.028, 0.028, 0.02], [0.03, 0.04, 0.11]));
    g.add(pupil);
    head.add(g);
    return { g, pupil };
  };
  const eyeL = makeEye(-0.3), eyeR = makeEye(0.3);

  const brow = (x: number) => {
    const b = blob(ink, [0.13, 0.025, 0.03], [x, 1.03, 0.6]);
    head.add(b);
    return b;
  };
  const browL = brow(-0.3), browR = brow(0.3);

  const cheekMat = new THREE.MeshBasicMaterial({ color: '#ff8fa3', transparent: true, opacity: 0.2, depthWrite: false });
  head.add(blob(cheekMat, [0.12, 0.08, 0.04], [-0.53, 0.43, 0.6]), blob(cheekMat, [0.12, 0.08, 0.04], [0.53, 0.43, 0.6]));

  const beakTop = blob(beak, [0.4, 0.12, 0.3], [0, 0.4, 0.8]);
  head.add(beakTop);
  // Lower beak hinges at its back edge and swings down when the mouth opens
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.33, 0.62);
  jaw.add(blob(beak, [0.34, 0.08, 0.26], [0, -0.01, 0.18]));
  head.add(jaw);

  root.add(head);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.9, 32),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.1, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.78;
  root.add(shadow);

  return { root, bodyGroup, head, eyeL, eyeR, browL, browR, cheekMat, beakTop, jaw, wingL, wingR };
}

type Duck = ReturnType<typeof buildDuck>;

/** Map one expression frame onto the duck. `k` is the per-frame easing (0..1). */
function animate(d: Duck, f: ExpressionFrame, away: boolean, t: number, k: number) {
  const ease = (cur: number, target: number) => cur + (target - cur) * k;
  const g = f.gesture;
  // Gesture reactions (hand gestures from the camera)
  const happyHop = g === 'Thumb_Up' || g === 'Victory' || g === 'ILoveYou';
  d.root.position.y = ease(d.root.position.y, happyHop ? Math.abs(Math.sin(t * 9)) * 0.18 : 0);
  d.wingR.rotation.z = g === 'Open_Palm' ? -0.35 - 0.9 - Math.sin(t * 14) * 0.5 : ease(d.wingR.rotation.z, -0.35);
  d.wingL.rotation.z = ease(d.wingL.rotation.z, happyHop ? 0.35 + 0.6 + Math.sin(t * 12) * 0.3 : 0.35);
  if (g === 'Thumb_Down') f = { ...f, smile: 0, browUp: 0.8, browDown: 0, headPitch: f.headPitch - 0.25 };
  if (g === 'Closed_Fist') f = { ...f, browDown: Math.max(f.browDown, 0.8) };
  if (g === 'Pointing_Up') f = { ...f, gazeY: 1 };
  if (g === 'ILoveYou') f = { ...f, smile: Math.max(f.smile, 0.9) };
  // Mirror-like: turn to your right -> duck's face turns to screen right; tilt right -> top goes right.
  const yaw = away ? 0 : clamp(f.headYaw, -0.7, 0.7);
  const pitch = away ? -0.25 : clamp(f.headPitch, -0.5, 0.5);
  const roll = away ? 0.15 : clamp(f.headRoll, -0.6, 0.6);
  d.head.rotation.y = ease(d.head.rotation.y, yaw);
  d.head.rotation.x = ease(d.head.rotation.x, -pitch);
  d.head.rotation.z = ease(d.head.rotation.z, -roll);
  d.bodyGroup.rotation.y = ease(d.bodyGroup.rotation.y, yaw * 0.25);
  d.bodyGroup.scale.y = 1 + Math.sin(t * 2.2) * 0.015; // breathing

  // Eyes: blink instantly; smiling squints them; sleepy when away
  const squint = 1 - f.smile * 0.35;
  const openL = away ? 0.25 : Math.max(0.08, (1 - f.blinkL * 0.92) * squint);
  const openR = away ? 0.25 : Math.max(0.08, (1 - f.blinkR * 0.92) * squint);
  d.eyeL.g.scale.y = openL;
  d.eyeR.g.scale.y = openR;
  const px = clamp(f.gazeX, -1, 1) * 0.06, py = clamp(f.gazeY, -1, 1) * 0.05;
  for (const e of [d.eyeL, d.eyeR]) {
    e.pupil.position.x = ease(e.pupil.position.x, px);
    e.pupil.position.y = ease(e.pupil.position.y, py);
  }

  // Brows: up = surprised/worried, down = frown (inner ends dip)
  const by = 1.03 + f.browUp * 0.09 - f.browDown * 0.05;
  const tilt = f.browDown * 0.4 - f.browUp * 0.15;
  d.browL.position.y = ease(d.browL.position.y, by);
  d.browR.position.y = ease(d.browR.position.y, by);
  d.browL.rotation.z = ease(d.browL.rotation.z, -tilt);
  d.browR.rotation.z = ease(d.browR.rotation.z, tilt);

  d.cheekMat.opacity = ease(d.cheekMat.opacity, 0.15 + f.smile * 0.6);
  d.beakTop.scale.x = ease(d.beakTop.scale.x, 0.4 * (1 + f.smile * 0.12));
  d.jaw.rotation.x = ease(d.jaw.rotation.x, clamp(f.mouthOpen, 0, 1) * 0.65);
}

export default function Pet3D({ frame, size = 280, color = '#ffd84d', showPresence = true }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef(frame);
  const awayRef = useRef(false);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const [failed, setFailed] = useState(false);

  frameRef.current = frame;
  const away = showPresence && (!frame.faceFound || frame.lookingAway);
  awayRef.current = away;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true); // no WebGL: fall back to the 2D pet
      return;
    }
    rendererRef.current = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(size, size);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 0.1, 7);
    camera.lookAt(0, -0.15, 0);
    scene.add(new THREE.HemisphereLight('#ffffff', '#c9d6d2', 1.5));
    const sun = new THREE.DirectionalLight('#ffffff', 1.8);
    sun.position.set(2, 3, 4);
    scene.add(sun);

    const duck = buildDuck(color);
    scene.add(duck.root);

    let raf = 0, last = performance.now();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      animate(duck, frameRef.current, awayRef.current, now / 1000, 1 - Math.exp(-dt * 18));
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      scene.traverse(o => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(m => m.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      rendererRef.current = null;
    };
    // Rebuild only if the colour changes; size is handled below.
  }, [color]);

  useEffect(() => { rendererRef.current?.setSize(size, size); }, [size]);

  if (failed) return <Pet frame={frame} size={size} showPresence={showPresence} />;
  return (
    <div ref={mountRef} role="img" aria-label="Your pet"
      style={{ width: size, height: size, opacity: away ? 0.6 : 1, transition: 'opacity .3s' }} />
  );
}
