import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { launchAction, launchUrl } from './launch';

describe('launch links', () => {
  it.each(['checkin', 'help', 'friends'] as const)('%s round-trips', a => expect(launchAction(new URL(launchUrl('https://x.test/', a)).search)).toBe(a));
  it('ignores other parameters', () => expect(launchAction('?classic&debug')).toBeNull());
  it('works alongside other parameters', () => expect(launchAction('?debug&help')).toBe('help'));
  it('no link, no action', () => expect(launchAction('')).toBeNull());
});

describe('app manifest (what makes the site installable)', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  const file = (src: string) => `public${src}`;

  it('opens full screen as its own app', () => {
    expect(manifest).toMatchObject({ name: 'Mirrorpet', start_url: '/', scope: '/', display: 'standalone' });
  });
  it('has the icon sizes browsers require, and every icon exists', () => {
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
    for (const i of manifest.icons) expect(existsSync(file(i.src)), i.src).toBe(true);
  });
  it('every home-screen shortcut opens a real screen', () => {
    for (const s of manifest.shortcuts) expect(launchAction(new URL(s.url, 'https://x.test').search), s.url).not.toBeNull();
  });
  it('index.html links the manifest and icons', () => {
    const html = readFileSync('index.html', 'utf8');
    for (const link of ['/manifest.webmanifest', '/icons/icon.svg', '/icons/apple-touch-icon.png']) expect(html).toContain(link);
    for (const link of ['/icons/icon.svg', '/icons/apple-touch-icon.png']) expect(existsSync(file(link)), link).toBe(true);
  });
});
