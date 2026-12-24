/**
 * The volleyball build (SCVAL_SPORT=volleyball; docs/sports/volleyball.md): its sport, its leagues and registry, its
 * CCS block, its official schedules, last season's archive, its tiebreak stages and its stat line, read through the
 * same modules a volleyball build loads. Like tests/ingest/official/basketball.test.ts, this file sets the switch
 * before importing anything that reads it; vitest runs each test file in its own module graph, so field hockey's tests
 * never see it. Nothing here reads a file a refresh writes: what the committed data must hold is
 * tests/refresh/live-data.test.ts's, and the pages the build has are tests/store/clubs/sport-pages.test.ts's.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import { publishesNoSchedule } from '../../../src/catalog/leagues/official-documents';
import { UNCOMPUTABLE_STAGES } from '../../../src/catalog/leagues/stages';
import type { Game } from '../../../src/model/game';

import { REPO } from '../../support/helpers';
import { importWords, type Words } from '../../support/words';
import { hittingPercent, totalBlocks } from '../../../src/domain/players/stat-rates';
import { threeDecimals } from '../../../src/site/shared/players/stat-table';

type Modules = {
  current: typeof import('../../../src/catalog/sports/current');
  features: typeof import('../../../src/catalog/sports/features');
  season: typeof import('../../../src/catalog/sports/current-season');
  format: Words;
  leagues: typeof import('../../../src/catalog/leagues/leagues');
  teams: typeof import('../../../src/catalog/teams/teams');
  sections: typeof import('../../../src/catalog/leagues/config/sections');
  official: typeof import('../../../src/ingest/official/official-schema');
  scvalFixtures: typeof import('../../../src/ingest/official/transcribe/scval-volleyball');
  bvalFixtures: typeof import('../../../src/ingest/official/transcribe/bval-winter') & typeof import('../../../src/ingest/official/bval-winter-text');
  statsSchema: typeof import('../../../src/domain/players/player-stats-schema');
  statsSource: typeof import('../../../src/ingest/sources/maxpreps/player-stats');
  statsView: typeof import('../../../src/site/features/teams/player-stats-view');
  history: typeof import('../../../src/store/history/history');
  order: typeof import('../../../src/domain/standings/order');
  classify: typeof import('../../../src/domain/games/classify');
  ccs: typeof import('../../../src/ingest/sources/ccs');
  positions: typeof import('../../../src/site/words/position-words');
  ledger: typeof import('../../../src/domain/corrections/ledger');
  prior: typeof import('../../../src/ingest/sources/maxpreps/prior-season');
  payload: typeof import('../../../src/ingest/sources/maxpreps/payload');
};

let m: Modules;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'volleyball');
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
    scvalFixtures: await import('../../../src/ingest/official/transcribe/scval-volleyball'),
    bvalFixtures: { ...(await import('../../../src/ingest/official/transcribe/bval-winter')), ...(await import('../../../src/ingest/official/bval-winter-text')) },
    statsSchema: await import('../../../src/domain/players/player-stats-schema'),
    statsSource: await import('../../../src/ingest/sources/maxpreps/player-stats'),
    statsView: await import('../../../src/site/features/teams/player-stats-view'),
    history: await import('../../../src/store/history/history'),
    order: await import('../../../src/domain/standings/order'),
    classify: await import('../../../src/domain/games/classify'),
    ccs: await import('../../../src/ingest/sources/ccs'),
    positions: await import('../../../src/site/words/position-words'),
    ledger: await import('../../../src/domain/corrections/ledger'),
    prior: await import('../../../src/ingest/sources/maxpreps/prior-season'),
    payload: await import('../../../src/ingest/sources/maxpreps/payload'),
  };
});

describe('the volleyball sport switch', () => {
  it('is girls varsity volleyball, fall 2026, with its data under data/volleyball/', () => {
    const { SPORT, MAXPREPS_SPORT_SEASON, SPORT_AUDIENCE, DATA_DIR, IS_FIELD_HOCKEY, IS_BASKETBALL, IS_VOLLEYBALL } = m.current;
    expect(SPORT.id).toBe('volleyball');
    expect(MAXPREPS_SPORT_SEASON?.sportSeasonId).toBe('9f2e0dd1-c299-4f3e-8e0e-744d108b6db7');
    expect(MAXPREPS_SPORT_SEASON?.allSeasonId).toBe('2059473e-9a9c-400b-b1e2-9a119e64e597');
    expect(MAXPREPS_SPORT_SEASON?.jvSportSeasonId).toBe('d23401c4-759f-41af-b044-94497d049dd1');
    expect(MAXPREPS_SPORT_SEASON?.genderSport).toBe('girls,volleyball');
    expect(SPORT_AUDIENCE).toBe('girls varsity volleyball');
    expect(DATA_DIR).toBe('data/volleyball');
    expect([IS_FIELD_HOCKEY, IS_BASKETBALL, IS_VOLLEYBALL, m.features.HAS_RECRUITING]).toEqual([false, false, true, true]);
  });

  it('scores sets, never ends level, has no overtime, and prints a record as W-L', () => {
    const { SPORT } = m.current;
    expect(SPORT.scoring).toMatchObject({
      allowsTies: false, overtime: 'none', tiebreak: null, unit: 'set', forAbbr: 'SW', againstAbbr: 'SL', diffAbbr: 'SD',
    });
    // src/catalog/sports/deciders reads the inlined SCVAL_SPORT, not the sport definition: the two must agree.
    expect(m.format.SPORT_HAS_NO_TIES).toBe(!SPORT.scoring.allowsTies);
    expect(m.format.SPORT_OVERTIME_IS_SUDDEN_VICTORY).toBe(false);
    expect(m.format.recordString({ w: 4, l: 1, t: 0 })).toBe('4-1');
    // A two-set split a tournament records is never hidden.
    expect(m.format.recordString({ w: 4, l: 1, t: 1 })).toBe('4-1-1');
  });

  it('derives the season words and source links from the volleyball definition', () => {
    expect(m.season.SEASON_DISPLAY).toBe('Fall 2026');
    expect(m.season.BOOTSTRAP_URL).toBe('https://www.maxpreps.com/ca/volleyball/');
    // si.com's own segment for the girls' sport, though this build reads no page of it.
    expect(m.season.SBLIVE_WEB).toBe('https://www.si.com/high-school/stats/california/volleyball');
    expect(m.season.CCS_BRACKET_URL).toBe(
      'https://www.maxpreps.com/tournament/TPozgxV2DkGkNEbD5cAlqA/volleyball-26/2026-central-coast-section-girls-volleyball-championship.htm',
    );
    expect(m.season.SOURCE_LINKS.ccsCalendar).toBe('https://cifccs.org/calendar/Girls_Volleyball?print=ical');
    expect(m.season.maxprepsJvTeamUrl('https://www.maxpreps.com/ca/palo-alto/gunn-titans/volleyball/')).toBe(
      'https://www.maxpreps.com/ca/palo-alto/gunn-titans/volleyball/jv/',
    );
  });

  it('rates a set of margin, capped at three, with no Elo-adjusted scoring model', () => {
    expect(m.current.SPORT.ratings).toMatchObject({ eloPerUnit: 225, marginCap: 3, adjustedScoring: null });
    // Fitted on the finished 2026 season (src/catalog/sports/volleyball.ts), so the Elo board adds no caveat.
    expect(m.current.SPORT.ratings.provisionalNote).toBeNull();
  });
});

describe('SCVAL and BVAL girls volleyball', () => {
  it('covers every CCS league, the AAA and the CCS independents, in two sections and one region', () => {
    expect(m.leagues.LEAGUE_IDS).toEqual(['scval', 'bval', 'wcal', 'wbal', 'pal', 'sccal', 'pcal', 'psal', 'aaa', 'independents']);
    expect(m.sections.SECTIONS.map((s) => s.id)).toEqual(['ccs', 'sfs']);
    expect(m.sections.REGIONS.map((r) => r.id)).toEqual(['norcal']);
    expect(m.teams.TEAMS).toHaveLength(160);
  });

  it('aligns the 41 schools as the six official schedules do', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('de-anza')).toEqual(['cupertino', 'homestead', 'los-altos', 'los-gatos', 'milpitas', 'monta-vista', 'palo-alto']);
    expect(slugs('el-camino')).toEqual(['fremont', 'gunn', 'lynbrook', 'macdonald', 'mountain-view', 'santa-clara', 'saratoga', 'wilcox']);
    expect(slugs('mt-hamilton')).toEqual(['branham', 'evergreen-valley', 'leigh', 'leland', 'pioneer', 'westmont']);
    expect(slugs('santa-teresa')).toEqual(['christopher', 'gilroy', 'piedmont-hills', 'santa-teresa', 'silver-creek', 'sobrato']);
    expect(slugs('almaden-valley')).toEqual(['del-mar', 'gunderson', 'lincoln', 'live-oak', 'prospect', 'willow-glen']);
    expect(slugs('west-valley')).toEqual([
      'andrew-hill', 'independence', 'james-lick', 'mt-pleasant', 'oak-grove', 'overfelt', 'san-jose', 'yerba-buena',
    ]);
    expect(m.teams.teamsInLeague('scval').length + m.teams.teamsInLeague('bval').length).toBe(41);
    for (const team of m.teams.TEAMS) expect(team.external.maxprepsTeamUrl).toMatch(/\/volleyball\/$/);
  });

  it('aligns the WCAL’s six schools and the WBAL’s 13 as the leagues’ own tables do', () => {
    const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();
    expect(slugs('wcal')).toEqual(['mitty', 'riordan', 'sacred-heart-cathedral', 'saint-francis', 'st-ignatius', 'valley-christian']);
    expect(slugs('foothill')).toEqual([
      'harker', 'kings-academy', 'menlo', 'mercy-burlingame', 'notre-dame-belmont', 'presentation', 'sacred-heart-prep',
    ]);
    expect(slugs('skyline')).toEqual(['castilleja', 'crystal-springs', 'eastside', 'notre-dame-san-jose', 'pinewood', 'priory']);
    // Each seed is the school's soccer seed on its volleyball page; the paths are MaxPreps' own (team-context,
    // read 2026-11-14).
    const pathOf = (slug: string) => m.teams.getTeamBySlug(slug)?.external.maxprepsTeamUrl;
    expect(m.teams.teamsInLeague('wcal').map((t) => t.external.maxprepsTeamUrl)).toEqual([
      'https://www.maxpreps.com/ca/san-jose/archbishop-mitty-monarchs/volleyball/',
      'https://www.maxpreps.com/ca/san-francisco/archbishop-riordan-crusaders/volleyball/',
      'https://www.maxpreps.com/ca/san-francisco/sacred-heart-cathedral-preparatory-fighting-irish/volleyball/',
      'https://www.maxpreps.com/ca/mountain-view/saint-francis-lancers/volleyball/',
      'https://www.maxpreps.com/ca/san-francisco/st-ignatius-college-preparatory-wildcats/volleyball/',
      'https://www.maxpreps.com/ca/san-jose/valley-christian-warriors/volleyball/',
    ]);
    expect(pathOf('menlo')).toBe('https://www.maxpreps.com/ca/atherton/menlo-school-knights/volleyball/');
    expect(pathOf('mercy-burlingame')).toBe('https://www.maxpreps.com/ca/burlingame/mercy-bears/volleyball/');
    expect(pathOf('castilleja')).toBe('https://www.maxpreps.com/ca/palo-alto/castilleja-gators/volleyball/');
    const wcal = m.leagues.getLeague('wcal');
    const wbal = m.leagues.getLeague('wbal');
    for (const league of [wcal, wbal]) {
      expect(league.rules.orderBy).toBe('win-pct');
      expect(league.rules.classification).toBe('membership');
      // The league publishes a schedule this site does not copy: no page may say it publishes none.
      for (const d of league.divisions) expect(publishesNoSchedule(d)).toBe(false);
    }
    expect(wcal.rules.tiebreaks.default).toEqual(['head-to-head', 'coin-flip']);
    expect(wbal.rules.tiebreaks.default).toEqual(['head-to-head', 'h2h-goal-diff', 'set-points']);
    expect(wcal.divisions.map((d) => [d.id, d.gamesPerTeam])).toEqual([['wcal', 10]]);
    expect(wbal.divisions.map((d) => [d.id, d.gamesPerTeam])).toEqual([['foothill', 12], ['skyline', 10]]);
    // One WCAL place is marked (its #1 seed: no WCAL document counts automatic berths); the WBAL has four.
    expect(wcal.postseason.kind === 'ccs-ladder' && wcal.postseason.autoBerths).toBe(1);
    expect(wbal.postseason.kind === 'ccs-ladder' && wbal.postseason.autoBerths).toBe(4);
  });

  it('orders SCVAL and BVAL on the league record, each with its own by-laws tiebreak chain', () => {
    const scval = m.leagues.getLeague('scval').rules;
    const bval = m.leagues.getLeague('bval').rules;
    for (const rules of [scval, bval]) {
      expect(rules.orderBy).toBe('win-pct');
      expect(rules.points).toEqual({ win: 1, tie: 0, loss: 0 });
      expect(rules.leagueOvertime).toBe('none');
      expect(rules.classification).toBe('official-fixtures');
      expect(m.order.orderHead(rules)).toBe('PCT');
    }
    expect(scval.tiebreaks.default).toEqual(['head-to-head', 'h2h-set-ratio', 'set-points']);
    expect(bval.tiebreaks.default).toEqual(['head-to-head', 'h2h-sets-won', 'record-vs-placed', 'second-meeting']);
    for (const stage of ['set-points', 'second-meeting'] as const) expect(UNCOMPUTABLE_STAGES.has(stage)).toBe(true);
  });

  it('gives SCVAL four automatic berths and BVAL six, the last by a play-in at the West Valley champion', () => {
    const scval = m.leagues.getLeague('scval').postseason;
    const bval = m.leagues.getLeague('bval').postseason;
    expect(scval.kind === 'ccs-ladder' && scval.autoBerths).toBe(4);
    expect(bval.kind === 'ccs-ladder' && bval.autoBerths).toBe(6);
    if (bval.kind !== 'ccs-ladder') throw new Error('BVAL is a CCS ladder league');
    expect(bval.pairings).toHaveLength(1);
    expect(bval.pairings[0]).toMatchObject({
      date: '2026-10-28', tag: 'bval-play-in', host: 0, isPlayIn: true,
      seats: [{ division: 'west-valley', place: 1 }, { division: 'santa-teresa', place: 2 }],
    });
    expect(m.sections.CCS!.autoQualifiers).toEqual({
      scval: 4, bval: 6, wcal: 1, wbal: 4, pal: 4, sccal: 2, pcal: 7, psal: 4, atLarge: null, total: null,
    });
  });

  it('opens the CCS bracket with a first round and names all six MaxPreps brackets', () => {
    const { requireCcs, ccsFirstDay, ccsLastDay } = m.sections;
    expect(ccsFirstDay(requireCcs().keyDates)).toBe('2026-10-31');
    expect(ccsLastDay(requireCcs().keyDates)).toBe('2026-11-07');
    expect(requireCcs().ccsDivisions).toEqual([]);
    expect(requireCcs().tournament?.otherBrackets?.map((b) => b.name)).toEqual(['Open Division', 'Division 3', 'Division 4', 'Division 5']);
    const page = m.ccs.readTournamentPage(readFileSync(path.join(REPO, 'tests/fixtures/corpus/volleyball-2026-11-14/ccs/bracket.html'), 'utf8'));
    expect(page.recognised).toBe(true);
    expect(page.divisions.map((d) => [d.name, d.published])).toEqual([
      ['Division 1', true], ['Division 2', true], ['Open Division', true], ['Division 3', true], ['Division 4', true], ['Division 5', true],
    ]);
  });
});

describe('the rest of the CCS, the AAA and the CCS independents (2026-12-13)', () => {
  const slugs = (division: string) => m.teams.teamsInDivision(division).map((t) => t.slug).sort();

  it('aligns each league as its own schedule, or the CCS placement, does', () => {
    expect(slugs('bay')).toEqual(['aragon', 'burlingame', 'capuchino', 'carlmont', 'half-moon-bay', 'hillsdale', 'menlo-atherton', 'sequoia']);
    expect(slugs('ocean')).toEqual(['el-camino-ssf', 'jefferson', 'mills', 'san-mateo', 'south-san-francisco', 'terra-nova', 'westmoor', 'woodside']);
    expect(slugs('sccal')).toEqual(['aptos', 'harbor', 'mt-madonna', 'san-lorenzo-valley', 'santa-cruz', 'scotts-valley', 'soquel']);
    // Chartwell, in the CCS placement, is dropped from the PCAL's revised schedule.
    expect(slugs('santa-lucia')).not.toContain('chartwell');
    expect(['gabilan', 'mission', 'cypress', 'santa-lucia'].map((d) => slugs(d).length)).toEqual([8, 8, 8, 7]);
    expect(['psal-bay', 'psal-coastal', 'psal-north', 'psal-south'].map((d) => slugs(d).length)).toEqual([6, 6, 6, 6]);
    expect(slugs('aaa-d1')).toEqual(['balboa-sf', 'galileo', 'ica-sf', 'lincoln-sf', 'lowell', 'mission-sf', 'washington-sf']);
    // CAL Academy and Sterne have no league match on MaxPreps, so they are not covered (DATA_QUALITY.notCovered).
    expect(slugs('aaa-d2')).toEqual(['burton', 'kipp-sf', 'marshall-sf', 'oconnell', 'sf-international', 'wallenberg']);
    expect(slugs('ccs-independents')).toEqual([
      'apostles-lutheran', 'calvary-christian-sj', 'granada-islamic', 'hillbrook', 'khan-lab', 'rise-university-prep',
      'silicon-valley-international', 'st-abrahams', 'waldorf-peninsula',
    ]);
  });

  it('gives each CCS league its automatic berths, and the AAA its City playoffs', () => {
    const berths = (id: string) => {
      const ps = m.leagues.getLeague(id as never).postseason;
      return ps.kind === 'ccs-ladder' ? ps.autoBerths : null;
    };
    expect(['pal', 'sccal', 'pcal', 'psal'].map(berths)).toEqual([4, 2, 7, 4]);
    const aaa = m.leagues.getLeague('aaa');
    expect(aaa.sectionId).toBe('sfs');
    expect(aaa.postseason.kind === 'unbracketed-tournament' && aaa.postseason.qualifiersByDivision).toEqual({ 'aaa-d1': 4, 'aaa-d2': 2 });
    expect(m.leagues.getLeague('independents').postseason.kind).toBe('no-postseason');
  });
});

describe('the official schedules', () => {
  it('data/volleyball/official/scval-2026.json is the two schedule texts, transcribed: 42 and 56 fixtures, each with its JV match', () => {
    const built = m.scvalFixtures.buildBundle();
    expect(m.official.serializeBundle(built)).toBe(readFileSync(path.join(REPO, 'data/volleyball/official/scval-2026.json'), 'utf8'));
    const by = (division: string) => built.fixtures.filter((f) => f.division === division);
    expect([by('de-anza').length, by('el-camino').length]).toEqual([42, 56]);
    for (const f of built.fixtures) {
      expect(f.time).toBe('18:45');
      expect(f.jv).toEqual({ date: f.date, time: '17:30' });
    }
  });

  it('reads a De Anza column’s bye, and no match for the team on it', () => {
    const text = readFileSync(path.join(REPO, 'tests/fixtures/official/source/scval-volleyball-girls-de-anza-2026.txt'), 'utf8');
    const columns = m.scvalFixtures.parseGrid(text);
    expect(columns).toHaveLength(14);
    expect(columns[0]).toMatchObject({ head: 'THURSDAY SEPTEMBER 10', dateKey: '2026-09-10', bye: 'CUPERTINO' });
    for (const c of columns) {
      expect(c.games).toHaveLength(3);
      expect(c.games.flatMap((g) => [g.away, g.home])).not.toContain(c.bye);
    }
  });

  it('data/volleyball/official/bval-2026.json is the four division texts, transcribed, without the play-in line', () => {
    const built = m.bvalFixtures.buildBundle('volleyball');
    expect(m.official.serializeBundle(built)).toBe(readFileSync(path.join(REPO, 'data/volleyball/official/bval-2026.json'), 'utf8'));
    const count = (division: string) => built.fixtures.filter((f) => f.division === division).length;
    expect(['mt-hamilton', 'santa-teresa', 'almaden-valley', 'west-valley'].map(count)).toEqual([30, 30, 30, 56]);
    expect(built.transcribedOn).toBe('2026-11-14');
    const text = readFileSync(path.join(REPO, 'tests/fixtures/official/source/bval-volleyball-girls-santa-teresa-2026.txt'), 'utf8');
    expect(text).toContain('Santa Teresa 2nd Place @ West Valley Division Champion');
    const parsed = m.bvalFixtures.parseDivisionText('santa-teresa', text, 2026);
    expect(parsed.games.some((g) => /Place|Champion/.test(`${g.away} ${g.home}`))).toBe(false);
    expect(parsed.revisedOn).toBe('5/26/26');
  });
});

describe('last season’s archive (data/volleyball/history-2025-26.json)', () => {
  it('holds every league, co-champions where a division had two, and no grade a document does not print', () => {
    expect(m.history.getAvailableHistoryLeagues().map((l) => l.id)).toEqual(['scval', 'bval', 'wcal', 'wbal', 'aaa']);
    // The PAL's site refused our requests; the SCCAL, the PCAL and the PSAL publish no standings; the independents had
    // no table.
    expect(m.history.getUnavailableHistoryLeagues().map((l) => l.id)).toEqual(['pal', 'sccal', 'pcal', 'psal', 'independents']);
    // The AAA's 2025-26 Division 1 champion, from cifsf.org; CAL Academy and Sterne keep no slug.
    expect(m.history.getHistoryChampions('aaa').map((c) => c.row.slug)).toEqual(['lincoln-sf', 'mission-sf']);
    // BVAL's 2025-26 Santa Teresa had co-champions, Lincoln and Pioneer at 13-1 (the league's standings sheet).
    expect(m.history.getHistoryChampions('bval').map((c) => c.row.slug)).toEqual(['leland', 'lincoln', 'pioneer', 'santa-teresa']);
    // The El Camino JV document prints one player's year as "7": no grade is stored for her.
    const jv = m.history.getHistoryAwards('el-camino', 'jv');
    expect(jv?.firstTeam.find((p) => p.player === 'Kaylan Shab')).toMatchObject({ slug: 'saratoga', year: null });
  });
});

describe('classifying a volleyball postseason match', () => {
  const side = (slug: string) => {
    const t = m.teams.getTeamBySlug(slug)!;
    return { teamId: t.id, slug: t.slug, name: t.name, city: t.city, score: 3, result: 'W' as const };
  };
  const game = (over: Partial<Game>): Game =>
    ({
      contestId: 'c', dateKey: '2026-11-10', status: 'final', contestTypes: { home: 4, away: 4 },
      home: side('homestead'), away: { ...side('milpitas'), score: 2, result: 'L' }, bracket: null, postseason: null,
      ...over,
    }) as unknown as Game;
  const bracket = (tournament: string) => ({
    tournamentId: '9929854c-7b21-4e27-a15c-387acee0c6ed', bracketId: null, tournament, name: 'Division II', published: true, matchupId: null, url: null,
  });

  it('reads a CIF State bracket row as another championship’s game, whatever the CCS window says', () => {
    const tag = m.classify.postseasonTag(game({ bracket: bracket('2026 CIF State Girls Volleyball Championships') as Game['bracket'] }));
    expect(tag).toEqual({ kind: 'other', leagueId: 'scval', via: 'maxpreps-bracket' });
  });

  it('still reads a CCS bracket row, and a cross-division BVAL game on Oct 28, as what each is', () => {
    const ccs = m.classify.postseasonTag(
      game({ dateKey: '2026-11-07', bracket: { ...bracket('2026 Central Coast Section Girls Volleyball Championship'), tournamentId: '8333fa4c-7615-410e-a434-46c3e5c025a8' } as Game['bracket'] }),
    );
    expect(ccs).toMatchObject({ kind: 'ccs', via: 'maxpreps-bracket' });
    const playIn = m.classify.postseasonTag(
      game({ dateKey: '2026-10-28', contestTypes: { home: 1, away: 1 }, home: side('independence'), away: { ...side('sobrato'), score: 0, result: 'L' } }),
    );
    expect(playIn).toEqual({ kind: 'bval-play-in', leagueId: 'bval', via: 'config-pairing' });
  });
});

describe('a forfeit entered with no score', () => {
  const forfeit = (homeResult: 'W' | 'L' | null, awayResult: 'W' | 'L' | null, score: [number, number] = [0, 0]) => ({
    status: 'final' as const, decider: 'FORFEIT' as const, shootout: null,
    home: { score: score[0], result: homeResult }, away: { score: score[1], result: awayResult },
  }) as unknown as Parameters<typeof m.format.sideOutcome>[0];

  it('is the win of the side MaxPreps marks, not a tie', () => {
    expect(m.format.sideOutcome(forfeit('W', 'L'), 'home')).toBe('W');
    expect(m.format.sideOutcome(forfeit('W', 'L'), 'away')).toBe('L');
  });

  it('stays level where no winner is marked, and is read off a nominal score where there is one', () => {
    expect(m.format.sideOutcome(forfeit(null, null), 'home')).toBe('T');
    expect(m.format.sideOutcome(forfeit('L', 'W', [1, 0]), 'home')).toBe('W');
  });
});

describe('the volleyball stat line', () => {
  const cell = (value: string, href: string | null = null) => ({ value, href, caption: null });
  const table = (name: string, columns: Array<[string, string]>, rows: string[][]) => ({
    name,
    subgroups: [{
      name: '',
      stats: {
        columns: [{ name: 'Jersey' }, { name: 'Name' }, ...columns.map(([n, overallValue]) => ({ name: n, overallValue }))],
        rows: rows.map(([jersey, player, ...values]) => ({
          columns: [cell(jersey), cell(player, `https://www.maxpreps.com/athletes/x/?careerid=${player.replace(/\W/g, '').toLowerCase()}`), ...values.map((v) => cell(v))],
        })),
      },
    }],
  });
  const rollup = () => ({
    status: 200,
    data: {
      teamId: 't', sportSeasonId: '9f2e0dd1-c299-4f3e-8e0e-744d108b6db7',
      groups: [
        table('Attacking', [['MatchGamesPlayed', '80'], ['AttacksKills', '30'], ['KillsPerGame', '1.5'], ['KillPercentage', '30'], ['AttacksAttempts', '100'], ['AttacksErrors', '10'], ['HittingPercentage', '0.200']],
          [['7', 'A. Player', '40', '20', '0.5', '25', '60', '4', '0.267'], ['9', 'B. Player', '20', '10', '0.5', '25', '40', '6', '0.100']]),
        table('Blocking', [['MatchGamesPlayed', '80'], ['BlocksSolo', '5'], ['BlocksAssists', '4'], ['TotalBlocks', '7'], ['BlocksPerGame', '0.1'], ['BlocksPerMatch', '0.5'], ['BlocksErrors', '2']],
          [['7', 'A. Player', '40', '5', '4', '7', '0.2', '1', '2']]),
      ],
    },
  });

  it('reads one line per player from MaxPreps’ groups, the counts only', () => {
    const page = m.statsSource.parsePlayerStats(rollup())!;
    expect(page.tracked.field).toEqual(['setsPlayed', 'kills', 'attackErrors', 'attackAttempts', 'soloBlocks', 'blockAssists']);
    expect(page.tracked.goalkeeping).toEqual([]);
    expect(page.players).toHaveLength(2);
    expect(page.players[0].field).toMatchObject({ setsPlayed: 40, kills: 20, attackErrors: 4, attackAttempts: 60, soloBlocks: 5, blockAssists: 4, digs: null });
    expect(page.players[1].field).toMatchObject({ setsPlayed: 20, kills: 10, soloBlocks: null });
    expect(page.warnings).toEqual([]);
  });

  it('throws where two groups disagree on a player’s sets played', () => {
    const raw = rollup();
    raw.data.groups[1].subgroups[0].stats.rows[0].columns[2] = cell('39');
    expect(() => m.statsSource.parsePlayerStats(raw)).toThrow(/setsPlayed is 39 here, 40 in another table/);
  });

  it('works out a hitting percentage and total blocks as volleyball prints them', () => {
    expect(threeDecimals(hittingPercent(20, 4, 60)!)).toBe('.267');
    expect(threeDecimals(hittingPercent(2, 5, 60)!)).toBe('-.050');
    expect(threeDecimals(1)).toBe('1.000');
    expect(hittingPercent(3, 1, 0)).toBeNull();
    expect(totalBlocks(5, 4)).toBe(7);
    expect(totalBlocks(null, null)).toBeNull();
  });

  it('builds the team page’s four tables, rates per set, for a team with a full sheet', () => {
    // A sheet with every volleyball stat tracked, built here: the committed stats are a refresh's to change.
    const keys = m.statsSchema.FIELD_STAT_KEYS;
    const every = Object.fromEntries(keys.map((k) => [k, 4]));
    const team = {
      slug: 'homestead', teamId: 't', name: 'Homestead', maxprepsTeamId: null, statsUrl: null, status: 'ok', lastUpdated: null,
      tracked: { field: [...keys], goalkeeping: [] }, totals: { field: every, goalkeeping: {} },
      players: [{ careerId: 'c1', careerUrl: null, athleteId: null, fullName: 'A. Player', shortName: 'A. Player', jersey: '7', onRoster: false, field: every, goalkeeping: null }],
      warnings: [], fetchedAt: null, error: null,
    } as unknown as Parameters<typeof m.statsView.buildPlayerStatsView>[2];
    const view = m.statsView.buildPlayerStatsView('homestead', [], team, new Map())!;
    expect(view.tables?.map((t) => t.id)).toEqual(['attacking', 'serving', 'defense', 'passing']);
    expect(view.tables?.[0].table.columns.map((c) => c.label)).toEqual(['SP', 'K', 'K/S', 'E', 'Hit%']);
    expect(view.ratesPerSet).toBe(true);
    expect(view.goalies).toEqual([]);
  });

  it('works a hitting percentage out over the matches with attempts entered', () => {
    const keys = m.statsSchema.FIELD_STAT_KEYS;
    const none = Object.fromEntries(keys.map((k) => [k, null]));
    const box = (contestId: string, field: Record<string, number>) => ({ contestId, rowKey: 'k', tracked: { field: Object.keys(field), goalkeeping: [] }, players: [{ name: 'A. Player', jersey: '7', field, goalkeeping: null }], warnings: [] });
    const team = {
      slug: 'homestead', teamId: 't', name: 'Homestead', maxprepsTeamId: null, statsUrl: null, status: 'ok', lastUpdated: null,
      tracked: { field: ['setsPlayed', 'kills', 'attackErrors', 'attackAttempts'], goalkeeping: [] }, totals: { field: {}, goalkeeping: {} },
      players: [{ careerId: 'c1', careerUrl: null, athleteId: null, fullName: 'A. Player', shortName: 'A. Player', jersey: '7', onRoster: false, field: { ...none, setsPlayed: 6, kills: 14, attackErrors: 4, attackAttempts: 12 }, goalkeeping: null }],
      games: [box('a', { setsPlayed: 3, kills: 6, attackErrors: 1, attackAttempts: 12 }), box('b', { setsPlayed: 3, kills: 8, attackErrors: 3 })],
      warnings: [], fetchedAt: null, error: null,
    } as unknown as Parameters<typeof m.statsView.buildPlayerStatsView>[2];
    const row = m.statsView.buildPlayerStatsView('homestead', [], team, new Map())!.tables![0].table.rows[0];
    // Fourteen kills as entered, and (6 - 1) / 12 from the match with attempts.
    expect(row.texts).toEqual(['6', '14', '2.3', '4', '.417']);
  });

  it('names MaxPreps’ volleyball positions, and the all-league documents’ spellings', () => {
    expect(m.positions.positionWords(['OH', 'DS'])).toBe('Outside hitter / Defensive specialist');
    expect(m.positions.positionFromText('Lib')).toBe('Libero');
    expect(m.positions.positionFromText('S/Opp')).toBe('Setter / Opposite');
    expect(m.positions.positionFromText('Pin')).toBe('Pin');
  });
});

describe('the volleyball corrections ledger', () => {
  /** One side of a MaxPreps schedule row: the sets it won, and its points in each. */
  type Side = { teamId: string; contestId: string; score: number | null; b1: number | null; b2: number | null; b3: number | null };
  type Contest = { date: string; createdOn: string; location: string | null; teams: Side[] };
  const schedule = (slug: string): Contest[] =>
    (JSON.parse(readFileSync(path.join(REPO, `tests/fixtures/corpus/volleyball-2026-11-14/maxpreps/schedule/${slug}.json`), 'utf8')) as { data: Array<{ contest: Contest }> }).data.map((r) => r.contest);
  const contest = (slug: string, id: string): Contest => schedule(slug).find((c) => c.teams.some((t) => t.contestId === id))!;
  const slugOf = (t: Side) => m.teams.TEAMS.find((team) => team.id === t.teamId)?.slug ?? null;
  const sides = (c: Contest) => c.teams.map(({ teamId, score, b1, b2, b3 }) => ({ teamId, score, sets: [b1, b2, b3] })).sort((a, b) => a.teamId.localeCompare(b.teamId));

  // MaxPreps' own rows, as captured on 2026-11-14: what each entry says of its two contests.
  it.each([
    { school: 'kings-academy', day: '2026-10-10', second: '2423c119-7295-4e4f-886e-791f8e820a63', kept: '7fd40b6f-bc53-4c82-a00a-be2efae4fec5', seconds: 3, sameScore: true },
    { school: 'sacred-heart-cathedral', day: '2026-09-26', second: '030db3d8-cf56-47ac-afad-122c35db544d', kept: '8da7ad2a-a753-4397-afe7-1f0bd64bc466', seconds: 7, sameScore: false },
  ])('$school on $day: two rows for one match, made seconds apart', ({ school, day, second, kept, seconds, sameScore }) => {
    expect(m.ledger.LEDGER_VIEW.duplicates[second]).toBe(kept);
    expect(m.ledger.LEDGER_VIEW.byContest.get(kept)).toMatchObject({ dateKey: day, home: school });
    const rows = schedule(school);
    const [a, b] = [kept, second].map((id) => rows.find((c) => c.teams.some((t) => t.contestId === id))!);
    expect(b.date).toBe(a.date);
    expect(a.date.slice(0, 10)).toBe(day);
    expect(b.teams.map((t) => t.teamId).sort()).toEqual(a.teams.map((t) => t.teamId).sort());
    expect((Date.parse(`${b.createdOn}Z`) - Date.parse(`${a.createdOn}Z`)) / 1000).toBe(seconds);
    // The King's Academy's two carry one result; Balboa's second was never given one.
    if (sameScore) expect(sides(b)).toEqual(sides(a));
    else expect(b.teams.map((t) => t.score)).toEqual([null, null]);
  });

  it('files a row entered against another school of the name under the match it repeats', () => {
    const [mercy, kingCity] = ['fa4f493b-8bed-426f-a776-6ce07227925f', 'b60c83d7-aeae-4964-bc06-2fc592106c95'];
    expect(m.ledger.LEDGER_VIEW.duplicates[mercy]).toBe('65e1dbe1-509e-4ddc-a944-a08abdcc71e0');
    expect(m.ledger.LEDGER_VIEW.duplicates[kingCity]).toBe('0a4d6b3a-3683-4695-be3a-ea4c9fd17567');
    // Leigh's two rows as captured: one start and one set of scores, and only one of the two against a registry team.
    const [kept, second] = ['65e1dbe1-509e-4ddc-a944-a08abdcc71e0', mercy].map((id) => contest('leigh', id));
    expect(second.date).toBe(kept.date);
    const points = (c: Contest) => sides(c).map((t) => t.sets.join('-')).sort();
    expect(points(second)).toEqual(points(kept));
    expect(kept.teams.map(slugOf).sort()).toEqual(['leigh', 'mercy-burlingame']);
    expect(second.teams.map(slugOf).sort()).toEqual(['leigh', null].sort());
  });

  it.each([
    { id: 'fb56c76d-b490-47b8-a27b-fee801642a87', day: '2026-10-20', teams: ['gonzales', 'king-city'], cites: /PCAL’s 2026 Mission Division schedule/ },
    { id: 'aea858ac-d5dd-4247-8fe1-94900b29e68c', day: '2026-08-29', teams: ['lincoln', 'santa-clara'], cites: /the day it was entered/ },
    { id: '748ee9e6-0ce5-4b6d-a3ff-e0c0ed717d0d', day: '2026-08-29', teams: ['santa-rosa', 'westmoor'], cites: /NorCal Tournament at Rancho Cotate/ },
  ])('$teams.0 and $teams.1: the day they played, not MaxPreps’', ({ id, day, teams, cites }) => {
    const f = m.ledger.LEDGER_VIEW.byContest.get(id)!;
    expect([f.home, f.away].sort()).toEqual(teams);
    expect(m.ledger.LEDGER_VIEW.dates[id]).toEqual({ dateKey: day, source: expect.stringMatching(cites) });
  });

  it('Lincoln made its Santa Clara row among its rows for Aug 29, and only that one has the day it was made', () => {
    const made = (c: Contest) => Date.parse(`${c.createdOn}Z`);
    const row = contest('lincoln', 'aea858ac-d5dd-4247-8fe1-94900b29e68c');
    expect([row.date.slice(0, 10), row.createdOn.slice(0, 10)]).toEqual(['2026-08-31', '2026-08-31']);
    const near = schedule('lincoln').filter((c) => c !== row && Math.abs(made(c) - made(row)) < 5 * 60_000);
    expect(near.filter((c) => c.date.startsWith('2026-08-29')).some((c) => made(c) < made(row))).toBe(true);
    expect(near.filter((c) => c.date.startsWith('2026-08-29')).some((c) => made(c) > made(row))).toBe(true);
  });

  it.each([
    // At one of the two schools, where MaxPreps has the other school or a neutral site.
    { id: 'f8692b39-71af-47e3-8a31-389a1da53995', home: 'mitty', away: 'valley-christian', at: 'host', capture: { school: 'mitty', note: '@Archbishop Mitty' } },
    { id: '1e7da4b4-8ccf-40e5-ad6c-ef8d61adc614', home: 'saint-francis', away: 'st-ignatius', at: 'host', capture: { school: 'saint-francis', note: '@ Saint Francis HS' } },
    { id: '89c2e64a-9768-4b2c-94a8-71a849f44d3a', home: 'watsonville', away: 'alisal', at: 'host', capture: null },
    { id: 'd776b84b-e0dd-45ad-aa28-05cfa16f20bf', home: 'pacific-grove', away: 'carmel', at: 'host', capture: null },
    // At neither, where MaxPreps has one of the two as host.
    { id: 'e2ac856f-4a02-44d1-9ad5-ff2dea06d606', home: 'harbor', away: 'santa-cruz', at: 'neutral', capture: null },
    { id: '0cae09b5-4489-42a9-87a1-b6b2119db69c', home: 'palma', away: 'castilleja', at: 'neutral', capture: { school: 'castilleja', note: '@ Gunn HS' } },
    { id: 'd2bcb8e3-624e-47e4-a377-61cd78acc9ca', home: 'north', away: 'palma', at: 'neutral', capture: null },
    { id: '44406603-f5da-4bea-a191-227e1c8a64c5', home: 'el-camino-real', away: 'santa-cruz', at: 'neutral', capture: null },
    { id: '022bdf85-2df3-4995-984e-7289a6b4f24d', home: 'mitty', away: 'xavier-college-prep', at: 'neutral', capture: { school: 'mitty', note: 'Bishop Gorman (NV) (Las Vegas NV)' } },
    { id: 'de03bbbb-17df-41aa-b7c1-b8c61e894850', home: 'mitty', away: 'redondo-union', at: 'neutral', capture: null },
    { id: 'c8cc0cb3-49d5-4786-a3d2-5c35179bdbce', home: 'marin-catholic', away: 'los-gatos', at: 'host', capture: null },
    { id: '1f0fed4f-7a14-46cf-a57a-c0bf28b49c55', home: 'san-jose', away: 'yerba-buena', at: 'host', capture: null },
  ])('$away and $home: the cited site ($at)', ({ id, home, away, at, capture }) => {
    expect(m.ledger.LEDGER_VIEW.byContest.get(id)).toMatchObject({ home, away });
    const { source, url, ...site } = m.ledger.LEDGER_VIEW.hosts[id];
    expect(site).toEqual(at === 'neutral' ? { home, neutral: true } : { home });
    expect(source).toMatch(/MaxPreps/);
    expect(url).toMatch(/^https:\/\/(?:www\.maxpreps\.com|www\.nfhsnetwork\.com\/events|docs\.google\.com\/document)\//);
    // The location note the citation reads, as captured.
    if (capture) expect(contest(capture.school, id).location).toBe(capture.note);
  });

  it('has the eight first-round matches CCS played at the better seed’s school there, which MaxPreps has at a neutral site', () => {
    const { byContest, hosts } = m.ledger.LEDGER_VIEW;
    const round = [...byContest].filter(([, f]) => f.dateKey === '2026-10-31' && f.host);
    expect(round.map(([, f]) => `${f.away} at ${f.home}`)).toEqual([
      'palo-alto at st-ignatius',
      'sacred-heart-cathedral at mitty',
      'mountain-view at cupertino',
      'hollister at los-altos',
      'mills at saratoga',
      'soledad at riordan',
      'seaside at stevenson',
      'half-moon-bay at monte-vista-christian',
    ]);
    for (const [id, f] of round) {
      const seeds = [...hosts[id].source.matchAll(/the No\. (\d+)/g)].map((s) => Number(s[1]));
      expect(seeds, `${f.away} at ${f.home}`).toHaveLength(2);
      expect(seeds[0], `${f.away} at ${f.home}`).toBeLessThan(seeds[1]);
      expect(hosts[id].source).toMatch(/MaxPreps lists the match at a neutral site$/);
      expect(hosts[id].url).toMatch(/^https:\/\/(?:cifccs\.org\/calendar\/Girls_Volleyball$|www\.nfhsnetwork\.com\/events\/)/);
    }
  });

  it('rejects the scrimmages MaxPreps’ own notes name, a slot never played and a match of the other Oak Grove', () => {
    const { rejected } = m.ledger.LEDGER;
    const scrimmages = Object.entries(rejected).filter(([, why]) => /: a scrimmage \(/.test(why));
    expect(scrimmages.map(([id]) => id.slice(0, 8)).sort()).toEqual(['22bde033', '26bd5c34', '2c1b909d', '8915986f', 'bcc209ca']);
    expect(contest('oak-grove', 'bcc209ca-473e-40ab-9693-78e06aa8be34').location).toMatch(/^scrimm+age$/i);
    expect(rejected['ef9fa0ae-dd53-48a1-b660-37e60bd9c8de']).toMatch(/never updated/);
    expect(rejected['9829ee6a-f5cd-4515-ac97-618088b6ee82']).toMatch(/Oak Grove of Ojai/);
  });

  it('gives Mercy Burlingame’s noon match of Sep 12 to Monte Vista Christian, as a reported result', () => {
    const id = 'c6bdaaa6-6275-4cb5-a9eb-6cbfb5984484';
    expect(m.ledger.LEDGER.rejected[id]).toMatch(/Monte Vista Christian/);
    expect(m.ledger.LEDGER_VIEW.listed).toEqual([
      expect.objectContaining({
        dateKey: '2026-09-12', time: '12:00', home: 'mercy-burlingame', away: 'monte-vista-christian',
        goals: { 'mercy-burlingame': 2, 'monte-vista-christian': 1 }, neutral: true, certainty: 'reported',
      }),
    ]);
    // Monta Vista as captured: five matches that day, two of them at noon; the row's score is the listing's.
    const day = schedule('monta-vista').filter((c) => c.date.startsWith('2026-09-12'));
    expect(new Set(day.map((c) => c.teams[0].contestId)).size).toBe(5);
    expect(new Set(day.filter((c) => c.date.endsWith('T12:00:00')).map((c) => c.teams[0].contestId)).size).toBe(2);
    expect(Object.fromEntries(contest('monta-vista', id).teams.map((t) => [slugOf(t), t.score]))).toEqual({ 'mercy-burlingame': 2, 'monta-vista': 1 });
  });
});

describe('last season’s volleyball matches', () => {
  /** A final of last season between two schools, `sets` each. */
  const row = (contestId: string, homeSets: number, awaySets: number) => {
    const side = (slug: string, score: number, homeAwayType: number) => {
      const t = m.teams.getTeamBySlug(slug)!;
      return { teamId: t.id, name: t.name, score, result: null, homeAwayType, contestType: 1, isForfeit: false, isTeamTBA: false, isDeleted: false };
    };
    return m.payload.ScheduleRowSchema.parse({
      contest: { contestId, date: '2025-09-10T18:00:00', teams: [side('homestead', homeSets, 0), side('gunn', awaySets, 1)] },
      calculatedFields: { contestId, contestState: 4, canonicalUrl: null, isDateTba: false, isTimeTba: false, contestDateInGMT: '2025-09-11T01:00:00', teamsCalculated: [] },
    });
  };

  it('leave out a level final, a score entered before the end, and count it unscored', () => {
    const { games, excluded } = m.prior.priorGamesFromFeeds(new Map([['homestead', [row('won', 3, 1), row('level', 1, 1)]], ['gunn', [row('level', 1, 1)]]]));
    expect(games.map((g) => g.contestId)).toEqual(['won']);
    expect(excluded).toMatchObject({ unscored: 1, excludedByConfig: 0 });
  });
});

describe('the volleyball registry', () => {
  it('links no si.com page: a school’s id there names one sport’s team, and the site reads si.com for no match', () => {
    expect(m.teams.TEAMS.filter((t) => t.external.sbliveTeamId || t.external.sbliveGamesUrl).map((t) => t.slug)).toEqual([]);
  });
});
