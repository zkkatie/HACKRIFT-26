import { describe, expect, it } from 'vitest';
import { PACKS } from './resources';
import { rankResources, routeLevel } from './routing';

describe('routeLevel', () => {
  it('a crisis in text always wins', () => expect(routeLevel('crisis', 'steady')).toBe('crisis'));
  it('a big dip from baseline is a concern', () => expect(routeLevel('ok', 'much-lower')).toBe('concern'));
  it('a small dip alone does not escalate', () => expect(routeLevel('ok', 'lower')).toBe('ok'));
});

describe('rankResources', () => {
  const sg = PACKS.SG.resources;
  it('everyday: a friend first', () => expect(rankResources(sg, 'ok')[0].tier).toBe('friend'));
  it('concern: trained help first', () => expect(rankResources(sg, 'concern')[0].tier).toBe('counsellor'));
  it('crisis: 24/7 lines first', () => expect(rankResources(sg, 'crisis')[0].tier).toBe('helpline'));
  it('never drops an option', () => expect(rankResources(sg, 'crisis')).toHaveLength(sg.length));
});

describe('resource packs', () => {
  it.each(Object.values(PACKS))('$name has a crisis line and an emergency number', pack => {
    expect(pack.resources.some(r => r.crisis && r.contacts.length)).toBe(true);
    expect(pack.emergency.href).toMatch(/^tel:/);
  });
  it('no unverified placeholders ship', () => expect(JSON.stringify(PACKS)).not.toMatch(/TODO/i));
});
