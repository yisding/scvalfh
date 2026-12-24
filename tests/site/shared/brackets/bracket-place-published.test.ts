/**
 * A CCS game's place when the championship's divisions are published whole (`playoffs.brackets`): its own division, its
 * own bracket's next round and that bracket's champion (src/site/shared/brackets/bracket-place.ts), and the team page's
 * line for the teams in the field and out of it (src/site/features/teams/postseason-line.ts,
 * src/site/features/playoffs/team-postseason-line.ts). On the snapshot the pipeline makes of the volleyball corpus
 * (tests/fixtures/corpus/volleyball-2026-11-14: the SCVAL's, BVAL's, WCAL's and WBAL's teams, the CCS over), whose six
 * divisions are read here off the stored tree, not off the view that draws them. The round robin is boys basketball's,
 * over built games.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { Game } from '../../../../src/model/game';
import type { CcsPlayoffs, TournamentBracket, TournamentBracketMatchup } from '../../../../src/model/postseason';
import type { Snapshot } from '../../../../src/model/snapshot';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** 'Wed Nov 4', worked out here so a sentence is not checked against the function that wrote it. */
const dayWords = (key: string) => {
  const d = new Date(`${key}T12:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
};

describe('volleyball’s published divisions', () => {
  let place: typeof import('../../../../src/site/shared/brackets/bracket-place');
  let view: typeof import('../../../../src/site/features/teams/team-view');
  let teams: typeof import('../../../../src/catalog/teams/teams');
  let leagues: typeof import('../../../../src/catalog/leagues/leagues');
  let games: Game[];
  let ccs: TournamentBracket[];

  /** Loads the season modules over `snapshot`, as a build of it does. */
  async function load(snapshot: Snapshot) {
    const helpers = await import('../../../support/helpers');
    vi.stubEnv('SCVAL_SNAPSHOT', helpers.writeTempSnapshot(snapshot, 'published-brackets'));
    vi.resetModules();
    const { importSeason } = await import('../../../support/season');
    games = (await importSeason()).getGames();
    place = await import('../../../../src/site/shared/brackets/bracket-place');
    view = await import('../../../../src/site/features/teams/team-view');
    teams = await import('../../../../src/catalog/teams/teams');
    leagues = await import('../../../../src/catalog/leagues/leagues');
  }

  let snapshot: Snapshot;
  beforeAll(async () => {
    vi.stubEnv('SCVAL_SPORT', 'volleyball');
    vi.resetModules();
    const support = await import('../../../pipeline/support/run-corpus');
    const { naiveBvalOfficial, noopSblive } = await import('../../../pipeline/support/noop-steps');
    const steps = { official: naiveBvalOfficial, sblive: noopSblive };
    snapshot = (await support.snapshotOf({ corpus: 'volleyball-2026-11-14', steps })).snapshot;
    ccs = snapshot.playoffs!.brackets!.filter((b) => b.event === 'ccs');
    await load(snapshot);
  }, 180_000);

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const sideName = (side: TournamentBracketMatchup['sides'][number]) => teams.getTeamById(side.teamId!)?.name ?? side.name;
  const winnerName = (m: TournamentBracketMatchup) => sideName(m.sides[m.winner!]);
  const championOf = (b: TournamentBracket) => winnerName(b.matchups.find((m) => m.next === null)!);
  const wonWords = (b: TournamentBracket) => `${championOf(b)} won ${b.name === 'Open Division' ? 'the ' : ''}CCS ${b.name}.`;

  it('has six divisions and six champions, so one bracket’s champion is not another’s', () => {
    expect(ccs.map((b) => b.name)).toEqual(['Open Division', 'Division 1', 'Division 2', 'Division 3', 'Division 4', 'Division 5']);
    expect(new Set(ccs.map(championOf)).size).toBe(6);
  });

  it('names each game’s own division, the round its winner goes to on that round’s day, and that division’s champion', () => {
    let checked = 0;
    for (const bracket of ccs) {
      for (const m of bracket.matchups) {
        const game = games.find((g) => g.contestId === m.contestId);
        if (!game) continue;
        checked += 1;
        const got = place.getBracketPlace(game)!;
        const label = `${bracket.name} ${m.round} ${m.contestId}`;
        expect(got.round, label).toMatch(new RegExp(`^CCS ${bracket.name} (first round|quarterfinal|semifinal|final) · \\d+ v \\d+$`));
        expect(got.decided, label).toBe(wonWords(bracket));
        const later = bracket.matchups.find((x) => x.id === m.next);
        expect(got.isFinal, label).toBe(later === undefined);
        if (!later) {
          expect(got.next, label).toBe(wonWords(bracket));
          continue;
        }
        const opponent = sideName(later.sides.find((s) => s.from !== m.id)!);
        const round = later.next === null ? 'final' : later.round === 'Quarter Finals' ? 'quarterfinal' : 'semifinal';
        expect(got.next, label).toBe(`${winnerName(m)} plays ${opponent} in the ${round}, ${dayWords(later.roundDate)}.`);
        expect(got.nextDateKey, label).toBe(later.roundDate);
      }
    }
    expect(checked).toBeGreaterThan(30);
  });

  it('sends the Open Division’s quarterfinal winners to its semifinal, a day before the other divisions’', () => {
    const next = (name: string) =>
      new Set(
        ccs.find((b) => b.name === name)!.matchups
          .filter((m) => m.round === 'Quarter Finals')
          .flatMap((m) => games.filter((g) => g.contestId === m.contestId))
          .map((g) => place.getBracketPlace(g)!.nextDateKey),
      );
    expect(next('Open Division')).toEqual(new Set(['2026-11-04']));
    expect(next('Division 1')).toEqual(new Set(['2026-11-05']));
  });

  it('ends each team’s line with its own division’s champion', () => {
    const divisionOf = new Map(
      ccs.flatMap((b) => b.matchups.flatMap((m) => m.sides.flatMap((s) => (s.teamId === null ? [] : [[s.teamId, b] as const])))),
    );
    // A team with no counted league result has no line: the SCVAL's here, whose schedule this run does not read, and
    // every team of a league the corpus does not hold.
    const lines = teams.TEAMS.flatMap((team) => {
      const bracket = divisionOf.get(team.id);
      const line = bracket && view.buildTeamPageView(team.slug)!.postseasonLine;
      return line ? [{ team, bracket, line }] : [];
    });
    expect(new Set(lines.map((l) => l.bracket.name)).size).toBe(6);
    for (const { team, bracket, line } of lines) {
      expect(line.label, team.slug).toContain(`CCS ${bracket.name}`);
      expect(line.label.endsWith('champion'), team.slug).toBe(championOf(bracket) === team.name);
      expect(line.sentence, team.slug).toMatch(new RegExp(`${wonWords(bracket).replaceAll('.', '\\.')}$`));
    }
  });

  it('says a team outside the published field was not in it, the play-in’s loser too, and projects nothing', () => {
    const field = new Set(ccs.flatMap((b) => b.matchups.flatMap((m) => m.sides.map((s) => s.teamId))));
    field.delete(null);
    const out = teams.TEAMS.filter((t) => leagues.getLeague(t.league).postseason.kind === 'ccs-ladder' && !field.has(t.id));
    const lines = out.flatMap((t) => {
      const line = view.buildTeamPageView(t.slug)!.postseasonLine;
      return line === null ? [] : [{ team: t, line }];
    });
    expect(lines.length).toBeGreaterThan(5);
    for (const { team, line } of lines) {
      expect(line, team.slug).toMatchObject({
        label: 'Not in the CCS field',
        sentence: `CCS seeded its ${field.size}-team field on Thu Oct 29 without ${team.name}, so its season ended with its last game.`,
        caveat: null,
      });
    }
    const playIn = games.find((g) => g.postseason?.kind === 'bval-play-in' && g.status === 'final')!;
    const loser = playIn.home.result === 'L' ? playIn.home.slug : playIn.away.slug;
    expect(lines.map((l) => l.team.slug)).toContain(loser);
  });

  describe('while a division’s bracket is still missing', () => {
    beforeAll(() => {
      const partial = structuredClone(snapshot);
      partial.playoffs!.brackets = partial.playoffs!.brackets!.filter((b) => b.event !== 'ccs');
      return load(partial);
    }, 60_000);

    it('names no champion for the by-round path, whose finals are several divisions’', () => {
      const played = games.filter((g) => g.postseason?.kind === 'ccs');
      expect(played.length).toBeGreaterThan(30);
      for (const g of played) {
        const got = place.getBracketPlace(g)!;
        expect(got.decided, g.contestId).toBeNull();
        expect(got.next ?? '', g.contestId).not.toMatch(/ won /);
      }
    });

    it('tells no team it is out of the field', () => {
      for (const team of teams.TEAMS) {
        expect(view.buildTeamPageView(team.slug)!.postseasonLine?.label, team.slug).not.toBe('Not in the CCS field');
      }
    });
  });
});

describe('a division played as a round robin', () => {
  const POOLS = [['riordan', 'kings-academy', 'bellarmine'], ['st-ignatius', 'mitty', 'serra']] as const;
  let pool: Game[];
  let final: Game;
  let getBracketPlace: typeof import('../../../../src/site/shared/brackets/bracket-place').getBracketPlace;
  let line: (slug: string, games: Game[]) => { label: string; sentence: string } | null;

  beforeAll(async () => {
    vi.stubEnv('SCVAL_SPORT', 'basketball');
    vi.resetModules();
    const { game } = await import('../../../support/game-builder');
    const played = (home: string, away: string, date: string): Game => ({
      ...game({ home, away, hs: 60, as: 50, date, league: false, official: null, postseason: { kind: 'ccs', leagueId: null, via: 'maxpreps-bracket' } }),
      bracket: { published: true, name: 'Open Division - Pool Play' } as Game['bracket'],
    });
    pool = POOLS.flatMap(([a, b, c]) => [played(a, b, '2027-02-19'), played(b, c, '2027-02-22'), played(a, c, '2027-02-24')]);
    final = played('riordan', 'st-ignatius', '2027-02-26');
    const all = [...pool, final];
    const { requireCcs } = await import('../../../../src/catalog/leagues/config/sections');
    const playoffs = { games: all, bracketUrl: null, format: { ccsDivisions: [] }, keyDates: requireCcs().keyDates } as unknown as CcsPlayoffs;
    vi.doMock('../../../../src/store/season/postseason', async (original) => ({
      ...(await original<typeof import('../../../../src/store/season/postseason')>()),
      getPlayoffsOrNull: () => playoffs,
    }));
    vi.doMock('../../../../src/site/features/playoffs/team-postseason-line', () => ({
      getTeamPostseasonLine: () => ({ label: 'ladder', sentence: 'The ladder’s.', href: '/playoffs', linkText: 'CCS playoffs', caveat: null }),
    }));
    ({ getBracketPlace } = await import('../../../../src/site/shared/brackets/bracket-place'));
    const { teamPostseasonLine } = await import('../../../../src/site/features/teams/postseason-line');
    const { getTeamBySlug } = await import('../../../../src/catalog/teams/teams');
    line = (slug, games) => teamPostseasonLine(getTeamBySlug(slug)!, games.filter((g) => [g.home.slug, g.away.slug].includes(slug)), '2027-02-28');
  }, 60_000);

  afterAll(() => {
    vi.doUnmock('../../../../src/store/season/postseason');
    vi.doUnmock('../../../../src/site/features/playoffs/team-postseason-line');
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('names the round robin and its champion, and no next round for a pool game', () => {
    for (const g of pool) {
      expect(getBracketPlace(g)).toMatchObject({
        round: 'CCS Open Division round robin', next: null, nextDateKey: null, isFinal: false,
        decided: 'Archbishop Riordan won the CCS Open Division.',
      });
    }
    expect(getBracketPlace(final)).toMatchObject({ round: 'CCS Open Division final', next: 'Archbishop Riordan won the CCS Open Division.', isFinal: true });
  });

  it('says no team lost in the round robin for losing a pool game', () => {
    const all = [...pool, final];
    expect(line('mitty', all)).toMatchObject({
      label: 'CCS Open Division round robin',
      sentence: expect.stringMatching(/^CCS Open Division round robin: .+ Archbishop Riordan won the CCS Open Division\.$/),
    });
    expect(line('serra', all)?.label).toBe('CCS Open Division round robin');
    expect(line('riordan', all)?.label).toBe('CCS Open Division champion');
    expect(line('st-ignatius', all)?.label).toBe('CCS Open Division runner-up');
  });
});
