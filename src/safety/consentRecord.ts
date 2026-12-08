// P5: consent record. Bump CONSENT_VERSION whenever what we ask consent for changes: everyone is asked again.
import { load, save } from '../storage';

const CONSENT_VERSION = 1;

interface ConsentRecord {
  version: number;
  at: string; // ISO time it was given, shown on the Privacy screen
}

export const consentRecord = (): ConsentRecord | null => load<ConsentRecord | null>('consent', null);

export const hasConsent = (): boolean => consentRecord()?.version === CONSENT_VERSION;

export const giveConsent = (): void => save<ConsentRecord>('consent', { version: CONSENT_VERSION, at: new Date().toISOString() });
