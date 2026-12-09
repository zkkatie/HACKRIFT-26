// P2 owns layout/screens. Each screen is owned by the workstream noted beside it.
import { lazy, Suspense, useState } from 'react';
import { Consent } from './safety/Consent';                       // P5
import { giveConsent, hasConsent } from './safety/consentRecord';   // P5
import { Shell } from './ui/Shell';                                // P2: new responsive UI
import { Welcome, isWelcomed } from './ui/Welcome';               // first run: language + country

// ?classic keeps the original layout reachable while the new UI settles in (downloaded only when used).
const CLASSIC = typeof location !== 'undefined' && new URLSearchParams(location.search).has('classic');
const ClassicApp = lazy(() => import('./ClassicApp'));

export function App() {
  const [consented, setConsented] = useState(hasConsent);
  const [welcomed, setWelcomed] = useState(isWelcomed);
  if (!welcomed) return <div className="ui"><main className="ui-main"><Welcome onDone={() => setWelcomed(true)} /></main></div>;
  if (!consented) {
    const consent = <Consent onAccept={() => { giveConsent(); setConsented(true); }} />;
    return CLASSIC ? <main>{consent}</main> : <div className="ui"><main className="ui-main">{consent}</main></div>;
  }
  return CLASSIC
    ? <Suspense fallback={null}><ClassicApp onDeleted={() => setConsented(false)} /></Suspense>
    : <Shell onDeleted={() => setConsented(false)} />;
}
