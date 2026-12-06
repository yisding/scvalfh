/**
 * The volleyball build (SCVAL_SPORT=volleyball; docs/MULTI-SPORT.md): its sport, its two leagues and registry,
 * its data files, its CCS block, its tiebreak stages and its stat line, read through the same modules a
 * volleyball build loads. Like tests/basketball.test.ts, this file sets the switch before importing anything
 * that reads it; vitest runs each test file in its own module graph, so field hockey's tests never see it.
 * update-data-volleyball.yml runs this file on what it fetched.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { Game } from '../lib/types';

import { REPO } from './helpers';

type Modules = {
  current: typeof import('../lib/sports/current');
  season: typeof import('../lib/season');
  format: typeof import('../lib/format');
  leagues: typeof import('../lib/leagues');
  teams: typeof import('../lib/teams');
  sections: typeof import('../lib/league-config/sections');
  data: typeof import('../lib/data');
  official: typeof import('../lib/official/schema');
  scvalFixtures: typeof import('../scripts/build-scval-volleyball-fixtures');
  bvalFixtures: typeof import('../scripts/build-bval-winter-fixtures');
  playerStats: typeof import('../lib/players/player-stats');
  statsSource: typeof import('../lib/sources/maxpreps-player-stats');
  statsView: typeof import('../components/teams/player-stats-view');
  jv: typeof import('../lib/jv/jv');
  jvRosters: typeof import('../lib/jv/jv-rosters');
  rosters: typeof import('../lib/players/rosters');
  captures: typeof import('../lib/players/roster-captures');
  clubs: typeof import('../lib/players/clubs');
  commits: typeof import('../lib/players/commits');
  jvProfiles: typeof import('../lib/jv/jv-profiles');
  instagram: typeof import('../lib/social/instagram');
  commitView: typeof import('../components/commits/commit-view');
  rosterView: typeof import('../components/teams/roster-view');
  expectations: typeof import('../scripts/lib/prerender-expectations');
  history: typeof import('../lib/history/history');
  order: typeof import('../lib/standings/order');
  classify: typeof import('../lib/classify');
  ccs: typeof import('../lib/sources/ccs');
  positions: typeof import('../components/words/position-words');
  describeGame: typeof import('../components/ui/describe-game');
  bracketsView: typeof import('../components/playoffs/tournament-brackets-view');
  bracketLink: typeof import('../components/playoffs/bracket-link');
};

let m: Modules;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'volleyball');
  vi.resetModules();
  m = {
    current: await import('../lib/sports/current'),
    season: await import('../lib/season'),
    format: await import('../lib/format'),
    leagues: await import('../lib/leagues'),
    teams: await import('../lib/teams'),
    sections: await import('../lib/league-config/sections'),
    data: await import('../lib/data'),
    official: await import('../lib/official/schema'),
    scvalFixtures: await import('../scripts/build-scval-volleyball-fixtures'),
    bvalFixtures: await import('../scripts/build-bval-winter-fixtures'),
    // Each validates its bundled data/volleyball/ file at import.
    playerStats: await import('../lib/players/player-stats'),
    statsSource: await import('../lib/sources/maxpreps-player-stats'),
    statsView: await import('../components/teams/player-stats-view'),
    jv: await import('../lib/jv/jv'),
    jvRosters: await import('../lib/jv/jv-rosters'),
    rosters: await import('../lib/players/rosters'),
    captures: await import('../lib/players/roster-captures'),
    clubs: await import('../lib/players/clubs'),
    commits: await import('../lib/players/commits'),
    jvProfiles: await import('../lib/jv/jv-profiles'),
    instagram: await import('../lib/social/instagram'),
    commitView: await import('../components/commits/commit-view'),
    rosterView: await import('../components/teams/roster-view'),
    expectations: await import('../scripts/lib/prerender-expectations'),
    history: await import('../lib/history/history'),
    order: await import('../lib/standings/order'),
    classify: await import('../lib/classify'),
    ccs: await import('../lib/sources/ccs'),
    positions: await import('../components/words/position-words'),
    describeGame: await import('../components/ui/describe-game'),
    bracketsView: await import('../components/playoffs/tournament-brackets-view'),
    bracketLink: await import('../components/playoffs/bracket-link'),
  };
});

describe('the volleyball sport switch', () => {
  it('is girls varsity volleyball, fall 2026, with its data under data/volleyball/', () => {
    const { SPORT, MAXPREPS_SPORT_SEASON, SPORT_AUDIENCE, DATA_DIR, IS_FIELD_HOCKEY, IS_BASKETBALL, IS_VOLLEYBALL, HAS_RECRUITING } = m.current;
    expect(SPORT.id).toBe('volleyball');
    expect(MAXPREPS_SPORT_SEASON?.sportSeasonId).toBe('9f2e0dd1-c299-4f3e-8e0e-744d108b6db7');
    expect(MAXPREPS_SPORT_SEASON?.allSeasonId).toBe('2059473e-9a9c-400b-b1e2-9a119e64e597');
    expect(MAXPREPS_SPORT_SEASON?.jvSportSeasonId).toBe('d23401c4-759f-41af-b044-94497d049dd1');
    expect(MAXPREPS_SPORT_SEASON?.genderSport).toBe('girls,volleyball');
    expect(SPORT_AUDIENCE).toBe('girls varsity volleyball');
    expect(DATA_DIR).toBe('data/volleyball');
    expect([IS_FIELD_HOCKEY, IS_BASKETBALL, IS_VOLLEYBALL, HAS_RECRUITING]).toEqual([false, false, true, true]);
  });

  it('scores sets, never ends level, has no overtime, and prints a record as W-L', () => {
    const { SPORT } = m.current;
    expect(SPORT.scoring).toMatchObject({
      allowsTies: false, overtime: 'none', tiebreak: null, unit: 'set', forAbbr: 'SW', againstAbbr: 'SL', diffAbbr: 'SD',
    });
    // lib/format reads the inlined SCVAL_SPORT, not the sport definition: the two must agree.
    expect(m.format.SPORT_HAS_NO_TIES).toBe(!SPORT.scoring.allowsTies);
    expect(m.format.SPORT_OVERTIME_IS_SUDDEN_VICTORY).toBe(false);
    expect(m.format.recordString({ w: 4, l: 1, t: 0 })).toBe('4-1');
    // A two-set split a tournament records is never hidden.
    expect(m.format.recordString({ w: 4, l: 1, t: 1 })).toBe('4-1-1');
  });

  it('derives the season words and source links from the volleyball definition', () => {
    expect(m.season.SEASON_DISPLAY).toBe('Fall 2026');
    expect(m.season.BOOTSTRAP_URL).toBe('https://www.maxpreps.com/ca/volleyball/');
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
    // Fitted on the finished 2026 season (lib/sports/volleyball.ts), so the Elo board adds no caveat.
    expect(m.current.SPORT.ratings.provisionalNote).toBeNull();
  });
});

describe('SCVAL and BVAL girls volleyball', () => {
  it('covers SCVAL, BVAL, the WCAL and the WBAL, in one section and one region', () => {
    expect(m.leagues.LEAGUE_IDS).toEqual(['scval', 'bval', 'wcal', 'wbal']);
    expect(m.sections.SECTIONS.map((s) => s.id)).toEqual(['ccs']);
    expect(m.sections.REGIONS.map((r) => r.id)).toEqual(['norcal']);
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
    expect(m.teams.TEAMS).toHaveLength(60);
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
      for (const d of league.divisions) expect(m.leagues.publishesNoSchedule(d)).toBe(false);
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
    for (const stage of ['set-points', 'second-meeting'] as const) expect(m.leagues.UNCOMPUTABLE_STAGES.has(stage)).toBe(true);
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
    expect(m.sections.CCS!.autoQualifiers).toEqual({ scval: 4, bval: 6, wcal: 1, wbal: 4, atLarge: null, total: null });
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
    const built = m.bvalFixtures.buildBundle();
    expect(m.official.serializeBundle(built)).toBe(readFileSync(path.join(REPO, 'data/volleyball/official/bval-2026.json'), 'utf8'));
    const count = (division: string) => built.fixtures.filter((f) => f.division === division).length;
    expect(['mt-hamilton', 'santa-teresa', 'almaden-valley', 'west-valley'].map(count)).toEqual([30, 30, 30, 56]);
    expect(built.transcribedOn).toBe('2026-11-14');
    const text = readFileSync(path.join(REPO, 'tests/fixtures/official/source/bval-volleyball-girls-santa-teresa-2026.txt'), 'utf8');
    expect(text).toContain('Santa Teresa 2nd Place @ West Valley Division Champion');
    const parsed = m.bvalFixtures.parseDivisionText('santa-teresa', text);
    expect(parsed.games.some((g) => /Place|Champion/.test(`${g.away} ${g.home}`))).toBe(false);
    expect(parsed.revisedOn).toBe('5/26/26');
  });
});

describe('the bundled volleyball data', () => {
  it('loads a snapshot of the 60 teams, every SCVAL and BVAL league match from an official fixture', () => {
    const snapshot = m.data.getSnapshot();
    expect(snapshot.season.genderSport).toBe('girls,volleyball');
    expect(snapshot.teams).toHaveLength(60);
    // The loader turns a fixture with no contest into a listed game, so every league row traces to a fixture.
    const counted = snapshot.games.filter((x) => x.countsFor !== null);
    const own = new Set(['wcal', 'foothill', 'skyline']);
    const league = counted.filter((x) => !own.has(x.countsFor!));
    expect(league.length).toBeGreaterThan(200);
    expect(league.length).toBeLessThanOrEqual(244);
    // The WCAL and the WBAL are read by membership, and their double round robins were played out: 30 WCAL
    // matches, 42 in Foothill and 30 in Skyline, the counts of the leagues' own schedules.
    const by = (division: string) => counted.filter((x) => x.countsFor === division).length;
    expect([by('wcal'), by('foothill'), by('skyline')]).toEqual([30, 42, 30]);
    for (const g of counted) expect(g.postseason, g.contestId).toBeNull();
    // A league match is one of the schedule's fixtures, on its day or the day MaxPreps has it (Lynbrook at
    // Saratoga, a Sep 23 fixture, is on MaxPreps as a league match of Aug 31), and never a postseason game.
    for (const g of league) {
      expect(g.postseason, g.contestId).toBeNull();
      expect(g.dateKey < '2026-10-29', g.contestId).toBe(true);
    }
  });

  it('never tags a state championship match as a CCS game', () => {
    const state = m.data.getSnapshot().games.filter((g) => /CIF State/.test(g.bracket?.tournament ?? ''));
    for (const g of state) {
      expect(g.postseason, g.contestId).toMatchObject({ kind: 'other', via: 'maxpreps-bracket' });
      expect(m.describeGame.postseasonTagOf(g)).toBe('CIF State');
    }
    const ccs = m.data.getSnapshot().games.filter((g) => /Central Coast Section/.test(g.bracket?.tournament ?? ''));
    for (const g of ccs) expect(g.postseason?.kind, g.contestId).toBe('ccs');
  });

  // Whatever the day's data is (update-data-volleyball.yml runs this file on what it fetched): the published
  // brackets are whole, every one is drawn (a SoCal-only CIF division aside), and every bracket game of ours has its card.
  it('holds the published brackets whole, and draws one per division', () => {
    const snapshot = m.data.getSnapshot();
    const brackets = snapshot.playoffs!.brackets ?? [];
    expect(brackets.length).toBeGreaterThan(0);
    expect(new Set(brackets.map((b) => b.bracketId)).size).toBe(brackets.length);
    const drawn = m.bracketsView.tournamentBracketsView(brackets, snapshot.games, m.data.getToday());
    expect(new Set(drawn.brackets.map((b) => b.id)).size).toBe(drawn.brackets.length);
    // CIF State first, then the CCS; every division drawn, ours in it or not (2026-11-29).
    const events = drawn.brackets.map((b) => b.event);
    expect(events).toEqual([...events].sort((a, b) => (a === b ? 0 : a === 'cif' ? -1 : 1)));
    expect(drawn.brackets.length).toBe(brackets.filter((b) => !(b.event === 'cif' && /\bSoCal\b/i.test(b.name))).length);
    for (const b of drawn.brackets) {
      const slugs = b.rounds.flatMap((r) => r.ties.flatMap((t) => t.lines.map((l) => l.slug))).filter((slug) => slug !== null);
      for (const slug of slugs) expect(m.teams.getTeamBySlug(slug), `${b.name} ${slug}`).toBeDefined();
      // A round's games feed the next two to one, once the opening round's byes are set aside.
      b.rounds.slice(1, -1).forEach((r, i) => {
        if (b.event === 'ccs' || i < b.rounds.length - 3) expect(r.ties.length, `${b.name} ${r.name}`).toBe(b.rounds[i + 2].ties.length * 2);
      });
    }
  });

  it('links every published bracket game of ours to its card on /playoffs', () => {
    const snapshot = m.data.getSnapshot();
    const drawn = m.bracketsView.tournamentBracketsView(snapshot.playoffs!.brackets, snapshot.games, m.data.getToday());
    const cards = new Map(drawn.brackets.flatMap((b) => b.rounds.flatMap((r) => r.ties.map((t) => [t.contestId, { id: t.id, event: b.event }] as const))));
    const inBrackets = new Set((snapshot.playoffs!.brackets ?? []).flatMap((b) => b.matchups.map((x) => x.contestId)));
    const ours = snapshot.games.filter((g) => g.bracket?.published && inBrackets.has(g.contestId));
    expect(ours.length).toBeGreaterThan(0);
    for (const g of ours) {
      const card = cards.get(g.contestId);
      expect(card, g.contestId).toBeDefined();
      expect(m.bracketLink.getBracketLink(g), g.contestId).toMatchObject({
        href: `/playoffs#${card?.id}`,
        label: card?.event === 'cif' ? 'CIF State bracket' : 'CCS bracket',
      });
    }
    // Every CCS game and every CIF State game the snapshot holds is in a bracket that was read.
    for (const g of snapshot.games.filter((x) => x.bracket?.published && x.postseason?.via === 'maxpreps-bracket')) {
      expect(inBrackets.has(g.contestId), `${g.dateKey} ${g.away.name} at ${g.home.name}`).toBe(true);
    }
  });

  it('holds a stats entry, a roster and a JV entry for every team, and last season’s archive of all four leagues', () => {
    for (const team of m.teams.TEAMS) {
      expect(m.playerStats.getTeamPlayerStats(team.slug), team.slug).toBeDefined();
      expect(m.rosters.getEnrichedTeamRoster(team.slug), team.slug).toBeDefined();
    }
    expect(m.jv.getJvFile().teams).toHaveLength(60);
    expect(m.history.getAvailableHistoryLeagues().map((l) => l.id)).toEqual(['scval', 'bval', 'wcal', 'wbal']);
    expect(m.history.getUnavailableHistoryLeagues().map((l) => l.id)).toEqual([]);
    // BVAL's 2025-26 Santa Teresa had co-champions, Lincoln and Pioneer at 13-1 (the league's standings sheet).
    expect(m.history.getHistoryChampions('bval').map((c) => c.row.slug)).toEqual(['leland', 'lincoln', 'pioneer', 'santa-teresa']);
    // The El Camino JV document prints one player's year as "7": no grade is stored for her.
    const jv = m.history.getHistoryAwards('el-camino', 'jv');
    expect(jv?.firstTeam.find((p) => p.player === 'Kaylan Shab')).toMatchObject({ slug: 'saratoga', year: null });
  });

  it('holds the JV lists 13 schools publish themselves, and shows one where it is the fuller list', () => {
    const file = m.captures.readJvSiteRosters();
    expect(file.teams.map((t) => t.slug)).toEqual([
      'cupertino',
      'los-gatos',
      'monta-vista',
      'palo-alto',
      'fremont',
      'gunn',
      'lynbrook',
      'santa-clara',
      'saratoga',
      'branham',
      'leland',
      'willow-glen',
      'yerba-buena',
    ]);
    expect(file.teams.reduce((n, t) => n + t.players.length, 0)).toBe(173);
    for (const t of file.teams) {
      expect(t.season, t.slug).toBe('2026-27');
      expect(t.seasonEvidence.length, t.slug).toBeGreaterThan(30);
      expect(t.checkedOn <= file.capturedAt, t.slug).toBe(true);
      expect(`${t.readUrl} ${t.pageUrl}`, t.slug).not.toMatch(/maxpreps/);
      for (const p of t.players) {
        expect(p.name, t.slug).not.toBe(p.name.toLowerCase());
        expect(p.name, t.slug).not.toBe(p.name.toUpperCase());
      }
    }
    // Held as a rule, not as the MaxPreps JV pages of one day (the weekly roster refresh rewrites them): a school's own
    // list is always shown or offered, MaxPreps' is the other source exactly when its page lists a JV player, the fuller
    // list is the one shown, and a team has a JV roster exactly when either source lists its players.
    const listedOnMaxPreps = (slug: string) => {
      const e = m.captures.readRosterCapture('jv').teams.find((t) => t.slug === slug);
      return !!e && (e.status === 'ok' || e.status === 'carried-forward') && e.players.length > 0 && !!e.rosterUrl && !!e.fetchedAt;
    };
    const site = new Set(file.teams.map((t) => t.slug));
    for (const slug of site) {
      const r = m.jvRosters.getJvRoster(slug as never)!;
      expect(r, slug).not.toBeNull();
      // MaxPreps' is named as the other list only when it lists a JV player who is not on varsity (Yerba Buena's lists none).
      const onMaxPreps = m.rosters.getJvSquad(slug as never)!.lists.find((l) => l.source === 'maxpreps')?.count ?? 0;
      if (onMaxPreps > 0) expect(listedOnMaxPreps(slug), slug).toBe(true);
      expect([r.source, r.other?.source ?? 'none'].sort(), slug).toEqual(onMaxPreps > 0 ? ['maxpreps', 'school-site'] : ['none', 'school-site']);
      if (r.other) expect(r.players.length >= r.other.count, slug).toBe(true);
    }
    for (const t of m.teams.TEAMS) {
      expect(m.jvRosters.getJvRoster(t.slug) !== null, t.slug).toBe(site.has(t.slug) || listedOnMaxPreps(t.slug));
    }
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
    const { hittingPercent, threeDecimals, totalBlocks } = m.statsView;
    expect(threeDecimals(hittingPercent(20, 4, 60)!)).toBe('.267');
    expect(threeDecimals(hittingPercent(2, 5, 60)!)).toBe('-.050');
    expect(threeDecimals(1)).toBe('1.000');
    expect(hittingPercent(3, 1, 0)).toBeNull();
    expect(totalBlocks(5, 4)).toBe(7);
    expect(totalBlocks(null, null)).toBeNull();
  });

  it('builds the team page’s four tables, rates per set, for a team with a full sheet', () => {
    const team = m.teams.TEAMS.map((t) => m.playerStats.getTeamPlayerStats(t.slug)!).find((t) => t.tracked.field.length === 13);
    expect(team, 'a team tracking every volleyball stat').toBeDefined();
    const view = m.statsView.buildPlayerStatsView(team!.slug, [], team!)!;
    expect(view.tables?.map((t) => t.id)).toEqual(['attacking', 'serving', 'defense', 'passing']);
    expect(view.tables?.[0].table.columns.map((c) => c.label)).toEqual(['SP', 'K', 'K/S', 'E', 'Hit%']);
    expect(view.ratesPerSet).toBe(true);
    expect(view.goalies).toEqual([]);
  });

  it('names MaxPreps’ volleyball positions, and the all-league documents’ spellings', () => {
    expect(m.positions.positionWords(['OH', 'DS'])).toBe('Outside hitter / Defensive specialist');
    expect(m.positions.positionFromText('Lib')).toBe('Libero');
    expect(m.positions.positionFromText('S/Opp')).toBe('Setter / Opposite');
    expect(m.positions.positionFromText('Pin')).toBe('Pin');
  });
});

describe('the volleyball recruiting research (data/volleyball/{clubs,commits,rosters-enrichment,jv-profiles}.json)', () => {
  it('has the recruiting pages and no club calendar', () => {
    expect([m.current.HAS_RECRUITING, m.current.HAS_CLUB_CALENDAR]).toEqual([true, false]);
    expect(m.expectations.FIXED_PAGES).toEqual(expect.arrayContaining(['clubs', 'commits', 'recruiting']));
    expect(m.expectations.FIXED_PAGES).not.toContain('club-calendar');
    expect(m.expectations.SKIPPED_ROUTES).toContain('/club-calendar');
    expect(m.expectations.SKIPPED_ROUTES).not.toContain('/clubs');
  });

  it('has no National Hockey Festival: its pages are skipped and none is expected (DESIGN §35)', () => {
    expect(m.current.HAS_FESTIVAL).toBe(false);
    expect(m.expectations.FIXED_PAGES.filter((p) => p === 'festival' || p.startsWith('festival/'))).toEqual([]);
    expect(m.expectations.SKIPPED_ROUTES).toEqual(
      expect.arrayContaining([
        '/festival',
        '/festival/schedule',
        '/festival/clubs',
        '/festival/clubs/:club',
        '/festival/teams/:team',
        '/festival/:division',
      ]),
    );
  });

  it('has no Shooting Star Thanksgiving either: its pages are skipped and none is expected (DESIGN §37)', () => {
    expect(m.expectations.FIXED_PAGES.filter((p) => p === 'shootingstar' || p.startsWith('shootingstar/'))).toEqual([]);
    expect(m.expectations.SKIPPED_ROUTES).toEqual(
      expect.arrayContaining([
        '/shootingstar',
        '/shootingstar/schedule',
        '/shootingstar/clubs',
        '/shootingstar/clubs/:club',
        '/shootingstar/teams/:team',
        '/shootingstar/:division',
      ]),
    );
  });

  it('has no Winter Escape or Sunshine Showcase page either (DESIGN §38)', () => {
    expect(m.expectations.FIXED_PAGES.filter((p) => p === 'winterescape' || p === 'sunshine')).toEqual([]);
    expect(m.expectations.SKIPPED_ROUTES).toEqual(expect.arrayContaining(['/winterescape', '/sunshine']));
  });

  it('loads the clubs through the validating loader: every tie joins a varsity row of a club in the file', () => {
    const file = m.clubs.getClubsFile();
    expect(file.season).toBe('26-27');
    expect(file.clubs.length).toBeGreaterThanOrEqual(30);
    expect(file.affiliations.length).toBeGreaterThanOrEqual(240);
    // JV ties since 2026-11-27: the NCVA Power League's rosters (data/volleyball/club-rosters.json) list JV players too.
    expect(file.jvAffiliations.length).toBeGreaterThan(0);
    for (const a of [...file.affiliations, ...file.jvAffiliations]) {
      expect(m.clubs.getClub(a.club), a.club).toBeDefined();
      expect(m.clubs.getAffiliatedPlayer(a).fullName).toBe(a.fullName);
    }
    for (const a of file.jvAffiliations) expect(m.clubs.getAffiliatedPlayer(a).level, a.fullName).toBe('jv');
    // The areas searched for every club; the others say they were not.
    expect(m.clubs.SEARCHED_REGIONS).toEqual(['peninsula', 'south-bay']);
    // The largest clubs around these schools each have a page.
    for (const slug of ['mountain-view-volleyball-club', 'vision-volleyball-club', 'academy-volleyball', 'panda-volleyball-club']) {
      expect(m.clubs.getClubAffiliations(slug).length, slug).toBeGreaterThan(20);
    }
  });

  it('lists the twelve commitments found, three signed, and names a sport only when it is not volleyball', () => {
    const commitments = m.commits.getCommitments();
    expect(commitments.map((c) => `${c.fullName}: ${c.college} ${c.sport} ${c.status}`).sort()).toEqual([
      'Aanya Hotha: penn volleyball committed',
      'Abby Cardenas: uc-irvine volleyball committed',
      'Chayse Courtney: stanford volleyball committed',
      'Eileen Pfeffer: nevada volleyball signed',
      'Emi Yu-Yang: hamilton volleyball committed',
      'Katie Hamburger: tulane beach-volleyball committed',
      'Kylee Mark: cal-poly volleyball committed',
      'Maura Hambly: cal volleyball signed',
      'Orli Jones: portland volleyball committed',
      'Sophia Giles: santa-clara softball signed',
      'Stella Broshear: loyola-marymount beach-volleyball committed',
      'Whitney Fleming: uc-riverside volleyball committed',
    ]);
    // The WCAL and the WBAL, added on 2026-11-14, hold five of them.
    expect(new Set(commitments.map((c) => c.teamSlug))).toEqual(
      new Set(['palo-alto', 'saratoga', 'monta-vista', 'homestead', 'mitty', 'saint-francis', 'st-ignatius', 'valley-christian', 'notre-dame-san-jose', 'kings-academy']),
    );
    const line = (name: string) => {
      const c = commitments.find((x) => x.fullName === name)!;
      return m.commitView.playerCommitLine(c.teamSlug, c.playerId)!;
    };
    expect(line('Maura Hambly')).toMatchObject({ label: 'Signed', sport: null, srLabel: 'college signing' });
    expect(line('Katie Hamburger')).toMatchObject({ label: 'Committed', sport: 'beach volleyball' });
    expect(m.commitView.ledeWords(41, [])).toContain('volleyball or any other');
  });

  it('links recruiting pages on the varsity overlay and the JV lists, a volleyball profile naming no sport', () => {
    const profiles = m.rosters.getAllEnrichedRosters().flatMap((t) => t.players.flatMap((p) => p.profiles));
    expect(profiles.length).toBeGreaterThanOrEqual(440);
    expect(profiles.every((p) => p.sport !== 'volleyball')).toBe(true);
    expect(new Set(profiles.map((p) => p.platform))).toEqual(new Set(['hudl', 'maxpreps', 'ncsa', 'sportsrecruits']));
    expect(m.rosterView.profileLabel({ platform: 'hudl' })).toBe('Hudl profile');
    expect(m.rosterView.profileLabel({ platform: 'sportsrecruits', sport: 'softball' })).toBe('SportsRecruits softball profile');
    const jv = m.jvProfiles.getJvProfilesFile();
    expect(jv.teams.length).toBeGreaterThanOrEqual(10);
    expect(jv.teams.flatMap((t) => t.players).every((p) => p.profiles.every((x) => x.platform !== 'maxpreps'))).toBe(true);
  });

  it('links the clubs’ own Instagram accounts and the teams’ where one was found', () => {
    const file = m.instagram.getInstagramFile();
    expect(file.teams.length).toBeGreaterThanOrEqual(10);
    expect(m.instagram.getTeamInstagram('los-gatos')?.handle).toBe('losgatosvolleyball');
    expect(file.clubs.length).toBeGreaterThanOrEqual(20);
    expect(m.instagram.getClubInstagram('mountain-view-volleyball-club')?.handle).toBe('mvvcvolley');
  });
});

describe('MaxPreps\' "Player #N" stand-ins (lib/players/placeholder-name.ts)', () => {
  it('no roster row reads "null", and every unnamed stand-in reads "Player #N" under its own number', () => {
    for (const t of m.rosters.getAllEnrichedRosters()) {
      for (const p of t.players) {
        expect(p.fullName, t.slug).not.toMatch(/\bnull\b/);
        if (p.firstName === null && /^Player #/.test(p.fullName)) expect(p.fullName, t.slug).toBe(`Player #${p.jersey}`);
      }
    }
  });

  it("names Gilroy's #11 and #12 from the team's own Hudl roster, on the roster, its sources, the stats and the box score", () => {
    // The Hudl names apply while MaxPreps' own rows are still "Player #N" stand-ins (they were on 2026-11-14); a weekly
    // roster refresh may bring MaxPreps' names, and then MaxPreps' row is the roster's. Held per row, whichever it is.
    const hudl: Record<string, [string, number | null, string | null]> = {
      '11': ['Anjelica Llamas', null, null],
      '12': ['Grace Gnagne', 9, 'MH'],
    };
    const raw = m.captures.readRosterCapture().teams.find((t) => t.slug === 'gilroy')!.players.filter((p) => p.jersey === '11' || p.jersey === '12');
    const standIns = raw.filter((p) => p.firstName === null).map((p) => p.jersey!);
    const named = m.rosters.getEnrichedTeamRoster('gilroy' as never)!.players.filter((p) => p.jersey === '11' || p.jersey === '12');
    for (const p of named) {
      if (standIns.includes(p.jersey!)) expect([p.fullName, p.grade, p.position], p.jersey!).toEqual(hudl[p.jersey!]);
      else expect(p.fullName, p.jersey!).toBe(raw.find((r) => r.jersey === p.jersey)!.fullName);
    }
    const view = m.rosterView.buildRosterView('gilroy' as never)!;
    expect(view.rows.filter((r) => r.nameElsewhere).map((r) => r.name).sort()).toEqual(standIns.map((j) => hudl[j][0]).sort());
    expect(view.rows.filter((r) => !r.nameElsewhere).every((r) => !/^Player #/.test(r.name))).toBe(true);
    const stats = m.playerStats.getTeamPlayerStats('gilroy' as never)!;
    for (const p of stats.players.filter((l) => standIns.includes(l.jersey!))) {
      expect([p.fullName, p.onRoster], p.jersey!).toEqual([hudl[p.jersey!][0], true]);
    }
    const box = stats.games!.flatMap((g) => g.players.filter((l) => standIns.includes(l.jersey!)));
    for (const l of box) expect(l.name, l.jersey ?? '').toBe(hudl[l.jersey!][0]);
  });

  it('leaves the stand-ins no source names as "Player #N", on the roster and on their stat lines', () => {
    // Mitty had five on 2026-11-14 (#4, #5, #9, #11, #18); which remain is the weekly roster refresh's to say. No overlay
    // names any of them, so every one MaxPreps still leaves unnamed reads "Player #N", here and on its stat lines.
    expect(m.rosters.placeholderNames('mitty' as never).size).toBe(0);
    const mitty = m.rosters.getEnrichedTeamRoster('mitty' as never)!.players.filter((p) => p.firstName === null);
    for (const p of mitty) expect(p.fullName).toBe(`Player #${p.jersey}`);
    const lines = m.playerStats.getTeamPlayerStats('mitty' as never)!.players.filter((p) => /^Player #/.test(p.fullName));
    expect(lines.every((p) => p.onRoster)).toBe(true);
  });
});
