// 3D pet: the duck, or a Mii-style custom character. Same props as the 2D Pet plus an optional `look`.
// All characters share the rig in rig.ts, so face tracking, gestures and lip-sync work for every one.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ExpressionFrame } from '../contracts';
import { Pet } from '../pet/Pet';
import { animate, type Rig } from './rig';
import { buildDuck } from './duck';
import { buildAvatar } from './avatar';
import type { PetLook } from './avatarConfig';

interface Props {
  frame: ExpressionFrame;
  paused?: boolean;
  /** Nodded off: you've been out of view for a while. */
  dozing?: boolean;
  size?: number;
  color?: string;
  /** Sleepy, dimmed pet when no face is detected / user looks away. */
  showPresence?: boolean;
  /** Duck (default) or a custom character. */
  look?: PetLook;
}

function build(look: PetLook | undefined, color: string | undefined): Rig {
  return look?.kind === 'avatar' ? buildAvatar(look.avatar) : buildDuck(color);
}

export default function Pet3D({ frame, paused = false, dozing = false, size = 280, color, showPresence = true, look }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef(frame);
  const awayRef = useRef(false);
  const dozingRef = useRef(false);
  dozingRef.current = dozing;
  const pausedRef = useRef(paused);
  const rendererControls = useRef<{ resume: () => void; resize: (size: number) => void } | null>(null);
  const [failed, setFailed] = useState(false);

  frameRef.current = frame;
  pausedRef.current = paused;
  const away = showPresence && (!frame.faceFound || frame.lookingAway);
  awayRef.current = away;
  // Rebuild the character only when its look actually changes.
  const lookKey = JSON.stringify(look ?? { kind: 'duck' }) + (color ?? '');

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

    const rig = build(look, color);
    scene.add(rig.root);

    let raf: number | null = null;
    let last = performance.now();
    let animationTime = last / 1000;
    const draw = () => renderer.render(scene, camera);
    const loop = (now: number) => {
      raf = null;
      if (pausedRef.current) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      animationTime += dt;
      animate(rig, frameRef.current, awayRef.current, animationTime, 1 - Math.exp(-dt * 18), dozingRef.current);
      draw();
      raf = requestAnimationFrame(loop);
    };
    const resume = () => {
      if (pausedRef.current || raf !== null) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    rendererControls.current = {
      resume,
      resize: nextSize => { renderer.setSize(nextSize, nextSize); draw(); },
    };
    renderer.domElement.addEventListener('webglcontextrestored', draw);
    animate(rig, frameRef.current, awayRef.current, animationTime, 1, dozingRef.current);
    draw();
    resume();

    return () => {
      if (raf !== null) cancelAnimationFrame(raf);
      rendererControls.current = null;
      renderer.domElement.removeEventListener('webglcontextrestored', draw);
      scene.traverse(o => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(m => { (m as THREE.MeshToonMaterial).map?.dispose(); m.dispose(); });
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookKey]);

  useEffect(() => { rendererControls.current?.resize(size); }, [size]);
  useEffect(() => { if (!paused) rendererControls.current?.resume(); }, [paused]);

  if (failed) return <><Pet frame={frame} size={size} color={color} showPresence={showPresence} />
    <small className="muted">3D unavailable. Showing the 2D pet.</small></>;
  return (
    <div ref={mountRef} role="img" aria-label={look?.kind === 'avatar' ? `${look.avatar.name}'s character` : 'Your pet'}
      style={{ width: size, height: size, opacity: away ? 0.6 : 1, transition: 'opacity .3s' }} />
  );
}
