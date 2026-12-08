// The default anonymous pet: a duck built from simple shapes.
import * as THREE from 'three';
import { addShadow, clamp, INK, makeEye, makeKit, type Rig } from './rig';

const BEAK = '#ff9f1c';

export function buildDuck(bodyColor = '#ffd84d'): Rig {
  const kit = makeKit();
  const { toon, blob } = kit;
  const body = toon(bodyColor), beak = toon(BEAK), ink = toon(INK);
  const root = new THREE.Group();

  // Body, wings, feet (they sway a little with the head but mostly stay put)
  const bodyGroup = new THREE.Group();
  bodyGroup.add(blob(body, [0.9, 0.78, 0.82], [0, -0.95, 0]));
  const wing = (side: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.72, -0.61, 0);
    shoulder.rotation.z = side * 0.35;
    shoulder.add(blob(body, [0.23, 0.31, 0.36], [0, -0.22, 0]));
    const tip = new THREE.Group();
    tip.position.set(0, -0.37, 0);
    tip.add(blob(body, [0.17, 0.22, 0.29], [0, -0.12, 0]));
    shoulder.add(tip);
    bodyGroup.add(shoulder);
    return { shoulder, tip };
  };
  const leftWing = wing(-1), rightWing = wing(1);
  bodyGroup.add(blob(beak, [0.22, 0.07, 0.3], [-0.32, -1.7, 0.25]), blob(beak, [0.22, 0.07, 0.3], [0.32, -1.7, 0.25]));
  root.add(bodyGroup);

  // Head pivots at the neck, so nods and tilts look natural
  const head = new THREE.Group();
  head.position.set(0, -0.2, 0);
  head.add(blob(body, [0.82, 0.8, 0.8], [0, 0.62, 0]));
  head.add(blob(body, [0.1, 0.18, 0.1], [0.02, 1.45, 0]), blob(body, [0.08, 0.14, 0.08], [0.15, 1.38, -0.03]));

  const eyeL = makeEye(kit, head, [-0.3, 0.76, 0.66]);
  const eyeR = makeEye(kit, head, [0.3, 0.76, 0.66]);
  const browL = blob(ink, [0.13, 0.025, 0.03], [-0.3, 1.03, 0.6]);
  const browR = blob(ink, [0.13, 0.025, 0.03], [0.3, 1.03, 0.6]);
  head.add(browL, browR);

  const cheekMat = new THREE.MeshBasicMaterial({ color: '#ff8fa3', transparent: true, opacity: 0.2, depthWrite: false });
  head.add(blob(cheekMat, [0.12, 0.08, 0.04], [-0.53, 0.43, 0.6]), blob(cheekMat, [0.12, 0.08, 0.04], [0.53, 0.43, 0.6]));

  const beakTop = blob(beak, [0.4, 0.12, 0.3], [0, 0.4, 0.8]);
  head.add(beakTop);
  // Lower beak hinges at its back edge and swings down when the mouth opens
  const jaw = new THREE.Group();
  jaw.name = 'lower-beak';
  jaw.position.set(0, 0.33, 0.62);
  jaw.add(blob(beak, [0.34, 0.08, 0.26], [0, -0.01, 0.18]));
  head.add(jaw);
  // Grin line along the beak: flat at rest, curls up into a U when you smile
  const grin = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 8, 24, Math.PI), toon('#b5470f', { side: THREE.DoubleSide }));
  grin.rotation.z = Math.PI;
  grin.position.set(0, 0.36, 1.06);
  head.add(grin);

  root.add(head);
  addShadow(root, -1.78);

  return {
    root, bodyGroup, head, eyeL, eyeR, browL, browR, browY: 1.03, cheekMat,
    armL: leftWing.shoulder, armR: rightWing.shoulder, wingTipL: leftWing.tip, wingTipR: rightWing.tip,
    armRest: 0.35, armSign: -1,
    update(f, ease) {
      // Beak follows lip shape: wider for "ee", narrower and pushed out for "oo".
      const pucker = f.mouthPucker ?? 0, wide = f.mouthWide ?? 0, open = clamp(f.mouthOpen, 0, 1);
      beakTop.scale.x = ease(beakTop.scale.x, 0.4 * (1 + f.smile * 0.25 + wide * 0.25 - pucker * 0.3));
      beakTop.scale.z = ease(beakTop.scale.z, 0.3 * (1 + pucker * 0.35));
      jaw.scale.x = ease(jaw.scale.x, 1 + wide * 0.25 - pucker * 0.3);
      grin.scale.y = ease(grin.scale.y, 0.08 + f.smile * 0.9 - f.browDown * 0.3);
      grin.scale.x = ease(grin.scale.x, 0.85 + f.smile * 0.35);
      grin.visible = open < 0.2; // hide before it crosses the opening
      jaw.position.y = ease(jaw.position.y, 0.33 - open * 0.08);
      jaw.rotation.x = ease(jaw.rotation.x, open * 0.82);
    },
  };
}
