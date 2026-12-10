// Why "Say it instead" failed, in one plain sentence that says what to do.
// Two different things can fail: downloading the speech model, or opening the microphone.

export type VoiceNoteFailure = 'model' | 'mic';

export function voiceNoteHelp(stage: VoiceNoteFailure, error: unknown, secure = true): string {
  if (stage === 'model') {
    return 'Could not download the speech model. It needs the internet the first time (about 41 MB). Check your connection and tap again.';
  }
  if (!secure) return 'The microphone only works on a secure page: open the app on https://, or http://localhost on this computer.';
  const name = (error as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Microphone permission was denied. Allow it with the icon left of the address bar, then tap again.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No microphone found. Plug one in, or pick one in your sound settings.';
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'Your microphone is busy in another app (like Discord, Zoom or Teams). Leave the call there, then tap again.';
  }
  return `Could not use the microphone${name ? ` (${name})` : ''}. Check your sound settings, or type instead.`;
}
