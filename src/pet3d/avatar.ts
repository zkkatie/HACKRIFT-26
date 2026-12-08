// Mii-style custom characters, built from simple shapes like the duck and driven by the same rig.
import * as THREE from 'three';
import type { AvatarConfig } from './avatarConfig';
import { addShadow, clamp, makeEye, makeKit, type Rig, type V3 } from './rig';

const HEAD_C: V3 = [0, 0.62, 0];           // head centre, in head-group space
const HEAD_S: V3 = [0.8, 0.88, 0.76];      // head size
const MOUTH: V3 = [0, 0.36, 0.745];        // mouth centre, just on the face surface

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

/** Point on the head surface. theta: 0 = top, PI = chin. phi: PI/2 = facing the camera, 0 = right side. */
function onHead(theta: number, phi: number, out = 1.04): V3 {
  return [
    HEAD_C[0] + Math.sin(theta) * Math.cos(phi) * HEAD_S[0] * out,
    HEAD_C[1] + Math.cos(theta) * HEAD_S[1] * out,
    HEAD_C[2] + Math.sin(theta) * Math.sin(phi) * HEAD_S[2] * out,
  ];
}

/** Part of a sphere shell, sized like the head. Uses three.js angles (phi 0 = -x, PI/2 = +z front). */
function shellGeo(phiStart: number, phiLen: number, thetaStart: number, thetaLen: number) {
  return new THREE.SphereGeometry(1, 40, 20, phiStart, phiLen, thetaStart, thetaLen);
}

/** Small deterministic random numbers, so a character looks the same every time it's built. */
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

export function buildAvatar(a: AvatarConfig): Rig {
  const kit = makeKit();
  const { toon, blob } = kit;
  const skin = toon(a.skin), skinDark = toon(shade(a.skin, 0.82));
  const hair = toon(a.hairColor, { side: THREE.DoubleSide });
  const hairHi = toon(shade(a.hairColor, a.hairColor === '#1d1a18' ? 1.9 : 1.18)); // lighter tone for texture
  const shirt = a.stripes ? toon('#ffffff', { map: stripeTexture(a.shirt) }) : toon(a.shirt);
  const pants = toon('#2f3b52'), shoes = toon('#2b2b2b');
  const root = new THREE.Group();

  // ---- Body: shirt with a collar, neck, arms that swing from the shoulder, legs, shoes
  const bodyGroup = new THREE.Group();
  bodyGroup.add(blob(shirt, [0.72, 0.7, 0.58], [0, -1.0, 0]));
  bodyGroup.add(blob(skin, [0.2, 0.2, 0.2], [0, -0.38, 0.02]));                    // neck
  bodyGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 10, 28), toon(shade(a.shirt, 0.8))));
  bodyGroup.children[bodyGroup.children.length - 1].position.set(0, -0.42, 0.02);
  bodyGroup.children[bodyGroup.children.length - 1].rotation.x = Math.PI / 2 - 0.15; // collar ring
  bodyGroup.add(blob(pants, [0.26, 0.22, 0.26], [-0.27, -1.55, 0]), blob(pants, [0.26, 0.22, 0.26], [0.27, -1.55, 0]));
  bodyGroup.add(blob(shoes, [0.24, 0.1, 0.32], [-0.28, -1.72, 0.08]), blob(shoes, [0.24, 0.1, 0.32], [0.28, -1.72, 0.08]));
  // Arms: shoulder -> upper arm -> elbow -> forearm -> hand (+ a thumb for thumbs up)
  const arm = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.6, -0.6, 0);
    g.add(blob(shirt, [0.16, 0.24, 0.18], [0, -0.18, 0]));             // upper arm (sleeve)
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.36, 0);
    elbow.add(blob(shirt, [0.14, 0.2, 0.16], [0, -0.14, 0]));          // forearm (sleeve)
    const wrist = new THREE.Group();
    wrist.position.set(0, -0.29, 0.015);
    wrist.add(blob(skin, [0.105, 0.11, 0.09], [0, -0.08, 0]));
    const thumb = blob(skin, [0.043, 0.081, 0.05], [side * -0.088, -0.17, 0.035]);
    thumb.visible = false;
    wrist.add(thumb);
    const fingers = [-0.066, -0.022, 0.022, 0.066].map((x, index) => {
      const finger = blob(skin, [0.025, index === 1 ? 0.082 : 0.066, 0.039], [x * side, -0.19, 0.01]);
      finger.rotation.z = x * side * 2;
      finger.visible = false;
      wrist.add(finger);
      return finger;
    });
    elbow.add(wrist);
    g.add(elbow);
    g.rotation.z = side * 0.22; // hangs slightly outward
    bodyGroup.add(g);
    return { g, elbow, thumb, wrist, fingers };
  };
  const armSetL = arm(-1), armSetR = arm(1);
  const armL = armSetL.g, armR = armSetR.g;
  root.add(bodyGroup);

  // ---- Head
  const head = new THREE.Group();
  head.position.set(0, -0.2, 0);
  head.add(blob(skin, HEAD_S, HEAD_C));
  head.add(blob(skin, [0.1, 0.15, 0.08], [-0.78, 0.6, 0]), blob(skin, [0.1, 0.15, 0.08], [0.78, 0.6, 0]));
  head.add(blob(skinDark, [0.08, 0.09, 0.08], [0, 0.53, 0.77]));                      // nose

  const eyeL = makeEye(kit, head, [-0.27, 0.72, 0.66], 0.85, a.eyes);
  const eyeR = makeEye(kit, head, [0.27, 0.72, 0.66], 0.85, a.eyes);
  const browMat = toon(a.hairColor);
  const browL = blob(browMat, [0.14, 0.04, 0.05], [-0.27, 0.95, 0.68]);
  const browR = blob(browMat, [0.14, 0.04, 0.05], [0.27, 0.95, 0.68]);
  head.add(browL, browR);

  const cheekMat = new THREE.MeshBasicMaterial({ color: '#ff8fa3', transparent: true, opacity: 0.2, depthWrite: false });
  head.add(blob(cheekMat, [0.11, 0.07, 0.04], [-0.47, 0.47, 0.63]), blob(cheekMat, [0.11, 0.07, 0.04], [0.47, 0.47, 0.63]));

  // ---- Hair
  const R = rng(7);
  /**
   * Smooth base layer so no scalp shows. It follows the head exactly (no tilting, which used to sink the
   * front of the cap inside the head and leave the character looking bald). The hairline is set per
   * direction: frontTheta at the forehead, backTheta at the sides and back (angles from the top of the head).
   */
  const cap = (frontTheta: number, backTheta: number, s = 1.035) => {
    const geo = shellGeo(0, Math.PI * 2, 0, 1); // unit-height band; reshaped below
    const pos = geo.attributes.position;
    const segs = 40, rows = 20;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= segs; c++) {
        const i = r * (segs + 1) + c;
        const phi = (c / segs) * Math.PI * 2;                 // three.js: x = -cos(phi), z = sin(phi)
        const facing = Math.max(0, Math.sin(phi));            // 1 at the front
        const limit = backTheta + (frontTheta - backTheta) * facing ** 1.2;
        const theta = (r / rows) * limit;
        pos.setXYZ(i, -Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    head.add(blob(hair, [HEAD_S[0] * s, HEAD_S[1] * s, HEAD_S[2] * s], HEAD_C, geo));
  };
  /** Bumpy curls spread evenly over the scalp (golden-angle spiral), denser and smaller than before. */
  const curlLayer = (count: number, size: number, maxTheta: (phi: number) => number, out = 1.02) => {
    for (let i = 0; i < count; i++) {
      const theta = Math.acos(1 - (i + 0.5) / count * 1.6);       // from top downward
      const phi = i * 2.39996;                                     // golden angle
      if (theta > maxTheta(phi)) continue;
      const r = size * (0.8 + R() * 0.45);
      head.add(blob(R() < 0.25 ? hairHi : hair, [r, r * 0.9, r], onHead(theta, phi, out)));
    }
  };
  // How low hair may go: high at the forehead, low at the back and sides.
  const hairline = (front: number, back: number) => (phi: number) => {
    const facing = Math.max(0, Math.sin(phi)); // 1 = front, 0 = sides/back
    return back + (front - back) * facing ** 1.5;
  };
  /** A few bumps along the forehead so the hairline isn't a hard edge. */
  const fringe = (count: number, theta: number, size: number) => {
    for (let i = 0; i < count; i++) {
      const phi = Math.PI / 2 + (i / (count - 1) - 0.5) * 1.6;
      const r = size * (0.85 + R() * 0.3);
      head.add(blob(hair, [r * 1.2, r * 0.8, r], onHead(theta + R() * 0.05, phi, 1.0)));
    }
  };

  if (a.hair === 'short') {
    cap(Math.PI * 0.3, Math.PI * 0.58);
    fringe(7, Math.PI * 0.29, 0.11);
  }
  if (a.hair === 'curly') {
    cap(Math.PI * 0.31, Math.PI * 0.6, 1.02);
    curlLayer(150, 0.15, hairline(Math.PI * 0.3, Math.PI * 0.56), 1.05);
    curlLayer(60, 0.17, () => Math.PI * 0.25, 1.15); // extra volume on top
  }
  if (a.hair === 'bun') {
    // Pulled back tight: a sleek cap, short curly sides, and a bun made of curls.
    cap(Math.PI * 0.31, Math.PI * 0.6);
    curlLayer(110, 0.1, (phi: number) => (Math.sin(phi) > 0.2 ? 0 : Math.PI * 0.56), 1.03);
    const bunC = onHead(0.35, -Math.PI / 2, 1.1);
    head.add(blob(hair, [0.22, 0.19, 0.2], bunC));
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2, r = 0.09 + R() * 0.03;
      head.add(blob(R() < 0.35 ? hairHi : hair, [r, r, r],
        [bunC[0] + Math.cos(ang) * 0.15, bunC[1] + 0.06 + Math.sin(ang) * 0.05, bunC[2] + Math.sin(ang) * 0.13]));
    }
    head.add(blob(toon('#3a3a3a'), [0.15, 0.05, 0.14], [bunC[0], bunC[1] - 0.12, bunC[2] + 0.02])); // hair tie
  }
  if (a.hair === 'long') {
    cap(Math.PI * 0.3, Math.PI * 0.6);
    fringe(9, Math.PI * 0.26, 0.12);
    head.add(blob(hair, [0.82, 0.95, 0.4], [0, 0.3, -0.32]));
    head.add(blob(hair, [0.16, 0.55, 0.2], [-0.72, 0.28, 0.12]), blob(hair, [0.16, 0.55, 0.2], [0.72, 0.28, 0.12]));
  }

  // ---- Facial hair
  // The beard leaves a gap of skin around the mouth, so smiles stay visible.
  const beardMat = hair;
  const beardScale: V3 = [HEAD_S[0] * 1.04, HEAD_S[1] * 1.03, HEAD_S[2] * 1.07];
  const addShell = (mat: THREE.Material, geo: THREE.BufferGeometry, scale = beardScale) => head.add(blob(mat, scale, HEAD_C, geo));
  const beard = (mat: THREE.Material) => {
    const gap = 0.16 * Math.PI;                                   // half-width of the clear area around the mouth
    // Cheeks and jaw on each side (from the ears down)
    addShell(mat, shellGeo(0, Math.PI / 2 - gap, Math.PI * 0.5, Math.PI * 0.46));
    addShell(mat, shellGeo(Math.PI / 2 + gap, Math.PI / 2 - gap, Math.PI * 0.5, Math.PI * 0.46));
    // Chin, starting just under the bottom lip
    addShell(mat, shellGeo(Math.PI / 2 - gap - 0.05, 2 * gap + 0.1, Math.PI * 0.66, Math.PI * 0.3));
  };
  const moustache = (mat: THREE.Material) => {
    for (const side of [-1, 1]) {
      const m = blob(mat, [0.12, 0.04, 0.05], [side * 0.085, 0.445, 0.775]);
      m.rotation.z = side * -0.25; // tips angle down like a real moustache
      head.add(m);
    }
  };
  if (a.facialHair === 'beard') {
    beard(beardMat);
    moustache(beardMat);
    // Texture: a few soft bumps on the jaw so it doesn't look like a mask
    for (let i = 0; i < 26; i++) {
      const theta = Math.PI * (0.62 + R() * 0.3), phi = Math.PI / 2 + (R() - 0.5) * 2.6;
      if (Math.abs(phi - Math.PI / 2) < 0.5 && theta < Math.PI * 0.68) continue;
      head.add(blob(R() < 0.3 ? hairHi : hair, [0.07, 0.07, 0.05], onHead(theta, phi, 1.06)));
    }
  }
  if (a.facialHair === 'goatee') {
    head.add(blob(hair, [0.14, 0.12, 0.08], [0, 0.17, 0.66]));
    moustache(hair);
  }
  if (a.facialHair === 'stubble') {
    const st = new THREE.MeshBasicMaterial({ color: a.hairColor, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    beard(st);
  }

  // ---- Mouth: a dark opening shaped like a D lying on its back. Smiling widens it and shows teeth.
  const mouth = new THREE.Group();
  mouth.position.set(...MOUTH);
  const halfDisc = new THREE.CircleGeometry(0.14, 32, Math.PI, Math.PI); // bottom half of a circle
  const inside = new THREE.Mesh(halfDisc, new THREE.MeshBasicMaterial({ color: '#4a1d26' }));
  const teeth = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.05), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  teeth.position.set(0, -0.026, 0.003);
  const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.07, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#e0707e' }));
  tongue.position.set(0, -0.12, 0.002);
  // Lip line for neutral/frown faces
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 24, Math.PI), toon('#6b2f3a', { side: THREE.DoubleSide }));
  lip.rotation.z = Math.PI;
  // Talking mouth: an oval that changes shape with your lips ("ah" tall, "ee" wide, "oo" small and round)
  const talk = new THREE.Mesh(new THREE.CircleGeometry(0.125, 32), new THREE.MeshBasicMaterial({ color: '#4a1d26' }));
  talk.name = 'speech-mouth';
  const talkTeeth = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.04), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const lipRing = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.025, 8, 28), toon('#b5606c'));
  talk.position.z = 0.001; talkTeeth.position.z = 0.004; lipRing.position.z = 0.002;
  mouth.add(inside, teeth, tongue, lip, talk, talkTeeth, lipRing);
  mouth.rotation.x = -0.15; // follow the slope of the lower face
  head.add(mouth);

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
    elbowL: armSetL.elbow, elbowR: armSetR.elbow, thumbL: armSetL.thumb, thumbR: armSetR.thumb,
    wristL: armSetL.wrist, wristR: armSetR.wrist, fingersL: armSetL.fingers, fingersR: armSetR.fingers,
    update(f, ease) {
      const smile = clamp(f.smile, 0, 1), open = clamp(f.mouthOpen, 0, 1);
      const pucker = clamp(f.mouthPucker ?? 0, 0, 1), wide = clamp(f.mouthWide ?? 0, 0, 1);
      const frown = clamp(f.browDown - smile, 0, 1);
      // An opening can occur while smiling or stretching the lips. Puckering alone keeps them closed.
      const talking = open > 0.065;
      const grinning = !talking && smile > 0.12 && pucker < 0.4;

      // Grin (D shape): width grows with the smile, depth with how open the mouth is.
      inside.visible = grinning;
      teeth.visible = grinning && smile > 0.25;
      tongue.visible = grinning && open > 0.35;
      inside.scale.x = ease(inside.scale.x, 0.7 + smile * 0.7 + open * 0.1);
      inside.scale.y = ease(inside.scale.y, Math.max(0.001, Math.min(1.1, 0.2 + smile * 0.9 + open * 0.9)));
      teeth.scale.x = inside.scale.x * 0.92;
      tongue.scale.set(inside.scale.x, Math.min(1, inside.scale.y), 1);

      // Talking oval: "ah" = tall, "ee" = wide and flat, "oo/o" = small and round with lips pushed out.
      talk.visible = talking;
      lipRing.visible = talking && pucker > 0.3;
      const tw = clamp(0.7 + wide * 0.8 + smile * 0.25 - pucker * 0.48, 0.25, 1.65);
      const tall = open * (1.35 - wide * 0.55);
      const th = clamp(0.08 + tall + pucker * open * 0.35, 0.08, 1.4);
      talk.scale.x = ease(talk.scale.x, tw);
      talk.scale.y = ease(talk.scale.y, th);
      lipRing.scale.set(talk.scale.x * 1.05, talk.scale.y * 1.05, 1);
      talkTeeth.scale.x = talk.scale.x;
      talkTeeth.position.y = talk.scale.y * 0.07;
      talkTeeth.scale.y = Math.min(1, talk.scale.y * 1.6);
      talkTeeth.visible = talking && open > 0.12 && wide + smile > 0.3 && pucker < 0.5;

      // Closed lip line: slight smile at rest, flips into a frown
      lip.visible = !talking && !grinning;
      lip.scale.x = ease(lip.scale.x, 1 + wide * 0.25 - pucker * 0.5);
      lip.scale.y = ease(lip.scale.y, clamp(0.3 - frown * 0.9, -0.6, 0.4) || 0.001);
    },
  };
}
