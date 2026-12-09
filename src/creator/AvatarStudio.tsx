// The Avatar screen ("Me"): upload your own picture/PSD at the top, or build an avatar below.
// Whatever the preview shows is what Save applies, so the pet updates everywhere straight away.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { NEUTRAL_FRAME, type ExpressionFrame } from '../contracts';
import { useExpressionFrame, type ExpressionSource } from '../face/expressionStore';
import { exaggerate } from '../pet3d/exaggerate';
import { usePetStyle } from '../pet3d/PetView';
import { DrawnPet } from '../drawn/DrawnPet';
import { DrawnView, useDrawn3D } from '../drawn/DrawnView';
import { useDrawingImport } from '../drawn/DrawnUploader';
import { clearDrawn, useDrawnRig, useHasCustomDrawing } from '../drawn/drawnStore';
import type { ExpressionOverride } from '../drawn/rigMath';
import {
  BLUSH, BLUSH_COLORS, BODY, BROWS, EYE_COLORS, EYES, FACE, FACIAL_HAIR, GLASSES, HAIR, HAIR_COLORS, HAT_COLORS, HATS,
  MOUTHS, OUTFIT, OUTFIT_COLORS, PANTS_COLORS, PRESETS, SHOE_COLORS, SKIN, randomCreator, type CreatorConfig,
} from './creatorConfig';
import { deleteDesign, saveDesign, saveStudio, useSavedDesigns, useStudioConfig } from './creatorStore';
import { generateRig } from './generate';

type Tab = 'body' | 'face' | 'eyes' | 'hair' | 'cheeks' | 'style' | 'extras';
const TABS: { id: Tab; label: string }[] = [
  { id: 'body', label: 'Body' }, { id: 'face', label: 'Face' }, { id: 'eyes', label: 'Eyes' }, { id: 'hair', label: 'Hair' },
  { id: 'cheeks', label: 'Cheeks' }, { id: 'style', label: 'Outfit' }, { id: 'extras', label: 'Extras' },
];

type Expr = { id: string; label: string; frame?: Partial<ExpressionFrame>; o?: ExpressionOverride };
const EXPRESSIONS: Expr[] = [
  { id: 'live', label: 'Live' },
  { id: 'happy', label: 'Happy', frame: { smile: 0.9 } },
  { id: 'blush', label: 'Blushing', frame: { smile: 0.5 }, o: { blush: 1 } },
  { id: 'angry', label: 'Angry', frame: { browDown: 1 }, o: { angry: 1, mouth: -0.7, tears: 0 } },
  { id: 'sad', label: 'Sad', frame: { browUp: 0.8 }, o: { mouth: -1, tears: 1, angry: 0 } },
  { id: 'surprised', label: 'Surprised', frame: { browUp: 1, mouthOpen: 0.8 } },
  { id: 'wink', label: 'Wink', frame: { blinkL: 1, smile: 0.8 } },
  { id: 'sleepy', label: 'Sleepy', frame: { blinkL: 0.65, blinkR: 0.65 } },
];

const STILL: ExpressionFrame = { ...NEUTRAL_FRAME, faceFound: true, smile: 0.35 };
const HEAD = { x: 190, y: -30, w: 620, h: 620 };
const FULL = { x: 110, y: -40, w: 780, h: 1000 };
const PORTRAIT = { x: 90, y: -50, w: 820, h: 1000 };

function Thumb({ cfg, crop, label, on, onClick, onDelete }: { cfg: CreatorConfig; crop: typeof HEAD; label: string; on: boolean; onClick: () => void; onDelete?: () => void }) {
  const rig = useMemo(() => generateRig(cfg), [cfg]);
  return (
    <div className="st-thumb-wrap">
      <button className={`st-thumb ${on ? 'on' : ''}`} onClick={onClick} aria-pressed={on}>
        <span className="st-thumb-art"><DrawnPet rig={rig} frame={STILL} size={84} still crop={crop} /></span>
        <span>{label}</span>
      </button>
      {onDelete && <button className="st-del" onClick={onDelete} aria-label={`Delete ${label}`}>×</button>}
    </div>
  );
}

function Swatches({ colors, value, onPick, label }: { colors: string[]; value: string; onPick: (c: string) => void; label: string }) {
  return (
    <div className="st-group">
      <h4>{label}</h4>
      <div className="st-swatches">
        {colors.map(c => <button key={c} className={`st-swatch ${c === value ? 'on' : ''}`} style={{ background: c }} aria-label={`${label} ${c}`} aria-pressed={c === value} onClick={() => onPick(c)} />)}
      </div>
    </div>
  );
}

function UploadIcon() {
  return <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" /><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></svg>;
}

export function AvatarStudio({ source }: { source: ExpressionSource }) {
  const saved = useStudioConfig();
  const designs = useSavedDesigns();
  const [style, setStyle] = usePetStyle();
  const [cfg, setCfg] = useState<CreatorConfig>(saved);
  // What the preview shows, and what Save will apply: the built avatar, or the uploaded drawing.
  const [mode, setMode] = useState<'avatar' | 'drawing'>(style === 'drawn' ? 'drawing' : 'avatar');
  const [tab, setTab] = useState<Tab>('hair');
  const [expr, setExpr] = useState('live');
  const [is3D, set3D] = useDrawn3D();
  const [status, setStatus] = useState<string | null>(null);
  const live = exaggerate(useExpressionFrame(source));
  const avatarRig = useMemo(() => generateRig(cfg), [cfg]);
  const drawing = useDrawnRig();
  const hasDrawing = useHasCustomDrawing();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const upload = useDrawingImport(() => { setMode('drawing'); setStatus(null); });

  const showDrawing = mode === 'drawing' && hasDrawing;
  const rig = showDrawing ? drawing : avatarRig;
  const edit = (patch: Partial<CreatorConfig>) => { setCfg(c => ({ ...c, ...patch })); setMode('avatar'); setStatus(null); };
  const pick = (c: CreatorConfig) => { setCfg({ ...c }); setMode('avatar'); setStatus(null); };

  const e = EXPRESSIONS.find(x => x.id === expr)!;
  const frame = e.frame ? { ...NEUTRAL_FRAME, faceFound: true, ...e.frame } : live;

  const save = () => {
    if (showDrawing) {
      setStyle('drawn');
      setStatus(`Saved. ${drawing.name} is now your pet.`);
    } else {
      saveStudio(cfg);
      saveDesign(cfg);
      setStyle('studio');
      setStatus(`Saved. ${cfg.name || 'Your avatar'} is now your pet.`);
    }
  };
  const isLive = showDrawing ? style === 'drawn' : style === 'studio' && JSON.stringify(saved) === JSON.stringify(cfg);

  const grid = <K extends keyof CreatorConfig>(key: K, opts: { id: CreatorConfig[K] & string; label: string }[], crop = HEAD, extra?: Partial<CreatorConfig>) => (
    <div className="st-grid">
      {opts.map(o => (
        <Thumb key={o.id} cfg={{ ...cfg, ...extra, [key]: o.id }} crop={crop} label={o.label} on={cfg[key] === o.id} onClick={() => edit({ [key]: o.id } as Partial<CreatorConfig>)} />
      ))}
    </div>
  );
  const section = (title: string, body: ReactNode) => <div className="st-group"><h4>{title}</h4>{body}</div>;

  return (
    <div className="studio-page">
      {/* ---- Upload bar ---- */}
      <section
        className={`st-upload ${dragging ? 'drag' : ''}`}
        onDragOver={ev => { ev.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={ev => { ev.preventDefault(); setDragging(false); upload.onFile(ev.dataTransfer.files?.[0]); }}
      >
        <span className="st-upload-icon"><UploadIcon /></span>
        <div className="st-upload-text">
          <strong>{upload.busy ? 'Rigging your drawing…' : 'Upload a picture or PSD'}</strong>
          <span className="ui-muted">
            {upload.report
              ? <>{upload.report.matched.length} {upload.report.matched.length === 1 ? 'layer' : 'layers'} rigged
                  {upload.report.generated?.length ? <>, made up: {upload.report.generated.join(', ')}</> : null}</>
              : 'PNG, JPG or layered PSD. It gets a face rig automatically and stays on this device.'}
          </span>
          {upload.error && <span className="ui-error">{upload.error}</span>}
        </div>
        <div className="st-upload-actions">
          {hasDrawing && !showDrawing && <button className="ui-btn" onClick={() => { setMode('drawing'); setStatus(null); }}>Preview my drawing</button>}
          {hasDrawing && showDrawing && <button className="ui-btn ghost" onClick={() => { clearDrawn(); setMode('avatar'); upload.clearReport(); }}>Remove</button>}
          <button className="ui-btn primary" disabled={upload.busy} onClick={() => input.current?.click()}>{hasDrawing ? 'Replace' : 'Upload'}</button>
        </div>
        <input ref={input} type="file" hidden accept=".psd,image/vnd.adobe.photoshop,image/png,image/jpeg,image/webp" onChange={ev => upload.onFile(ev.target.files?.[0])} />
      </section>

      {/* ---- Studio: preview left, options right ---- */}
      <section className="studio">
        <div className="st-preview">
          <div className="st-stage">
            <DrawnView rig={rig} frame={frame} size={320} override={e.o} crop={showDrawing ? undefined : PORTRAIT} />
            <span className="st-stage-tag">{showDrawing ? 'My drawing' : 'Avatar'}</span>
          </div>
          <div className="st-expr" role="group" aria-label="Try an expression">
            {EXPRESSIONS.map(x => <button key={x.id} className={`st-chip ${expr === x.id ? 'on' : ''}`} aria-pressed={expr === x.id} onClick={() => setExpr(x.id)}>{x.label}</button>)}
          </div>
          <div className="st-row">
            {showDrawing
              ? <strong className="st-name">{drawing.name}</strong>
              : <input className="st-name" value={cfg.name} maxLength={24} onChange={ev => edit({ name: ev.target.value })} aria-label="Avatar name" />}
            <div className="ui-seg" role="group" aria-label="Style">
              <button className={`ui-seg-btn ${!is3D ? 'on' : ''}`} aria-pressed={!is3D} onClick={() => set3D(false)}>Flat</button>
              <button className={`ui-seg-btn ${is3D ? 'on' : ''}`} aria-pressed={is3D} onClick={() => set3D(true)}>3D</button>
            </div>
          </div>
          <div className="st-save">
            <button className="ui-btn primary" onClick={save} disabled={isLive && !status}>{isLive && !status ? 'Saved ✓' : 'Save'}</button>
            {status && <span className="st-status" role="status">{status}</span>}
          </div>
        </div>

        <div className="st-panel">
          <div className="st-group">
            <h4>Start from</h4>
            {designs.length > 0 && <>
              <p className="st-sub">Your saved designs</p>
              <div className="st-grid presets">
                {designs.map(d => <Thumb key={d.name} cfg={d} crop={HEAD} label={d.name} on={!showDrawing && cfg.name === d.name} onClick={() => pick(d)} onDelete={() => deleteDesign(d.name)} />)}
              </div>
              <p className="st-sub">Ready-made</p>
            </>}
            <div className="st-grid presets">
              {PRESETS.map(p => <Thumb key={p.name} cfg={p} crop={HEAD} label={p.name} on={!showDrawing && cfg.name === p.name && !designs.some(d => d.name === p.name)} onClick={() => pick(p)} />)}
            </div>
          </div>

          <div className="st-tabs" role="tablist">
            {TABS.map(t => <button key={t.id} role="tab" aria-selected={tab === t.id} className={`st-tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}
          </div>

          <div className="st-tabpanel" role="tabpanel">
            {tab === 'body' && <>{section('Body type', grid('body', BODY, FULL))}<Swatches label="Skin tone" colors={SKIN} value={cfg.skin} onPick={skin => edit({ skin })} /></>}
            {tab === 'face' && <>{section('Face shape', grid('face', FACE, HEAD, { hair: 'buzz' }))}{section('Facial hair', grid('facialHair', FACIAL_HAIR, HEAD))}{section('Mouth', grid('mouth', MOUTHS, HEAD))}{section('Eyebrows', grid('brows', BROWS, HEAD))}</>}
            {tab === 'eyes' && <>
              {section('Eye shape', grid('eyes', EYES, HEAD))}
              <Swatches label="Eye colour" colors={EYE_COLORS} value={cfg.eyeColor} onPick={eyeColor => edit({ eyeColor })} />
              <label className="st-check"><input type="checkbox" checked={cfg.lashes} onChange={ev => edit({ lashes: ev.target.checked })} /> Lashes</label>
            </>}
            {tab === 'hair' && <>{section('Hair style', grid('hair', HAIR, HEAD, { hat: 'none' }))}<Swatches label="Hair colour" colors={HAIR_COLORS} value={cfg.hairColor} onPick={hairColor => edit({ hairColor })} /></>}
            {tab === 'cheeks' && <>{section('Blush', grid('blush', BLUSH, HEAD))}<Swatches label="Blush colour" colors={BLUSH_COLORS} value={cfg.blushColor} onPick={blushColor => edit({ blushColor })} />
              <p className="ui-muted small">Cheeks warm up when you smile. Frowning your brows pops an anger mark; a sad face brings tears.</p></>}
            {tab === 'style' && <>{section('Outfit', grid('outfit', OUTFIT, FULL))}<Swatches label="Outfit colour" colors={OUTFIT_COLORS} value={cfg.outfitColor} onPick={outfitColor => edit({ outfitColor })} />
              <Swatches label="Trousers" colors={PANTS_COLORS} value={cfg.pantsColor} onPick={pantsColor => edit({ pantsColor })} />
              <Swatches label="Shoes" colors={SHOE_COLORS} value={cfg.shoeColor} onPick={shoeColor => edit({ shoeColor })} /></>}
            {tab === 'extras' && <>{section('Glasses', grid('glasses', GLASSES, HEAD))}{section('Hat', grid('hat', HATS, HEAD))}<Swatches label="Hat colour" colors={HAT_COLORS} value={cfg.hatColor} onPick={hatColor => edit({ hatColor })} /></>}
          </div>

          <div className="st-actions">
            <button className="ui-btn" onClick={() => pick(randomCreator())}>Surprise me</button>
          </div>
        </div>
      </section>
    </div>
  );
}
