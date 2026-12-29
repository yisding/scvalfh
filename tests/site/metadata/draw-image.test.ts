/**
 * src/site/metadata/draw-image.ts, through which every card and icon is drawn: where a build names a folder for them, an
 * image drawn before is read from it, byte for byte with its headers, and any difference in what is drawn is another
 * image; without the folder each is drawn.
 */
import { readdirSync, readFileSync, statSync, utimesSync } from 'node:fs';
import path from 'node:path';

import { createElement as h, Fragment, memo, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { drawImage, drawnTree } from '../../../src/site/metadata/draw-image';
import { modulesUnder, SITE_ROOTS } from '../../support/import-graph';
import { scratchDir } from '../../support/shell';

const drawings = vi.hoisted(() => ({ made: 0 }));
vi.mock('next/og', () => ({
  ImageResponse: class extends Response {
    constructor(_element: unknown, size: { width: number }) {
      drawings.made++;
      // A newline and a byte that is no UTF-8, which the body of a PNG has too.
      super(new Uint8Array([0x89, 0x0a, 0xff, size.width, drawings.made]), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=0, must-revalidate' } });
    }
  },
}));

const SIZE = { width: 32, height: 32 };
const Team = ({ name, children }: { name: string; children?: ReactNode }) => h('div', { style: { display: 'flex', color: '#fff' } }, name, children);
const card = (score: number) => h(Team, { name: 'Gilroy' }, h('span', null, score));
const read = async (r: Response | Promise<Response>) => {
  const res = await r;
  return { bytes: [...new Uint8Array(await res.arrayBuffer())], headers: Object.fromEntries(res.headers) };
};

describe('drawImage', () => {
  beforeEach(() => {
    drawings.made = 0;
  });
  afterEach(() => vi.unstubAllEnvs());

  it('draws every image when no folder is named', async () => {
    vi.stubEnv('SCVAL_IMAGE_CACHE', '');
    await read(drawImage(card(3), SIZE));
    await read(drawImage(card(3), SIZE));
    expect(drawings.made).toBe(2);
  });

  it('draws an image once, then gives the same bytes and headers, and marks the file as used', async () => {
    const folder = path.join(scratchDir(), 'images');
    vi.stubEnv('SCVAL_IMAGE_CACHE', folder);
    const first = await read(drawImage(card(3), SIZE));
    expect(first.bytes).toEqual([0x89, 0x0a, 0xff, 32, 1]);
    const [name, ...others] = readdirSync(folder);
    expect(others).toEqual([]);
    expect(name).toMatch(/^[0-9a-f]{64}$/);
    const file = path.join(folder, name!);
    utimesSync(file, 1_000, 1_000);
    expect(await read(drawImage(card(3), SIZE))).toEqual(first);
    expect(drawings.made).toBe(1);
    expect(statSync(file).mtimeMs).toBeGreaterThan(Date.now() - 60_000);
  });

  it('draws again for another score, or another size', async () => {
    vi.stubEnv('SCVAL_IMAGE_CACHE', scratchDir());
    await read(drawImage(card(3), SIZE));
    await read(drawImage(card(4), SIZE));
    await read(drawImage(card(3), { width: 64, height: 32 }));
    expect(drawings.made).toBe(3);
  });

  it('draws one it cannot tell from another without keeping it, and says so', async () => {
    const folder = scratchDir();
    vi.stubEnv('SCVAL_IMAGE_CACHE', folder);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await read(drawImage(h(memo(Team), { name: 'Gilroy' }), SIZE));
    expect(drawings.made).toBe(1);
    expect(readdirSync(folder)).toEqual([]);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('is how every image of the site is drawn', () => {
    const drawing = modulesUnder(SITE_ROOTS).filter((file) => /from 'next\/og'/.test(readFileSync(file, 'utf8')));
    expect(drawing.map((file) => path.basename(file))).toEqual(['draw-image.ts']);
  });
});

describe('drawnTree', () => {
  it('is what a component makes, not which component made it', () => {
    const Other = () => h(Fragment, null, h('div', { style: { display: 'flex', color: '#fff' } }, 'Gilroy', undefined));
    expect(drawnTree(h(Team, { name: 'Gilroy' }))).toEqual(['div', { style: { display: 'flex', color: '#fff' } }, ['Gilroy', null]]);
    expect(drawnTree(h(Other))).toEqual(drawnTree(h(Team, { name: 'Gilroy' })));
  });

  it('refuses what JSON would drop or make alike', () => {
    expect(() => drawnTree(h('div', { onClick: () => {} }))).toThrow('a prop that is function');
    expect(() => drawnTree(h('div', { style: new Map() as never }))).toThrow('a prop that is object');
    expect(() => drawnTree(h('div', { tabIndex: NaN }))).toThrow('a prop that is number');
    expect(() => drawnTree(h(memo(Team), { name: 'x' }))).toThrow('a component that is not a function');
  });
});
