/**
 * The basketball build (SCVAL_SPORT=basketball; docs/sports/basketball.md): its sport, its leagues and registry, its
 * CCS block and its official schedules, read through the same modules a basketball build loads. Like
 * tests/catalog/leagues/soccer.test.ts, this file sets the switch before importing anything that reads it; vitest runs
 * each test file in its own module graph, so field hockey's tests never see it. Nothing here reads a file a refresh
 * writes: what the committed data must hold is tests/refresh/live-data.test.ts's, and the pages the build has are
 * tests/store/clubs/sport-pages.test.ts's.
 */
import { readFileSync } from 'node:fs';

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { importWords, type Words } from '../../support/words';

type Modules = {
  current: typeof import('../../../src/catalog/sports/current');
  features: typeof import('../../../src/catalog/sports/features');
  season: typeof import('../../../src/catalog/sports/current-season');
  format: Words;
  leagues: typeof import('../../../src/catalog/leagues/leagues');
  teams: typeof import('../../../src/catalog/teams/teams');
  sections: typeof import('../../../src/catalog/leagues/config/sections');
  official: typeof import('../../../src/ingest/official/official-schema');
  validate: typeof import('../../../src/ingest/official/validate');
  fixtures: typeof import('../../../src/ingest/official/transcribe/scval-basketball');
  order: typeof import('../../../src/domain/standings/order');
  classify: typeof import('../../../src/domain/games/classify');
};

let m: Modules;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'basketball');
  vi.resetModules();
  m = {
    current: await import('../../../src/catalog/sports/current'),
    features: await import('../../../src/catalog/sports/features'),
    season: await import('../../../src/catalog/sports/current-season'),
    format: await importWords(),
    leagues: await import('../../../src/catalog/leagues/leagues'),
    teams: await import('../../../src/catalog/teams/teams'),
    sections: await import('../../../src/catalog/leagues/config/sections'),
    official: await import('../../../src/ingest/official/official-schema'),
    validate: await import('../../../src/ingest/official/validate'),
    fixtures: await import('../../../src/ingest/official/transcribe/scval-basketball'),
    order: await import('../../../src/domain/standings/order'),
    classify: await import('../../../src/domain/games/classify'),
  };
});

describe('the basketball sport switch', () => {
  it('is boys varsity basketball, winter 2026-27, with its data under data/basketball/', () => {
    const { SPORT, MAXPREPS_SPORT_SEASON, SPORT_AUDIENCE, DATA_DIR, IS_FIELD_HOCKEY, IS_BASKETBALL } = m.current;
    expect(SPORT.id).toBe('basketball');
    expect(MAXPREPS_SPORT_SEASON?.sportSeasonId).toBe('a5dadf08-21fb-4889-bd84-1d0c6816e29a');
    expect(MAXPREPS_SPORT_SEASON?.jvSportSeasonId).toBe('d0f0932b-e598-4b10-ba5a-f790f3fff4c3');
    expect(MAXPREPS_SPORT_SEASON?.genderSport).toBe('boys,basketball');
    expect(SPORT_AUDIENCE).toBe('boys varsity basketball');
    expect(DATA_DIR).toBe('data/basketball');
    expect([IS_FIELD_HOCKEY, IS_BASKETBALL, m.features.HAS_RECRUITING]).toEqual([false, true, true]);
  });

  it('scores points, never ends level, and prints a record as W-L', () => {
    const { SPORT } = m.current;
    expect(SPORT.scoring).toMatchObject({ allowsTies: false, unit: 'point', forAbbr: 'PF', againstAbbr: 'PA', diffAbbr: 'PD' });
    // src/catalog/sports/deciders reads the inlined SCVAL_SPORT, not the sport definition: the two must agree.
    expect(m.format.SPORT_HAS_NO_TIES).toBe(!SPORT.scoring.allowsTies);
    expect(m.format.recordString({ w: 4, l: 1, t: 0 })).toBe('4-1');
    expect(m.format.recordWords({ w: 4, l: 1, t: 0 })).toBe('4 wins, 1 loss');
    // A tie a source records anyway is never hidden.
    expect(m.format.recordString({ w: 4, l: 1, t: 1 })).toBe('4-1-1');
  });

  it('derives the season words and source links from the basketball definition', () => {
    expect(m.season.SEASON_DISPLAY).toBe('Winter 2026-27');
    expect(m.season.BOOTSTRAP_URL).toBe('https://www.maxpreps.com/ca/basketball/');
    expect(m.season.HUB_SPORT_SEASON_ID).toBe(m.current.MAXPREPS_SPORT_SEASON?.sportSeasonId);
    expect(m.season.CCS_BRACKET_URL).toBeNull();
    // cifccs.org's sport pages were never read (405 to scripts): the section link is the calendar page.
    expect(m.season.SOURCE_LINKS.ccs).toBe('https://cifccs.org/calendar/Basketball');
    expect(m.season.SOURCE_LINKS.ccsCalendar).toBe('https://cifccs.org/calendar/Basketball?print=ical');
    expect(m.season.maxprepsJvTeamUrl('https://www.maxpreps.com/ca/palo-alto/gunn-titans/basketball/')).toBe(
      'https://www.maxpreps.com/ca/palo-alto/gunn-titans/basketball/jv/',
    );
  });
});

describe('SCVAL boys basketball', () => {
  it('covers every CCS league (SCVAL, BVAL, the WCAL, the WBAL, the PAL, the SCCAL, the PCAL and the PSAL), the AAA and the CCS independents, in two sections and one region', () => {
    expect(m.leagues.LEAGUE_IDS).toEqual(['scval', 'bval', 'wcal', 'wbal', 'pal', 'sccal', 'pcal', 'psal', 'aaa', 'independents']);
    expect(m.sections.SECTIONS.map((s) => s.id)).toEqual(['ccs', 'sfs']);
    expect(m.sections.REGIONS.map((r) => r.id)).toEqual(['norcal']);
  });

  it('aligns the 15 schools of the two official schedules', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('de-anza')).toEqual(['gunn', 'homestead', 'los-gatos', 'lynbrook', 'milpitas', 'mountain-view', 'palo-alto']);
    expect(slugs('el-camino')).toEqual([
      'cupertino', 'fremont', 'los-altos', 'macdonald', 'monta-vista', 'santa-clara', 'saratoga', 'wilcox',
    ]);
    expect(m.teams.teamsInLeague('scval')).toHaveLength(15);
    for (const team of m.teams.TEAMS) expect(team.external.maxprepsTeamUrl).toMatch(/\/basketball\/$/);
  });

  it('aligns BVAL’s 26 schools as its four boys division schedules do', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('mt-hamilton')).toEqual(['christopher', 'evergreen-valley', 'leigh', 'pioneer', 'santa-teresa', 'westmont', 'willow-glen']);
    expect(slugs('santa-teresa')).toEqual(['branham', 'independence', 'leland', 'live-oak', 'silver-creek', 'sobrato']);
    expect(slugs('almaden-valley')).toEqual(['gilroy', 'lincoln', 'oak-grove', 'overfelt', 'piedmont-hills', 'prospect']);
    expect(slugs('west-valley')).toEqual(['andrew-hill', 'del-mar', 'gunderson', 'james-lick', 'mt-pleasant', 'san-jose', 'yerba-buena']);
    expect(m.teams.teamsInLeague('bval')).toHaveLength(26);
  });

  it('aligns the WCAL’s eight schools as its composite schedule does, its champion the league’s #1 CCS seed', () => {
    expect(m.teams.teamsInDivision('wcal').map((t) => t.slug)).toEqual([
      'mitty', 'riordan', 'bellarmine', 'serra', 'sacred-heart-cathedral', 'saint-francis', 'st-ignatius', 'valley-christian',
    ]);
    const { rules, postseason, divisions } = m.leagues.getLeague('wcal');
    expect([rules.orderBy, rules.classification, rules.leagueOvertime]).toEqual(['win-pct', 'membership', 'until-decided']);
    expect(divisions.map((d) => [d.expectedTeams, d.gamesPerTeam, d.leaguePlay])).toEqual([
      [8, 14, { first: '2027-01-05', last: '2027-02-16' }],
    ]);
    expect(postseason.kind === 'ccs-ladder' && postseason.autoBerths).toBe(1);
  });

  it('aligns the WBAL’s eight schools as its standings do, with two automatic berths (By-Laws §108.2)', () => {
    expect(m.teams.teamsInDivision('wbal').map((t) => t.slug)).toEqual([
      'crystal-springs', 'eastside', 'harker', 'kings-academy', 'menlo', 'pinewood', 'priory', 'sacred-heart-prep',
    ]);
    const { rules, postseason, divisions } = m.leagues.getLeague('wbal');
    expect([rules.orderBy, rules.classification, rules.leagueOvertime]).toEqual(['win-pct', 'membership', 'until-decided']);
    // Ten games a team, not a double round robin.
    expect(divisions.map((d) => [d.expectedTeams, d.gamesPerTeam, d.meetings, d.leaguePlay])).toEqual([
      [8, 10, null, { first: '2027-01-12', last: '2027-02-16' }],
    ]);
    expect(postseason.kind === 'ccs-ladder' && postseason.autoBerths).toBe(2);
  });

  it('aligns the PAL’s 16 schools as its Bay and Ocean schedules do, with four automatic berths (Bylaws §10.3)', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('bay')).toEqual([
      'aragon', 'burlingame', 'carlmont', 'half-moon-bay', 'hillsdale', 'menlo-atherton', 'sequoia', 'woodside',
    ]);
    expect(slugs('ocean')).toEqual([
      'capuchino', 'el-camino-ssf', 'jefferson', 'mills', 'san-mateo', 'south-san-francisco', 'terra-nova', 'westmoor',
    ]);
    const pal = m.leagues.getLeague('pal');
    expect(pal.rules.tiebreaks.default).toEqual(['head-to-head', 'record-vs-placed', 'coin-flip']);
    expect(pal.divisions.map((d) => [d.id, d.expectedTeams, d.gamesPerTeam])).toEqual([['bay', 8, 14], ['ocean', 8, 14]]);
    // MaxPreps lists Woodside in its Ocean table.
    expect(pal.divisions.map((d) => [d.maxprepsTeamCount, d.maxprepsMissing])).toEqual([[7, ['woodside']], [9, []]]);
    if (pal.postseason.kind !== 'ccs-ladder') throw new Error('PAL: not a CCS ladder');
    expect(pal.postseason.autoBerths).toBe(4);
  });

  it('aligns the SCCAL’s six schools, its champion the #1 seed and its tournament deciding the #2', () => {
    expect(m.teams.teamsInDivision('sccal').map((t) => t.slug).sort()).toEqual([
      'aptos', 'harbor', 'san-lorenzo-valley', 'santa-cruz', 'scotts-valley', 'soquel',
    ]);
    const sccal = m.leagues.getLeague('sccal');
    expect(sccal.divisions.map((d) => [d.expectedTeams, d.gamesPerTeam, d.leaguePlay])).toEqual([
      [6, 10, { first: '2027-01-08', last: '2027-02-05' }],
    ]);
    if (sccal.postseason.kind !== 'ccs-ladder') throw new Error('SCCAL: not a CCS ladder');
    expect(sccal.postseason.autoBerths).toBe(2);
    expect(sccal.postseason.ladder.map((r) => [r.places, r.status])).toEqual([[[1, 1], 'aq'], [[2, 99], 'play-in']]);
    // The SCCAL tournament (week of Feb 8) is the league's postseason, not non-league play.
    expect(sccal.rules.postseasonFrom).toBe('2027-02-08');
    const [aptos, harbor] = ['aptos', 'harbor'].map((slug) => m.teams.getTeamBySlug(slug)!);
    const side = (t: typeof aptos) => ({ teamId: t.id, slug: t.slug, name: t.name });
    const tournamentGame = { home: side(aptos), away: side(harbor), dateKey: '2027-02-10', contestId: 'sccal-tournament-test',
      contestTypes: { home: 1, away: 1 } } as unknown as Parameters<typeof m.classify.postseasonTag>[0];
    expect(m.classify.postseasonTag(tournamentGame)).toMatchObject({ kind: 'league-postseason', leagueId: 'sccal' });
  });

  it('aligns the PCAL’s 31 schools as its four boys division schedules do, with eight CCS berths', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('gabilan')).toEqual(['carmel', 'hollister', 'monterey', 'oakwood', 'pacific-grove', 'palma', 'salinas']);
    expect(slugs('mission')).toEqual([
      'alisal', 'marina-mariners', 'monte-vista-christian', 'north-salinas', 'rancho-san-juan', 'soledad', 'st-francis-watsonville', 'watsonville',
    ]);
    expect(slugs('cypress')).toEqual([
      'everett-alvarez', 'gonzales', 'greenfield', 'king-city', 'north-monterey-county', 'pajaro-valley', 'seaside', 'stevenson',
    ]);
    expect(slugs('santa-lucia')).toEqual([
      'anzar', 'ceiba', 'chartwell', 'kirby', 'monterey-bay-academy', 'pacific-collegiate', 'trinity-christian', 'york',
    ]);
    const pcal = m.leagues.getLeague('pcal');
    expect(pcal.rules.orderBy).toBe('win-pct');
    expect(pcal.rules.leagueOvertime).toBe('until-decided');
    expect(pcal.divisions.map((d) => [d.id, d.expectedTeams, d.gamesPerTeam, d.leaguePlay])).toEqual([
      ['gabilan', 7, 12, { first: '2027-01-04', last: '2027-02-11' }],
      ['mission', 8, 14, { first: '2027-01-05', last: '2027-02-12' }],
      ['cypress', 8, 14, { first: '2027-01-05', last: '2027-02-12' }],
      ['santa-lucia', 8, 14, { first: '2027-01-04', last: '2027-02-11' }],
    ]);
    if (pcal.postseason.kind !== 'ccs-ladder') throw new Error('PCAL: not a CCS ladder');
    expect(pcal.postseason.autoBerths).toBe(8);
    expect(pcal.postseason.ladder.filter((r) => r.status === 'aq').map((r) => [r.divisions, r.places])).toEqual([
      [['gabilan'], [1, 4]], [['mission'], [1, 2]], [['cypress', 'santa-lucia'], [1, 1]],
    ]);
  });

  it('aligns the PSAL’s 23 schools as its four boys division schedules do, each champion marked', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('psal-bay')).toEqual(['basis-silicon-valley', 'design-tech', 'oceana', 'summit-shasta', 'thomas-more', 'university-prep']);
    expect(slugs('psal-coast')).toEqual([
      'cristo-rey-san-jose', 'kehillah', 'kipp-san-jose', 'mountain-view-academy', 'north-valley-baptist', 'nueva',
    ]);
    expect(slugs('psal-north')).toEqual(['kipp-esperanza', 'pacific-bay-christian', 'pescadero', 'sf-christian', 'summit-prep']);
    expect(slugs('psal-south')).toEqual([
      'cindy-avitia', 'east-palo-alto-academy', 'kipp-navigate', 'mid-peninsula', 'stratford', 'summit-tahoma',
    ]);
    const psal = m.leagues.getLeague('psal');
    expect(psal.divisions.map((d) => [d.id, d.expectedTeams, d.gamesPerTeam, d.leaguePlay])).toEqual([
      ['psal-bay', 6, 10, { first: '2027-01-14', last: '2027-02-16' }],
      ['psal-coast', 6, 10, { first: '2027-01-05', last: '2027-02-11' }],
      ['psal-north', 5, 8, { first: '2027-01-05', last: '2027-02-11' }],
      ['psal-south', 6, 10, { first: '2027-01-05', last: '2027-02-11' }],
    ]);
    if (psal.postseason.kind !== 'ccs-ladder') throw new Error('PSAL: not a CCS ladder');
    expect(psal.postseason.autoBerths).toBe(4);
    // The Bay plays its last league games on Tue Feb 16, so the league's postseason opens the day after.
    expect(psal.rules.postseasonFrom).toBe('2027-02-17');
  });

  it('gives each school the soccer registry also holds its soccer seed, on its MaxPreps basketball page', () => {
    // The paths are each team's teamCanonicalUrl on its league's MaxPreps boys basketball standings (2026-11-21).
    const path = (slug: string) => m.teams.getTeamBySlug(slug)?.external.maxprepsTeamUrl?.replace('https://www.maxpreps.com', '');
    expect(['sacred-heart-cathedral', 'st-ignatius', 'kings-academy', 'menlo', 'priory', 'menlo-atherton', 'el-camino-ssf'].map(path)).toEqual([
      '/ca/san-francisco/sacred-heart-cathedral-preparatory-fighting-irish/basketball/',
      '/ca/san-francisco/st-ignatius-college-preparatory-wildcats/basketball/',
      '/ca/sunnyvale/kings-academy-knights/basketball/',
      '/ca/atherton/menlo-school-knights/basketball/',
      '/ca/portola-valley/priory-panthers/basketball/',
      '/ca/atherton/menlo-atherton-m-a-bears/basketball/',
      '/ca/south-san-francisco/el-camino-colts/basketball/',
    ]);
  });

  it('orders BVAL’s tables on wins, with its automatic-berth tiebreak, and gives it six berths (By-Laws §9, §10)', () => {
    const { rules, postseason } = m.leagues.getLeague('bval');
    expect(rules.orderBy).toBe('win-pct');
    expect(rules.tiebreaks.default).toEqual(['head-to-head', 'record-vs-placed', 'h2h-goal-diff', 'coin-flip']);
    expect(rules.classification).toBe('official-fixtures');
    expect(postseason.kind === 'ccs-ladder' && postseason.autoBerths).toBe(6);
  });

  it('orders its tables on the league record, with the by-laws tiebreak chain (Article VI §1, §1.1)', () => {
    const { rules } = m.leagues.getLeague('scval');
    expect(rules.orderBy).toBe('win-pct');
    expect(rules.points).toEqual({ win: 1, tie: 0, loss: 0 });
    expect(rules.tiebreaks.default).toEqual(['head-to-head', 'record-vs-placed', 'coaches-vote']);
    expect(rules.leagueOvertime).toBe('until-decided');
    expect(m.order.orderHead(rules)).toBe('PCT');
    expect(m.order.orderValue(rules, { pts: 3, winPct: 0.75, gp: 4 })).toBe('.750');
    // 3-0 is ahead of 3-1 on the league record, where points (wins) alone would call them level.
    expect(m.order.compareInOrder(rules, { pts: 3, winPct: 1, gp: 3 }, { pts: 3, winPct: 0.75, gp: 4 })).toBeLessThan(0);
  });

  it('gives De Anza three automatic CCS berths and El Camino one (By-Laws Article VI §2.1)', () => {
    const scval = m.leagues.getLeague('scval');
    expect(scval.postseason.kind).toBe('ccs-ladder');
    if (scval.postseason.kind !== 'ccs-ladder') return;
    expect(scval.postseason.autoBerths).toBe(4);
    const aq = scval.postseason.ladder.filter((r) => r.status === 'aq');
    expect(aq.map((r) => [r.divisions, r.places])).toEqual([[['de-anza'], [1, 3]], [['el-camino'], [1, 1]]]);
  });

  it('dates the CCS rounds from the CCS calendar: a first round before the quarterfinals, the Open final a day early', () => {
    const { requireCcs, ccsFirstDay, ccsLastDay, ccsRoundDays } = m.sections;
    expect(requireCcs().autoQualifiers).toEqual({
      scval: 4, bval: 6, wcal: 1, wbal: 2, pal: 4, sccal: 2, pcal: 8, psal: 4, atLarge: null, total: null,
    });
    expect(requireCcs().keyDates).toMatchObject({
      entriesDue: '2027-02-17T10:00:00',
      seedingMeeting: '2027-02-17T12:00:00',
      firstRound: '2027-02-19',
      quarterfinals: '2027-02-23',
      semifinals: '2027-02-25',
      finals: '2027-02-26',
      finalsLast: '2027-02-27',
      evaluationMeeting: '2027-03-11T16:00:00',
    });
    expect(ccsFirstDay(requireCcs().keyDates)).toBe('2027-02-19');
    expect(ccsLastDay(requireCcs().keyDates)).toBe('2027-02-27');
    // /playoffs draws the state finals too (Mar 12-13), so the refreshes go on past them.
    expect(m.leagues.getSection('ccs').seasonWindow.end > '2027-03-13').toBe(true);
    expect(ccsRoundDays(requireCcs().keyDates, 'finals', (d) => d)).toBe('2027-02-26 to 2027-02-27');
    expect(requireCcs().highSeedHostsThrough).toBe('semifinals');
    expect(requireCcs().tournament).toBeNull();
  });
});

describe('the SCVAL boys basketball official schedules', () => {
  it('builds the committed bundle from the two schedule texts, byte for byte', () => {
    const built = m.official.serializeBundle(m.fixtures.buildBundle());
    expect(readFileSync('data/basketball/official/scval-2026.json', 'utf8')).toBe(built);
  });

  it('is a double round robin per division, each fixture with its JV game', () => {
    const bundle = m.official.readOfficialBundle('scval');
    const rows = m.official.bundleToFixtures(bundle);
    for (const division of m.leagues.getLeague('scval').divisions) {
      const fixtures = rows.filter((f) => f.division === division.id);
      const n = division.expectedTeams;
      expect(fixtures).toHaveLength(n * (n - 1));
      m.validate.assertDoubleRoundRobin(fixtures, division.id);
      expect(fixtures.every((f) => f.jv !== undefined)).toBe(true);
    }
  });

  it('leaves a fixture without a JV game only for a school its league marks "(NO JV)", never as a parse gap', () => {
    const leagues = [...new Set(m.leagues.ALL_DIVISIONS.filter((d) => d.official.mode === 'bundled').map((d) => d.leagueId))];
    const fixtures = leagues.flatMap((id) => m.official.loadBundledFixtures(id));
    // A "(NO JV)" school has no JV game in any of its fixtures; a school with one has one in every fixture but those.
    const withJv = new Set(fixtures.filter((f) => f.jv).flatMap((f) => [f.homeSlug, f.awaySlug]));
    for (const f of fixtures.filter((x) => !x.jv)) expect(withJv.has(f.homeSlug) && withJv.has(f.awaySlug), f.id).toBe(false);
  });

  it('reads the starting times the schedules give: night games, quad days and the Monday JV round', () => {
    const { fixtures } = m.official.readOfficialBundle('scval');
    const of = (id: string) => fixtures.find((f) => f.id === id)!;
    // A Wednesday night: JV 5:30, varsity 7:00.
    expect(of('de-anza:2027-01-06:homestead@los-gatos')).toMatchObject({ time: '19:00', jv: { date: '2027-01-06', time: '17:30' } });
    // A quad day marked B: boys JV at 3:00, boys varsity at 7:45.
    expect(of('de-anza:2027-01-02:gunn@lynbrook')).toMatchObject({ time: '19:45', jv: { date: '2027-01-02', time: '15:00' } });
    // A quad day marked G: girls JV at 3:00, so the boys JV at 4:30.
    expect(of('el-camino:2027-01-08:los-altos@wilcox')).toMatchObject({ time: '19:45', jv: { date: '2027-01-08', time: '16:30' } });
    // The last round: varsity Tue Feb 16 at 7:00, its JV round Mon Feb 15 at 7:00.
    expect(of('el-camino:2027-02-16:cupertino@los-altos')).toMatchObject({ time: '19:00', jv: { date: '2027-02-15', time: '19:00' } });
  });

  it('reads the column both documents head "FRIDAY, FEBRUARY 7" as Friday, February 5 (the 7th is a Sunday)', () => {
    const { fixtures } = m.official.readOfficialBundle('scval');
    expect(m.fixtures.DATE_CORRECTIONS).toEqual({ 'FRIDAY, FEBRUARY 7': '2027-02-05' });
    expect(new Date('2027-02-07T12:00:00Z').getUTCDay()).toBe(0);
    expect(fixtures.filter((f) => f.date === '2027-02-07')).toHaveLength(0);
    expect(fixtures.filter((f) => f.date === '2027-02-05')).toHaveLength(7);
  });

  it('refuses a column head whose weekday is not its date', () => {
    expect(() => m.fixtures.parseGrid('  SUNDAY, JANUARY 2\nGUNN @ LYNBROOK\n')).toThrow(/2027-01-02 is a SATURDAY/);
  });
});
