// 3D version of a drawn character: every layer is "inflated" into a soft 3D shape, and the face parts
// are laid onto the curved body like stickers. Driven by the same rig maths as the 2D DrawnPet.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ExpressionFrame } from '../contracts';
import type { DrawnLayer, DrawnRig, Part } from '../drawn/types';
import { bounds, DrawnPet } from '../drawn/DrawnPet';
import { angryAlpha, armAngle, blushAlpha, bodyMotion, brow, center, lid, mouthCurve, mouthScaleX, mouthScaleY, pupilOffset, tearsAlpha, type ExpressionOverride } from '../drawn/rigMath';
import { heightAt, inflate, type InflatedMesh, type Mask } from './inflate';

interface Props { rig: DrawnRig; frame: ExpressionFrame; size?: number; showPresence?: boolean; override?: ExpressionOverride }

const BODY_GRID = 120, PART_GRID = 48;

async function loadImage(url: string) {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  return img;
}

/** Artwork canvas (for the texture) + alpha mask on a grid (for the shape). */
async function rasterize(l: DrawnLayer, grid: number) {
  const img = await loadImage(l.url);
  const tex = document.createElement('canvas');
  const k = Math.min(1, 1024 / Math.max(l.w, l.h));
  tex.width = Math.max(2, Math.round(l.w * k)); tex.height = Math.max(2, Math.round(l.h * k));
  tex.getContext('2d')!.drawImage(img, 0, 0, tex.width, tex.height);
  const gw = Math.max(2, Math.round(l.w >= l.h ? grid : (grid * l.w) / l.h));
  const gh = Math.max(2, Math.round(l.h >= l.w ? grid : (grid * l.h) / l.w));
  const m = document.createElement('canvas');
  m.width = gw; m.height = gh;
  const ctx = m.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, gw, gh);
  const a = ctx.getImageData(0, 0, gw, gh).data;
  const inside = new Uint8Array(gw * gh);
  for (let i = 0; i < inside.length; i++) inside[i] = a[i * 4 + 3] > 90 ? 1 : 0;
  return { tex, mask: { w: gw, h: gh, inside } as Mask };
}

interface Built {
  root: THREE.Group;
  body: THREE.Group;
  parts: Partial<Record<Part, THREE.Group>>;
  openMouth?: THREE.Mesh;
  toWorld: (px: number) => number;
}

const ORDER: Part[] = ['body', 'pants', 'pantsDeco', 'blush', 'lEyeWhite', 'rEyeWhite', 'lPupil', 'rPupil', 'hairFront', 'lBrow', 'rBrow', 'smile', 'frown', 'mouth', 'mouthOpen', 'tears', 'angry', 'glasses', 'hat'];
const FADING: Part[] = ['blush', 'angry', 'tears'];
const NOT_A_SURFACE: Part[] = ['smile', 'frown', 'mouth', 'blush', 'angry', 'tears'];

async function build(rig: DrawnRig): Promise<Built> {
  const vb = bounds(rig);
  const S = vb.w / 2.5;                                  // canvas px per world unit: model is ~2.5 units wide
  const cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2;
  const toWorld = (px: number) => px / S;
  const wx = (x: number) => (x - cx) / S, wy = (y: number) => -(y - cy) / S;
  const root = new THREE.Group(), bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const parts: Built['parts'] = {};

  // Surface the face parts sit on: body height + whatever overlay is already there (eye whites under pupils).
  type Placed = { l: DrawnLayer; mesh: InflatedMesh; gw: number; gh: number; scaleZ: number; dx: number; dy: number };
  const placed: Placed[] = [];
  const bases: Placed[] = [];  // the big pillows: the body, plus a torso that sits outside it (human avatars)
  let bodyPlaced: Placed | null = null;
  const sample = (p: Placed, x: number, y: number) => {
    const lx = (x - p.l.x - p.dx) / p.l.w * p.gw, ly = (y - p.l.y - p.dy) / p.l.h * p.gh;
    if (lx < 0 || ly < 0 || lx > p.gw || ly > p.gh) return 0;
    return heightAt(p.mesh, p.gw, lx, ly) * (p.l.w / p.gw) * p.scaleZ;
  };
  const surfaceAt = (x: number, y: number) => {
    let z = 0, extra = 0;
    for (const b of bases) z = Math.max(z, sample(b, x, y));
    for (const p of placed) extra = Math.max(extra, sample(p, x, y));
    return z + extra;
  };

  // Mouth layers all move to one anchor (a smile drawn off to the side still lands on the face).
  const anchorLayer = rig.parts.mouth ?? rig.parts.frown ?? rig.parts.smile;
  const anchor = anchorLayer ? center(anchorLayer) : null;
  const offsetFor = (part: Part, l: DrawnLayer) => {
    if (anchor && (part === 'smile' || part === 'frown' || part === 'mouth' || part === 'mouthOpen')) {
      const c = center(l);
      return { dx: anchor.x - c.x, dy: anchor.y - c.y };
    }
    return { dx: 0, dy: 0 };
  };

  const meshFrom = (m: InflatedMesh, gw: number, gh: number, l: DrawnLayer, tex: HTMLCanvasElement, z: (x: number, y: number, h: number, back: boolean) => number, pivot: { x: number; y: number }, dx: number, dy: number) => {
    const pos = m.positions.slice(), n = pos.length / 3, half = n / 2;
    const cell = l.w / gw, cellY = l.h / gh;
    for (let i = 0; i < n; i++) {
      const x = l.x + dx + pos[i * 3] * cell, y = l.y + dy + pos[i * 3 + 1] * cellY, h = pos[i * 3 + 2] * cell;
      pos[i * 3] = wx(x) - wx(pivot.x); pos[i * 3 + 1] = wy(y) - wy(pivot.y); pos[i * 3 + 2] = toWorld(z(x, y, h, i >= half));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(m.uvs, 2));
    g.setIndex(new THREE.BufferAttribute(m.indices, 1));
    g.computeVertexNormals();
    const t = new THREE.CanvasTexture(tex);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0, alphaTest: 0.35 }));
  };

  const group = (parent: THREE.Group, pivot: { x: number; y: number }) => {
    const gr = new THREE.Group();
    gr.position.set(wx(pivot.x), wy(pivot.y), 0);
    parent.add(gr);
    return gr;
  };

  // Body first: the big pillow everything else sits on.
  for (const part of ORDER) {
    const l = rig.parts[part];
    if (!l) continue;
    const { dx, dy } = offsetFor(part, l);
    const isBody = part === 'body' || (part === 'pants' && (!bodyPlaced || sample(bodyPlaced, center(l).x, center(l).y) === 0));
    const { tex, mask } = await rasterize(l, isBody ? BODY_GRID : PART_GRID);
    const mesh = inflate(mask, isBody ? 0.55 : 0.5, isBody ? 0.5 : 0.2);
    const order = ORDER.indexOf(part);
    const eps = vb.w * 0.004 * (1 + order * 0.35);
    const pivot = { x: l.x + dx + l.w / 2, y: l.y + dy + l.h / 2 };
    const scaleZ = isBody ? 1 : part === 'hairFront' ? 0.3 : part === 'hat' ? 0.45 : part.endsWith('EyeWhite') ? 0.12 : 0.08;
    const z = isBody
      ? (_x: number, _y: number, h: number) => h
      : (x: number, y: number, h: number, backFace: boolean) => backFace ? surfaceAt(x, y) + eps * 0.5 : surfaceAt(x, y) + h * scaleZ + eps;
    const g = group(bodyGroup, pivot);
    const meshObj = meshFrom(mesh, mask.w, mask.h, l, tex, z, pivot, dx, dy);
    if (FADING.includes(part)) Object.assign(meshObj.material, { transparent: true, alphaTest: 0.02, depthWrite: false });
    g.add(meshObj);
    parts[part] = g;
    const p: Placed = { l, mesh, gw: mask.w, gh: mask.h, scaleZ, dx, dy };
    if (isBody) { bases.push(p); if (!bodyPlaced) bodyPlaced = p; }
    else if (!NOT_A_SURFACE.includes(part)) placed.push({ ...p, scaleZ: scaleZ + eps / l.w });
  }

  // Pupils animate inside their eye: parent them to the eye white so a blink squashes both together.
  for (const side of ['l', 'r'] as const) {
    const eye = parts[side === 'l' ? 'lEyeWhite' : 'rEyeWhite'], pupil = parts[side === 'l' ? 'lPupil' : 'rPupil'];
    if (eye && pupil) { eye.attach(pupil); }
  }

  // Arms: their own pillows, half tucked behind the body, swinging from the shoulder.
  const bodyL = rig.parts.body ?? rig.parts.pants;
  const bodyCx = bodyL ? bodyL.x + bodyL.w / 2 : cx;
  for (const part of ['lHand', 'rHand'] as const) {
    const l = rig.parts[part];
    if (!l) continue;
    const { tex, mask } = await rasterize(l, PART_GRID);
    const mesh = inflate(mask, 0.55, 0.6);
    const attachX = l.x + l.w / 2 < bodyCx ? l.x + l.w : l.x;
    const pivot = { x: attachX, y: l.y + l.h * 0.22 };
    const zBase = bodyPlaced ? surfaceAt(attachX, pivot.y) * 0.35 : 0;
    const g = group(bodyGroup, pivot);
    g.add(meshFrom(mesh, mask.w, mask.h, l, tex, (_x, _y, h) => zBase + h * 0.8, pivot, 0, 0));
    parts[part] = g;
  }

  // Hair behind the head: its own pillow pushed back.
  if (rig.parts.hairBack) {
    const l = rig.parts.hairBack;
    const { tex, mask } = await rasterize(l, BODY_GRID);
    const mesh = inflate(mask, 0.45, 0.3);
    const pivot = center(l);
    const g = group(bodyGroup, pivot);
    g.add(meshFrom(mesh, mask.w, mask.h, l, tex, (_x, _y, h, back) => (back ? -h * 0.3 : h * 0.35) - vb.w * 0.05, pivot, 0, 0));
    parts.hairBack = g;
  }

  // Extras (unrecognised layers) ride on the body surface, static.
  for (const l of rig.extras) {
    const { tex, mask } = await rasterize(l, PART_GRID);
    const mesh = inflate(mask, 0.3, 0.2);
    const pivot = center(l);
    const g = group(bodyGroup, pivot);
    g.add(meshFrom(mesh, mask.w, mask.h, l, tex, (x, y, h) => surfaceAt(x, y) + h * 0.08 + vb.w * 0.003, pivot, 0, 0));
  }

  // Generated open mouth: a dark oval pressed onto the face at the mouth anchor.
  let openMouth: THREE.Mesh | undefined;
  if (anchor) {
    const mw = anchorLayer!.w;
    openMouth = new THREE.Mesh(new THREE.CircleGeometry(toWorld(mw * 0.32), 32), new THREE.MeshStandardMaterial({ color: rig.ink, roughness: 0.6 }));
    openMouth.position.set(wx(anchor.x), wy(anchor.y), toWorld(surfaceAt(anchor.x, anchor.y) + vb.w * 0.006));
    openMouth.visible = false;
    bodyGroup.add(openMouth);
  }

  // Sit the model's feet near the bottom of the frame.
  return { root, body: bodyGroup, parts, openMouth, toWorld };
}

function animate(b: Built, rig: DrawnRig, f: ExpressionFrame, t: number, k: number, o?: ExpressionOverride) {
  const vb = bounds(rig);
  const m = bodyMotion(f, vb.w, t * 1000);
  const ease = (o: THREE.Object3D, key: 'x' | 'y' | 'z', v: number, kind: 'rotation' | 'position' | 'scale') => {
    o[kind][key] += (v - o[kind][key]) * k;
  };
  ease(b.body, 'y', Math.max(-0.7, Math.min(0.7, f.headYaw)) * 0.75, 'rotation');
  ease(b.body, 'x', Math.max(-0.5, Math.min(0.5, -f.headPitch)) * 0.6, 'rotation');
  ease(b.body, 'z', (-m.rotate * Math.PI) / 180, 'rotation');
  ease(b.body, 'y', m.breathe + f.smile * 0.03, 'scale');

  const p = rig.parts;
  for (const side of ['l', 'r'] as const) {
    const eyeL = side === 'l' ? p.lEyeWhite : p.rEyeWhite, eye = b.parts[side === 'l' ? 'lEyeWhite' : 'rEyeWhite'];
    const pupil = b.parts[side === 'l' ? 'lPupil' : 'rPupil'], pupilL = side === 'l' ? p.lPupil : p.rPupil;
    const shut = lid(side === 'l' ? f.blinkL : f.blinkR);
    if (eye) ease(eye, 'y', 1 - shut * 0.9, 'scale');
    if (pupil && eyeL && pupilL) {
      const o = pupilOffset(f, eyeL), c = center(pupilL), e = center(eyeL);
      ease(pupil, 'x', b.toWorld(c.x - e.x + o.dx), 'position');
      ease(pupil, 'y', -b.toWorld(c.y - e.y + o.dy), 'position');
    }
    const brG = b.parts[side === 'l' ? 'lBrow' : 'rBrow'], brL = side === 'l' ? p.lBrow : p.rBrow;
    if (brG && brL) {
      const br = brow(f, eyeL?.h ?? vb.h * 0.08), c = center(brL);
      ease(brG, 'y', -b.toWorld(c.y - (vb.y + vb.h / 2)) + b.toWorld(br.lift), 'position');
      ease(brG, 'z', ((side === 'l' ? -br.tilt : br.tilt) * Math.PI) / 180, 'rotation');
    }
    const hand = b.parts[side === 'l' ? 'lHand' : 'rHand'];
    if (hand) ease(hand, 'z', (-armAngle(side, f.arms, t * 1000, f.waving && (!f.gestureSide || f.gestureSide === side)) * Math.PI) / 180, 'rotation');
  }

  const curve = o?.mouth ?? mouthCurve(f), sx = mouthScaleX(f), sy = mouthScaleY(curve);
  const smileG = b.parts.smile, frownG = b.parts.frown, neutral = b.parts.mouth;
  const showSmile = curve >= 0 ? (smileG ?? neutral) : undefined, showFrown = curve < 0 ? (frownG ?? neutral) : undefined;
  for (const g of [smileG, frownG, neutral]) if (g) g.visible = g === showSmile || g === showFrown;
  for (const g of [showSmile, showFrown]) if (g) { ease(g, 'x', sx, 'scale'); ease(g, 'y', sy, 'scale'); }
  const fade = (part: Part, a: number) => {
    const g = b.parts[part];
    if (!g) return;
    g.visible = a > 0.01;
    g.traverse(m => { if (m instanceof THREE.Mesh) (m.material as THREE.MeshStandardMaterial).opacity = a; });
  };
  fade('blush', o?.blush ?? blushAlpha(f, rig.blushRest));
  fade('angry', o?.angry ?? angryAlpha(f));
  fade('tears', o?.tears ?? tearsAlpha(curve));
  if (b.openMouth) {
    b.openMouth.visible = f.mouthOpen > 0.05;
    b.openMouth.scale.set(sx, Math.max(0.05, f.mouthOpen) * 0.9, 1);
  }
}

export default function Drawn3D({ rig, frame, size = 280, showPresence = true, override }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const overrideRef = useRef(override);
  overrideRef.current = override;
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const resizeRef = useRef<(n: number) => void>(() => {});
  const away = showPresence && frame.t > 0 && (!frame.faceFound || frame.lookingAway);

  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setState('failed'); return; }
    let disposed = false, raf = 0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(sizeRef.current, sizeRef.current);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    el.appendChild(renderer.domElement);
    resizeRef.current = n => renderer.setSize(n, n);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 0.1, 5.0);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight('#ffffff', '#d8e4f2', 2.0));
    const key = new THREE.DirectionalLight('#fff6ea', 1.6); key.position.set(-2.5, 3, 4); scene.add(key);
    const rim = new THREE.DirectionalLight('#cfe0ff', 1.2); rim.position.set(3, 1, -3); scene.add(rim);

    setState('loading');
    build(rig).then(b => {
      if (disposed) return;
      scene.add(b.root);
      setState('ready');
      let last = performance.now(), time = last / 1000;
      animate(b, rig, frameRef.current, time, 1, overrideRef.current);
      const loop = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;
        animate(b, rig, frameRef.current, time, 1 - Math.exp(-dt * 16), overrideRef.current);
        renderer.render(scene, camera);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }).catch(() => { if (!disposed) setState('failed'); });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      scene.traverse(o => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const mat = o.material as THREE.MeshStandardMaterial;
          mat.map?.dispose(); mat.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [rig]);

  useEffect(() => { resizeRef.current(size); }, [size]);

  if (state === 'failed') return <DrawnPet rig={rig} frame={frame} size={size} showPresence={showPresence} override={override} />;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      {state === 'loading' && <div style={{ position: 'absolute', inset: 0 }}><DrawnPet rig={rig} frame={frame} size={size} showPresence={showPresence} override={override} /></div>}
      <div ref={mount} role="img" aria-label={`${rig.name}, your pet in 3D`}
        style={{ width: size, height: size, opacity: away ? 0.6 : state === 'ready' ? 1 : 0, transition: 'opacity .3s' }} />
    </div>
  );
}
