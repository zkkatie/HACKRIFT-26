// P5 add-on: "Install app" on the home page (until dismissed) and always in Settings.
import { useState } from 'react';
import { load, save } from '../storage';
import { promptInstall, useInstallMode } from './installPrompt';
import './install.css';

const ICON = `${import.meta.env.BASE_URL}icons/icon-192.png`;
const IOS_STEPS = 'In Safari, tap Share (the square with an arrow), then "Add to Home Screen".';

/** Home page suggestion. Shown only where installing is possible, and never again after "Not now". */
export function InstallBanner() {
  const mode = useInstallMode();
  const [hidden, setHidden] = useState(() => load('installHidden', false));
  if (hidden || (mode !== 'prompt' && mode !== 'ios')) return null;
  const hide = () => { save('installHidden', true); setHidden(true); };

  return (
    <section className="install-banner" aria-label="Install Mirrorpet">
      <img src={ICON} alt="" width={48} height={48} />
      <div>
        <strong>Get Mirrorpet on your home screen</strong>
        <span>{mode === 'ios' ? IOS_STEPS : 'It opens full screen, like any app.'}</span>
      </div>
      {mode === 'prompt' && <button className="ui-btn primary" onClick={promptInstall}>Install app</button>}
      <button className="ui-btn ghost" onClick={hide}>Not now</button>
    </section>
  );
}

const SETTINGS_TEXT = {
  installed: "You're using the installed app.",
  prompt: 'Put Mirrorpet on your home screen or desktop. It opens full screen, like any app.',
  ios: IOS_STEPS,
  unsupported: "This browser can't install apps. Open Mirrorpet in Chrome or Edge, or in Safari on iPhone, to install it.",
};

/** The Settings group. Always there, even after the home page suggestion was dismissed. */
export function InstallSettings() {
  const mode = useInstallMode();
  return (
    <section className="set-group" aria-labelledby="install-h">
      <h2 id="install-h">App</h2>
      <div className="set-row">
        <div><strong>Install Mirrorpet</strong><span>{SETTINGS_TEXT[mode]}</span></div>
        {mode === 'prompt' && <button className="ui-btn primary" onClick={promptInstall}>Install app</button>}
        {mode === 'installed' && <span className="install-done">Installed ✓</span>}
      </div>
    </section>
  );
}
