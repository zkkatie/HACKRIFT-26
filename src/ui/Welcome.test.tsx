import { describe, expect, it } from 'vitest';
import { COUNTRY } from './Welcome';
import { PACKS } from '../safety/resources';

describe('welcome screen', () => {
  it('names every helpline country in all four languages', () => {
    for (const r of Object.keys(PACKS) as (keyof typeof PACKS)[]) for (const l of ['en', 'zh', 'ms', 'ta'] as const) expect(COUNTRY[r][l]).toBeTruthy();
  });
});
