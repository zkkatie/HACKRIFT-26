// Shows what is encrypted on this call, read from the live connection (not just claimed).
import { useEffect, useState } from 'react';
import type { CallSecurity } from './callCrypto';

export function SecurityBadge({ read, state }: { read: () => Promise<CallSecurity> | undefined; state: string }) {
  const [sec, setSec] = useState<CallSecurity | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    const tick = () => read()?.then(s => { if (live) setSec(s); }).catch(() => {});
    tick();
    const t = setInterval(tick, 3000);
    return () => { live = false; clearInterval(t); };
  }, [read, state]);
  if (!sec) return null;
  const p2p = state === 'p2p' && sec.media.encrypted;
  const relayed = state === 'relay';
  const ok = p2p || (relayed && sec.relay === 'aes-gcm');
  // Honest labels: "direct and encrypted" is what the connection proves. Ruling out a middleman needs the
  // safety code to match on both screens, so the badge says so instead of claiming it.
  const label = p2p ? 'Encrypted, direct' : relayed ? (sec.relay === 'aes-gcm' ? 'Encrypted (via server)' : 'Not encrypted') : 'Securing…';
  return (
    <span className={`sec-badge ${ok ? 'ok' : relayed ? 'warn' : ''}`}>
      <button type="button" className="sec-btn" onClick={() => setOpen(!open)} aria-expanded={open}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg>
        {label}
      </button>
      {open && (
        <span className="sec-detail" role="note">
          <span>Voice and expressions: {sec.media.encrypted ? `${sec.media.protocol ?? 'DTLS'}-SRTP${sec.media.cipher ? `, ${sec.media.cipher}` : ''}.` : 'not connected yet.'}</span>
          {sec.media.route && <span>Route: {sec.media.route === 'relay'
            ? 'through a TURN relay (a direct path was blocked). The relay only passes on scrambled packets it cannot read.'
            : 'direct between your devices.'}</span>}
          {sec.safetyCode && (
            <span className="sec-code">
              <b>Safety code: <span className="sec-emoji">{sec.safetyCode}</span></b>
              Ask the other person to read theirs. Same emoji = only the two of you can decrypt this call. Different = hang up: someone may be in the middle.
            </span>
          )}
          <span>Fallback through the server: {sec.relay === 'aes-gcm' ? 'sealed with AES-256-GCM using a key from your room code. Keep the code between the two of you: anyone who has it could unseal these.' : 'not sealed (open the app on https to turn this on).'}</span>
          <span>Link to the server: {sec.signalling === 'tls' ? 'TLS (https).' : sec.signalling === 'local' ? 'this computer only.' : 'plain http. Use the https address.'}</span>
          <span>No video is ever sent. Your camera is turned into expression numbers on this device.</span>
        </span>
      )}
    </span>
  );
}
