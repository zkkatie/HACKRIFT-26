import { describe, expect, it } from 'vitest';
import { distanceField, heightAt, inflate, type Mask } from './inflate';

const disc = (n: number): Mask => {
  const inside = new Uint8Array(n * n), r = n / 2 - 1;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) inside[y * n + x] = (x + 0.5 - n / 2) ** 2 + (y + 0.5 - n / 2) ** 2 < r * r ? 1 : 0;
  return { w: n, h: n, inside };
};

describe('inflate', () => {
  it('distance is largest in the middle', () => {
    const m = disc(21), d = distanceField(m);
    expect(d[10 * 21 + 10]).toBeGreaterThan(d[10 * 21 + 3]);
    expect(d[0]).toBe(0);
  });
  it('builds a closed dome: high centre, zero outline', () => {
    const m = disc(30), mesh = inflate(m, 1);
    expect(mesh.indices.length % 3).toBe(0);
    expect(mesh.indices.length).toBeGreaterThan(0);
    expect(heightAt(mesh, 30, 15, 15)).toBeGreaterThan(mesh.maxHeight * 0.9);
    expect(heightAt(mesh, 30, 1, 15)).toBeLessThan(mesh.maxHeight * 0.3);
  });
  it('empty mask gives an empty mesh', () => {
    expect(inflate({ w: 4, h: 4, inside: new Uint8Array(16) }).indices.length).toBe(0);
  });
});
