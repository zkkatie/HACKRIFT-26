// Turns a getUserMedia failure into one plain sentence that says how to fix it.
export function micHelp(error: unknown): string {
  if (typeof window !== 'undefined' && (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)) {
    return 'The microphone only works on a secure page. Open the app on https:// (or http://localhost on this computer), not a plain http:// address.';
  }
  const name = (error as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'The microphone is blocked. Click the icon left of the address bar, set Microphone to Allow, then join again. On Windows, also check Settings › Privacy & security › Microphone.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No microphone found. Plug one in, or choose one in your computer’s sound settings.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'Your microphone is busy in another app (like Zoom, Teams or Discord). Close it, then join again.';
  return `Could not use the microphone${name ? ` (${name})` : ''}. Try “My real voice”, or check your sound settings.`;
}
