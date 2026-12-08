// Mii-style custom characters, built from simple shapes like the duck and driven by the same rig.
import * as THREE from 'three';
import type { AvatarConfig } from './avatarConfig';
import { addShadow, clamp, makeEye, makeKit, type Rig, type V3 } from './rig';

const HEAD_C: V3 = [0, 0.62, 0];           // head centre, in head-group space
const HEAD_S: V3 = [0.8, 0.88, 0.76];      // head size

/** Darken/lighten a hex colour (for noses, shading, trousers). */
function shade(hex: string, f: number) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return `#${c.getHexString()}`;
}

function stripeTexture(base: string) {
  const cv = Object.assign(document.createElement('canvas'), { width: 64, height: 8 });
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = base; ctx.fillRect(0, 0, 64, 8);
  ctx.fillStyle = '#ffffff';
  for (let x = 0; x < 64; x += 16) ctx.fillRect(x, 0, 3, 8);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Point on the head surface. theta: 0 = top, PI = chin. phi: 0 = right, PI/2 = front. */
function onHead(theta: number, phi: number, out = 1.04): V3 {
  return [
    HEAD_C[0] + Math.sin(theta) * Math.cos(phi) * HEAD_S[0] * out,
    HEAD_C[1] + Math.cos(theta) * HEAD_S[1] * out,
    HEAD_C[2] + Math.sin(theta) * Math.sin(phi) * HEAD_S[2] * out,
  ];
}

export function buildAvatar(a: AvatarConfig): Rig {
  const kit = makeKit();
  const { toon, blob } = kit;
  const skin = toon(a.skin), skinDark = toon(shade(a.skin, 0.85));
  const hair = toon(a.hairColor, { side: THREE.DoubleSide });
  const shirt = a.stripes ? toon('#ffffff', { map: stripeTexture(a.shirt) }) : toon(a.shirt);
  const pants = toon('#2f3b52'), shoes = toon('#2b2b2b');
  const root = new THREE.Group();

  // ---- Body: shirt, arms that swing from the shoulder, legs, shoes
  const bodyGroup = new THREE.Group();
  bodyGroup.add(blob(shirt, [0.72, 0.7, 0.58], [0, -1.0, 0]));
  bodyGroup.add(blob(pants, [0.26, 0.22, 0.26], [-0.27, -1.55, 0]), blob(pants, [0.26, 0.22, 0.26], [0.27, -1.55, 0]));
  bodyGroup.add(blob(shoes, [0.24, 0.1, 0.32], [-0.28, -1.72, 0.08]), blob(shoes, [0.24, 0.1, 0.32], [0.28, -1.72, 0.08]));
  const arm = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.62, -0.62, 0);
    g.add(blob(shirt, [0.17, 0.36, 0.19], [0, -0.32, 0]));
    g.add(blob(skin, [0.12, 0.12, 0.12], [0, -0.7, 0.03]));
    g.rotation.z = side * 0.22; // hangs slightly outward
    bodyGroup.add(g);
    return g;
  };
  const armL = arm(-1), armR = arm(1);
  root.add(bodyGroup);

  // ---- Head
  const head = new THREE.Group();
  head.position.set(0, -0.2, 0);
  head.add(blob(skin, HEAD_S, HEAD_C));
  head.add(blob(skin, [0.1, 0.15, 0.08], [-0.78, 0.6, 0]), blob(skin, [0.1, 0.15, 0.08], [0.78, 0.6, 0]));
  head.add(blob(skinDark, [0.075, 0.085, 0.075], [0, 0.54, 0.77]));

  const eyeL = makeEye(kit, head, [-0.27, 0.72, 0.66], 0.85, a.eyes);
  const eyeR = makeEye(kit, head, [0.27, 0.72, 0.66], 0.85, a.eyes);
  const browMat = toon(a.hairColor);
  const browL = blob(browMat, [0.13, 0.035, 0.04], [-0.27, 0.95, 0.66]);
  const browR = blob(browMat, [0.13, 0.035, 0.04], [0.27, 0.95, 0.66]);
  head.add(browL, browR);

  const cheekMat = new THREE.MeshBasicMaterial({ color: '#ff8fa3', transparent: true, opacity: 0.2, depthWrite: false });
  head.add(blob(cheekMat, [0.11, 0.07, 0.04], [-0.47, 0.45, 0.62]), blob(cheekMat, [0.11, 0.07, 0.04], [0.47, 0.45, 0.62]));

  // ---- Hair
  const cap = (thetaLen: number, tiltBack: number, s = 1.06) => {
    const geo = new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, thetaLen);
    const m = blob(hair, [HEAD_S[0] * s, HEAD_S[1] * s, HEAD_S[2] * s], [HEAD_C[0], HEAD_C[1] + 0.02, HEAD_C[2] - 0.02], geo);
    m.rotation.x = -tiltBack;
    head.add(m);
  };
  const curls = (rows: [number, number, number][], size: number) => {
    // rows: [theta, count, skipFrontBelowTheta]
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const [theta, count, frontLimit] of rows) {
      for (let i = 0; i < count; i++) {
        const phi = (i / count) * Math.PI * 2 + theta;
        const front = Math.sin(phi) > 0.55; // facing the camera
        if (front && theta > frontLimit) continue; // keep the face clear
        const r = size * (0.85 + rnd() * 0.35);
        head.add(blob(hair, [r, r, r], onHead(theta, phi, 1.02)));
      }
    }
  };
  if (a.hair === 'short') cap(Math.PI * 0.42, 0.3);
  if (a.hair === 'curly') {
    cap(Math.PI * 0.45, 0.3);
    curls([[0.05, 1, 9], [0.25, 8, 9], [0.45, 12, 0.4], [0.62, 12, 0.4], [0.78, 9, 0.4]], 0.2);
  }
  if (a.hair === 'bun') {
    cap(Math.PI * 0.46, 0.35, 1.03);
    head.add(blob(hair, [0.2, 0.18, 0.2], [0, 1.52, -0.18]));             // the bun
    head.add(blob(hair, [0.12, 0.05, 0.12], [0, 1.37, -0.13]));            // hair tie base
    curls([[0.6, 10, 0.3], [0.76, 9, 0.3]], 0.15);                          // curly sides and back
  }
  if (a.hair === 'long') {
    cap(Math.PI * 0.45, 0.25);
    head.add(blob(hair, [0.82, 0.95, 0.4], [0, 0.3, -0.32]));
    head.add(blob(hair, [0.16, 0.55, 0.2], [-0.72, 0.28, 0.12]), blob(hair, [0.16, 0.55, 0.2], [0.72, 0.28, 0.12]));
  }

  // ---- Facial hair
  const lowerShell = (mat: THREE.Material) => {
    const geo = new THREE.SphereGeometry(1, 36, 14, Math.PI * 0.05, Math.PI * 0.9, Math.PI * 0.6, Math.PI * 0.32);
    // phiStart/Length cover the front half only, so the back of the neck stays clear
    const m = blob(mat, [HEAD_S[0] * 1.03, HEAD_S[1] * 1.02, HEAD_S[2] * 1.05], HEAD_C, geo);
    // (phi in 0.05pi..0.95pi already lands on +z, the side facing the camera; no flip needed)
    head.add(m);
  };
  const moustache = (mat: THREE.Material) => head.add(blob(mat, [0.17, 0.035, 0.05], [0, 0.43, 0.77]));
  if (a.facialHair === 'beard') { lowerShell(hair); moustache(hair); }
  if (a.facialHair === 'goatee') { head.add(blob(hair, [0.15, 0.13, 0.1], [0, 0.2, 0.62])); moustache(hair); }
  if (a.facialHair === 'stubble') {
    const st = new THREE.MeshBasicMaterial({ color: a.hairColor, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
    lowerShell(st);
  }

  // ---- Mouth: a curve that bends into a smile (or frown), plus an opening for talking
  const mouthArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.12, 0.022, 8, 24, Math.PI),
    toon('#5b2a35', { side: THREE.DoubleSide }),
  );
  mouthArc.rotation.z = Math.PI; // arc opens upward = smile
  mouthArc.position.set(0, 0.37, 0.8);
  const mouthHole = blob(toon('#5b2a35'), [0.1, 0.01, 0.03], [0, 0.34, 0.79]);
  head.add(mouthArc, mouthHole);

  // ---- Glasses
  const frame = toon('#2b2b2b');
  if (a.glasses === 'round' || a.glasses === 'square') {
    for (const x of [-0.27, 0.27]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 8, a.glasses === 'round' ? 28 : 4), frame);
      ring.position.set(x, 0.72, 0.78);
      if (a.glasses === 'square') { ring.rotation.z = Math.PI / 4; ring.scale.set(1.2, 1, 1); }
      head.add(ring);
    }
    head.add(blob(frame, [0.07, 0.015, 0.015], [0, 0.75, 0.8]));
  }
  if (a.glasses === 'goggles') {
    const lens = new THREE.MeshBasicMaterial({ color: '#dff3ff', transparent: true, opacity: 0.28, depthWrite: false });
    head.add(blob(lens, [0.6, 0.19, 0.16], [0, 0.73, 0.73]));
    head.add(blob(toon('#e8eef2', { transparent: true, opacity: 0.85 }), [0.62, 0.03, 0.06], [0, 0.91, 0.72]));
  }

  root.add(head);
  addShadow(root, -1.8);

  return {
    root, bodyGroup, head, eyeL, eyeR, browL, browR, browY: 0.95, cheekMat, armL, armR, armRest: 0.22, armSign: -1,
    update(f, ease) {
      // Smile bends the arc down into a U; a frown flips it into an upside-down U.
      const curve = 0.3 + f.smile * 1.0 - f.browDown * 0.6;
      mouthArc.scale.y = ease(mouthArc.scale.y, clamp(curve, -0.5, 1.3));
      mouthArc.scale.x = ease(mouthArc.scale.x, 0.85 + f.smile * 0.5);
      mouthHole.scale.y = ease(mouthHole.scale.y, 0.01 + clamp(f.mouthOpen, 0, 1) * 0.11);
    },
  };
}
