/**
 * The clubs' logos (data/field-hockey/club-logos.json, DESIGN §80) against the clubs they are of and the tiles drawn from
 * them in public/club-logos/. A line added to the file fails here until `pnpm fetch-club-logos` has drawn it.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { CLUB_LOGO_FILE_SIZES, CLUB_LOGO_SIZES, clubLogoFile } from '../../src/domain/clubs/club-logos';
import { ClubLogosFileSchema } from '../../src/domain/clubs/club-logos-schema';
import { getClubs } from '../../src/store/clubs/clubs';
import { CLUB_LOGOS_FILE, clubsWithLogo, nationalClubLogo, readClubLogos, siteClubLogo } from '../../src/store/tournaments/club-logos';
import { siteClubsOfNational } from '../../src/store/tournaments/national-club-directory';
import { getNationalClubs } from '../../src/store/tournaments/national-clubs';
import { REPO } from '../support/helpers';

const file = readClubLogos(REPO);
const slugs = file.logos.map((l) => l.club);
const TILES = path.join(REPO, 'public', 'club-logos');
const SOURCES = path.join(REPO, 'scripts', 'season', 'club-logo-sources');

describe('the club logos file', () => {
  it('names each club by the slug of its one page, A to Z', () => {
    const elsewhere = siteClubsOfNational();
    const pages = new Set([...getClubs().map((c) => c.slug), ...getNationalClubs().clubs.map((c) => c.slug).filter((s) => !elsewhere.has(s))]);
    for (const list of [slugs, file.without.map((w) => w.club)]) {
      expect(list.filter((s) => !pages.has(s))).toEqual([]);
      expect(list).toEqual([...list].sort());
    }
  });

  it('keeps every piece of art it names, and no other', () => {
    expect(readdirSync(SOURCES).sort()).toEqual(file.logos.flatMap((l) => l.file ?? []).sort());
  });

  it('refuses a club listed twice, a logo from two places or none, and a kept file with no reason', () => {
    const read = (logos: object[], without: object[] = []) => ClubLogosFileSchema.safeParse({ readOn: '2026-12-28', notes: [], logos, without }).success;
    const club = { club: 'omega', page: 'https://example.com/', image: 'https://example.com/logo.png' };
    expect(read([club])).toBe(true);
    expect(read([club, club])).toBe(false);
    expect(read([club], [{ club: 'omega', why: 'robots' }])).toBe(false);
    expect(read([{ ...club, file: 'omega.png', note: 'why' }])).toBe(false);
    expect(read([{ club: 'omega', page: club.page }])).toBe(false);
    expect(read([{ club: 'omega', page: club.page, file: 'omega.png' }])).toBe(false);
    expect(read([{ ...club, image: 'http://example.com/logo.png' }])).toBe(false);
  });
});

describe('the club logo tiles', () => {
  it('are drawn at each size a page shows, at 1× and 2×', () => {
    for (const size of CLUB_LOGO_SIZES) expect(CLUB_LOGO_FILE_SIZES).toEqual(expect.arrayContaining([size, size * 2]));
    expect(clubLogoFile('omega', 64)).toBe('/club-logos/omega-64.webp');
  });

  it('are there for every logo of the file, square WebPs of exactly their size', async () => {
    await Promise.all(
      slugs.flatMap((slug) =>
        CLUB_LOGO_FILE_SIZES.map(async (px) => {
          const tile = path.join(REPO, 'public', clubLogoFile(slug, px));
          expect(existsSync(tile), `${tile} missing: run \`pnpm fetch-club-logos --only ${slug}\``).toBe(true);
          const meta = await sharp(readFileSync(tile)).metadata();
          expect([meta.format, meta.width, meta.height], tile).toEqual(['webp', px, px]);
        }),
      ),
    );
  });

  it('are of no other club', () => {
    const expected = new Set(slugs.flatMap((s) => CLUB_LOGO_FILE_SIZES.map((px) => path.basename(clubLogoFile(s, px)))));
    expect(readdirSync(TILES).filter((f) => !expected.has(f))).toEqual([]);
  });
});

describe('which clubs have one', () => {
  it(`is what ${CLUB_LOGOS_FILE} lists`, () => {
    expect([...clubsWithLogo()]).toEqual(slugs);
    expect(siteClubLogo('sf-hawks')).toBe('sf-hawks');
    expect(siteClubLogo('lightning')).toBeNull();
  });

  it('finds a registry club’s under the slug of its page', () => {
    // The registry's 'infinity-sports' is the site's 'infinity' (national-clubs.json siteClub).
    expect(nationalClubLogo('infinity-sports')).toBe('infinity');
    expect(nationalClubLogo('omega')).toBe('omega');
    expect(nationalClubLogo('wc-eagles')).toBeNull();
  });
});
