// P5: first-run consent + the Privacy screen (what leaves the device, what's stored, export, delete).
import { useState } from 'react';
import { deleteAllData, readAllData } from '../storage';
import { ContactLink } from './ReachOut';
import { PACKS, detectRegion, type Region } from './resources';
import { sanitizeReminder, timeLabel } from '../reminder/reminder';
import { TEXT_SIZES, applyTextSize, sanitizeTextSize, useTextSize } from '../a11y/textSize';
import { useReminder } from '../reminder/reminderStore';
import { TextSizePicker } from '../a11y/TextSizePicker';
import { LANGS, sanitizeLang } from '../guide/languages';
import './safety.css';

export function Consent({ onAccept }: { onAccept: () => void }) {
  const [agreed, setAgreed] = useState(false);
  const pack = PACKS[detectRegion()];
  const helpline = pack.resources.find(r => r.crisis)?.contacts[0];

  return (
    <div className="card consent">
      <div className="consent-size"><span>Text size</span><TextSizePicker /></div>
      <h2>Before we start</h2>
      <p className="muted">Alter is built so your data stays yours. Here is exactly what that means.</p>
      <ul className="promises">
        <li><strong>Your camera stays on this device.</strong> Video becomes numbers (smile, blink, head tilt) right here. The video itself is never uploaded or sent in calls.</li>
        <li><strong>Calls show your pet, not your face.</strong> The other person sees your pet's expressions. They can hear your voice when there is a direct audio connection.</li>
        <li><strong>Check-ins stay in this browser.</strong> No account, no cloud. Delete everything at any time under Privacy.</li>
        <li><strong>Safety checks run here too.</strong> If something you write sounds like you're in danger, we show you who to contact. Nobody is alerted behind your back.</li>
        <li><strong>It isn't a doctor.</strong> It notices changes from your own normal. It can't diagnose anything, and it can be wrong.</li>
      </ul>
      <label className="check">
        <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
        I understand, and I'm happy to start
      </label>
      <button className="primary" disabled={!agreed} onClick={onAccept}>Start</button>
      <p className="small muted">
        Need help right now? {helpline && <><ContactLink contact={helpline} /> · </>}<ContactLink contact={pack.emergency} />
      </p>
    </div>
  );
}

const FLOWS: [string, string][] = [
  ['Camera video', 'Never leaves. It is turned into expression numbers on this device.'],
  ['Check-ins and notes', 'Never leave. Stored only in this browser.'],
  ['Voice notes', 'Turned into text on this device by a speech AI, then the recording is deleted. The speech model is downloaded once (from this app or Hugging Face); your voice is never uploaded.'],
  ['Calls', 'Voice travels directly between callers. The call server connects the room and can relay pet expressions and appearance. It does not relay audio.'],
  ['Calls (encryption)', 'End-to-end encrypted. If the call goes through the server, expressions are scrambled first and the server only sees a code for the room.'],
  ['Help chat', 'Stays on this device. Only if you tick “Smarter understanding” is your message sent to the AI services named there, to pick a topic. Nothing is saved.'],
  ['Friends', 'Your username and avatar settings go to the call server so friends can see you’re online. Your friends list stays in this browser.'],
  ['Your week summary', 'Only if you switch on "Share my week" in a call: your daily mood and energy, how the week compares with your usual, and your notes only if you tick them. It goes to that person only and stops when you switch it off.'],
  ['Reminders', "Set and shown on this device. A calendar file, if you download one, holds only the time and the app's link."],
  ['Safety checks', 'Run on this device. Nobody is notified automatically.'],
];

function describeItem(key: string, value: unknown): string {
  switch (key) {
    case 'entries': { const n = Array.isArray(value) ? value.length : 0; return `Check-ins: ${n} ${n === 1 ? 'day' : 'days'}`; }
    case 'consent': return `Consent: given ${new Date((value as { at: string }).at).toLocaleDateString()}`;
    case 'region': return `Helpline country: ${PACKS[value as Region]?.name ?? String(value)}`;
    case 'textSize': return `Text size: ${TEXT_SIZES[sanitizeTextSize(value)].label}`;
    case 'language': { const l = sanitizeLang(value); return `Guide language: ${l ? LANGS[l] : String(value)}`; }
    case 'installHidden': return 'Install suggestion on the home page: hidden';
    case 'reminder': { const r = sanitizeReminder(value); return `Daily reminder: ${r.on ? `on at ${timeLabel(r.time)}` : 'off'}`; }
    default: return `Setting: ${key}`;
  }
}

function downloadJson(data: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PrivacySettings({ onDeleted }: { onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  useTextSize(); useReminder(); // re-render when these settings change on the same screen, so the list below stays true
  const data = readAllData();
  const keys = Object.keys(data);

  const remove = () => { deleteAllData(); applyTextSize(); setConfirming(false); onDeleted(); }; // everything, text size included

  return (
    <div className="card privacy">
      <h2>Your data</h2>

      <h3>What leaves this device</h3>
      <dl className="flows">
        {FLOWS.map(([what, where]) => <div key={what}><dt>{what}</dt><dd>{where}</dd></div>)}
      </dl>

      <h3>Stored in this browser</h3>
      {keys.length
        ? <ul>{keys.map(k => <li key={k}>{describeItem(k, data[k])}</li>)}</ul>
        : <p className="muted">Nothing.</p>}

      {confirming ? (
        <div className="confirm" role="alertdialog" aria-labelledby="confirm-title">
          <p id="confirm-title">
            <strong>Delete everything?</strong> This wipes every check-in and setting from this browser.
            It can't be undone, and we can't recover it for you, because we never had a copy.
          </p>
          <div className="row">
            <button className="danger" onClick={remove}>Yes, delete everything</button>
            <button onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="row">
          <button disabled={!keys.length} onClick={() => downloadJson(readAllData(), 'mirrorpet-data.json')}>Export my data</button>
          <button className="danger" disabled={!keys.length} onClick={() => setConfirming(true)}>Delete all my data</button>
        </div>
      )}
    </div>
  );
}
