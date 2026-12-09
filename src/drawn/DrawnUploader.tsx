// "Use my drawing": import a layered PSD, see which layers were recognised, preview it live.
import { useRef, useState } from 'react';
import type { ExpressionSource } from '../face/expressionStore';
import { useExpressionFrame } from '../face/expressionStore';
import { exaggerate } from '../pet3d/exaggerate';
import { DrawnView, useDrawn3D } from './DrawnView';
import { importPicture } from './importPicture';
import { usePetStyle } from '../pet3d/PetView';
import { deleteDrawing, saveDrawn, useDrawnBase, useDrawnRig, useHasCustomDrawing } from './drawnStore';
import { importPsd, type ImportReport } from './importPsd';
import { measureHead } from '../creator/headShape';
const LAYER_HINTS = ['Body', 'L_hand', 'R_hand', 'L_eyewhite', 'R_eyewhite', 'L_blackpupil', 'R_blackpupil',
  'L_eyebrow', 'R_eyebrow', 'Smile', 'Frown', 'Mouth (optional)', 'Mouth_open (optional)', 'Pants', 'Pants Deco'];

/** Reads a picture or PSD, rigs it and stores it as "my drawing". Shared by the uploader and the avatar studio. */
export function useDrawingImport(onImported?: (rig: import('./types').DrawnRig) => void) {
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, set3D] = useDrawn3D();
  const onFile = async (file?: File) => {
    if (!file) return;
    setBusy(true); setError(null);
    try {
      if (/\.psd$/i.test(file.name)) {
        const r = await importPsd(file);
        const rig = { ...r.rig, head: (await measureHead(r.rig)) ?? undefined };
        setReport({ ...r, rig });
        await saveDrawn(rig);
        onImported?.(rig);
      } else {
        // A single picture: no separate face parts, so it moves as one soft 3D shape.
        const pic = await importPicture(file);
        const rig = { ...pic, head: (await measureHead(pic)) ?? undefined };
        setReport({ rig, matched: ['whole picture → body'], missing: [], ignored: [] });
        await saveDrawn(rig);
        set3D(true);
        onImported?.(rig);
      }
    } catch (e) {
      setError(`Couldn't read that file. Use a picture (PNG, JPG) or a layered PSD (in Procreate: Share → PSD). ${e instanceof Error ? e.message : ''}`);
    } finally { setBusy(false); }
  };
  return { busy, report, error, onFile, clearReport: () => setReport(null) };
}

export function DrawnUploader({ source, onUse, hidePreview }: { source: ExpressionSource; onUse?: () => void; hidePreview?: boolean }) {
  const rig = useDrawnRig();
  const custom = useHasCustomDrawing();
  const base = useDrawnBase();
  const frame = exaggerate(useExpressionFrame(source));
  const input = useRef<HTMLInputElement>(null);
  const [is3D, set3D] = useDrawn3D();
  const [, setStyle] = usePetStyle();
  const { busy, report, error, onFile, clearReport } = useDrawingImport(() => setStyle('drawn'));

  return (
    <section className="ui-card drawn-uploader">
      <div className="drawn-grid">
        {!hidePreview && <div className="drawn-stage"><DrawnView rig={rig} frame={frame} size={240} /></div>}
        <div>
          {!hidePreview && <h3>{custom ? rig.name : 'Your own drawing'}</h3>}
          {!hidePreview && <p className="ui-muted">
            Add a picture or a layered PSD. A PSD gets a full face rig: blinking eyelids, eyes that follow yours,
            brows, smile and frown, waving arms. Switch on 3D to puff it into a soft 3D model. It all stays on this device.
          </p>}
          <div className="ui-row">
            <button className="ui-btn primary" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? 'Rigging…' : custom ? 'Add another picture' : 'Add picture or PSD'}
            </button>
            {custom && <button className="ui-btn" onClick={() => { if (base.id) deleteDrawing(base.id); clearReport(); }}>Remove my drawing</button>}
            {onUse && <button className="ui-btn" onClick={onUse}>Use as my pet</button>}
          </div>
          {!hidePreview && <div className="ui-seg" role="group" aria-label="Style">
            <button className={`ui-seg-btn ${!is3D ? 'on' : ''}`} aria-pressed={!is3D} onClick={() => set3D(false)}>Flat</button>
            <button className={`ui-seg-btn ${is3D ? 'on' : ''}`} aria-pressed={is3D} onClick={() => set3D(true)}>3D</button>
          </div>}
          <input ref={input} type="file" accept=".psd,image/vnd.adobe.photoshop,image/png,image/jpeg,image/webp" hidden onChange={e => onFile(e.target.files?.[0])} />
          {error && <p className="ui-error">{error}</p>}
          {report && (
            <div className="drawn-report">
              <p><strong>{report.matched.length}</strong> {report.matched.length === 1 ? 'layer' : 'layers'} rigged
                {report.missing.length > 0 && <> · missing: {report.missing.join(', ')}</>}</p>
              {report.generated && report.generated.length > 0 && <p className="ui-muted small">Made up for you: {report.generated.join(', ')}</p>}
              {report.ignored.length > 0 && <p className="ui-muted small">Ignored: {report.ignored.join(', ')}</p>}
            </div>
          )}
          <details className="drawn-help">
            <summary>How to name your layers</summary>
            <ul className="drawn-names">{LAYER_HINTS.map(n => <li key={n}><code>{n}</code></li>)}</ul>
            <p className="ui-muted small">Case, spaces and underscores don't matter (<code>L_eyewhite</code> = <code>l eyewhite</code>).
              Eyelids are generated from the eye whites, so you don't need to draw them.</p>
          </details>
        </div>
      </div>
    </section>
  );
}
