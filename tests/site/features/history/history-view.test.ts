/**
 * `src/site/features/history/history-view.ts` and `AwardsBlock` over the committed
 * data/field-hockey/history-2025-26.json: every award line on /history/2025-26 reads one way (player, then school ·
 * grade · position, as the roster and /leaders print a player), in the site's words, with the school linked, whatever
 * the document wrote ("St Ignatius- Jane Doe", "Jane Doe Los Gatos 12", "GK", "Midfiled").
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AwardsBlock from '../../../../src/site/features/history/AwardsBlock';
import {
  awardLine,
  awardTitle,
  overallAwards,
  rosterYear,
  splitOverallValue,
} from '../../../../src/site/features/history/history-view';
import { positionFromText } from '../../../../src/site/words/position-words';
import { getAvailableHistoryLeagues } from '../../../../src/store/history/history';
import { type HistoryAwards } from '../../../../src/domain/history/history-schema';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import { SEED_CLAIM } from '../../../../scripts/checks/lib/copy/league-claims';
import { sectionById } from '../../../../scripts/checks/lib/built-html';
import { textOf } from '../../../support/html-text';

const blocks: Array<{ leagueId: string; division: string; awards: HistoryAwards }> = getAvailableHistoryLeagues()
  .flatMap(({ id, entry }) =>
    entry.divisions.flatMap((d) =>
      [d.awards.varsity, d.awards.jv]
        .filter((a): a is HistoryAwards => a !== null)
        .map((awards) => ({ leagueId: id, division: d.division, awards })),
    ),
  );

const listed = (a: HistoryAwards) => [...a.firstTeam, ...a.secondTeam, ...a.honorableMention];

describe('positionFromText', () => {
  it('puts every document spelling in the roster’s words', () => {
    const cases: Array<[string | null, string | null]> = [
      ['Defender', 'Defense'],
      ['Defense', 'Defense'],
      ['GK', 'Goalkeeper'],
      ['Goalie', 'Goalkeeper'],
      ['Mid', 'Midfield'],
      ['Midfielder', 'Midfield'],
      ['Midfiled', 'Midfield'],
      ['Mid Center', 'Midfield'],
      ['Attack', 'Forward'],
      ['F, M', 'Forward / Midfield'],
      ['Forward/ D', 'Forward / Defense'],
      ['D, Goalie', 'Defense / Goalkeeper'],
      ['Midfield/F', 'Midfield / Forward'],
      ['Center Left', 'Midfield'],
      ['Sweeper', 'Sweeper'],
      [null, null],
    ];
    for (const [raw, words] of cases) expect(positionFromText(raw), String(raw)).toBe(words);
  });

  it('leaves no committed position outside the vocabulary', () => {
    const vocabulary = /^(Forward|Midfield|Defense|Goalkeeper)( \/ (Forward|Midfield|Defense|Goalkeeper))*$/;
    const outside = new Set<string>();
    for (const { leagueId, awards } of blocks) {
      for (const p of listed(awards)) {
        const words = awardLine(p).position;
        if (words !== null && !vocabulary.test(words)) outside.add(words);
      }
      for (const o of overallAwards(leagueId, awards)) {
        const words = o.winner?.position ?? null;
        if (words !== null && !vocabulary.test(words)) outside.add(words);
      }
    }
    expect([...outside]).toEqual([]);
  });
});

describe('awardTitle', () => {
  it('says "of the Year" the same way in both leagues', () => {
    expect(awardTitle('GK of the Year')).toBe('Goalkeeper of the Year');
    expect(awardTitle('Goalie of the Year')).toBe('Goalkeeper of the Year');
    expect(awardTitle('Offensive Player')).toBe('Offensive Player of the Year');
    expect(awardTitle('MVP')).toBe('MVP');
    const titles = new Set(blocks.flatMap(({ awards }) => awards.overall.map((o) => awardTitle(o.award))));
    for (const t of titles) expect(t, t).toMatch(/^(MVP|.+ of the Year)$/);
  });
});

describe('overall awards', () => {
  it('splits every shape the documents use', () => {
    expect(splitOverallValue('scval', 'St Ignatius- Olivia Van de Braak')).toEqual({
      player: 'Olivia Van de Braak', position: null, year: null, slug: 'st-ignatius',
    });
    expect(splitOverallValue('scval', 'Leaya Cleary Los Gatos 12')).toEqual({
      player: 'Leaya Cleary', position: null, year: 12, slug: 'los-gatos',
    });
    expect(splitOverallValue('scval', 'Brooklyn Barnard, Goalie, Presentation HS')).toEqual({
      player: 'Brooklyn Barnard', position: 'Goalie', year: null, slug: 'presentation',
    });
    expect(splitOverallValue('scval', 'Monisha Preetham, Monta Vista')).toEqual({
      player: 'Monisha Preetham', position: null, year: null, slug: 'monta-vista',
    });
    expect(splitOverallValue('bval', 'Elle Obenour, Leigh, Midfield')).toEqual({
      player: 'Elle Obenour', position: 'Midfield', year: null, slug: 'leigh',
    });
    // No school of the league, or too much left around it: printed as written.
    expect(splitOverallValue('scval', 'Elle Obenour, Leigh, Midfield')).toBeNull();
    expect(splitOverallValue('scval', 'A, B, C, Los Gatos')).toBeNull();
  });

  it('splits every committed overall award into a player of a registry school', () => {
    let n = 0;
    for (const { leagueId, division, awards } of blocks) {
      for (const o of overallAwards(leagueId, awards)) {
        n += 1;
        expect(o.winner, `${division} ${o.award}: ${o.value}`).not.toBeNull();
        expect(getTeamBySlug(o.winner!.slug!)?.name, o.value).toBe(o.winner!.school);
        expect(o.value, o.value).toContain(o.winner!.player);
      }
    }
    expect(n).toBeGreaterThan(0);
  });

  it('fills a grade from the same document first, then this season’s roster, and never against it', () => {
    const scval = blocks.find((b) => b.division === 'el-camino')!;
    const monisha = overallAwards('scval', scval.awards).find((o) => o.winner?.player === 'Monisha Preetham')!;
    // The award names the player and her school alone: her first-team line gives Midfield, 12th grade.
    expect(monisha.winner).toMatchObject({ position: 'Midfield', year: 12, school: 'Monta Vista' });
    // A player no roster lists has no grade to give, and neither has a value with no school.
    expect(rosterYear('st-ignatius', 'Nobody Of This Name')).toBeNull();
    expect(rosterYear(null, 'Nobody Of This Name')).toBeNull();

    const classYear: Record<string, number> = { Senior: 12, Junior: 11, Sophomore: 10, Freshman: 9 };
    for (const { leagueId, awards } of blocks) {
      for (const o of overallAwards(leagueId, awards)) {
        const split = splitOverallValue(leagueId, o.value)!;
        const own = listed(awards).find((p) => p.slug === split.slug && p.player === split.player);
        const cls = /\b(Senior|Junior|Sophomore|Freshman) of the Year$/.exec(o.award)?.[1];
        // What the award means: a Junior of the Year is in 11th grade, a Goalkeeper of the Year a goalkeeper.
        if (cls && split.year === null && !own?.year) expect(o.winner!.year, o.value).toBe(classYear[cls]);
        if (o.award === 'Goalkeeper of the Year' && split.position === null && !own?.position) {
          expect(o.winner!.position, o.value).toBe('Goalkeeper');
        }
        // Nothing in the document: the grade is the roster's, a season back, or none (never the roster's position,
        // which says nothing about last season's).
        if (!cls && split.year === null && !own?.year) expect(o.winner!.year, o.value).toBe(rosterYear(split.slug, split.player));
        if (o.award !== 'Goalkeeper of the Year' && split.position === null && !own?.position) {
          expect(o.winner!.position, o.value).toBeNull();
        }
      }
    }

    // Wherever the line, the player's team-list line and the award's class all give a grade, they agree.
    for (const { leagueId, awards } of blocks) {
      for (const o of awards.overall) {
        const split = splitOverallValue(leagueId, o.value)!;
        const own = listed(awards).find((p) => p.slug === split.slug && p.player === split.player);
        const cls = /\b(Senior|Junior|Sophomore|Freshman) of the Year$/.exec(o.award)?.[1];
        const years = [split.year, own?.year ?? null, cls ? classYear[cls] : null].filter((y) => y !== null);
        expect(new Set(years).size, o.value).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('AwardsBlock', () => {
  it('links every winner’s and listed player’s school to its team page', () => {
    for (const { division, awards } of blocks) {
      const html = renderToStaticMarkup(createElement(AwardsBlock, { awards, levelLabel: 'Varsity' }));
      const links = [...html.matchAll(/<a [^>]*href="\/teams\/([a-z0-9-]+)"/g)].map((m) => m[1]);
      expect(links.length, division).toBe(awards.overall.length + listed(awards).length);
      // No document spelling survives: the overall values are never printed as written.
      for (const o of awards.overall) expect(html, o.value).not.toContain(o.value);
      expect(html).not.toMatch(/\b(GK|Goalie|Defender|Midfielder|Midfiled)\b/);
    }
  });

  it('prints school · grade · position, the grade a word, as the roster and /leaders do', () => {
    const deAnza = blocks.find((b) => b.division === 'de-anza')!;
    const html = renderToStaticMarkup(createElement(AwardsBlock, { awards: deAnza.awards, levelLabel: 'Varsity' }));
    // Saint Ignatius, Midfield, 12 in the document.
    expect(html).toMatch(
      /Sophie Ghosh<\/span> <span[^>]*><a [^>]*>St\. Ignatius<\/a><span>\u00a0· <span class="whitespace-nowrap">Senior<\/span><\/span><span>\u00a0· <span class="whitespace-nowrap">Midfield<\/span><\/span><\/span>/,
    );
    expect(html).not.toMatch(/\d(st|nd|rd|th)\sgrade/);
  });
});

describe('/history/2025-26 by region (app/history/[season]/page.tsx, DESIGN §24.3)', () => {
  it('scopes each league section and pill by region, and names the Section as the SoCal documents’ publisher', async () => {
    const { default: HistoryPage } = await import('../../../../app/history/[season]/page');
    const html = renderToStaticMarkup(createElement(HistoryPage));
    for (const id of ['scval', 'bval', 'pcal', 'mcal', 'eal']) {
      expect(html, `#${id}`).toMatch(new RegExp(`<section id="${id}" data-region-scope="norcal"`));
    }
    for (const id of ['sunset', 'city', 'north-county', 'metro']) {
      expect(html, `#${id}`).toMatch(new RegExp(`<section id="${id}" data-region-scope="socal"`));
      // The league row (ScopeBar, anchor mode): the tab sits in a list scoped to its region.
      expect(html, `tab #${id}`).toMatch(new RegExp(`<ul [^>]*data-region-scope="socal">(?:(?!</ul>).)*<a href="#${id}" class="sx-league-chip"`));
    }
    for (const id of ['scval', 'bval', 'pcal', 'mcal', 'eal']) {
      expect(html, `tab #${id}`).toMatch(new RegExp(`<ul [^>]*data-region-scope="norcal">(?:(?!</ul>).)*<a href="#${id}" class="sx-league-chip"`));
    }
    // A division's champion is row 1 of its varsity table, bold, with the plain label after the name: no card.
    const scval = sectionById(html, 'scval')!;
    expect(scval, 'champion label').toMatch(/<a class="sx-rowlink" href="\/teams\/st-ignatius">St\. Ignatius<\/a> <span class="[^"]*">Champion<\/span>/);
    // An unavailable league says so in one plain line under its heading.
    expect(sectionById(html, 'pcal'), 'unavailable').toContain('<p class="sx-empty">No standings available</p>');
    expect(html, 'region control').toContain('data-region-option="socal"');
    // One league row; an archive carries no Updated stamp.
    expect(html.match(/class="sx-scope /g)?.length, 'league row').toBe(1);
    expect(html, 'no stamp').not.toContain('sx-stamp');
    expect(html.match(/<h1[\s>]/g)?.length, 'one h1').toBe(1);
    const text = textOf(html);
    expect(text).toContain('Official, from the San Diego Section: 2025 CIFSDS playoff brackets (Google Sheet)');
    // An unavailable SoCal card never claims a champion, a place or a record from the documents it links.
    // The San Diego Section's bracket is its own section (#sds), not part of any league's card; so is the
    // Tournament of Champions' (#toc), which the Sunset and LA cards name only to point to it.
    for (const id of ['sunset', 'city', 'north-county', 'metro', 'independents']) {
      const card = textOf(sectionById(html, id)).replace(/Tournament of Champions/g, '');
      expect(card, `#${id}`).not.toMatch(/champion|all-league|\d+-\d+-\d+ league record/i);
    }
    for (const id of ['sunset', 'independents']) {
      expect(sectionById(html, id), `#${id} points to #toc`).toContain('href="#toc"');
    }
    for (const id of ['city', 'north-county', 'metro']) expect(sectionById(html, id)).not.toContain('href="#toc"');
  });

  it('opens on the 2025 postseason: the CCS, the San Diego Section and the Tournament of Champions, before any league', async () => {
    const { default: HistoryPage } = await import('../../../../app/history/[season]/page');
    const html = renderToStaticMarkup(createElement(HistoryPage));
    const at = (id: string) => html.indexOf(`<section id="${id}"`);
    expect(at('ccs')).toBeGreaterThan(0);
    expect(at('ccs')).toBeLessThan(at('sds'));
    expect(at('sds')).toBeLessThan(at('toc'));
    expect(at('toc')).toBeLessThan(at('scval'));
  });

  it('draws the 2025 Tournament of Champions as /playoffs draws the 2026 event, in SoCal, with no seed', async () => {
    const { default: HistoryPage } = await import('../../../../app/history/[season]/page');
    const html = renderToStaticMarkup(createElement(HistoryPage));
    expect(html).toMatch(/<section id="toc" data-region-scope="socal"/);
    // No tab of its own in the league row (its tabs are leagues): the Sunset's and the LA independents' sections link
    // it.
    for (const id of ['sunset', 'independents']) expect(sectionById(html, id), `#${id} points to #toc`).toContain('href="#toc"');
    // The heading carries the dates; the bracket is `#toc-bracket`, the third-place game a card under the final.
    expect(html).toMatch(/id="toc-heading"><div><h2 [^>]*>Tournament of Champions<\/h2><span [^>]*>Oct 21–25<\/span>/);
    expect(html).toContain('id="toc-bracket"');
    const toc = sectionById(html, 'toc')!;
    const text = textOf(toc);
    expect(text).toContain('Tournament of Champions champion');
    expect(text).toContain('Harvard-Westlake');
    expect(text).toContain('Beat Newport Harbor 4-0 in the final');
    expect(text).toContain('Newport Harbor and Bonita drew 1-1; Newport Harbor went through.');
    expect(text).toContain('Third place');
    expect(text).toContain('Huntington Beach beat Edison 1-0.');
    expect(text).toContain('run by the Los Angeles Field Hockey Association, not by CIF');
    expect(text).not.toMatch(SEED_CLAIM);
    // No drawn line carries a seed.
    expect(toc).toContain('class="sx-tie-line"');
    expect(toc).not.toContain('sx-seed');
  });
});

describe('the page’s description in a build no league of which published its standings (val-soccer)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('names the league, the sport and the season, and claims no standings and no awards', async () => {
    vi.stubEnv('SCVAL_SPORT', 'val-soccer');
    vi.resetModules();
    const { AVAILABLE, SEASON } = await import('../../../../src/site/features/history/history-page-view');
    const { historyMetadata } = await import('../../../../src/site/features/history/pages/HistoryPage');
    expect(AVAILABLE).toEqual([]);
    expect(historyMetadata().description).toBe(`VAL girls soccer, ${SEASON} season: we found no official final standings.`);
  });
});
