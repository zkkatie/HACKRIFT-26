// P2: the pet. Pure function of an ExpressionFrame -> SVG. Swap the art freely; keep the props.
import type { ExpressionFrame } from '../contracts';

interface Props {
  frame: ExpressionFrame;
  size?: number;
  color?: string;
  /** Dims the pet when no face is detected / user looks away. */
  showPresence?: boolean;
}

export function Pet({ frame: f, size = 280, color = '#8fd3c8', showPresence = true }: Props) {
  const away = showPresence && (!f.faceFound || f.lookingAway);
  const tiltDeg = (f.headRoll * 180) / Math.PI;
  const shiftX = Math.max(-25, Math.min(25, f.headYaw * 60));
  const shiftY = Math.max(-15, Math.min(15, -f.headPitch * 40));

  const eyeOpenL = 1 - f.blinkL * 0.95;
  const eyeOpenR = 1 - f.blinkR * 0.95;
  const pupilX = f.gazeX * 7, pupilY = -f.gazeY * 5;

  const pucker = f.mouthPucker ?? 0, wide = f.mouthWide ?? 0;
  const halfWidth = 21 + f.smile * 9 + wide * 13 - pucker * 13;
  const curve = 5 + f.smile * 14 - f.browDown * 6;
  const open = f.mouthOpen * (37 - wide * 13 + pucker * 5);
  const mouth = `M ${100 - halfWidth} 135 Q 100 ${135 + curve - open * 0.5} ${100 + halfWidth} 135 Q 100 ${135 + curve + open} ${100 - halfWidth} 135 Z`;

  const browY = 72 - f.browUp * 8 + f.browDown * 4;
  const browTilt = f.browDown * 8 - f.browUp * 4;

  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="Your pet"
      style={{ opacity: away ? 0.55 : 1, transition: 'opacity .3s' }}>
      <g style={{ transform: `translate(${shiftX}px, ${shiftY}px) rotate(${tiltDeg}deg)`,
        transformOrigin: '100px 110px', transition: 'transform 90ms linear' }}>
        {/* ears */}
        <ellipse cx="55" cy="45" rx="16" ry="26" fill={color} transform="rotate(-20 55 45)" />
        <ellipse cx="145" cy="45" rx="16" ry="26" fill={color} transform="rotate(20 145 45)" />
        {/* body/head */}
        <ellipse cx="100" cy="110" rx="78" ry="72" fill={color} />
        <ellipse cx="100" cy="128" rx="48" ry="34" fill="#fff" opacity=".35" />
        {/* cheeks glow with smile */}
        <circle cx="58" cy="122" r="10" fill="#ff8fa3" opacity={0.15 + f.smile * 0.5} />
        <circle cx="142" cy="122" r="10" fill="#ff8fa3" opacity={0.15 + f.smile * 0.5} />
        {/* brows */}
        <rect x="60" y={browY} width="24" height="4" rx="2" fill="#2d3a3a" transform={`rotate(${browTilt} 72 ${browY})`} />
        <rect x="116" y={browY} width="24" height="4" rx="2" fill="#2d3a3a" transform={`rotate(${-browTilt} 128 ${browY})`} />
        {/* eyes */}
        <g transform={`translate(72 98) scale(1 ${eyeOpenL})`}>
          <ellipse rx="13" ry="15" fill="#fff" />
          <circle cx={pupilX} cy={pupilY} r="7" fill="#2d3a3a" />
        </g>
        <g transform={`translate(128 98) scale(1 ${eyeOpenR})`}>
          <ellipse rx="13" ry="15" fill="#fff" />
          <circle cx={pupilX} cy={pupilY} r="7" fill="#2d3a3a" />
        </g>
        {/* mouth */}
        <path d={mouth} fill="#5b2a35" stroke={open < 1 ? '#5b2a35' : undefined} strokeWidth={2} />
      </g>
    </svg>
  );
}
