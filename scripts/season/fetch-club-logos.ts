#!/usr/bin/env tsx
/**
 * Draw every logo of data/field-hockey/club-logos.json as the square WebP tiles `ClubLogo` shows (DESIGN §80), in
 * public/club-logos/: `<slug>-<px>.webp` for every size of src/domain/clubs/club-logos.ts CLUB_LOGO_FILE_SIZES. The
 * tiles are committed. Run it after a line of that file changes; tests/data/club-logos-file.test.ts fails until the
 * folder holds the tiles of the listed clubs and no other.
 *
 *   pnpm fetch-club-logos                 every club of the file; removes the tiles of a club no longer in it
 *   pnpm fetch-club-logos --only <slug>   one club (repeatable)
 *   pnpm fetch-club-logos --dry-run       fetch and draw, write nothing
 *
 * It asks for the images the file names and reads no website: a person finds a logo, after the website's robots.txt.
 * A logo wider than MAX_LOGO_RATIO times its height fails the run, since nobody could read it in a square.
 *
 * Node's fetch ignores HTTPS_PROXY; behind a proxy run it with NODE_USE_ENV_PROXY=1.
 */

import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { CLUB_LOGO_FILE_SIZES, MAX_LOGO_RATIO, clubLogoFile } from '../../src/domain/clubs/club-logos';
import type { ClubLogoSource } from '../../src/domain/clubs/club-logos-schema';
import { readClubLogos } from '../../src/store/tournaments/club-logos';
import { runCliIfMain } from '../lib/cli';
import { logoTiles } from './lib/logo-tiles';

const USAGE = 'Usage: pnpm fetch-club-logos [--only <slug>]... [--dry-run]';

const REPO = path.resolve(import.meta.dirname, '..', '..');
const SOURCE_DIR = path.join(import.meta.dirname, 'club-logo-sources');
const PUBLIC_DIR = path.join(REPO, 'public');
const TILE_DIR = path.join(PUBLIC_DIR, 'club-logos');

const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; club-logo-check)', accept: 'image/png,image/webp,image/svg+xml,image/*' };
const TIMEOUT_MS = 30_000;
const TRIES = 3;
/** Images asked for at once: they are on some hundred hosts, a few of them shared by many clubs. */
const AT_ONCE = 6;

function parseArgs(argv: readonly string[]): { only: string[]; dryRun: boolean; help: boolean } {
  const only: string[] = [];
  let dryRun = false;
  let help = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--only') {
      const slug = argv[(i += 1)];
      if (!slug || slug.startsWith('--')) throw new Error(`--only needs a slug. ${USAGE}`);
      only.push(slug);
    } else if (arg === '--dry-run') dryRun = true;
    else if (arg === '--help' || arg === '-h') help = true;
    else throw new Error(`unknown argument ${arg}. ${USAGE}`);
  }
  return { only, dryRun, help };
}

/** The image at `url`, asked for up to TRIES times, 2s and 4s apart. */
async function image(url: string): Promise<Uint8Array> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`answered ${res.status}`);
      // The type is not looked at: a file host names a PNG application/octet-stream, and sharp refuses what is no image.
      return new Uint8Array(await res.arrayBuffer());
    } catch (e) {
      if (attempt === TRIES) throw e;
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
    }
  }
}

/** One club's tiles, in CLUB_LOGO_FILE_SIZES order. */
async function draw(logo: ClubLogoSource): Promise<Buffer[]> {
  const source = logo.file === undefined ? await image(logo.image!) : readFileSync(path.join(SOURCE_DIR, logo.file));
  const { tiles, ratio } = await logoTiles(source, logo, CLUB_LOGO_FILE_SIZES);
  if (ratio > MAX_LOGO_RATIO) throw new Error(`is ${ratio.toFixed(1)} times as wide as it is high, over ${MAX_LOGO_RATIO}: crop its mark, or list the club under \`without\` as too-wide`);
  return tiles;
}

export async function main(argv: readonly string[]): Promise<number> {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  const { logos } = readClubLogos(REPO);
  const unknown = args.only.filter((s) => !logos.some((l) => l.club === s));
  if (unknown.length > 0) throw new Error(`no logo in the file: ${unknown.join(', ')}`);
  const wanted = args.only.length > 0 ? logos.filter((l) => args.only.includes(l.club)) : logos;

  // Every club is tried, and every failure named, before any tile is written: a run fails whole.
  const drawn: Array<{ club: string; tiles: Buffer[] }> = [];
  const failures: string[] = [];
  const queue = [...wanted];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let logo = queue.shift(); logo; logo = queue.shift()) {
        try {
          drawn.push({ club: logo.club, tiles: await draw(logo) });
        } catch (e) {
          failures.push(`${logo.club}: ${logo.image ?? logo.file}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }),
  );
  if (failures.length > 0) throw new Error(`${failures.length} of ${wanted.length} failed:\n${failures.sort().join('\n')}`);

  if (!args.dryRun) mkdirSync(TILE_DIR, { recursive: true });
  let bytes = 0;
  for (const { club, tiles } of drawn) {
    tiles.forEach((tile, i) => {
      bytes += tile.length;
      if (!args.dryRun) writeFileSync(path.join(PUBLIC_DIR, clubLogoFile(club, CLUB_LOGO_FILE_SIZES[i])), tile);
    });
  }
  const files = new Set(logos.flatMap((l) => CLUB_LOGO_FILE_SIZES.map((px) => path.basename(clubLogoFile(l.club, px)))));
  const stale = args.dryRun || args.only.length > 0 ? [] : readdirSync(TILE_DIR).filter((f) => !files.has(f));
  for (const f of stale) rmSync(path.join(TILE_DIR, f));
  if (stale.length > 0) console.log(`removed ${stale.join(', ')}`);
  console.log(`${args.dryRun ? 'would write' : 'wrote'} ${drawn.length * CLUB_LOGO_FILE_SIZES.length} tiles for ${drawn.length} clubs (${bytes} bytes)`);
  return 0;
}

runCliIfMain(import.meta.url, main);
