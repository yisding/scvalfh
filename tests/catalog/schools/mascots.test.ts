/**
 * public/mascots/ — the self-hosted mascot tiles `TeamMonogram` draws (DESIGN §12.4), written by
 * `pnpm fetch-mascots`. A team added to the registry fails here until its tiles are fetched.
 */
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { JV_OUTSIDE_TEAMS } from '../../../src/domain/levels/jv-teams';
import { BVAL_BASKETBALL_SEEDS } from '../../../src/catalog/teams/registry/basketball/bval';
import { PCAL_BASKETBALL_SEEDS } from '../../../src/catalog/teams/registry/basketball/pcal';
import { AAA_BASKETBALL_SEEDS } from '../../../src/catalog/teams/registry/basketball/aaa';
import { CCS_INDEPENDENTS_BASKETBALL_SEEDS } from '../../../src/catalog/teams/registry/basketball/independents';
import { PSAL_BASKETBALL_SEEDS } from '../../../src/catalog/teams/registry/basketball/psal';
import { SCVAL_BASKETBALL_SEEDS } from '../../../src/catalog/teams/registry/basketball/scval';
import { WCAL_BASKETBALL_SEEDS } from '../../../src/catalog/teams/registry/basketball/wcal';
import { BVAL_SOCCER_SEEDS } from '../../../src/catalog/teams/registry/soccer/bval';
import { PAL_SOCCER_SEEDS } from '../../../src/catalog/teams/registry/soccer/pal';
import { PCAL_SOCCER_SEEDS } from '../../../src/catalog/teams/registry/soccer/pcal';
import { AAA_SOCCER_SEEDS } from '../../../src/catalog/teams/registry/soccer/aaa';
import { PSAL_SOCCER_SEEDS } from '../../../src/catalog/teams/registry/soccer/psal';
import { SCCAL_SOCCER_SEEDS } from '../../../src/catalog/teams/registry/soccer/sccal';
import { SCVAL_SOCCER_SEEDS } from '../../../src/catalog/teams/registry/soccer/scval';
import { WBAL_SOCCER_SEEDS } from '../../../src/catalog/teams/registry/soccer/wbal';
import { WCAL_SOCCER_SEEDS } from '../../../src/catalog/teams/registry/soccer/wcal';
import { BVAL_VOLLEYBALL_SEEDS } from '../../../src/catalog/teams/registry/volleyball/bval';
import { AAA_VOLLEYBALL_SEEDS } from '../../../src/catalog/teams/registry/volleyball/aaa';
import { CCS_INDEPENDENTS_VOLLEYBALL_SEEDS } from '../../../src/catalog/teams/registry/volleyball/independents';
import { PAL_VOLLEYBALL_SEEDS } from '../../../src/catalog/teams/registry/volleyball/pal';
import { PCAL_VOLLEYBALL_SEEDS } from '../../../src/catalog/teams/registry/volleyball/pcal';
import { PSAL_VOLLEYBALL_SEEDS } from '../../../src/catalog/teams/registry/volleyball/psal';
import { SCCAL_VOLLEYBALL_SEEDS } from '../../../src/catalog/teams/registry/volleyball/sccal';
import { SCVAL_VOLLEYBALL_SEEDS } from '../../../src/catalog/teams/registry/volleyball/scval';
import { VAL_SOCCER_SEEDS } from '../../../src/catalog/teams/registry/val-soccer/val';
import { MASCOT_FILE_SIZES, MASCOT_TILE_SIZES, mascotFile } from '../../../src/catalog/schools/mascots';
import { TEAMS } from '../../../src/catalog/teams/teams';
import { TeamMonogram } from '../../../src/site/ui/TeamMonogram';

/**
 * Every tile stem: this build's registry slugs, the two winter registries' (one public/mascots/ serves every
 * sport's build, and a school in several registries has one set of tiles), then each JV slot team's (York,
 * src/domain/levels/jv-teams.ts).
 */
const STEMS = [
  ...new Set([
    ...TEAMS.map((t) => t.slug),
    ...SCVAL_SOCCER_SEEDS.map((s) => s.slug),
    ...SCVAL_BASKETBALL_SEEDS.map((s) => s.slug),
    ...BVAL_SOCCER_SEEDS.map((s) => s.slug),
    ...BVAL_BASKETBALL_SEEDS.map((s) => s.slug),
    ...WCAL_SOCCER_SEEDS.map((s) => s.slug),
    ...WBAL_SOCCER_SEEDS.map((s) => s.slug),
    ...PAL_SOCCER_SEEDS.map((s) => s.slug),
    ...SCCAL_SOCCER_SEEDS.map((s) => s.slug),
    ...WCAL_BASKETBALL_SEEDS.map((s) => s.slug),
    ...PCAL_SOCCER_SEEDS.map((s) => s.slug),
    ...PSAL_SOCCER_SEEDS.map((s) => s.slug),
    ...PCAL_BASKETBALL_SEEDS.map((s) => s.slug),
    ...PSAL_BASKETBALL_SEEDS.map((s) => s.slug),
    ...AAA_SOCCER_SEEDS.map((s) => s.slug),
    ...AAA_BASKETBALL_SEEDS.map((s) => s.slug),
    ...CCS_INDEPENDENTS_BASKETBALL_SEEDS.map((s) => s.slug),
    ...SCVAL_VOLLEYBALL_SEEDS.map((s) => s.slug),
    ...BVAL_VOLLEYBALL_SEEDS.map((s) => s.slug),
    ...PAL_VOLLEYBALL_SEEDS.map((s) => s.slug),
    ...SCCAL_VOLLEYBALL_SEEDS.map((s) => s.slug),
    ...PCAL_VOLLEYBALL_SEEDS.map((s) => s.slug),
    ...PSAL_VOLLEYBALL_SEEDS.map((s) => s.slug),
    ...AAA_VOLLEYBALL_SEEDS.map((s) => s.slug),
    ...CCS_INDEPENDENTS_VOLLEYBALL_SEEDS.map((s) => s.slug),
    // The VAL's middle schools: their school sites' logos (SOURCE_OVERRIDES in scripts/season/fetch-mascots.ts).
    ...VAL_SOCCER_SEEDS.map((s) => s.slug),
    ...Object.values(JV_OUTSIDE_TEAMS).map((t) => t.mascot),
  ]),
];

const PUBLIC = path.resolve(import.meta.dirname, '..', '..', '..', 'public');
const DIR = path.join(PUBLIC, 'mascots');

describe('mascot tiles', () => {
  it('has a file for every tile size at 1× and 2×', () => {
    for (const size of MASCOT_TILE_SIZES) {
      expect(MASCOT_FILE_SIZES).toContain(size);
      expect(MASCOT_FILE_SIZES).toContain(size * 2);
    }
  });

  it('every registry team, in every sport, and JV slot team has every file, a square WebP of exactly its size', async () => {
    for (const stem of STEMS) {
      for (const px of MASCOT_FILE_SIZES) {
        const file = path.join(PUBLIC, mascotFile(stem, px));
        expect(existsSync(file), `${file} missing — run \`pnpm fetch-mascots --only ${stem}\``).toBe(true);
        const meta = await sharp(file).metadata();
        expect([meta.format, meta.width, meta.height], file).toEqual(['webp', px, px]);
      }
    }
  });

  it('holds no file for a team no registry has any longer, or a size no tile draws', () => {
    const expected = new Set(STEMS.flatMap((s) => MASCOT_FILE_SIZES.map((px) => `${s}-${px}.webp`)));
    expect(readdirSync(DIR).filter((f) => !expected.has(f))).toEqual([]);
  });

  it('names a file by slug and pixel size', () => {
    expect(mascotFile('los-altos', 24)).toBe('/mascots/los-altos-24.webp');
    expect(mascotFile('los-altos', 128)).toBe('/mascots/los-altos-128.webp');
  });

  it('a hero’s preload, which React makes of its srcset, offers the 1× file too', () => {
    const html = renderToString(createElement(TeamMonogram, { team: TEAMS[0], size: 64 }));
    const { slug } = TEAMS[0];
    expect(html).toContain(`<link rel="preload" as="image" imageSrcSet="${mascotFile(slug, 64)}, ${mascotFile(slug, 128)} 2x"/>`);
  });
});
