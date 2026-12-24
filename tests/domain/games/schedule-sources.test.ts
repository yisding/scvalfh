/**
 * Games the feeds do not carry (owner decisions of 2026-11-14): a league's official fixture no source lists is on
 * the schedule as a game (src/domain/results/fixture-games.ts), a game an official source has is added from config
 * (the fixture ledger’s listings), a Section final is at the Section's site, and a playoff game is filed under its event.
 *
 * The rules are tested on games built here. Where a test reads what the site serves, it is the finished 2026 season
 * (tests/fixtures/field-hockey-2026-final, through src/store/season/), never the committed snapshot.
 */

import { beforeAll, describe, expect, it } from 'vitest';

import { classifyGame } from '../../../src/domain/games/classify';
import { gameHref, gameIdToParam, isOfficialContestId, officialContestId, paramToGameId } from '../../../src/domain/games/game-id';
import { LEDGER_VIEW } from '../../../src/domain/corrections/ledger';
import { getLeague } from '../../../src/catalog/leagues/leagues';
import { roundSiteOf, withRoundSite } from '../../../src/domain/postseason/round-site';
import { mergeJvAdded } from '../../../src/domain/levels/jv-added';
import { fixtureGame, withFixtureGames } from '../../../src/domain/results/fixture-games';
import { addedGame, stillUnmatched, withAddedGames } from '../../../src/domain/results/added-games';
import { applyResultCorrection } from '../../../src/domain/results/result-correction';
import { resolveResult } from '../../../src/domain/results/resolve-result';
import type { AddedGame, OfficialFixture } from '../../../src/model/game';
import { game } from '../../support/game-builder';
import { stubFinal2026Snapshot } from '../../support/helpers';
import { importSeason, type Season } from '../../support/season';

// src/store/season/, and the three views that import it, are loaded after the stub: no module here reads the committed snapshot.
stubFinal2026Snapshot();
let data: Season;
let dayGroups: typeof import('../../../src/site/features/schedule/day-summary').dayGroups;
let describeGame: typeof import('../../../src/site/shared/games/describe-game').describeGame;
let tournamentBracketView: typeof import('../../../src/site/shared/brackets/outside-tournament-bracket-view').tournamentBracketView;
beforeAll(async () => {
  data = await importSeason();
  ({ dayGroups } = await import('../../../src/site/features/schedule/day-summary'));
  ({ describeGame } = await import('../../../src/site/shared/games/describe-game'));
  ({ tournamentBracketView } = await import('../../../src/site/shared/brackets/outside-tournament-bracket-view'));
});

const FETCHED = '2026-11-14T12:00:00.000Z';

describe('an official fixture no source lists is a game on the schedule', () => {
  // PCAL's schedule has Santa Catalina at Greenfield on Oct 6; no feed has a contest for it. (The ledger lists it with
  // a reporter's score since 2026-12-22, below; the rule here is of the league's schedule alone.)
  const fixture: OfficialFixture = {
    id: 'pcal:2026-10-06:santa-catalina@greenfield', league: 'pcal', division: 'pcal', dateKey: '2026-10-06', time: '16:00',
    awayName: 'Santa Catalina', homeName: 'Greenfield', awaySlug: 'santa-catalina', homeSlug: 'greenfield', source: 'pcal-pdf',
  } as OfficialFixture;

  it('lists it with the schedule’s date, start and host, counted for its division, with no score', () => {
    const g = fixtureGame(fixture, '2026-11-14', FETCHED)!;
    expect(g.contestId).toBe('official:2026-10-06-santa-catalina-at-greenfield');
    expect([g.dateKey, g.dateLocal, g.isTimeTba]).toEqual(['2026-10-06', '2026-10-06T16:00:00', false]);
    expect([g.home.slug, g.away.slug, g.home.score, g.away.score]).toEqual(['greenfield', 'santa-catalina', null, null]);
    // Its day has passed: no score from any source, never 0-0.
    expect([g.status, g.countsFor, g.official?.fixtureId]).toEqual(['score-pending', 'pcal', fixture.id]);
    expect(classifyGame(g), 'src/domain/games/classify.ts: it is the league’s own fixture').toBe('pcal');
    expect(describeGame(g).note).toBe('On the league’s schedule for this day; no source has listed the game or a score.');
    expect(fixtureGame(fixture, '2026-10-01', FETCHED)!.status, 'before its day').toBe('scheduled');
    expect(resolveResult(g), 'no result until a source has a score').toBeNull();
  });

  it('has a URL of its own, and leaves a fixture with a school outside the registry a fixture', () => {
    expect(isOfficialContestId(officialContestId('2026-10-06', 'santa-catalina', 'greenfield'))).toBe(true);
    expect(paramToGameId(gameIdToParam('official:2026-10-06-santa-catalina-at-greenfield'))).toBe('official:2026-10-06-santa-catalina-at-greenfield');
    const outside = { ...fixture, id: 'x', awaySlug: null } as OfficialFixture;
    const out = withFixtureGames([], [fixture, outside], '2026-11-14', FETCHED);
    expect(out.listed.map((g) => g.contestId)).toEqual(['official:2026-10-06-santa-catalina-at-greenfield']);
    // Its page is at its slug: the date and the sides, which is its id without the prefix.
    expect(out.listed.map((g) => g.slug)).toEqual(['2026-10-06-santa-catalina-at-greenfield']);
    expect(gameHref(out.listed[0])).toBe('/game/2026-10-06-santa-catalina-at-greenfield');
    // A slug a stored game holds is not taken twice.
    const taken = { ...out.listed[0], contestId: 'sblive:1', official: undefined };
    expect(withFixtureGames([taken], [fixture], '2026-11-14', FETCHED).listed.map((g) => g.slug)).toEqual(['2026-10-06-santa-catalina-at-greenfield-2']);
    expect(out.rest).toEqual([outside]);
    // Once a game carries the fixture's stamp, the fixture adds nothing.
    const matched = { ...fixtureGame(fixture, '2026-11-14', FETCHED)!, contestId: '00000000-0000-4000-8000-00000000abcd' };
    expect(withFixtureGames([matched], [fixture], '2026-11-14', FETCHED).listed).toEqual([]);
  });

  it('is how the site reads a snapshot (the finished 2026 season’s): no bare fixture is left', () => {
    expect(data.getOfficialFixtures()).toEqual([]);
    const listed = data.getGames().filter((g) => isOfficialContestId(g.contestId) && g.official);
    expect(listed.length).toBeGreaterThan(0);
    for (const g of listed) expect(g.countsFor, g.contestId).toBe(g.official!.division);
  });

  it('is counted as the league’s own once the ledger lists it with a score', () => {
    const listing: AddedGame = {
      dateKey: '2026-10-06', time: '16:00', home: 'greenfield', away: 'santa-catalina', goals: { greenfield: 1, 'santa-catalina': 2 },
      forfeitBy: null, otPeriods: 0, from: 'derived', source: 'a reporter’s post', url: null, official: fixture.id,
    };
    const g = addedGame(listing, FETCHED)!;
    expect(g.official).toEqual({ scheduledDate: '2026-10-06', division: 'pcal', source: 'pcal-pdf', fixtureId: fixture.id, pass: 'same-date' });
    expect([g.status, g.countsFor, g.away.result]).toEqual(['final', 'pcal', 'W']);
    expect(addedGame({ ...listing, official: undefined }, FETCHED)!.countsFor, 'the PCAL counts its own schedule only').toBeNull();
    expect(addedGame({ ...listing, dateKey: '2026-10-07' }, FETCHED)!.official!.pass).toBe('rescheduled');
    expect(addedGame({ ...listing, home: 'santa-catalina', away: 'greenfield' }, FETCHED)!.official!.pass).toBe('same-date-swapped');
    // The fixture is that game now, so it is not missing as well.
    expect(stillUnmatched([g], [fixture])).toEqual([]);
    expect(stillUnmatched([], [fixture])).toEqual([fixture]);
    // A feed's own game of the fixture, on whatever day, leaves nothing to list.
    const fed = { ...game({ home: 'greenfield', away: 'santa-catalina', hs: 1, as: 2, date: '2026-10-08' }), official: g.official! };
    expect(withAddedGames([fed], FETCHED, [listing])).toEqual([fed]);
  });

  it('and so the PCAL’s table has no result missing at the end of the 2026 season', () => {
    expect(data.getMissingOfficialResults('pcal')).toEqual([]);
    const greenfield = data.getGames().find((g) => g.official?.fixtureId === fixture.id)!;
    expect([greenfield.contestId, greenfield.away.score, greenfield.home.score]).toEqual(['official:2026-10-06-santa-catalina-at-greenfield', 2, 1]);
  });
});

describe('a game an official source has and no feed lists (the fixture ledger’s listings)', () => {
  const forfeit: AddedGame = {
    dateKey: '2026-10-30', time: '18:00', home: 'poway', away: 'valley-center', goals: { poway: 0, 'valley-center': 1 },
    forfeitBy: 'poway', otPeriods: 0, from: 'cifss', certainty: 'reported', source: 'the Section’s listing', url: null,
  };

  it('records a forfeit as the Section lists it: counted in the league table, with its citation', () => {
    const g = addedGame(forfeit, FETCHED)!;
    expect([g.status, g.isForfeit, g.forfeitBy, g.decider, g.countsFor]).toEqual(['final', true, 'home', 'FORFEIT', 'palomar']);
    expect([g.home.result, g.away.result]).toEqual(['L', 'W']);
    expect(resolveResult(g)).toMatchObject({ winner: 'away', ending: 'forfeit', certainty: 'reported', basis: 'the Section’s listing' });
    expect(describeGame(g).sentence).toBe('Poway 0, Valley Center 1, final by forfeit.');
  });

  it('lists a game with no published score without one, and files a postseason game as postseason', () => {
    const semi: AddedGame = { dateKey: '2026-10-31', time: null, home: 'davis', away: 'chico', goals: null, forfeitBy: null, otPeriods: 0, from: 'derived', neutral: true, note: 'Chico won', source: 's', url: null };
    const g = addedGame(semi, FETCHED)!;
    expect([g.status, g.home.score, g.away.score, g.site, g.venue.text]).toEqual(['score-pending', null, null, 'neutral', 'Chico won']);
    expect(g.postseason?.kind, 'src/domain/games/classify.ts: the EAL’s postseason window').toBe('league-postseason');
    expect(g.countsFor).toBeNull();
    expect(resolveResult(g)).toBeNull();
  });

  it('keeps a third meeting of two division mates out of the league table when it is marked nonLeague', () => {
    const third: AddedGame = {
      dateKey: '2026-10-13', time: '16:45', home: 'homestead', away: 'cupertino', goals: { homestead: 3, cupertino: 0 },
      forfeitBy: null, otPeriods: 0, from: 'derived', nonLeague: true, source: 's', url: null,
    };
    const g = addedGame(third, FETCHED)!;
    expect([g.status, g.isLeague, g.leagueDivision, g.countsFor, g.home.result]).toEqual(['final', false, 'de-anza', null, 'W']);
    expect(addedGame({ ...third, nonLeague: undefined }, FETCHED)!.countsFor).toBe('de-anza');
  });

  it('goes only into a file that could hold it, and steps aside when a feed lists the pair that day', () => {
    const poway = game({ home: 'poway', away: 'del-norte', hs: 1, as: 0, date: '2026-10-20' });
    const vc = game({ home: 'valley-center', away: 'del-norte', hs: 0, as: 1, date: '2026-10-21' });
    expect(withAddedGames([poway, vc], FETCHED, [forfeit]).map((g) => g.contestId)).toContain('official:2026-10-30-valley-center-at-poway');
    // A capture from before the game, or one without both schools' games, is left alone.
    const early = [poway, vc];
    expect(withAddedGames(early, '2026-10-22T12:00:00.000Z', [forfeit])).toBe(early);
    const partial = [poway];
    expect(withAddedGames(partial, FETCHED, [forfeit])).toBe(partial);
    const listed = [poway, vc, game({ home: 'poway', away: 'valley-center', hs: 0, as: 1, date: '2026-10-30' })];
    expect(withAddedGames(listed, FETCHED, [forfeit])).toBe(listed);
  });

  it('puts a game reported before its day on the schedule from the day it was reported, scheduled', () => {
    const poway = game({ home: 'poway', away: 'del-norte', hs: 1, as: 0, date: '2026-10-20' });
    const vc = game({ home: 'valley-center', away: 'del-norte', hs: 0, as: 1, date: '2026-10-21' });
    const ahead: AddedGame = { ...forfeit, dateKey: '2026-11-20', goals: null, forfeitBy: null, from: 'derived', reportedOn: '2026-11-14' };
    const out = withAddedGames([poway, vc], FETCHED, [ahead]);
    const g = out.find((x) => x.contestId === 'official:2026-11-20-valley-center-at-poway');
    expect([g?.status, g?.home.score, g?.away.score]).toEqual(['scheduled', null, null]);
    // Not into a capture from before the report, and not without `reportedOn` (an earlier capture never saw it).
    expect(withAddedGames([poway, vc], '2026-11-13T12:00:00.000Z', [ahead])).toHaveLength(2);
    expect(withAddedGames([poway, vc], FETCHED, [{ ...ahead, reportedOn: undefined }])).toHaveLength(2);
  });

  it('lists the JV game a reported game comes with until a JV game of the pair is listed near its day', () => {
    const ahead: AddedGame = {
      ...forfeit, dateKey: '2026-11-20', goals: null, forfeitBy: null, from: 'derived', reportedOn: '2026-11-14',
      jv: { dateKey: '2026-11-20', time: '16:30' },
    };
    const [g] = mergeJvAdded({ games: [], added: [ahead], today: '2026-11-14', fetchedAt: FETCHED }).games;
    expect([g.contestId, g.dateLocal, g.status, g.home.score]).toEqual(['added-jv:2026-11-20-valley-center-at-poway', '2026-11-20T16:30:00', 'scheduled', null]);
    expect(mergeJvAdded({ games: [], added: [ahead], today: '2026-11-13', fetchedAt: FETCHED }).added).toEqual([]);
    const listed = game({ home: 'valley-center', away: 'poway', date: '2026-11-21' });
    expect(mergeJvAdded({ games: [listed], added: [ahead], today: '2026-11-14', fetchedAt: FETCHED }).added).toEqual([]);
  });

  it('puts the 2026 EAL Super Regional’s five unlisted games on the schedule, none with a score', () => {
    const day = data.getGames({ date: '2026-10-31' }).filter((g) => g.postseason?.kind === 'league-postseason');
    expect(day.map((g) => [g.away.slug, g.home.slug].join(' v ')).sort()).toEqual([
      'bella-vista v davis', 'bella-vista v lassen', 'bella-vista v pleasant-valley', 'chico v davis', 'chico v pleasant-valley', 'corning v chico', 'lassen v corning',
    ]);
    for (const g of day.filter((x) => isOfficialContestId(x.contestId))) expect([g.status, g.home.score], g.contestId).toEqual(['score-pending', null]);
    expect(LEDGER_VIEW.listed.every((a) => a.source.trim() !== '')).toBe(true);
  });
});

describe('a result whose source names the tiebreak winner and no tally', () => {
  // Granite Hills 1, Hilltop 0 on MaxPreps (Oct 30); East County Sports: won in the overtime procedure.
  it('is level in play, won in the shootout, with no tally read in from another listing', () => {
    const id = 'dbac5f77-1d98-4463-9b49-739a7943446b';
    const mp = game({ home: 'granite-hills', away: 'hilltop', hs: 1, as: 0, league: false, date: '2026-10-30', contestId: id });
    const withSi = { ...mp, provenance: { ...mp.provenance, scoreConflict: { sblive: { home: 2, away: 1 }, note: 'Sources disagree.' } } };
    const g = applyResultCorrection(withSi);
    expect([g.home.score, g.away.score, g.otPeriods, g.decider, g.shootout]).toEqual([0, 0, 1, 'SO', null]);
    expect([g.home.result, g.away.result]).toEqual(['W', 'L']);
    expect(describeGame(g).sentence).toBe('Granite Hills 0, Hilltop 0, final; Granite Hills won in a shootout.');
  });
});

describe('where a postseason game is, and where it is filed', () => {
  it('puts a San Diego Section final at La Jolla High School, a neutral site, whoever a feed lists as host', () => {
    const final = game({
      home: 'bishops', away: 'canyon-hills', date: '2026-11-14', league: false, contestTypes: { home: 4, away: 4 },
      postseason: { kind: 'section-playoffs', leagueId: 'city', via: 'contest-type-4' },
    });
    expect(roundSiteOf(final)).toBe('La Jolla High School');
    const placed = withRoundSite(final);
    expect([placed.site, placed.venue.text]).toEqual(['neutral', 'La Jolla High School']);
    expect(withRoundSite(placed)).toBe(placed);
    // An earlier round has no single site: it stays where the feed has it.
    const semi = { ...final, dateKey: '2026-11-10' };
    expect(withRoundSite(semi)).toBe(semi);
  });

  it('files a playoff game between two teams of one conference under the Section’s playoffs, not the conference', () => {
    const groups = dayGroups(data.getGames({ date: '2026-11-14' }));
    const playoffs = groups.find((g) => g.name === 'San Diego Section playoffs');
    // MaxPreps has listed either school as host, so the pair is matched in either order.
    expect(playoffs?.games.some((g) => [g.home.slug, g.away.slug].sort().join() === 'bishops,canyon-hills')).toBe(true);
    expect(groups.find((g) => g.leagueId === 'city')).toBeUndefined();
  });

  it('counts a game the config names a league game though MaxPreps types it a tournament game', () => {
    // Granite Hills at Southwest, Oct 16 (ee4e4cd0): on the Metro Conference schedule, typed tournament.
    const g = data.getGameById('ee4e4cd0-2ca9-4134-a6d8-af29ca742019')!;
    expect([g.contestTypes.home, g.countsFor]).toEqual([2, 'metro-south-bay']);
    const rows = data.getSnapshot().standings.filter((r) => r.division === 'metro-south-bay');
    expect(Object.fromEntries(rows.map((r) => [r.slug, `${r.computed.w}-${r.computed.l}`]))).toEqual({
      'granite-hills': '6-0', hilltop: '4-2', 'el-capitan': '2-4', southwest: '0-6',
    });
  });
});

describe('the EAL Super Regional as a bracket (src/site/shared/brackets/outside-tournament-bracket-view.ts)', () => {
  const ps = getLeague('eal').postseason;
  if (ps.kind !== 'unbracketed-tournament' || !ps.bracket) throw new Error('the EAL config carries the day’s bracket');
  const bracket = ps.bracket.games;
  let view: ReturnType<typeof tournamentBracketView>;
  beforeAll(() => {
    const games = data.getGames().filter((g) => g.postseason?.kind === 'league-postseason' && g.postseason.leagueId === 'eal');
    view = tournamentBracketView(bracket, games, '2026-11-14', '1 v 1s');
  });

  it('draws the first round, the semifinals and the final, with the top two on byes and no seed printed', () => {
    expect(view.division.rounds.map((r) => [r.name, r.cards.length, r.byes])).toEqual([
      ['First round', 2, 'Davis, Pleasant Valley'],
      ['Semifinals', 2, null],
      ['Final', 1, null],
    ]);
    for (const r of view.division.rounds) for (const c of r.cards) for (const side of [c.top, c.bottom]) expect('seed' in side ? side.seed : null).toBeNull();
  });

  it('advances the winner a source names even where no score is published', () => {
    const [chicoCorning, lassenBv] = view.division.rounds[0].cards;
    expect([chicoCorning.winner, chicoCorning.score, chicoCorning.status]).toEqual(['top', null, 'final']);
    expect(chicoCorning.sentence[0]).toBe('Chico beat Corning; no score was posted. At Chico High School.');
    expect([lassenBv.winner, lassenBv.note]).toEqual(['bottom', 'No score posted · At Pleasant Valley High School']);
    const [davisChico, pvBv] = view.division.rounds[1].cards;
    expect(davisChico.sentence[0]).toBe('Chico beat Davis; no score was posted. At Chico High School.');
    expect([pvBv.winner, pvBv.score]).toEqual(['top', [2, 0]]);
    for (const c of [chicoCorning, lassenBv, davisChico, pvBv]) expect(c.href, c.key).toMatch(/^\/game\//);
  });

  it('gives the final its double overtime and its 1 v 1 tally, and hangs the placement games under the final', () => {
    const last = view.division.rounds[2];
    const [final] = last.cards;
    expect(final.sentence[0]).toBe('Pleasant Valley and Chico drew 0–0 after double overtime; Pleasant Valley won on 1 v 1s, 3–2. At Pleasant Valley High School.');
    expect(final.note).toBe('1 v 1s 3–2, double overtime · At Pleasant Valley High School');
    // Third place first, then fifth: each belongs to the final's round, so a phone shows them with its tab only.
    expect(view.division.rounds.map((r) => (r.extra ?? []).length)).toEqual([0, 0, 2]);
    const placement = last.extra!.map((e) => ({ name: e.name, card: e.cards[0] }));
    expect(placement.map((p) => [p.name, p.card.status, p.card.winner])).toEqual([
      ['Third place', 'final', 'top'],
      // No source names the fifth-place winner: the card stays open.
      ['Fifth place', 'unreported', null],
    ]);
    expect(placement[1].card.sentence[0]).toBe('Corning and Lassen were to play Sat Oct 31 at Pleasant Valley High School; no result is posted.');
  });

  it('leaves what depends on an unknown winner open', () => {
    const none = tournamentBracketView(bracket, [], '2026-10-01', '1 v 1s');
    const [semi] = none.division.rounds[1].cards;
    expect('tbd' in semi.bottom ? semi.bottom.tbd : null).toBe('Winner of Chico v Corning');
    expect(semi.status).toBe('scheduled');
  });
});

describe('a game recorded from a press report', () => {
  it('adds the Tournament of Champions third-place game: Edison 3, Newport Harbor 2 in overtime', () => {
    const g = data.getGames({ date: '2026-10-29' }).find((x) => x.home.slug === 'edison' && x.away.slug === 'newport-harbor')!;
    expect([g.home.score, g.away.score, g.decider, g.site, g.postseason?.kind]).toEqual([3, 2, 'OT', 'neutral', 'outside-tournament']);
    expect(g.result).toMatchObject({ winner: 'home', ending: 'overtime', certainty: 'confirmed' });
    expect(g.result?.basis).toContain('Daily Pilot');
  });
});
