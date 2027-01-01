/**
 * The soccer build (SCVAL_SPORT=soccer; docs/sports/soccer.md): its sport, its leagues and registry, its CCS block and
 * its official schedule, read through the same modules a soccer build loads. This file sets the switch before
 * importing anything that reads it, and vitest runs each test file in its own module graph, so field hockey's tests
 * never see it. Nothing here reads a file a refresh writes: what the committed data must hold is
 * tests/refresh/live-data.test.ts's, and the pages the build has are tests/store/clubs/sport-pages.test.ts's.
 */
import { readFileSync } from 'node:fs';

import { beforeAll, describe, expect, it, vi } from 'vitest';

type Modules = {
  current: typeof import('../../../src/catalog/sports/current');
  features: typeof import('../../../src/catalog/sports/features');
  season: typeof import('../../../src/catalog/sports/current-season');
  leagues: typeof import('../../../src/catalog/leagues/leagues');
  teams: typeof import('../../../src/catalog/teams/teams');
  names: typeof import('../../../src/catalog/teams/resolve-team');
  sections: typeof import('../../../src/catalog/leagues/config/sections');
  official: typeof import('../../../src/ingest/official/official-schema');
};

let m: Modules;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'soccer');
  vi.resetModules();
  m = {
    current: await import('../../../src/catalog/sports/current'),
    features: await import('../../../src/catalog/sports/features'),
    season: await import('../../../src/catalog/sports/current-season'),
    leagues: await import('../../../src/catalog/leagues/leagues'),
    teams: await import('../../../src/catalog/teams/teams'),
    names: await import('../../../src/catalog/teams/resolve-team'),
    sections: await import('../../../src/catalog/leagues/config/sections'),
    official: await import('../../../src/ingest/official/official-schema'),
  };
});

describe('the soccer sport switch', () => {
  it('is girls varsity soccer, winter 2026-27, with its data under data/soccer/', () => {
    const { SPORT, SPORT_SEASON, MAXPREPS_SPORT_SEASON, SPORT_AUDIENCE, DATA_DIR, IS_FIELD_HOCKEY } = m.current;
    expect(SPORT.id).toBe('soccer');
    expect(MAXPREPS_SPORT_SEASON?.sportSeasonId).toBe('893e6888-5e0c-48eb-b952-16ac29e0ae0a');
    expect(SPORT_SEASON.label).toBe(
      `Girls ${SPORT_SEASON.level} ${SPORT.maxpreps.sportName} ${SPORT_SEASON.term} ${SPORT_SEASON.year}`,
    );
    expect(MAXPREPS_SPORT_SEASON?.genderSport).toBe('girls,soccer');
    expect(SPORT_AUDIENCE).toBe('girls varsity soccer');
    expect(DATA_DIR).toBe('data/soccer');
    expect([IS_FIELD_HOCKEY, m.features.HAS_RECRUITING]).toEqual([false, true]);
  });

  it('derives the season words and source links from the soccer definition', () => {
    expect(m.season.SEASON_DISPLAY).toBe('Winter 2026-27');
    expect(m.season.SEASON_YEARS_DISPLAY).toBe('2026-27');
    expect(m.season.BOOTSTRAP_URL).toBe('https://www.maxpreps.com/ca/soccer/girls/');
    expect(m.season.HUB_SPORT_SEASON_ID).toBe('cf0a49ca-ee08-43c3-b26d-050cdcbd1b8e');
    expect(m.season.CCS_BRACKET_URL).toBeNull();
    expect(m.season.SOURCE_LINKS.ccs).toBe('https://cifccs.org/sports/soccer/index');
    expect(m.season.SOURCE_LINKS.ccsCalendar).toBe('https://cifccs.org/calendar/Soccer?print=ical');
  });
});

describe('SCVAL girls soccer', () => {
  it('covers every CCS league (SCVAL, BVAL, the WCAL, the WBAL, the PAL, the SCCAL, the PCAL and the PSAL), the AAA and the CCS independents, in two sections and one region', () => {
    expect(m.leagues.LEAGUE_IDS).toEqual(['scval', 'bval', 'wcal', 'wbal', 'pal', 'sccal', 'pcal', 'psal', 'aaa', 'independents']);
    expect(m.sections.SECTIONS.map((s) => s.id)).toEqual(['ccs', 'sfs']);
    expect(m.sections.REGIONS.map((r) => r.id)).toEqual(['norcal']);
  });

  it('aligns the 15 schools of the two official schedules', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('de-anza')).toEqual(['gunn', 'homestead', 'los-altos', 'los-gatos', 'mountain-view', 'palo-alto', 'santa-clara']);
    expect(slugs('el-camino')).toEqual([
      'cupertino', 'fremont', 'lynbrook', 'macdonald', 'milpitas', 'monta-vista', 'saratoga', 'wilcox',
    ]);
    expect(m.teams.teamsInLeague('scval')).toHaveLength(15);
  });

  it('aligns BVAL’s 26 schools as its three girls division schedules do', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('mt-hamilton')).toEqual(['branham', 'gilroy', 'leigh', 'leland', 'piedmont-hills', 'pioneer', 'westmont', 'willow-glen']);
    expect(slugs('santa-teresa')).toEqual(['christopher', 'evergreen-valley', 'lincoln', 'live-oak', 'oak-grove', 'santa-teresa', 'silver-creek', 'sobrato']);
    expect(slugs('west-valley')).toEqual([
      'andrew-hill', 'del-mar', 'gunderson', 'independence', 'james-lick', 'mt-pleasant', 'overfelt', 'prospect', 'san-jose', 'yerba-buena',
    ]);
    const { rules, postseason } = m.leagues.getLeague('bval');
    expect(rules.points).toEqual({ win: 3, tie: 1, loss: 0 });
    expect(rules.leagueOvertime).toBe('none');
    expect(postseason.kind === 'ccs-ladder' && postseason.autoBerths).toBe(6);
  });

  it('aligns the WCAL’s six schools as its composite schedule does, with two automatic berths', () => {
    expect(m.teams.teamsInDivision('wcal').map((t) => t.slug).sort()).toEqual([
      'mitty', 'riordan', 'sacred-heart-cathedral', 'saint-francis', 'st-ignatius', 'valley-christian',
    ]);
    const { rules, postseason, divisions } = m.leagues.getLeague('wcal');
    expect(rules.points).toEqual({ win: 3, tie: 1, loss: 0 });
    expect(rules.leagueOvertime).toBe('none');
    expect(rules.classification).toBe('membership');
    expect(divisions.map((d) => [d.expectedTeams, d.gamesPerTeam, d.leaguePlay])).toEqual([
      [6, 10, { first: '2027-01-06', last: '2027-02-17' }],
    ]);
    expect(postseason.kind === 'ccs-ladder' && postseason.autoBerths).toBe(2);
  });

  it('aligns the WBAL’s 13 schools as its two division tables do, with a playoff for the fourth berth', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('foothill')).toEqual([
      'castilleja', 'crystal-springs', 'kings-academy', 'menlo', 'notre-dame-belmont', 'presentation', 'sacred-heart-prep',
    ]);
    expect(slugs('skyline')).toEqual(['eastside', 'harker', 'mercy-burlingame', 'notre-dame-san-jose', 'pinewood', 'priory']);
    const wbal = m.leagues.getLeague('wbal');
    expect(wbal.rules.points).toEqual({ win: 3, tie: 1, loss: 0 });
    expect(wbal.rules.leagueOvertime).toBe('none');
    expect(wbal.divisions.map((d) => [d.id, d.gamesPerTeam])).toEqual([['foothill', 12], ['skyline', 10]]);
    expect(wbal.postseason.kind).toBe('ccs-ladder');
    if (wbal.postseason.kind !== 'ccs-ladder') return;
    expect(wbal.postseason.autoBerths).toBe(4);
    expect(wbal.postseason.ladder.filter((r) => r.status !== 'no-aq-route').map((r) => [r.divisions, r.places, r.status])).toEqual([
      [['foothill'], [1, 3], 'aq'], [['foothill'], [4, 4], 'play-in'], [['skyline'], [1, 1], 'play-in'],
    ]);
  });

  it('aligns the PAL’s 16 schools as its Bay and Ocean schedules do, with four automatic berths (Bylaws §8.1)', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('bay')).toEqual(['aragon', 'burlingame', 'carlmont', 'hillsdale', 'menlo-atherton', 'sequoia', 'woodside']);
    expect(slugs('ocean')).toEqual([
      'capuchino', 'el-camino-ssf', 'half-moon-bay', 'jefferson', 'mills', 'san-mateo', 'south-san-francisco', 'terra-nova', 'westmoor',
    ]);
    const pal = m.leagues.getLeague('pal');
    expect(pal.rules.points).toEqual({ win: 3, tie: 1, loss: 0 });
    expect(pal.rules.leagueOvertime).toBe('none');
    expect(pal.rules.classification).toBe('membership');
    expect(pal.rules.tiebreaks.default).toEqual(['head-to-head', 'record-vs-placed', 'ccs-points']);
    expect(pal.divisions.map((d) => [d.id, d.expectedTeams, d.gamesPerTeam, d.leaguePlay])).toEqual([
      ['bay', 7, 12, { first: '2026-12-08', last: '2027-02-11' }],
      ['ocean', 9, 16, { first: '2026-12-01', last: '2027-02-11' }],
    ]);
    if (pal.postseason.kind !== 'ccs-ladder') throw new Error('PAL: not a CCS ladder');
    expect(pal.postseason.autoBerths).toBe(4);
    expect(pal.postseason.ladder.filter((r) => r.status === 'aq').map((r) => [r.divisions, r.places])).toEqual([
      [['bay'], [1, 3]], [['ocean'], [1, 1]],
    ]);
  });

  it('aligns the SCCAL’s six schools as its schedule does, with its champion the league’s #1 CCS seed', () => {
    expect(m.teams.teamsInDivision('sccal').map((t) => t.slug).sort()).toEqual([
      'aptos', 'harbor', 'san-lorenzo-valley', 'santa-cruz', 'scotts-valley', 'soquel',
    ]);
    const sccal = m.leagues.getLeague('sccal');
    expect(sccal.rules.points).toEqual({ win: 3, tie: 1, loss: 0 });
    expect(sccal.rules.leagueOvertime).toBe('none');
    expect(sccal.divisions.map((d) => [d.expectedTeams, d.gamesPerTeam, d.leaguePlay])).toEqual([
      [6, 10, { first: '2027-01-12', last: '2027-02-11' }],
    ]);
    expect(sccal.postseason.kind === 'ccs-ladder' && sccal.postseason.autoBerths).toBe(1);
  });

  it('aligns the PCAL’s 27 schools as its four girls division schedules do, with seven CCS berths and a play-in', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('gabilan')).toEqual([
      'everett-alvarez', 'hollister', 'monterey', 'pacific-collegiate', 'rancho-san-juan', 'salinas', 'watsonville',
    ]);
    expect(slugs('mission')).toEqual(['alisal', 'carmel', 'gonzales', 'monte-vista-christian', 'pajaro-valley', 'soledad', 'stevenson']);
    expect(slugs('cypress')).toEqual(['greenfield', 'king-city', 'north-monterey-county', 'north-salinas', 'palma', 'seaside']);
    expect(slugs('santa-lucia')).toEqual([
      'anzar', 'marina-mariners', 'monterey-bay-academy', 'pacific-grove', 'santa-catalina', 'st-francis-watsonville', 'york',
    ]);
    const pcal = m.leagues.getLeague('pcal');
    expect(pcal.rules.points).toEqual({ win: 3, tie: 1, loss: 0 });
    expect(pcal.rules.leagueOvertime).toBe('none');
    // League games are the fixtures of the PCAL's four schedules (data/soccer/official/pcal-2026.json, since
    // 2026-12-13).
    expect(pcal.rules.classification).toBe('official-fixtures');
    expect(pcal.divisions.map((d) => d.official.mode)).toEqual(['bundled', 'bundled', 'bundled', 'bundled']);
    expect(pcal.rules.postseasonFrom).toBe('2027-02-16');
    expect(pcal.divisions.map((d) => [d.id, d.expectedTeams, d.gamesPerTeam, d.leaguePlay])).toEqual([
      ['gabilan', 7, 12, { first: '2027-01-05', last: '2027-02-12' }],
      ['mission', 7, 12, { first: '2027-01-05', last: '2027-02-12' }],
      ['cypress', 6, 10, { first: '2027-01-04', last: '2027-02-11' }],
      ['santa-lucia', 7, 12, { first: '2027-01-04', last: '2027-02-11' }],
    ]);
    if (pcal.postseason.kind !== 'ccs-ladder') throw new Error('PCAL: not a CCS ladder');
    expect(pcal.postseason.autoBerths).toBe(7);
    expect(pcal.postseason.ladder.filter((r) => r.status !== 'no-aq-route').map((r) => [r.divisions, r.places, r.status])).toEqual([
      [['gabilan'], [1, 4], 'aq'], [['mission'], [1, 1], 'aq'], [['mission'], [2, 2], 'play-in'],
      [['cypress'], [1, 1], 'aq'], [['santa-lucia'], [1, 1], 'play-in'],
    ]);
  });

  it('aligns the PSAL’s 14 schools as its girls schedule does, with the Bay champion and a play-in for two berths', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('psal-bay')).toEqual([
      'cristo-rey-san-jose', 'design-tech', 'kipp-san-jose', 'latino-college-prep', 'nueva', 'oceana', 'thomas-more',
    ]);
    expect(slugs('psal-central')).toEqual([
      'ace-charter', 'cindy-avitia', 'kipp-esperanza', 'kipp-navigate', 'summit-prep', 'summit-shasta', 'summit-tahoma',
    ]);
    const psal = m.leagues.getLeague('psal');
    expect(psal.rules.points).toEqual({ win: 3, tie: 1, loss: 0 });
    expect(psal.rules.leagueOvertime).toBe('none');
    expect(psal.divisions.map((d) => [d.id, d.label, d.expectedTeams, d.gamesPerTeam, d.leaguePlay])).toEqual([
      ['psal-bay', 'Bay', 7, 12, { first: '2027-01-06', last: '2027-02-12' }],
      ['psal-central', 'Central', 7, 12, { first: '2027-01-06', last: '2027-02-12' }],
    ]);
    if (psal.postseason.kind !== 'ccs-ladder') throw new Error('PSAL: not a CCS ladder');
    expect(psal.postseason.autoBerths).toBe(2);
    expect(psal.postseason.ladder.filter((r) => r.status !== 'no-aq-route').map((r) => [r.divisions, r.places, r.status])).toEqual([
      [['psal-bay'], [1, 1], 'aq'], [['psal-bay'], [2, 2], 'play-in'], [['psal-central'], [1, 1], 'play-in'],
    ]);
  });

  it('groups Oakwood and Luis Valdez, in no girls soccer league, as the CCS independents (2026-12-15)', () => {
    expect(m.teams.teamsInDivision('ccs-independents').map((t) => t.slug).sort()).toEqual(['luis-valdez', 'oakwood']);
    const ind = m.leagues.getLeague('independents');
    expect(ind.independents).toBe(true);
    expect(ind.sectionId).toBe('ccs');
    expect(m.leagues.LEAGUES_PROPER.map((l) => l.id)).not.toContain('independents');
    expect(ind.rules.points).toEqual({ win: 3, tie: 1, loss: 0 });
    expect(ind.rules.classification).toBe('membership');
    expect(ind.divisions.map((d) => [d.id, d.expectedTeams, d.gamesPerTeam, d.leaguePlay])).toEqual([
      ['ccs-independents', 2, null, { first: '2026-11-23', last: '2027-02-17' }],
    ]);
    expect(ind.postseason.kind).toBe('no-postseason');
    // Oakwood is the PCAL's in other sports, and MaxPreps still lists it in the Santa Lucia table: not a PCAL team
    // here.
    expect(m.teams.teamsInLeague('pcal').map((t) => t.slug)).not.toContain('oakwood');
    expect(m.teams.getTeamBySlug('oakwood')?.external.sbliveTeamId).toBe('360109');
    expect(m.teams.getTeamBySlug('luis-valdez')?.external.sbliveTeamId).toBe('487615');
  });

  it('tells Watsonville’s St. Francis from the WCAL’s Saint Francis', () => {
    expect(m.names.resolveTeam('St. Francis')?.slug).toBe('st-francis-watsonville');
    expect(m.names.resolveTeam('Saint Francis')?.slug).toBe('saint-francis');
    expect(m.names.resolveTeam('St. Francis (Mountain View)')?.slug).toBe('saint-francis');
  });

  it('gives De Anza three automatic CCS berths and El Camino one (By-Laws Article V §2)', () => {
    const scval = m.leagues.getLeague('scval');
    expect(scval.postseason.kind).toBe('ccs-ladder');
    if (scval.postseason.kind !== 'ccs-ladder') return;
    expect(scval.postseason.autoBerths).toBe(4);
    const aq = scval.postseason.ladder.filter((r) => r.status === 'aq');
    expect(aq.map((r) => [r.divisions, r.places])).toEqual([[['de-anza'], [1, 3]], [['el-camino'], [1, 1]]]);
    expect(scval.rules.points).toEqual({ win: 3, tie: 1, loss: 0 });
  });

  it('dates the CCS rounds from the CCS calendar, and leaves the field size and hosting null', () => {
    const { requireCcs, ccsRoundDays, ccsLastDay } = m.sections;
    expect(requireCcs().autoQualifiers).toEqual({
      scval: 4, bval: 6, wcal: 2, wbal: 4, pal: 4, sccal: 1, pcal: 7, psal: 2, atLarge: null, total: null,
    });
    expect(requireCcs().keyDates).toMatchObject({
      seedingMeeting: '2027-02-18T15:00:00',
      quarterfinals: '2027-02-20',
      semifinals: '2027-02-23',
      semifinalsLast: '2027-02-24',
      finals: '2027-02-26',
      finalsLast: '2027-02-27',
      evaluationMeeting: '2027-03-10T16:00:00',
    });
    expect(ccsRoundDays(requireCcs().keyDates, 'semifinals', (d) => d)).toBe('2027-02-23 to 2027-02-24');
    expect(ccsLastDay(requireCcs().keyDates)).toBe('2027-02-27');
    // /playoffs draws the state finals too (Mar 13-14 in 2026), so the refreshes go on past them.
    expect(m.leagues.getSection('ccs').seasonWindow.end > '2027-03-14').toBe(true);
    expect(requireCcs().highSeedHostsThrough).toBeNull();
    expect(requireCcs().tournament).toBeNull();
  });
});

describe('the SCVAL girls soccer official schedule', () => {
  it('transcribes each official schedule as a double round robin inside its league-play window', () => {
    const bundle = m.official.OfficialBundleSchema.parse(
      JSON.parse(readFileSync('data/soccer/official/scval-2026.json', 'utf8')),
    );
    for (const division of m.leagues.getLeague('scval').divisions) {
      const fixtures = bundle.fixtures.filter((f) => f.division === division.id);
      const n = division.expectedTeams;
      expect(fixtures).toHaveLength(n * (n - 1));
      const pairs = new Set(fixtures.map((f) => `${f.away}@${f.home}`));
      expect(pairs.size).toBe(n * (n - 1));
      for (const f of fixtures) {
        expect(f.date >= division.leaguePlay.first && f.date <= division.leaguePlay.last).toBe(true);
        expect(Object.hasOwn(m.leagues.getLeague('scval').officialCodes, f.away)).toBe(true);
        expect(Object.hasOwn(m.leagues.getLeague('scval').officialCodes, f.home)).toBe(true);
      }
      if (division.official.mode === 'bundled') {
        expect(bundle.documents.find((d) => d.division === division.id)?.sha256).toBe(division.official.bundledSha256);
      }
    }
  });
});

describe('the soccer fixture ledger', () => {
  it('is this build’s ledger, and every fixture is a cited neutral site or host', async () => {
    // Importing the ledger asserts it (src/domain/corrections/ledger.ts assertLedger), against the soccer registry.
    const ledger = await import('../../../src/domain/corrections/ledger');
    const { SOCCER_LEDGER } = await import('../../../src/domain/corrections/soccer');
    expect(ledger.LEDGER).toBe(SOCCER_LEDGER);
    expect(() => ledger.assertLedger(SOCCER_LEDGER)).not.toThrow();
    for (const f of SOCCER_LEDGER.fixtures) {
      const id = f.sources.maxpreps!;
      const view = ledger.LEDGER_VIEW.hosts[id];
      if (f.host) expect(view, ledger.fixtureKey(f)).toEqual({ home: f.home, source: f.host.source, url: f.host.url });
      else expect(view, ledger.fixtureKey(f)).toEqual({ home: f.home, neutral: true, source: f.neutral!.source, url: f.neutral!.url });
      // MaxPreps' page of that very game, but for a host the NFHS Network's own channel names.
      if (f.host?.source.startsWith('The NFHS Network has the game on')) expect(view.url).toMatch(/^https:\/\/www\.nfhsnetwork\.com\/events\//);
      else expect(view.url, ledger.fixtureKey(f)).toContain(`?c=${id}`);
    }
  });

  it('has two games at the school MaxPreps lists as the visitor, one of them outside the registry', async () => {
    const { LEDGER_VIEW } = await import('../../../src/domain/corrections/ledger');
    const { getTeamBySlug } = await import('../../../src/catalog/teams/teams');
    expect(LEDGER_VIEW.byContest.get('4891ad26-7142-47e7-85f3-63bb07fae636')).toMatchObject({ dateKey: '2027-02-09', home: 'independence', away: 'prospect' });
    expect(LEDGER_VIEW.byContest.get('85f1dfce-2e85-437a-9714-19cd0c9af55a')).toMatchObject({ dateKey: '2026-12-11', home: 'newark-memorial', away: 'menlo-atherton' });
    expect(getTeamBySlug('newark-memorial')).toBeUndefined();
  });
});
