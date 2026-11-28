#!/usr/bin/env tsx
/**
 * Mascot tiles of initials, for the schools no source gives a logo for: the VAL's middle schools
 * (lib/registry/val-soccer/val.ts), whose league publishes neither logos nor colors, and the winter registries' schools
 * MaxPreps has no mascot for and si.com no logo (NO_LOGO_SCHOOLS). Each tile is the school's letters (a VAL school's
 * `Seed.abbr`) in white on the registry's neutral placeholder color, written to public/mascots/ at every file size
 * TeamMonogram reads (lib/schools/mascots.ts MASCOT_FILE_SIZES), so the badge draws as every other school's does and no
 * page shows a broken image.
 *
 *   pnpm exec tsx scripts/build-initials-tiles.ts        writes public/mascots/<slug>-<px>.webp for each of them
 *
 * The letters are drawn by librsvg through sharp; the output is committed, so a build never runs this.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';

import { VAL_SOCCER_SEEDS } from '../lib/registry/val-soccer/val';
import { MASCOT_FILE_SIZES, mascotFile } from '../lib/schools/mascots';
import { runCliIfMain } from './cli';

/** The registry's neutral placeholder color (lib/registry/val-soccer/val.ts NO_COLORS). */
const NEUTRAL = '5B6670';

/**
 * Winter-registry schools with no logo anywhere we read (checked 2026-11-25): MaxPreps' schedule rows carry no
 * `mascotUrl` for them, so `pnpm fetch-mascots` has nothing to fetch, and their si.com teams carry no image. None now:
 * Chartwell and Monterey Bay Academy were until 2026-11-28, when their tiles became their school sites' logos
 * (`SOURCE_OVERRIDES` entries in fetch-mascots).
 */
const NO_LOGO_SCHOOLS: ReadonlyArray<{ slug: string; letters: string }> = [];

/** The tile as SVG: a square of the school's color with its letters centered, sized for `px`. */
function tileSvg(letters: string, fill: string, px: number): string {
  const size = Math.round(px * (letters.length > 2 ? 0.32 : 0.44));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}">
<rect width="${px}" height="${px}" fill="#${fill}"/>
<text x="50%" y="50%" dy="0.36em" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="${size}" fill="#FFFFFF">${letters}</text>
</svg>`;
}

export async function main(): Promise<number> {
  const out = path.join(process.cwd(), 'public');
  mkdirSync(path.join(out, 'mascots'), { recursive: true });
  let n = 0;
  const schools = [
    ...VAL_SOCCER_SEEDS.map((s) => ({ slug: s.slug, letters: s.abbr, fill: s.colors[0] })),
    ...NO_LOGO_SCHOOLS.map((s) => ({ ...s, fill: NEUTRAL })),
  ];
  for (const seed of schools) {
    for (const px of MASCOT_FILE_SIZES) {
      // The letters re-centred by what they draw: `text-anchor` centres their advance widths, which left HY, LA
      // and BL about 2px right of centre at 128px.
      const background = `#${seed.fill}`;
      const { data: letters, info } = await sharp(Buffer.from(tileSvg(seed.letters, seed.fill, px)))
        .trim({ background, threshold: 10 })
        .png()
        .toBuffer({ resolveWithObject: true });
      const left = Math.floor((px - info.width) / 2);
      const top = Math.floor((px - info.height) / 2);
      const webp = await sharp(letters)
        .extend({ left, top, right: px - info.width - left, bottom: px - info.height - top, background })
        .webp({ quality: 90, effort: 6 })
        .toBuffer();
      writeFileSync(path.join(out, mascotFile(seed.slug, px)), webp);
      n += 1;
    }
  }
  console.log(`build-initials-tiles: wrote ${n} tiles for ${schools.length} schools`);
  return 0;
}

runCliIfMain(import.meta.url, main);
