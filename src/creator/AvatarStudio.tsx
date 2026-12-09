// The Avatar screen ("Me"): upload your own picture/PSD at the top, or build an avatar below.
// Whatever the preview shows is what Save applies, so the pet updates everywhere straight away.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NEUTRAL_FRAME, type ExpressionFrame } from '../contracts';
import { useExpressionFrame, type ExpressionSource } from '../face/expressionStore';
import { exaggerate } from '../pet3d/exaggerate';
import { usePetStyle } from '../pet3d/PetView';
import { DrawnPet } from '../drawn/DrawnPet';
import { DrawnView, useDrawn3D } from '../drawn/DrawnView';
import { useDrawingImport } from '../drawn/DrawnUploader';
import { deleteDrawing, saveDrawn, selectDrawing, useDrawings, useDrawnBase, useHasCustomDrawing } from '../drawn/drawnStore';
import type { DrawnRig } from '../drawn/types';
import { dressDrawing, headCrop, sanitizeEdits, type DrawingEdits } from './dress';
import type { ExpressionOverride } from '../drawn/rigMath';
import {
  BLUSH, BLUSH_COLORS, BODY, BROWS, EYE_COLORS, EYES, FACE, FACIAL_HAIR, GLASSES, HAIR, HAIR_COLORS, HAT_COLORS, HATS,
  MOUTHS, OUTFIT, VOICE_GENDERS, OUTFIT_COLORS, PANTS_COLORS, PRESETS, SHOE_COLORS, SKIN, randomCreator, type CreatorConfig,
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

type Crop = { x: number; y: number; w: number; h: number };

function Thumb({ cfg, crop, label, on, onClick, onDelete }: { cfg: CreatorConfig; crop: Crop; label: string; on: boolean; onClick: () => void; onDelete?: () => void }) {
  const rig = useMemo(() => generateRig(cfg), [cfg]);
  return <RigThumb rig={rig} crop={crop} label={label} on={on} onClick={onClick} onDelete={onDelete} />;
}

/** A thumbnail of the uploaded drawing wearing one option. */
function DrawingThumb({ base, edits, ...rest }: { base: DrawnRig; edits: DrawingEdits; crop: Crop; label: string; on: boolean; onClick: () => void; onDelete?: () => void }) {
  const key = JSON.stringify(edits);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rig = useMemo(() => dressDrawing(base, edits), [base, key]);
  return <RigThumb rig={rig} {...rest} />;
}

function RigThumb({ rig, crop, label, on, onClick, onDelete }: { rig: DrawnRig; crop: Crop; label: string; on: boolean; onClick: () => void; onDelete?: () => void }) {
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
  const base = useDrawnBase();
  const hasDrawing = useHasCustomDrawing();
  const drawings = useDrawings();
  // Studio options put on the uploaded drawing, and its name. Reset whenever a new drawing is loaded.
  const [drawEdits, setDrawEdits] = useState<DrawingEdits>(() => sanitizeEdits(base.dress));
  const [drawName, setDrawName] = useState(base.name);
  useEffect(() => { setDrawEdits(sanitizeEdits(base.dress)); setDrawName(base.name); }, [base]);
  const drawKey = JSON.stringify(drawEdits);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const drawing = useMemo(() => ({ ...dressDrawing(base, drawEdits), name: drawName }), [base, drawKey, drawName]);
  const drawCrop = useMemo(() => headCrop(base), [base]);
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const upload = useDrawingImport(() => { setMode('drawing'); setStatus(null); });

  const showDrawing = mode === 'drawing' && hasDrawing;
  const rig = showDrawing ? drawing : avatarRig;
  // Edits go to whatever the preview shows: the avatar, or the uploaded drawing.
  const edit = (patch: Partial<CreatorConfig>) => {
    if (showDrawing) setDrawEdits(d => ({ ...d, ...(patch as DrawingEdits) }));
    else setCfg(c => ({ ...c, ...patch }));
    setStatus(null);
  };
  const value = <K extends keyof CreatorConfig>(k: K) => (showDrawing ? (drawEdits as Partial<CreatorConfig>)[k] : cfg[k]);
  const pick = (c: CreatorConfig) => { setCfg({ ...c }); setMode('avatar'); setStatus(null); };

  const e = EXPRESSIONS.find(x => x.id === expr)!;
  const frame = e.frame ? { ...NEUTRAL_FRAME, faceFound: true, ...e.frame } : live;

  const save = () => {
    if (showDrawing) {
      saveDrawn({ ...base, name: drawName.trim() || base.name, dress: drawEdits });
      setStyle('drawn');
      setStatus(`Saved. ${drawName.trim() || base.name} is now your pet.`);
    } else {
      saveStudio(cfg);
      saveDesign(cfg);
      setStyle('studio');
      setStatus(`Saved. ${cfg.name || 'Your avatar'} is now your pet.`);
    }
  };
  const isLive = showDrawing
    ? style === 'drawn' && drawKey === JSON.stringify(sanitizeEdits(base.dress)) && drawName === base.name
    : style === 'studio' && JSON.stringify(saved) === JSON.stringify(cfg);

  const grid = <K extends keyof CreatorConfig>(key: K, opts: { id: CreatorConfig[K] & string; label: string }[], crop = HEAD, extra?: Partial<CreatorConfig>) => {
    if (showDrawing) {
      const k = key as keyof DrawingEdits;
      const without = { ...drawEdits }; delete without[k];
      return (
        <div className="st-grid">
          <DrawingThumb base={base} edits={without} crop={drawCrop} label="Original" on={drawEdits[k] === undefined}
            onClick={() => { setDrawEdits(without); setStatus(null); }} />
          {opts.filter(o => o.id !== 'none' || key === 'glasses' || key === 'hat' || key === 'facialHair' || key === 'blush').map(o => (
            <DrawingThumb key={o.id} base={base} edits={{ ...drawEdits, [k]: o.id }} crop={drawCrop} label={o.label} on={drawEdits[k] === o.id}
              onClick={() => edit({ [key]: o.id } as Partial<CreatorConfig>)} />
          ))}
        </div>
      );
    }
    return (
      <div className="st-grid">
        {opts.map(o => (
          <Thumb key={o.id} cfg={{ ...cfg, ...extra, [key]: o.id }} crop={crop} label={o.label} on={cfg[key] === o.id} onClick={() => edit({ [key]: o.id } as Partial<CreatorConfig>)} />
        ))}
      </div>
    );
  };
  const tabs = showDrawing ? TABS.filter(t => t.id !== 'body' && t.id !== 'style') : TABS;
  const activeTab = showDrawing && (tab === 'body' || tab === 'style') ? 'hair' : tab;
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
            {upload.report && showDrawing
              ? 'Ready. Try the expressions, give it a new hairstyle or accessories, then Save.'
              : 'PNG, JPG or layered PSD. It gets a face rig automatically and stays on this device.'}
          </span>
          {upload.error && <span className="ui-error">{upload.error}</span>}
        </div>
        <div className="st-upload-actions">
          {hasDrawing && !showDrawing && <button className="ui-btn" onClick={() => { setMode('drawing'); setStatus(null); }}>Preview my drawing</button>}
          <button className="ui-btn primary" disabled={upload.busy} onClick={() => input.current?.click()}>{hasDrawing ? 'Upload another' : 'Upload'}</button>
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
              ? <input className="st-name" value={drawName} maxLength={24} onChange={ev => { setDrawName(ev.target.value); setStatus(null); }} aria-label="Drawing name" />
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
            {drawings.length > 0 && <>
              <p className="st-sub">Your drawings</p>
              <div className="st-grid presets">
                {drawings.map(d => (
                  <DrawingThumb key={d.id} base={d} edits={sanitizeEdits(d.dress)} crop={headCrop(d)} label={d.name} on={showDrawing && base.id === d.id}
                    onClick={() => { if (d.id) selectDrawing(d.id); setMode('drawing'); setStatus(null); }}
                    onDelete={() => { if (d.id && confirm(`Delete ${d.name}? This removes the drawing from this device.`)) { deleteDrawing(d.id); if (drawings.length <= 1) setMode('avatar'); upload.clearReport(); } }} />
                ))}
              </div>
            </>}
            {designs.length > 0 && <>
              <p className="st-sub">Your saved designs</p>
              <div className="st-grid presets">
                {designs.map(d => <Thumb key={d.name} cfg={d} crop={HEAD} label={d.name} on={!showDrawing && cfg.name === d.name} onClick={() => pick(d)} onDelete={() => deleteDesign(d.name)} />)}
              </div>
            </>}
            {(designs.length > 0 || drawings.length > 0) && <p className="st-sub">Ready-made</p>}
            <div className="st-grid presets">
              {PRESETS.map(p => <Thumb key={p.name} cfg={p} crop={HEAD} label={p.name} on={!showDrawing && cfg.name === p.name && !designs.some(d => d.name === p.name)} onClick={() => pick(p)} />)}
            </div>
          </div>

          <div className="st-tabs" role="tablist">
            {tabs.map(t => <button key={t.id} role="tab" aria-selected={activeTab === t.id} className={`st-tab ${activeTab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}
          </div>

          <div className="st-tabpanel" role="tabpanel">
            {activeTab === 'body' && <>{!showDrawing && section('Voice', (
              <div className="st-voice" role="radiogroup" aria-label="Voice">
                {VOICE_GENDERS.map(o => <button key={o.id} type="button" role="radio" aria-checked={(cfg.voice ?? 'female') === o.id} className={`ui-chip${(cfg.voice ?? 'female') === o.id ? ' on' : ''}`} onClick={() => edit({ voice: o.id })}>{o.label}</button>)}
                <span className="st-note">How your pet sounds when it reads replies aloud in “Talk it through”.</span>
              </div>
            ))}{section('Body type', grid('body', BODY, FULL))}<Swatches label="Skin tone" colors={SKIN} value={(value('skin') as string) ?? ''} onPick={skin => edit({ skin })} /></>}
            {activeTab === 'face' && <>{!showDrawing && section('Face shape', grid('face', FACE, HEAD, { hair: 'buzz' }))}{section('Facial hair', grid('facialHair', FACIAL_HAIR, HEAD))}{section('Mouth', grid('mouth', MOUTHS, HEAD))}{section('Eyebrows', grid('brows', BROWS, HEAD))}</>}
            {activeTab === 'eyes' && <>
              {section('Eye shape', grid('eyes', EYES, HEAD))}
              <Swatches label="Eye colour" colors={EYE_COLORS} value={(value('eyeColor') as string) ?? ''} onPick={eyeColor => edit({ eyeColor })} />
              <label className="st-check"><input type="checkbox" checked={!!value('lashes')} onChange={ev => edit({ lashes: ev.target.checked })} /> Lashes</label>
            </>}
            {activeTab === 'hair' && <>{section('Hair style', grid('hair', HAIR, HEAD, { hat: 'none' }))}<Swatches label="Hair colour" colors={HAIR_COLORS} value={(value('hairColor') as string) ?? ''} onPick={hairColor => edit({ hairColor })} /></>}
            {activeTab === 'cheeks' && <>{section('Blush', grid('blush', BLUSH, HEAD))}<Swatches label="Blush colour" colors={BLUSH_COLORS} value={(value('blushColor') as string) ?? ''} onPick={blushColor => edit({ blushColor })} />
              <p className="ui-muted small">Cheeks warm up when you smile. Frowning your brows pops an anger mark; a sad face brings tears.</p></>}
            {activeTab === 'style' && <>{section('Outfit', grid('outfit', OUTFIT, FULL))}<Swatches label="Outfit colour" colors={OUTFIT_COLORS} value={(value('outfitColor') as string) ?? ''} onPick={outfitColor => edit({ outfitColor })} />
              <Swatches label="Trousers" colors={PANTS_COLORS} value={(value('pantsColor') as string) ?? ''} onPick={pantsColor => edit({ pantsColor })} />
              <Swatches label="Shoes" colors={SHOE_COLORS} value={(value('shoeColor') as string) ?? ''} onPick={shoeColor => edit({ shoeColor })} /></>}
            {activeTab === 'extras' && <>{section('Glasses', grid('glasses', GLASSES, HEAD))}{section('Hat', grid('hat', HATS, HEAD))}<Swatches label="Hat colour" colors={HAT_COLORS} value={(value('hatColor') as string) ?? ''} onPick={hatColor => edit({ hatColor })} /></>}
          </div>

          <div className="st-actions">
            <button className="ui-btn" onClick={() => {
              const r = randomCreator();
              if (showDrawing) { setDrawEdits({ hair: r.hair, hairColor: r.hairColor, blush: r.blush, blushColor: r.blushColor, glasses: r.glasses, hat: r.hat, hatColor: r.hatColor }); setStatus(null); }
              else pick(r);
            }}>Surprise me</button>
          </div>
        </div>
      </section>
    </div>
  );
}
