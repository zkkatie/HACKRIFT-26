// Renders a layered hand-drawn character, rigged live from an ExpressionFrame.
// Same props as P2's Pet, so it can be dropped in anywhere the pet is shown (home, check-in, calls).
import { useEffect, useId, useState } from 'react';
import type { ExpressionFrame } from '../contracts';
import type { DrawnLayer, DrawnRig, Part } from './types';
import { angryAlpha, armAngle, blushAlpha, bodyMotion, brow, center, lid, mouthCurve, mouthScaleX, mouthScaleY, pupilOffset, tearsAlpha, type ExpressionOverride } from './rigMath';

interface Props {
  rig: DrawnRig;
  frame: ExpressionFrame;
  size?: number;
  showPresence?: boolean;
  /** No idle animation clock (for static thumbnails). */
  still?: boolean;
  /** Show only this region (canvas px), e.g. a head crop for library thumbnails. */
  crop?: { x: number; y: number; w: number; h: number };
  /** Force parts of an expression (studio previews). */
  override?: ExpressionOverride;
}

/** Slow clock for idle motion (breathing, arm sway) when the camera isn't driving frames. */
function useClock(fps = 30, enabled = true) {
  const [t, setT] = useState(() => (enabled ? performance.now() : 0));
  useEffect(() => {
    if (!enabled) return;
    let raf = 0, last = 0;
    const loop = (now: number) => {
      if (now - last > 1000 / fps) { last = now; setT(now); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [fps, enabled]);
  return t;
}

const Img = ({ l, ...rest }: { l: DrawnLayer } & React.SVGProps<SVGImageElement>) =>
  <image href={l.url} x={l.x} y={l.y} width={l.w} height={l.h} preserveAspectRatio="none" {...rest} />;

// Layers that only show sometimes (an angry mark, tears, an open mouth) must not move the framing,
// or the character sits off-centre. Frame on what is always visible.
const SOMETIMES: Part[] = ['blush', 'angry', 'tears', 'smile', 'frown', 'mouth', 'mouthOpen'];

export function bounds(rig: DrawnRig) {
  const steady = (Object.entries(rig.parts) as [Part, DrawnLayer | undefined][]).filter(([k]) => !SOMETIMES.includes(k)).map(([, l]) => l);
  const all = [...steady, ...rig.extras].filter(Boolean) as DrawnLayer[];
  if (!all.length) return { x: 0, y: 0, w: rig.width, h: rig.height };
  const x0 = Math.min(...all.map(l => l.x)), y0 = Math.min(...all.map(l => l.y));
  const x1 = Math.max(...all.map(l => l.x + l.w)), y1 = Math.max(...all.map(l => l.y + l.h));
  // Centre on the body (the character's middle), not on the box around everything: a stray layer or a
  // longer arm on one side would otherwise push the character off-centre. Still sized to fit it all.
  const body = rig.parts.body;
  const cx = body ? body.x + body.w / 2 : (x0 + x1) / 2;
  const w = 2 * Math.max(cx - x0, x1 - cx), h = y1 - y0, side = Math.max(w, h) * 1.12; // square, room for arm swing
  return { x: cx - side / 2, y: y0 + h / 2 - side / 2, w: side, h: side };
}

export function DrawnPet({ rig, frame: f, size = 280, showPresence = true, still = false, crop, override }: Props) {
  const id = useId().replace(/:/g, '');
  const clock = useClock(30, !still);
  const t = clock;
  const p = rig.parts;
  const vb = crop ?? bounds(rig);
  const away = showPresence && f.t > 0 && (!f.faceFound || f.lookingAway);

  const body = bodyMotion(f, vb.w, t);
  const base = p.body ?? p.pants;
  const bottom = Math.max(...[p.body, p.pants].filter(Boolean).map(l => l!.y + l!.h), base ? base.y + base.h : vb.y + vb.h);
  const pivot = base ? { x: base.x + base.w / 2, y: bottom } : { x: vb.x + vb.w / 2, y: vb.y + vb.h };
  const bodyCx = base ? base.x + base.w / 2 : pivot.x;

  // ---- eyes -------------------------------------------------------------------------------------
  const eye = (side: 'l' | 'r') => {
    const white = side === 'l' ? p.lEyeWhite : p.rEyeWhite;
    const pupil = side === 'l' ? p.lPupil : p.rPupil;
    if (!white) return pupil ? <Img l={pupil} /> : null;
    const shut = lid(side === 'l' ? f.blinkL : f.blinkR);
    const off = pupilOffset(f, white);
    const lidY = white.y + white.h * shut;
    const mask = `${id}-eye-${side}`;
    const sw = Math.max(3, white.w * 0.07);
    return (
      <g>
        <defs>
          {/* Explicit bounds: without them the mask area is a % of the viewport, which can miss an eye
              when the view is cropped (thumbnails) or the drawing sits far from the canvas origin. */}
          <mask id={mask} style={{ maskType: 'alpha' }} maskUnits="userSpaceOnUse"
            x={white.x - white.w} y={white.y - white.h} width={white.w * 3} height={white.h * 3}>
            <Img l={white} />
          </mask>
        </defs>
        <Img l={white} />
        <g mask={`url(#${mask})`}>
          {pupil && <Img l={pupil} transform={`translate(${off.dx} ${off.dy})`} />}
          {shut > 0.02 && <>
            <rect x={white.x - 4} y={white.y - 4} width={white.w + 8} height={lidY - white.y + 4} fill={rig.skin} />
            <path d={`M ${white.x - 4} ${lidY} Q ${white.x + white.w / 2} ${lidY + white.h * 0.06 * (1 - shut)} ${white.x + white.w + 4} ${lidY}`}
              stroke={rig.ink} strokeWidth={sw} fill="none" strokeLinecap="round" />
          </>}
        </g>
        {shut > 0.95 && (
          <path d={`M ${white.x + white.w * 0.1} ${white.y + white.h * 0.62} Q ${white.x + white.w / 2} ${white.y + white.h * 0.78} ${white.x + white.w * 0.9} ${white.y + white.h * 0.62}`}
            stroke={rig.ink} strokeWidth={sw} fill="none" strokeLinecap="round" />
        )}
      </g>
    );
  };

  // ---- brows ------------------------------------------------------------------------------------
  const eyeH = p.lEyeWhite?.h ?? p.rEyeWhite?.h ?? vb.h * 0.08;
  const b = brow(f, eyeH);
  const browEl = (l: DrawnLayer | undefined, side: 'l' | 'r') => {
    if (!l) return null;
    const c = center(l);
    const tilt = side === 'l' ? b.tilt : -b.tilt; // inner ends dip together when frowning
    return <Img l={l} transform={`translate(0 ${-b.lift}) rotate(${tilt} ${c.x} ${c.y})`} />;
  };

  // ---- mouth ------------------------------------------------------------------------------------
  const anchorLayer = p.mouth ?? p.frown ?? p.smile;
  const anchor = anchorLayer ? center(anchorLayer) : null;
  const m = override?.mouth ?? mouthCurve(f);
  const sx = mouthScaleX(f), sy = mouthScaleY(m);
  const mouthEl = () => {
    if (!anchor) return null;
    const pick = m >= 0 ? (p.smile ?? p.mouth) : (p.frown ?? p.mouth);
    if (!pick) return null;
    const c = center(pick);
    const place = `translate(${anchor.x - c.x} ${anchor.y - c.y})`;
    const scale = `translate(${c.x} ${c.y}) scale(${sx} ${sy}) translate(${-c.x} ${-c.y})`;
    const open = f.mouthOpen;
    const mw = Math.max(pick.w, 40), mh = Math.max(pick.h, mw * 0.35);
    return (
      <g>
        {open > 0.05 && (p.mouthOpen
          ? <Img l={p.mouthOpen} transform={`translate(${anchor.x - center(p.mouthOpen).x} ${anchor.y - center(p.mouthOpen).y}) translate(${center(p.mouthOpen).x} ${center(p.mouthOpen).y}) scale(${sx} ${open}) translate(${-center(p.mouthOpen).x} ${-center(p.mouthOpen).y})`} />
          : <ellipse cx={anchor.x} cy={anchor.y + (m >= 0 ? mh * 0.1 : -mh * 0.1)} rx={mw * 0.32 * sx} ry={mh * 0.75 * open} fill={rig.ink} opacity={0.9} />)}
        <g transform={place}><Img l={pick} transform={scale} /></g>
      </g>
    );
  };

  // ---- arms -------------------------------------------------------------------------------------
  const hand = (l: DrawnLayer | undefined, side: 'l' | 'r') => {
    if (!l) return null;
    const towardsBody = l.x + l.w / 2 < bodyCx ? l.x + l.w : l.x; // attach on the edge nearest the body
    const a = armAngle(side, f.arms, f.t || t, f.waving && (!f.gestureSide || f.gestureSide === side));
    return <Img l={l} transform={`rotate(${a} ${towardsBody} ${l.y + l.h * 0.22})`} />;
  };

  const fx = (l: DrawnLayer | undefined, alpha: number, dy = 0) =>
    l && alpha > 0.01 ? <Img l={l} opacity={alpha} transform={dy ? `translate(0 ${dy})` : undefined} /> : null;
  const tears = override?.tears ?? tearsAlpha(m);

  const sway = `translate(${body.dx} ${body.dy}) rotate(${body.rotate} ${pivot.x} ${pivot.y}) ` +
    `translate(${pivot.x} ${pivot.y}) scale(1 ${body.breathe}) translate(${-pivot.x} ${-pivot.y})`;

  return (
    <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} width={size} height={size} role="img"
      aria-label={`${rig.name}, your pet`} style={{ opacity: away ? 0.6 : 1, transition: 'opacity .3s', overflow: 'visible' }}>
      <g transform={sway}>
        {p.hairBack && <Img l={p.hairBack} />}
        {hand(p.lHand, 'l')}
        {hand(p.rHand, 'r')}
        {p.body && <Img l={p.body} />}
        {p.pants && <Img l={p.pants} />}
        {p.pantsDeco && <Img l={p.pantsDeco} />}
        {rig.extras.map((l, i) => <Img key={i} l={l} />)}
        {fx(p.blush, override?.blush ?? blushAlpha(f, rig.blushRest))}
        {eye('l')}{eye('r')}
        {p.hairFront && <Img l={p.hairFront} />}
        {browEl(p.lBrow, 'l')}{browEl(p.rBrow, 'r')}
        {mouthEl()}
        {fx(p.tears, tears, p.tears ? ((t / 18) % 1) * p.tears.h * 0.08 * tears : 0)}
        {fx(p.angry, override?.angry ?? angryAlpha(f))}
        {p.glasses && <Img l={p.glasses} />}
        {p.hat && <Img l={p.hat} />}
      </g>
    </svg>
  );
}
