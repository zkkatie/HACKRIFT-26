// P5 add-on: the text size control. Used on Settings and on the first (consent) screen, so someone who
// struggles to read can make it bigger before reading anything else.
// Three "A"s in growing sizes: understood without reading, fits the narrowest phone, named for screen readers.
import { TEXT_SIZES, setTextSize, useTextSize, type TextSize } from './textSize';

export function TextSizePicker() {
  const current = useTextSize();
  return (
    <div className="ui-seg text-size" role="radiogroup" aria-label="Text size">
      {(Object.keys(TEXT_SIZES) as TextSize[]).map(size => (
        <button key={size} role="radio" aria-checked={current === size} aria-label={`${TEXT_SIZES[size].label} text`} title={TEXT_SIZES[size].label}
          className={`ui-seg-btn ts-${size} ${current === size ? 'on' : ''}`} onClick={() => setTextSize(size)}>
          A
        </button>
      ))}
    </div>
  );
}

/** The Settings row. */
export function TextSizeRow() {
  return (
    <div className="set-row">
      <div><strong>Text size</strong><span>Bigger text and buttons on every screen.</span></div>
      <TextSizePicker />
    </div>
  );
}
