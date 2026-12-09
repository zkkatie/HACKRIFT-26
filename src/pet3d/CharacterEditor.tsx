// Character creator: start from a preset, then change skin, hair, beard, glasses and shirt.
// The preview moves with your face, so you can see it react while you edit.
import { useState } from 'react';
import type { ExpressionSource } from '../face/expressionStore';
import {
  EYE_COLORS, FACIAL_HAIR, GLASSES, HAIR_COLORS, HAIR_STYLES, PRESETS, SHIRT_COLORS, SKIN_TONES, type AvatarConfig,
} from './avatarConfig';
import { TrackedPet, useAvatar, usePetStyle } from './PetView';

function Swatches({ colors, value, onPick, label }: { colors: string[]; value: string; onPick: (c: string) => void; label: string }) {
  return (
    <div className="ce-row">
      <span className="ce-label">{label}</span>
      <div className="ce-swatches">
        {colors.map(c => (
          <button key={c} className={`ce-swatch ${c === value ? 'on' : ''}`} style={{ background: c }}
            aria-label={`${label} ${c}`} onClick={() => onPick(c)} />
        ))}
        <input type="color" value={value} onChange={e => onPick(e.target.value)} aria-label={`custom ${label}`} />
      </div>
    </div>
  );
}

function Choice<T extends string>({ opts, value, onPick, label }: { opts: { id: T; label: string }[]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="ce-row">
      <span className="ce-label">{label}</span>
      <div className="ce-chips">
        {opts.map(o => <button key={o.id} className={o.id === value ? 'on' : ''} onClick={() => onPick(o.id)}>{o.label}</button>)}
      </div>
    </div>
  );
}

export function CharacterEditor({ source, onDone }: { source: ExpressionSource; onDone?: () => void }) {
  const [saved, saveAvatar] = useAvatar();
  const [, setStyle] = usePetStyle();
  const [a, setA] = useState<AvatarConfig>(saved);
  const set = (patch: Partial<AvatarConfig>) => setA(x => ({ ...x, ...patch }));

  return (
    <div className="card ce">
      <h2>My character</h2>
      <p className="muted small">
        Your character copies your expressions like the duck. On a counselling call, the duck keeps you
        anonymous; a character that looks like you is better for friends and demos.
      </p>
      <div className="ce-layout">
        <div className="ce-preview"><TrackedPet source={source} size={260} showPresence={false} look={{ kind: 'avatar', avatar: a }} /></div>
        <div className="ce-controls">
          <div className="ce-row">
            <span className="ce-label">Start from</span>
            <div className="ce-chips">
              {PRESETS.map(p => <button key={p.name} onClick={() => setA({ ...p })}>{p.name}</button>)}
            </div>
          </div>
          <div className="ce-row">
            <span className="ce-label">Name</span>
            <input value={a.name} maxLength={24} onChange={e => set({ name: e.target.value })} />
          </div>
          <Swatches label="Skin" colors={SKIN_TONES} value={a.skin} onPick={skin => set({ skin })} />
          <Choice label="Hair" opts={HAIR_STYLES} value={a.hair} onPick={hair => set({ hair })} />
          <Swatches label="Hair colour" colors={HAIR_COLORS} value={a.hairColor} onPick={hairColor => set({ hairColor })} />
          <Choice label="Facial hair" opts={FACIAL_HAIR} value={a.facialHair} onPick={facialHair => set({ facialHair })} />
          <Choice label="Glasses" opts={GLASSES} value={a.glasses} onPick={glasses => set({ glasses })} />
          <Swatches label="Eyes" colors={EYE_COLORS} value={a.eyes} onPick={eyes => set({ eyes })} />
          <Swatches label="Shirt" colors={SHIRT_COLORS} value={a.shirt} onPick={shirt => set({ shirt })} />
          <label className="ce-row"><span className="ce-label">Stripes</span>
            <input type="checkbox" checked={a.stripes} onChange={e => set({ stripes: e.target.checked })} />
          </label>
          <div className="row">
            <button className="primary" onClick={() => { saveAvatar(a); setStyle('me'); onDone?.(); }}>Use this character</button>
            <button onClick={() => { setStyle('duck'); onDone?.(); }}>Keep the duck</button>
          </div>
        </div>
      </div>
    </div>
  );
}
