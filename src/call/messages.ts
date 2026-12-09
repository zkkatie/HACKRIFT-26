import type { CallMessage } from '../contracts';
import { sanitizeLook, type PetLook } from '../pet3d/avatarConfig';
import { readExpressionFrame } from '../face/validateExpressionFrame';
import { readWeekSummary } from '../share/weekSummary';

export type ValidatedCallMessage = Exclude<CallMessage, { type: 'look' }> | { type: 'look'; look: PetLook | null };

export function readCallMessage(value: unknown): ValidatedCallMessage | undefined {
  if (!value || typeof value !== 'object') return;
  const m = value as Record<string, unknown>;
  if (m.type === 'frame') {
    const frame = readExpressionFrame(m.frame);
    if (frame) return { type: 'frame', frame };
  }
  if (m.type === 'bye') return { type: 'bye' };
  if (m.type === 'look') {
    if (m.look === null) return { type: 'look', look: null };
    const look = sanitizeLook(m.look);
    if (look) return { type: 'look', look };
  }
  if (m.type === 'week') {
    if (m.week === null) return { type: 'week', week: null };
    const week = readWeekSummary(m.week);
    if (week) return { type: 'week', week };
  }
  if (m.type === 'hello' && (m.role === 'pet' || m.role === 'listener') && typeof m.name === 'string') {
    return { type: 'hello', role: m.role, name: m.name.slice(0, 24) };
  }
}
