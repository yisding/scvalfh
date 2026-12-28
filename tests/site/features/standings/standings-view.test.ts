/**
 * The standings pages' view models and markup (DESIGN §15.7, §15.2, §15.8):
 * the pure view modules under `src/site/features/standings/`, `standings-page-view.ts`, which reads the snapshot for
 * them, the per-league page `/standings/<league>` and the all-league overview `/standings`.
 *
 * League-specific values are asserted on the all-2026-10-02 CORPUS snapshot, loaded by
 * pointing SCVAL_SNAPSHOT at it BEFORE src/store/season/ is imported (dynamic imports after
 * `vi.resetModules()`), so live fetch #2 cannot break them. Every assertion message names the
 * module that produced the value, so a failure routes to its owner.
 */

import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { MissingOfficialResult } from '../../../../src/store/season/standings';
import { corpusSnapshotPath } from '../../../support/helpers';
// textOf: visible text, tags dropped and entities decoded.
import { textOf } from '../../../support/html-text';
import { importSeason, type Season } from '../../../support/season';

type Data = Season;
type StandingsPageView = typeof import('../../../../src/site/features/standings/standings-page-view');
type View = Awaited<ReturnType<typeof loadView>>;

/** The pure half of the pages: the view modules this file calls, loaded after the snapshot is chosen. */
const loadView = async () => ({
  ...(await import('../../../../src/site/features/standings/division/division-view')),
  ...(await import('../../../../src/site/features/standings/division/missing-results')),
  ...(await import('../../../../src/site/features/standings/ladder-line')),
  ...(await import('../../../../src/site/features/standings/leader-lines')),
  ...(await import('../../../../src/site/features/standings/page-footnotes')),
});

const priorEnv = process.env.SCVAL_SNAPSHOT;
let data: Data;
let sd: StandingsPageView;
let view: View;
let renderLeague: (league: string) => Promise<string>;
let renderOverview: () => string;

beforeAll(async () => {
  process.env.SCVAL_SNAPSHOT = corpusSnapshotPath('all-2026-10-02');
  vi.resetModules();
  data = await importSeason();
  sd = await import('../../../../src/site/features/standings/standings-page-view');
  view = await loadView();
  const leaguePage = (await import('../../../../app/standings/[league]/page')).default;
  const overviewPage = (await import('../../../../app/standings/page')).default;
  renderLeague = async (league) => {
    const el = await leaguePage({ params: Promise.resolve({ league }) } as never);
    return renderToStaticMarkup(el as ReactElement);
  };
  renderOverview = () => renderToStaticMarkup(createElement(overviewPage));
}, 600_000);

afterAll(() => {
  if (priorEnv === undefined) delete process.env.SCVAL_SNAPSHOT;
  else process.env.SCVAL_SNAPSHOT = priorEnv;
  vi.resetModules();
});

function ids(html: string): string[] {
  return [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
}

describe('ladder legends, per league (from config)', () => {
  it('lists each rung of a division’s ladder once, with its badge and its label, and heads the table by its division', () => {
    for (const id of data.getLeagueIds()) {
      for (const v of sd.buildStandingsPageView(id).views) {
        const badges = v.statusGroups.map((g) => g.badge);
        expect(new Set(badges).size, `src/site/features/standings/division/status-band.ts ${v.division} badges`).toBe(badges.length);
        for (const g of v.statusGroups) expect(g.label, `src/site/features/standings/division/status-band.ts ${v.division} ${g.badge}`).toBeTruthy();
      }
    }
    const deAnza = sd.buildStandingsPageView('scval').views.find((v) => v.division === 'de-anza')!;
    expect(deAnza.caption, 'src/site/features/standings/division/division-view.ts caption').toMatch(
      /^De Anza Division league standings, league games only, through /,
    );
    expect(deAnza.kicker).toBe('De Anza');
    // A league tournament's ladder links the tournament's own page.
    expect(sd.buildStandingsPageView('mcal').views[0].playoffsHref).toBe('/playoffs/mcal');
  });
});

describe('single-division leagues have no division label', () => {
  it('kicker, caption and heading (view model)', () => {
    for (const league of ['pcal', 'mcal', 'eal']) {
      const [v] = sd.buildStandingsPageView(league).views;
      expect(v.heading, `src/site/features/standings/division/division-view.ts ${league} heading`).toBeNull();
      expect(v.kicker, `src/site/features/standings/division/division-view.ts ${league} kicker`).toBe('League table');
      expect(v.caption).not.toMatch(/Division/);
    }
  });

  it('no division tabs, and the one table’s own anchor (rendered pages)', async () => {
    const pcal = await renderLeague('pcal');
    const mcal = await renderLeague('mcal');
    for (const [name, html] of [
      ['pcal', pcal],
      ['mcal', mcal],
    ] as const) {
      expect(html, `app/standings/[league]/page.tsx ${name}: division tabs`).not.toContain('aria-label="Divisions"');
    }
    expect(mcal, 'app/standings/[league]/page.tsx mcal: id').toContain('id="marin-county"');
    expect(pcal, 'app/standings/[league]/page.tsx pcal: id').toContain('id="pcal"');
  });

  it('never calls a team of a league with no documents "official" when it has no results (EAL)', async () => {
    // The all-2026-10-02 corpus does not fetch the EAL, so all six EAL rows have no results.
    const rows = data.getStandings('eal');
    expect(rows.length, 'src/store/season/standings.ts getStandings(eal)').toBe(6);
    expect(rows.every((s) => !s.hasReportedResults), 'the EAL has no data in this corpus').toBe(true);
    const eal = textOf(await renderLeague('eal'));
    for (const team of data.getTeams('eal')) {
      expect(eal, 'src/site/features/standings/standings-table/notes.tsx collectStandingsNotes').toContain(
        `${team.name} is in the EAL table as MaxPreps lists it but has no results in the source table — no record is invented for them.`,
      );
    }
    expect(eal, 'app/standings/[league]/page.tsx eal').not.toMatch(/\bofficial EAL|\bofficial\s+\S+\s+alignment/i);
    expect(textOf(renderOverview()), 'app/standings/page.tsx').not.toMatch(/\bofficial EAL/i);

    // A league with a schedule document keeps its wording.
    const { collectStandingsNotes } = await import('../../../../src/site/features/standings/standings-table/notes');
    const [first] = data.getStandings('pcal');
    const team = data.getTeamById(first.teamId)!;
    const notes = collectStandingsNotes({
      rows: [{ team, standing: { ...first, hasReportedResults: false } }],
    });
    expect(notes, 'src/site/features/standings/standings-table/notes.tsx collectStandingsNotes (pcal)').toContain(
      `${team.name} is in the official PCAL alignment but has no results in the source table — no record is invented for them.`,
    );
  });

  it('multi-division leagues keep their anchors and tabs', async () => {
    const scval = await renderLeague('scval');
    expect(scval).toContain('id="de-anza"');
    expect(scval).toContain('id="el-camino"');
    expect(scval).toContain('href="#de-anza"');
  });
});

describe('missing official results and postponed rows', () => {
  it('Santa Teresa shows its two missing results with the one-line banner', async () => {
    const st = sd.buildStandingsPageView('bval').views.find((v) => v.division === 'santa-teresa')!;
    expect(st.missing.length, 'src/store/season/standings.ts getMissingOfficialResults(santa-teresa)').toBe(2);
    expect(st.missingBanner, 'src/site/features/standings/division/missing-results.ts banner').toBe(
      '⚑ 2 official league results missing — listed below the table.',
    );
    expect(st.missingIntro).toBe(
      'Games on Blossom Valley Athletic League’s official schedule, dated before today, with no counted result yet:',
    );
    const html = await renderLeague('bval');
    expect(html, 'src/site/features/standings/MissingResultsBanner.tsx link').toContain('href="#missing-santa-teresa"');
    expect(html, 'src/site/features/standings/StandingsNotes.tsx target').toContain('id="missing-santa-teresa"');
    expect(textOf(html)).toContain('official league results missing — listed below the table.');
  });

  it('singular banner, postponed rows listed after and never counted', () => {
    expect(view.missingBannerText(1)).toBe('⚑ 1 official league result missing — listed below the table.');
    const base = sd.buildStandingsPageView('scval').views[0];
    const row = (kind: 'missing' | 'postponed', dateKey: string): MissingOfficialResult => ({
      kind,
      dateKey,
      awayName: 'Homestead',
      homeName: 'Cupertino',
      awaySlug: 'homestead',
      homeSlug: 'cupertino',
      game: null,
      sblive: kind === 'missing' ? { home: 5, away: 5, note: 'no MaxPreps contest and the si.com row is not final' } : null,
    });
    const v = view.buildDivisionView({
      division: 'de-anza',
      standings: data.getStandings('de-anza'),
      teams: data.getTeams(),
      crossCheck: [],
      context: base.context,
      missing: [row('missing', '2026-09-09'), row('postponed', '2026-09-16')],
      backfilledGames: 0,
      throughDate: '2026-09-30',
      leagueFinals: 10,
      pendingLeagueGames: 0,
    });
    expect(v.missingBanner, 'src/site/features/standings/division/missing-results.ts').toBe(
      '⚑ 1 official league result missing — listed below the table.',
    );
    expect(v.missing.map((r) => r.text)).toEqual(['Sep 9 Homestead at Cupertino']);
    expect(v.missing[0].sbliveNote).toBe(
      'si.com reports Homestead 5-5 Cupertino; not counted: no MaxPreps contest and the si.com row is not final',
    );
    expect(v.postponed.map((r) => r.text)).toEqual(['Sep 16 Homestead at Cupertino — Postponed']);
  });
});

describe('GP, LEFT and MAX', () => {
  it('render from the standing context on the desktop table, GP on the phone row', async () => {
    const html = await renderLeague('mcal');
    expect(html, 'the desktop table has its GP column').toMatch(/>GP<\/th>/);
    // DESIGN §33: the one StandingsTable has no LEFT or MAX column; GP still prints played/scheduled.
    expect(html).not.toMatch(/>Left<\/th>/);
    expect(html).not.toMatch(/>Max<\/th>/);
    const ctx = data.getStandingContext('marin-county');
    for (const c of ctx.values()) {
      expect(c.scheduled, 'src/store/season/standings.ts getStandingContext: MCAL has a fixed schedule').not.toBeNull();
      expect(c.remaining, 'src/store/season/standings.ts getStandingContext').toBe(Math.max(0, c.scheduled! - c.counted));
      expect(html, 'src/site/features/standings/standings-table GP').toContain(`${c.counted}/${c.scheduled}`);
    }
  });

  it('prints the uneven-GP footnote only when the spread is two or more, with the league’s own counts', () => {
    expect(view.unevenGpFootnote('mcal', { min: 3, max: 5, scheduled: 8 }), 'src/site/features/standings/page-footnotes.ts uneven-GP').toMatch(
      /^Teams have played between 3 and 5 of 8 league games, so points favour teams that have played more\./,
    );
    expect(view.unevenGpFootnote('scval', { min: 5, max: 6, scheduled: 12 })).toBeNull();
    const spread = data.getGamesPlayedSpread('marin-county');
    expect(view.unevenGpFootnote('mcal', spread) === null).toBe(spread.max - spread.min < 2);
  });

  it('marks si.com-backfilled records with † and the footnote (PCAL corpus: three backfills)', async () => {
    const pcal = sd.buildStandingsPageView('pcal').views[0];
    expect(pcal.backfilledGames, 'src/site/features/standings/standings-page-view.ts backfilledGames').toBe(3);
    expect(pcal.backfillFootnote).toBe(view.backfillFootnoteText(3));
    expect(view.backfillFootnoteText(3)).toMatch(/^† Includes 3 results from High School on SI \(si\.com\) /);
    expect(view.backfillFootnoteText(1)).toMatch(/^† Includes 1 result from High School on SI \(si\.com\) /);
    const html = await renderLeague('pcal');
    expect(html, 'src/site/features/standings/standings-table/cells.tsx LeagueRecord †').toContain('score via si.com');
  });

  it('never claims agreement for a table that lacks a member, nor for PCAL', async () => {
    const { comparisonOf } = await import('../../../../src/site/features/standings/division/comparison');
    const { getDivision } = await import('../../../../src/catalog/leagues/leagues');
    const { teamsInDivision } = await import('../../../../src/catalog/teams/teams');
    const config = getDivision('santa-teresa');
    const compare = (over: Partial<typeof config>) => comparisonOf({ ...config, ...over }, 'Santa Teresa', teamsInDivision('santa-teresa'), []);
    const st = compare({ maxprepsTeamCount: 5, maxprepsMissing: ['prospect'], knownCause: 'Why it differs.' });
    expect(st).toEqual({ agreement: null, knownCause: 'Why it differs.', leftOut: ['MaxPreps’ table leaves out Prospect.'], flag: false });
    expect(compare({ maxprepsMissing: [] }).agreement).toBe('Our computed records match MaxPreps’ published Santa Teresa table for every team.');
    const pcal = sd.buildStandingsPageView('pcal').views[0];
    expect(pcal.comparison.agreement).toBeNull();
    expect(pcal.comparison.knownCause).toMatch(/^MaxPreps is missing some of PCAL’s official league games/);
    expect(pcal.comparison.flag).toBe(false);
  });

  it('writes the rules footnote with the league’s own points citation', () => {
    expect(view.rulesFootnote('scval'), 'src/site/features/standings/page-footnotes.ts rules').toMatch(/^PTS: SCVAL Field Hockey By-Laws /);
    expect(view.rulesFootnote('pcal')).toMatch(/^PTS: PCAL Sports Rules — Field Hockey \(Jan 2022\) §1\.7/);
  });
});

describe('the /standings overview', () => {
  it('has every anchor, each once, including the old SCVAL ones', () => {
    const html = renderOverview();
    const all = ids(html);
    const dupes = all.filter((id, i) => all.indexOf(id) !== i);
    expect(dupes, 'app/standings/page.tsx: duplicate ids').toEqual([]);
    for (const id of ['ccs', 'ncs', 'ns', 'scval', 'de-anza', 'el-camino', 'bval', 'mt-hamilton', 'santa-teresa', 'pcal', 'mcal', 'marin-county', 'eal']) {
      expect(all, `app/standings/page.tsx: #${id}`).toContain(id);
    }
  });

  it('follows the heading outline h2 league → h3 division, the division inside its strip (DESIGN §33)', () => {
    const html = renderOverview();
    const outline = [...html.matchAll(/<h([1-4])[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => `h${m[1]} ${textOf(m[2]).trim()}`);
    expect(outline, 'app/standings/page.tsx outline').toEqual([
      'h1 Standings',
      'h2 SCVAL',
      'h3 De Anza',
      'h3 El Camino',
      'h2 BVAL',
      'h3 Mt. Hamilton',
      'h3 Santa Teresa',
      // A single-division league has no strip: its table sits under the league's own heading.
      'h2 PCAL',
      'h2 MCAL',
      'h2 EAL',
      'h2 Sunset',
      'h2 LA independents',
      'h2 City',
      'h3 City Western',
      'h3 City Eastern',
      'h2 North',
      'h3 Avocado',
      'h3 Palomar',
      'h3 Valley',
      'h2 Metro',
      'h3 Metro Mesa',
      'h3 Metro South Bay',
    ]);
    // The division heading is the strip's h3 and links the league's full standings at that division.
    expect(html, 'src/site/features/standings/OverviewDivisionBlock.tsx strip').toMatch(
      /<h3[^>]*><a [^>]*href="\/standings\/scval#de-anza"[^>]*>De Anza<\/a><\/h3>/,
    );
    expect(html).toMatch(/<h2[^>]*>SCVAL<\/h2>/);
    expect(html).not.toMatch(/<h4/);
    // Each league heading carries the one way to its own page.
    for (const id of data.getLeagueIds()) {
      expect(html, `app/standings/page.tsx Full standings ${id}`).toContain(`<a class="sx-action" href="/standings/${id}">Full standings</a>`);
    }
  });

  it('wraps each region’s sections in <div id="norcal|socal" data-region-scope> (DESIGN §24.3)', () => {
    const html = renderOverview();
    const norcal = html.indexOf('<div id="norcal" data-region-scope="norcal">');
    const socal = html.indexOf('<div id="socal" data-region-scope="socal">');
    expect(norcal, 'app/standings/page.tsx #norcal').toBeGreaterThan(0);
    expect(socal, 'app/standings/page.tsx #socal').toBeGreaterThan(norcal);
    // The NorCal sections sit before the SoCal wrapper, the SoCal ones after it.
    expect(html.indexOf('id="ns"')).toBeLessThan(socal);
    expect(html.indexOf('id="ss"')).toBeGreaterThan(socal);
    expect(html.indexOf('id="sds"')).toBeGreaterThan(socal);
    // The Sunset's membership note under its table; the region control in the league row.
    expect(textOf(html)).toContain(
      'The Sunset here is a field hockey grouping of eight Southern Section schools in Orange and Riverside counties, not the all-sports Sunset League.',
    );
    expect(html, 'app/standings/page.tsx region control').toContain('data-region-option="socal"');
    expect(html, 'app/standings/page.tsx region control in the league row').toMatch(/<span class="sx-scope-util">[\s\S]*?data-region-option="socal"/);
    // DESIGN §33: how the order is worked out lives on /about, linked once; the page carries no method
    // sentence, and so never says a league's rules require anything.
    expect(html, 'app/standings/page.tsx method link').toContain('href="/about#standings"');
    expect(textOf(html)).not.toMatch(/rules require|publish no points rule/);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i), 'app/standings/page.tsx duplicate ids').toEqual([]);
  });

  it('draws the labelled ladder line, links each full table, and has no sticky head', () => {
    const html = renderOverview();
    const text = textOf(html);
    for (const label of ['Automatic-berth line', 'Play-in host', 'Tournament line']) {
      expect(text, `src/site/features/standings/CompactStandingsTable.tsx ${label}`).toContain(label);
      // The label sits ON the green line: one `tr.sx-cutline` row spanning the table's five columns.
      expect(html, `src/site/features/standings/CompactStandingsTable.tsx ${label} row`).toContain(
        `<tr class="sx-cutline"><td colSpan="5"><span>${label}</span></td></tr>`,
      );
    }
    // A multi-division league links each division's full table from its strip; a single-division
    // league from its heading's "Full standings".
    expect(html).toContain('href="/standings/scval#de-anza"');
    expect(html).toContain('href="/standings/bval#santa-teresa"');
    expect(html).toContain('href="/standings/mcal"');
    expect(html).toContain('href="/standings/pcal"');
    // No arrows, and no "table" for standings in reader copy (DESIGN §33).
    expect(text).not.toMatch(/→/);
    expect(text).not.toMatch(/Full \S+ table/);
    expect(html, 'src/site/features/standings/CompactStandingsTable.tsx static head').not.toContain('data-sticky-head');
    // Every row has its logo and its team link; no card, no GP column.
    const rows = [...html.matchAll(/<tr data-team-slug="([^"]+)"[^>]*>([\s\S]*?)<\/tr>/g)];
    expect(rows.length, 'app/standings/page.tsx rows').toBe(data.getTeamSlugs().length);
    for (const [, slug, inner] of rows) {
      expect(inner, `${slug} logo`).toMatch(/<span class="sx-teamcell">(<img|<span)/);
      expect(inner, `${slug} link`).toContain(`href="/teams/${slug}"`);
    }
    expect(html).not.toMatch(/>GP<\/th>/);
    expect(html.match(/<div class="sx-tablewrap">/g)?.length, 'one wrapper per table').toBe(html.match(/<table/g)?.length);
  });
});

describe('status chips, rank rule and level reason (UI pass, from config)', () => {
  it('the Notes word a reciprocal place swap once, with the league’s own rule (rendered)', async () => {
    const scvalHtml = await renderLeague('scval');
    const scval = textOf(scvalHtml);
    expect(scval, 'src/site/features/standings/StandingsNotes.tsx swap').toContain('MaxPreps lists them the other way round');
    expect(scval).toContain('SCVAL ranks by points (Art. VI §2), and so do we.');
    // DESIGN §33: qualification is in the table (the labelled line); the status band is not drawn.
    expect(scval, 'no playoff status band').not.toContain('Automatic qualifier');
    expect(scvalHtml, 'src/site/features/standings/standings-table cut line').toMatch(/<tr class="sx-cutline"[^>]*><td colSpan="\d+"><span>Automatic-berth line<\/span>/);
    // One table per division (no phone/desktop twin), each a section headed by its h2.
    expect(scvalHtml.match(/<table/g)).toHaveLength(2);
    expect(scvalHtml).not.toContain('data-twin');
    expect(scvalHtml).toMatch(/<section id="de-anza" aria-labelledby="de-anza-heading" data-first="" class="sx-section">/);
    expect(scvalHtml).toMatch(/<section id="el-camino" aria-labelledby="el-camino-heading" class="sx-section">/);
    // One tie notation site-wide: `T7` / `T-7th`, never `7=`.
    expect(scvalHtml, 'app/standings/[league]/page.tsx tie mark').not.toMatch(/\d=</);
    const mcal = textOf(await renderLeague('mcal'));
    expect(mcal, 'app/standings/[league]/page.tsx mcal: SCVAL citation').not.toContain('Article VI');
    expect(renderOverview(), 'app/standings/page.tsx tie mark').not.toMatch(/\d=</);
  });
});

describe('OG card rows (leader-lines.ts leaderClause over standings-page-view.ts leaderLine: the root and /standings cards)', () => {
  const SV = 'src/site/features/standings/leader-lines.ts leaderClause';
  it('names each division leader with points, co-leaders capped at two', () => {
    const row = (id: string) => {
      const league = data.getLeagueSummary(id as Parameters<Data['getLeagueSummary']>[0]);
      if (!league) throw new Error(`no league ${id}`);
      return view.leaderClause(league.divisions.map((d) => sd.leaderLine(d.id, d.heading)));
    };
    expect(row('scval'), `${SV}: OG SCVAL`).toBe('De Anza: Saint Francis 12 pts · El Camino: Mitty 15 pts');
    expect(row('bval'), `${SV}: OG BVAL`).toBe('Mt. Hamilton: Christopher 6 pts · Santa Teresa: Prospect & Westmont 6 pts');
    expect(row('pcal'), `${SV}: OG PCAL`).toBe('Stevenson 18 pts');
    const line = (names: string[]) => ({
      heading: null,
      teams: names.map((name) => ({ name, pts: 12 })),
    });
    expect(view.leaderClause([line(['A', 'B', 'C', 'D'])]), `${SV}: OG co-leaders`).toBe('A & B +2 12 pts');
    expect(view.leaderClause([line(['A', 'B'])]), `${SV}: OG co-leaders`).toBe('A & B 12 pts');
    expect(view.leaderClause([line([])]), `${SV}: before any result`).toBe('No league results yet');
  });
});

describe('the preseason notice (standings-page-view.ts buildNotice, DESIGN §8)', () => {
  const SPV = 'src/site/features/standings/standings-page-view.ts buildNotice';
  it('is absent once a league has a counted final, and shown while it has none (the EAL here)', () => {
    // The corpus predates the Southern California leagues too: they load with no games at all.
    const empty = ['eal', 'sunset', 'city', 'north-county', 'metro', 'independents'];
    // The independents' notice names the group, not "Independent league play" (DESIGN §24.10). With no game of theirs
    // listed, it dates the counting, never a game.
    expect(sd.buildStandingsPageView('independents').notice?.heading, `${SPV}: independents`).toBe(
      'Games between two of the LA independents count from Tue Sep 8.',
    );
    for (const id of data.getLeagueIds().filter((l) => !empty.includes(l))) {
      expect(sd.buildStandingsPageView(id).notice, `${SPV}: ${id}`).toBeNull();
    }
    // This corpus predates the EAL's league games, so its tables have no counted final yet.
    expect(sd.buildStandingsPageView('eal').notice, `${SPV}: eal`).toEqual({
      heading: 'EAL league play starts Mon Aug 24.',
      body: 'These tables count league games only, so every record reads 0-0-0 until the first league result is published. The 4 non-league games played so far are on the schedule.',
    });
    expect(sd.buildStandingsPageView('metro').notice?.heading, `${SPV}: metro`).toBe('Metro league play starts Mon Sep 28.');
  });

  it('dates league play from config and counts the non-league games played so far', () => {
    expect(sd.buildNotice('scval', []), SPV).toEqual({
      heading: 'SCVAL league play starts Wed Sep 9.',
      body: 'These tables count league games only, so every record reads 0-0-0 until the first league result is published. The 47 non-league games played so far are on the schedule.',
    });
  });
});

describe('the ladder line (ladder-line.ts ladderLineAfter)', () => {
  const LL = 'src/site/features/standings/ladder-line.ts ladderLineAfter';
  const rows = (...places: Array<number | null>) =>
    places.map((place) => ({ ranked: place !== null, place: place ?? 0 }));
  it('is counted, not assumed: two teams level on the line both sit above it', () => {
    expect(view.ladderLineAfter(rows(1, 2, 3, 3, 5), 3), LL).toBe(4);
    expect(view.ladderLineAfter(rows(1, 1, 3, 4), 1), `${LL}: level on 1st`).toBe(2);
  });
  it('draws none before any result, when every row is above it, or with no line configured', () => {
    expect(view.ladderLineAfter(rows(null, null, null), 3), `${LL}: no results`).toBeNull();
    expect(view.ladderLineAfter(rows(1, 2, 3), 6), `${LL}: every row above`).toBeNull();
    expect(view.ladderLineAfter(rows(1, 2, 3), null), `${LL}: no line`).toBeNull();
  });
});

describe('Southern California tables (division/division-view.ts, DESIGN §24.5)', () => {
  const SV = 'src/site/features/standings/division/division-view.ts';

  it('a ‘site’ league says the order is this site’s points, never that its rules require it', () => {
    for (const id of ['sunset', 'city', 'north-county', 'metro']) {
      const league = data.getLeagueSummary(id)!;
      const page = sd.buildStandingsPageView(id);
      for (const v of page.views) {
        expect(v.rankRule, `${SV} rankRuleText ${id}`).toContain(`no ${league.shortName} rule orders the table`);
        expect(v.legendNotes.join(' '), `${SV} orderLegendText ${id}`).toContain('publishes no standings and no points rule');
      }
    }
    const uneven = view.unevenGpFootnote('city', { min: 2, max: 6, scheduled: 10 })!;
    expect(uneven, `${SV} unevenGpFootnote city`).toContain('The order is this site’s 3-1-0 points; no City rule orders the table.');
    expect(uneven).not.toMatch(/\bLEFT\b|\bMAX\b/);
    expect(uneven).not.toMatch(/rules require/);
  });

  it('the Sunset: no fixed schedule (no LEFT, MAX or "of N") and no postseason band', async () => {
    const sunset = sd.buildStandingsPageView('sunset').views[0];
    expect(sunset.fixedSchedule, `${SV} fixedSchedule`).toBe(false);
    expect(sunset.statusGroups, `${SV} no band groups`).toEqual([]);
    expect(sunset.noPostseason?.sourceLabel).toBe('CIF-SS Blue Book 2026-27');
    expect(sunset.noPostseason?.note).toMatch(/^The Sunset’s postseason is the Tournament of Champions, Oct 22–29, which it shares with the LA independents\./);
    expect(sunset.playoffsHref).toBe('/playoffs#sunset');
    expect(sunset.statusIntro).toBeNull();
    const uneven = view.unevenGpFootnote('sunset', { min: 2, max: 7, scheduled: null });
    expect(uneven, `${SV} unevenGpFootnote sunset`).toBe(
      'Teams have played between 2 and 7 games against other Sunset teams, and there is no fixed league schedule, so points favour teams that have played more. The order is this site’s 3-1-0 points; no Sunset rule orders the table.',
    );
    const html = await renderLeague('sunset');
    expect(html, 'src/site/features/standings/DivisionStandings.tsx Sunset: no Left/Max').not.toMatch(/>Left<\/th>|>Max<\/th>/);
    // No column legend (DESIGN §33): neither column exists, so nothing explains them.
    expect(textOf(html)).not.toMatch(/\bLEFT\b|\bMAX\b/);
    // No postseason: one line under the table, from config, with its source; whose order it is, once.
    expect(textOf(html)).toContain(sunset.noPostseason!.note);
    expect(html).toContain(`>${sunset.noPostseason!.sourceLabel}<`);
    expect(textOf(html)).toContain('The order is this site’s 3-1-0 points; no Sunset rule orders the table.');
    expect(textOf(html)).not.toMatch(/\d+\/null/);
  });

  it('a San Diego league: the band reads the Section line and the champion rung; Valley has no MaxPreps table', async () => {
    const page = sd.buildStandingsPageView('north-county');
    for (const v of page.views) {
      expect(v.statusIntro, `${SV} statusIntro ${v.division}`).toMatch(/^San Diego Section playoffs, Nov 2–14/);
      expect(v.statusHeading).toBe('San Diego Section playoffs: the league route, as things stand');
      expect(v.playoffsHref).toBe('/playoffs#north-county');
      expect(v.fixedSchedule).toBe(true);
      expect(v.ladderLineLabel).toBe('Champion line');
    }
    const valley = page.views.find((v) => v.division === 'valley')!;
    expect(valley.sourceUrl, `${SV} Valley has no MaxPreps table`).toBeNull();
    expect(valley.sourceSkipped).toBe('MaxPreps publishes no table for this division');
    expect(page.views.find((v) => v.division === 'palomar')!.sourceUrl).toMatch(/^https:\/\/www\.maxpreps\.com\//);
    // Every game between two members is a league game here ('membership'), and the Notes say so.
    expect(valley.scheduledPer).toBe(
      'League games are every game between two division members on MaxPreps’ schedules (North County publishes no schedule)',
    );
    const text = textOf(await renderLeague('north-county'));
    expect(text).toContain('MaxPreps publishes no table for this division, so there is nothing to compare these records with.');
    expect(text).not.toMatch(/at-large|automatic qualifier|lowest-seeded|eliminat/i);
    // With no MaxPreps table, no "MaxPreps’ table leaves out" line: the six Valley
    // slugs stay in maxprepsMissing for the count invariant, and the no-table sentence alone speaks.
    expect(valley.comparison.leftOut, `${SV} Valley leftOut`).toEqual([]);
    expect(text).not.toMatch(/MaxPreps’ table leaves out (Escondido|Mission Hills|Sage Creek|San Pasqual|Vista|Westview)\./);
    // Avocado has a MaxPreps table that leaves two out: those lines stay.
    expect(page.views.find((v) => v.division === 'avocado')!.comparison.leftOut).toEqual([
      'MaxPreps’ table leaves out Mt. Carmel.',
      'MaxPreps’ table leaves out Rancho Bernardo.',
    ]);
  });

  it('says a team is in a table "as MaxPreps lists it" only when MaxPreps’ table for that division lists it', async () => {
    // This corpus has no SoCal games, so every Sunset and Metro team is a no-results row.
    const metro = textOf(await renderLeague('metro'));
    const sunset = textOf(await renderLeague('sunset'));
    for (const name of ['Hilltop', 'Southwest', 'El Capitan', 'Granite Hills']) {
      expect(metro, `${name}`).not.toContain(`${name} is in the Metro South Bay table as MaxPreps lists it`);
      expect(metro).toContain(
        `${name} is a Metro South Bay team (the CIF-SDS 2026-27 League Alignment) but has no results in the source table — no record is invented for them.`,
      );
    }
    // MaxPreps' "Metro- South Bay" table is the Metro Mesa one, so Metro Mesa is named by the alignment too.
    expect(metro).not.toMatch(/as MaxPreps lists it/);
    expect(sunset).not.toContain('Newport Harbor is in the Sunset table as MaxPreps lists it');
    expect(sunset).toContain(
      'Newport Harbor is a Sunset team (MaxPreps’ 2024-25 and 2025-26 Sunset tables) but has no results in the source table — no record is invented for them.',
    );
    // Great Oak is one of the five rows of MaxPreps' 2026-27 Sunset table, so that wording is true for it.
    expect(sunset).toContain('Great Oak is in the Sunset table as MaxPreps lists it but has no results in the source table');
  });

  it('a San Diego caption says "league standings", never "Division" (the Section’s playoff tiers)', async () => {
    const html = await renderLeague('north-county');
    expect(html).toContain('Palomar league standings');
    expect(html).not.toMatch(/(Avocado|Palomar|Valley) Division league standings/);
    expect(await renderLeague('bval')).toContain('Mt. Hamilton Division league standings');
  });

  it('a league page’s chips are its own region’s leagues plus All', async () => {
    const html = await renderLeague('city');
    const nav = html.match(/<nav aria-label="Leagues"[\s\S]*?<\/nav>/)![0];
    const hrefs = [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual([
      '/standings', '/standings/sunset', '/standings/independents', '/standings/city', '/standings/north-county', '/standings/metro',
    ]);
    const scval = (await renderLeague('scval')).match(/<nav aria-label="Leagues"[\s\S]*?<\/nav>/)![0];
    expect(scval).not.toContain('/standings/city');
  });
});
