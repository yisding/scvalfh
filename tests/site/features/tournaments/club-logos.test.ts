/**
 * Where a club's logo is shown (DESIGN §80), on the pages as they are written: the header of the club's own page and of
 * its teams' event pages, each entry of the lists of clubs, and the open part of its row on /rankings; and that a club
 * without one has a letter in a list and nothing elsewhere. The file and the tiles are
 * tests/data/club-logos-file.test.ts's.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ClubsIndexRoute from '../../../../app/clubs/page';
import NationalIndexRoute from '../../../../app/national-clubs/page';
import RankingsRoute from '../../../../app/rankings/page';
import { ClubLogo } from '../../../../src/site/ui/ClubLogo';
import { clubsWithLogo, nationalClubLogo } from '../../../../src/store/tournaments/club-logos';
import { getNationalClubPages } from '../../../../src/store/tournaments/national-club-directory';
import { renderClubPage } from '../../../support/club-paths';
import { textOf } from '../../../support/html-text';
import { festivalRoutes, params } from '../../../support/tournament-routes';

const render = (node: React.ReactElement) => renderToStaticMarkup(node);
/** The slugs of the logos some markup draws, in order. */
const logosIn = (html: string) => [...html.matchAll(/<img class="sx-monogram" src="\/club-logos\/([a-z0-9-]+)-\d+\.webp"/g)].map((m) => m[1]!);
/** The letters of the squares some markup draws for clubs without a logo. */
const lettersIn = (html: string) => [...html.matchAll(/<span class="sx-monogram"[^>]* data-letter="(.)" aria-hidden="true"><\/span>/g)].map((m) => m[1]!);
const { Clubs, Schedule, Team } = festivalRoutes('festival');
const headerOf = (html: string) => /<header[^]*?<\/header>/.exec(html)![0];

describe('the square', () => {
  it('is the club’s file at 1× and 2×, with an empty alt, lazy in a list alone', () => {
    const list = render(createElement(ClubLogo, { logo: 'omega', name: 'Omega' }));
    expect(list).toContain('src="/club-logos/omega-32.webp" srcSet="/club-logos/omega-64.webp 2x" width="32" height="32" alt="" loading="lazy"');
    const header = render(createElement(ClubLogo, { logo: 'omega', name: 'Omega', size: 64 }));
    expect(header).toContain('src="/club-logos/omega-64.webp" srcSet="/club-logos/omega-128.webp 2x"');
    expect(header).not.toContain('loading');
  });

  it('has one letter for a club without a logo, which is not in the page’s text', () => {
    const square = render(createElement(ClubLogo, { logo: null, name: 'NorCal Impact' }));
    expect(lettersIn(square)).toEqual(['N']);
    expect(textOf(square).trim()).toBe('');
  });
});

describe('a club’s logo', () => {
  it('leads its own page, wherever that is, and a page without one has no square', () => {
    for (const { club } of getNationalClubPages()) {
      const header = headerOf(renderClubPage(club.slug));
      const logo = nationalClubLogo(club.slug);
      expect(logosIn(header), club.slug).toEqual(logo ? [logo] : []);
      expect(lettersIn(header), club.slug).toEqual([]);
    }
  });

  it('is on each entry of the two lists of clubs, a letter where there is none', () => {
    for (const Route of [ClubsIndexRoute, NationalIndexRoute]) {
      const entries = [...render(createElement(Route)).matchAll(/<li class="sx-logorow[^]*?<\/li>/g)].map((m) => m[0]);
      expect(entries.length).toBeGreaterThan(20);
      for (const entry of entries) {
        const slug = /href="\/(?:national-)?clubs\/([a-z0-9-]+)"/.exec(entry)![1]!;
        expect(logosIn(entry), slug).toEqual(clubsWithLogo().has(slug) ? [slug] : []);
        expect(lettersIn(entry), slug).toHaveLength(clubsWithLogo().has(slug) ? 0 : 1);
      }
    }
  });

  it('is in the open part of its row on /rankings and never in the closed one, whose width the name needs', () => {
    const rows = [...render(createElement(RankingsRoute)).matchAll(/<li id="c-([^"]+)" data-c[^]*?<\/details>/g)];
    expect(rows.length).toBeGreaterThan(100);
    for (const [row, slug] of rows) {
      const [closed, open] = row.split('</summary>') as [string, string];
      const logo = nationalClubLogo(slug!);
      expect(closed, slug).not.toContain('sx-monogram');
      expect([logosIn(open), lettersIn(open)], slug).toEqual([logo ? [logo] : [], []]);
    }
  });

  it('is on an event’s list of clubs, and leads the page of each of its teams', async () => {
    const list = render(await Clubs(params({})));
    expect(logosIn(list)).toContain('sf-hawks');
    // NorCal Impact's website refuses a script, so it has none (club-logos.json).
    expect(lettersIn(list)).toContain('N');
    expect(logosIn(headerOf(render(await Team(params({ team: 'u16-san-francisco-hawks' })))))).toEqual(['sf-hawks']);
    expect(headerOf(render(await Team(params({ team: 'u16-norcal-wolves' }))))).not.toContain('sx-monogram');
  });

  it('is not on an event’s schedule, where the teams of one club would all have the same', async () => {
    expect(render(await Schedule(params({})))).not.toContain('/club-logos/');
  });
});

describe('another sport’s build', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('has no club logo, and no square on its list of clubs', async () => {
    for (const sport of ['soccer', 'basketball', 'volleyball', 'val-soccer']) {
      vi.stubEnv('SCVAL_SPORT', sport);
      vi.resetModules();
      const store = await import('../../../../src/store/tournaments/club-logos');
      expect(store.clubsWithLogo().size, sport).toBe(0);
      const { buildClubsIndexView } = await import('../../../../src/site/features/clubs/clubs-index-view');
      const listed = buildClubsIndexView().regions.flatMap((r) => r.clubs);
      expect(listed.filter((c) => 'logo' in c), sport).toEqual([]);
    }
  });
});
