/**
 * JV standings (src/domain/levels/jv-standings.ts): which JV games are league games (by their varsity
 * counterpart, else an unmatched official fixture), how a JV table is ordered (points, level teams
 * share a place), when it is shown (the reported-share gate), and what the read API and the views
 * serve from the committed files.
 */

import { describe, expect, it } from 'vitest';

import {
  UNCOUNTED_REASON_WORDS,
  buildJvTablesView,
  jvTableTitle,
  teamJvStanding,
} from '../../../src/site/features/levels/jv-standings-view';
import { buildTeamJvView } from '../../../src/site/features/levels/jv-view';
import { getSnapshot } from '../../../src/store/season/snapshot';
import { getJvClassification, getJvGamesForTeam, getJvMerge, getJvTables } from '../../../src/store/levels/jv';
import {
  JV_COUNTERPART_WINDOW_DAYS,
  JV_STANDINGS_MIN_REPORTED_SHARE,
  classifyJvGames,
  jvVarsityTwins,
  computeJvStandings,
  withJvClassification,
} from '../../../src/domain/levels/jv-standings';
import { jvSlotTeamFor } from '../../../src/domain/levels/jv-teams';
import { LEAGUES } from '../../../src/catalog/leagues/leagues';
import { SPORT } from '../../../src/catalog/sports/current';
import { TEAMS, teamsInDivision } from '../../../src/catalog/teams/teams';
import type { Game, OfficialFixture } from '../../../src/model/game';
import { game } from '../../support/game-builder';

/** A JV game as src/store/levels/jv.ts receives it from the merge: unclassified. */
function jv(spec: Parameters<typeof game>[0]): Game {
  const { official: _official, ...g } = game({ league: false, official: null, ...spec });
  void _official;
  return { ...g, countsFor: null, postseason: null };
}

function fixture(division: 'de-anza' | 'el-camino', date: string, away: string, home: string): OfficialFixture {
  return {
    id: `${division}:${date}:${away}@${home}`,
    league: 'scval',
    division,
    dateKey: date,
    time: null,
    awayName: away.toUpperCase(),
    homeName: home.toUpperCase(),
    awaySlug: away,
    homeSlug: home,
    source: 'scval-pdf',
  };
}

describe('classifyJvGames: a JV game takes its varsity counterpart’s classification', () => {
  const varsityLeague = game({ home: 'saint-francis', away: 'fremont', date: '2026-09-14', hs: 3, as: 0 });

  it('counts a JV game for the division its varsity counterpart counts for, within the window', () => {
    expect(varsityLeague.countsFor).toBe('de-anza');
    const same = jv({ home: 'saint-francis', away: 'fremont', date: '2026-09-14' });
    const near = jv({ home: 'fremont', away: 'saint-francis', date: '2026-09-17' });
    const far = jv({ home: 'fremont', away: 'saint-francis', date: '2026-09-19' });
    const classOf = (g: Game) => classifyJvGames([g], [varsityLeague], []).get(g.contestId);
    expect(classOf(same)).toEqual({ kind: 'league', division: 'de-anza', via: 'varsity-game', ref: varsityLeague.contestId });
    expect(classOf(near)?.kind).toBe('league');
    expect(JV_COUNTERPART_WINDOW_DAYS).toBe(3);
    expect(classOf(far)).toEqual({ kind: 'uncounted', reason: 'no-varsity-counterpart', division: 'de-anza' });
  });

  it('gives one varsity game to its nearest JV game only, and to both games of a JV doubleheader', () => {
    // Two schools of one division, whatever the sport.
    const division = TEAMS[0].division;
    const [home, away] = teamsInDivision(division).map((t) => t.slug);
    const varsity = game({ home, away, date: '2026-09-14', league: true });
    const league = { kind: 'league', division, via: 'varsity-game', ref: varsity.contestId };
    const uncounted = { kind: 'uncounted', reason: 'no-varsity-counterpart', division };
    const beside = jv({ home, away, date: '2026-09-14' });
    const again = jv({ home: away, away: home, date: '2026-09-14' });
    // The two schools meet again at a tournament two days on.
    const tournament = jv({ home: away, away: home, date: '2026-09-16' });
    const c = classifyJvGames([tournament, beside], [varsity], []);
    expect([c.get(beside.contestId), c.get(tournament.contestId)]).toEqual([league, uncounted]);
    const both = classifyJvGames([beside, again, tournament], [varsity], []);
    expect([beside, again, tournament].map((g) => both.get(g.contestId))).toEqual([league, league, uncounted]);
    // A game rule 0 decides takes no varsity game from another.
    const named = classifyJvGames([tournament, beside], [varsity], [], { [beside.contestId]: { division, source: 'the league’s schedule' } });
    expect(named.get(tournament.contestId)).toEqual(league);
    // The pages link the varsity game to the same JV game.
    const twins = jvVarsityTwins([tournament, beside], [varsity]);
    expect([...twins.varsityOf.keys()]).toEqual([beside.contestId]);
    expect(twins.jvOf.get(varsity.contestId)).toBe(beside.contestId);
    expect(jvVarsityTwins([beside, again], [varsity]).jvOf.size).toBe(0);
  });

  it('reads a varsity game the ledger moved on the day MaxPreps lists it, where no game is near on its own day', () => {
    // MaxPreps has both levels on Sep 24, and the varsity game was played on Sep 14.
    const moved = { ...varsityLeague, provenance: { ...varsityLeague.provenance, dateCorrection: { maxprepsDateLocal: '2026-09-24T16:00:00', maxprepsTimeTba: false, source: 'the school’s calendar' } } };
    const beside = jv({ home: 'saint-francis', away: 'fremont', date: '2026-09-24' });
    const league = { kind: 'league', division: 'de-anza', via: 'varsity-game', ref: moved.contestId };
    expect(classifyJvGames([beside], [moved], []).get(beside.contestId)).toEqual(league);
    expect(classifyJvGames([beside], [varsityLeague], []).get(beside.contestId)?.kind, 'not moved').toBe('uncounted');
    expect(jvVarsityTwins([beside], [moved]).jvOf.get(moved.contestId)).toBe(beside.contestId);
    // A game near on its own day comes first, however near the moved one's listed day is.
    const played = game({ home: 'fremont', away: 'saint-francis', date: '2026-09-26', hs: 0, as: 2 });
    expect(classifyJvGames([beside], [moved, played], []).get(beside.contestId)).toEqual({ ...league, ref: played.contestId });
  });

  it('classifies a York game as Santa Catalina’s, whose JV slot York plays on PCAL’s schedule', () => {
    const york = { teamId: 'e9a91bc8-5999-4321-9e21-d6cdc8aafcb2', slug: null, name: 'York', score: 6, result: 'W' as const };
    const other = { teamId: '00000000-0000-0000-0000-00000000aaaa', slug: null, name: 'Somewhere Else', score: 0, result: 'L' as const };
    const varsity = game({ home: 'santa-catalina', away: 'greenfield', date: '2026-09-04', hs: 2, as: 0 });
    expect(varsity.countsFor).toBe('pcal');
    const base = jv({ home: 'santa-catalina', away: 'greenfield', date: '2026-09-04', hs: 6, as: 0 });
    const vsYork: Game = { ...base, contestId: 'york-1', home: york };
    const vsElse: Game = { ...base, contestId: 'else-1', home: other };
    const c = classifyJvGames([vsYork, vsElse], [varsity], []);
    expect(c.get('york-1')).toEqual({ kind: 'league', division: 'pcal', via: 'varsity-game', ref: varsity.contestId });
    expect(c.get('else-1')).toEqual({ kind: 'non-league', reason: 'outside-registry' });
    // York holds the table row, by its MaxPreps id; Santa Catalina is neither a row nor absent.
    const tables = computeJvStandings(withJvClassification([vsYork], c), c, '2026-11-03');
    const pcal = tables.find((t) => t.division === 'pcal')!;
    expect(pcal.rows.map((r) => [r.slug, r.name, r.jvFor ?? null, r.record.w])).toEqual([
      [null, 'York', 'santa-catalina', 1],
      ['greenfield', 'Greenfield', null, 0],
    ]);
    expect(pcal.absent).not.toContain('santa-catalina');
  });

  it('is non-league when the varsity game is, and uncounted when it is a postseason game', () => {
    const nonLeague = game({ home: 'saint-francis', away: 'fremont', date: '2026-08-28', league: false, official: null });
    // A postseason varsity game between two division mates (a synthetic case: counted for no table).
    const crossover: Game = {
      ...game({ home: 'saint-francis', away: 'cupertino', date: '2026-10-30', hs: 1, as: 0 }),
      countsFor: null,
      postseason: { kind: 'scval-crossover', leagueId: 'scval', via: 'config-pairing' },
    };
    expect(nonLeague.countsFor).toBeNull();
    const a = jv({ home: 'saint-francis', away: 'fremont', date: '2026-08-28' });
    const b = jv({ home: 'saint-francis', away: 'cupertino', date: '2026-10-30' });
    const c = classifyJvGames([a, b], [nonLeague, crossover], []);
    expect(c.get(a.contestId)).toEqual({ kind: 'non-league', reason: 'varsity-non-league' });
    expect(c.get(b.contestId)).toEqual({ kind: 'uncounted', reason: 'varsity-postseason', division: 'de-anza' });
  });

  it('decides nothing when two varsity games are equally near', () => {
    const before = game({ home: 'saint-francis', away: 'fremont', date: '2026-09-12', hs: 1, as: 0 });
    const after = game({ home: 'fremont', away: 'saint-francis', date: '2026-09-16', hs: 1, as: 0 });
    const g = jv({ home: 'saint-francis', away: 'fremont', date: '2026-09-14' });
    expect(classifyJvGames([g], [before, after], []).get(g.contestId)).toEqual({
      kind: 'uncounted',
      reason: 'ambiguous',
      division: 'de-anza',
    });
  });

  it('falls back to an official fixture no varsity contest matched', () => {
    const g = jv({ home: 'mitty', away: 'los-gatos', date: '2026-09-23' });
    const f = fixture('el-camino', '2026-09-22', 'los-gatos', 'mitty');
    expect(classifyJvGames([g], [], [f]).get(g.contestId)).toEqual({
      kind: 'league',
      division: 'el-camino',
      via: 'official-fixture',
      ref: f.id,
    });
  });

  it('is non-league across divisions or against a school outside the registry', () => {
    const cross = jv({ home: 'saint-francis', away: 'mitty', date: '2026-09-01' });
    const outside = { ...jv({ home: 'saint-francis', away: 'fremont', date: '2026-09-02' }) };
    outside.away = { teamId: null, slug: null, name: 'Stuart Hall', score: null, result: null };
    const c = classifyJvGames([cross, outside], [], []);
    expect(c.get(cross.contestId)).toEqual({ kind: 'non-league', reason: 'different-divisions' });
    expect(c.get(outside.contestId)).toEqual({ kind: 'non-league', reason: 'outside-registry' });
  });

  it('sets countsFor on league games only, and never a postseason tag', () => {
    const v = game({ home: 'saint-francis', away: 'fremont', date: '2026-09-14', hs: 3, as: 0 });
    const a = jv({ home: 'saint-francis', away: 'fremont', date: '2026-09-14' });
    const b = jv({ home: 'saint-francis', away: 'mitty', date: '2026-09-15' });
    const [ca, cb] = withJvClassification([a, b], classifyJvGames([a, b], [v], []));
    expect(ca.countsFor).toBe('de-anza');
    expect(cb.countsFor).toBeNull();
    expect([ca.postseason, cb.postseason]).toEqual([null, null]);
  });
});

describe('computeJvStandings', () => {
  const today = '2026-10-05';
  /** Classified El Camino JV league games, each counted through a matching official fixture. */
  function table(games: Game[]) {
    const fixtures = games.map((g) => fixture('el-camino', g.dateKey, g.away.slug!, g.home.slug!));
    const classes = classifyJvGames(games, [], fixtures);
    return computeJvStandings(withJvClassification(games, classes), classes, today).find((t) => t.division === 'el-camino')!;
  }

  it('orders on points, lets level teams share a place, and lists teams with no result last', () => {
    const t = table([
      jv({ home: 'mitty', away: 'los-gatos', date: '2026-09-01', hs: 2, as: 2 }),
      jv({ home: 'palo-alto', away: 'lynbrook', date: '2026-09-02', hs: 1, as: 0 }),
      jv({ home: 'santa-clara', away: 'saratoga', date: '2026-10-08' }),
    ]);
    const line = t.rows.map((r) => `${r.record.place}${r.shared ? '=' : ''} ${r.slug} ${r.record.pts}`);
    // Level teams share the place and are listed by full name (Archbishop Mitty, Los Gatos).
    expect(line.slice(0, 4)).toEqual(['1 palo-alto 3', '2= mitty 1', '2= los-gatos 1', '4 lynbrook 0']);
    expect(t.rows.slice(4).map((r) => r.record.gp)).toEqual([0, 0]);
    expect(t.absent.sort()).toEqual(['monta-vista', 'presentation']);
  });

  it('counts played games honestly: past unscored ones count, postponed and future ones do not', () => {
    const t = table([
      jv({ home: 'mitty', away: 'los-gatos', date: '2026-09-01', hs: 2, as: 1 }),
      jv({ home: 'palo-alto', away: 'lynbrook', date: '2026-09-02', status: 'score-pending' }),
      jv({ home: 'santa-clara', away: 'saratoga', date: '2026-09-03', status: 'postponed' }),
      jv({ home: 'monta-vista', away: 'presentation', date: '2026-10-09' }),
    ]);
    expect([t.played, t.reported, t.toCome]).toEqual([2, 1, 1]);
    expect(t.throughDate).toBe('2026-09-01');
  });

  it('shows a table only once enough of the played games have a score', () => {
    const scored = (n: number) =>
      Array.from({ length: n }, (_, i) => jv({ home: 'mitty', away: 'los-gatos', date: `2026-09-0${i + 1}`, hs: 1, as: 0 }));
    const pending = (n: number) =>
      Array.from({ length: n }, (_, i) =>
        jv({ home: 'palo-alto', away: 'lynbrook', date: `2026-09-1${i + 1}`, status: 'score-pending' }),
      );
    expect(JV_STANDINGS_MIN_REPORTED_SHARE).toBe(0.6);
    expect(table([...scored(3), ...pending(2)]).status).toBe('shown');
    expect(table([...scored(2), ...pending(2)]).status).toBe('too-few');
    expect(table([jv({ home: 'mitty', away: 'los-gatos', date: '2026-10-09' })]).status).toBe('none-played');
  });
});

describe('the JV tables served from the committed files', () => {
  it('has one table per division, in config order, with consistent counts', () => {
    const tables = LEAGUES.flatMap((l) => getJvTables(l.id));
    expect(tables.map((t) => t.division)).toEqual(LEAGUES.flatMap((l) => l.divisions.map((d) => d.id)));
    for (const t of tables) {
      expect(t.reported).toBeLessThanOrEqual(t.played);
      const members = new Set(teamsInDivision(t.division).map((x) => x.slug));
      for (const r of t.rows) expect(members.has(r.slug ?? r.jvFor!)).toBe(true);
      // A varsity-only school whose JV slot another team plays (Santa Catalina, York's) is never absent.
      const slotOnly = teamsInDivision(t.division).filter((x) => jvSlotTeamFor(x.slug) && !t.rows.some((r) => r.jvFor === x.slug));
      expect(t.rows.length + t.absent.length + slotOnly.length).toBe(members.size);
      if (t.status === 'shown') expect(t.reported / t.played).toBeGreaterThanOrEqual(JV_STANDINGS_MIN_REPORTED_SHARE);
    }
  });

  it('gives every served JV game the classification it was given, and keeps JV out of the varsity games', () => {
    const varsity = new Set(getSnapshot().games.map((g) => g.contestId));
    for (const t of TEAMS) {
      for (const g of getJvGamesForTeam(t.slug)) {
        expect(varsity.has(g.contestId)).toBe(false);
        const c = getJvClassification(g.contestId);
        expect(g.countsFor).toBe(c?.kind === 'league' ? c.division : null);
        expect(g.postseason).toBeNull();
      }
    }
    for (const g of getJvMerge().games) expect(g.countsFor).toBeNull();
  });

  it('names a team’s JV place only where its table is shown', () => {
    for (const t of TEAMS) {
      const s = teamJvStanding(t.slug)!;
      const single = LEAGUES.find((l) => l.id === t.league)!.divisions.length === 1;
      expect(s.href).toBe(`/jv#${single ? t.league : t.division}`);
      const table = getJvTables(t.league).find((x) => x.division === t.division)!;
      // Santa Catalina's line is York's, whose JV slot it is, named.
      const row = table.rows.find((r) => r.slug === t.slug) ?? table.rows.find((r) => r.slug === null && r.jvFor === t.slug);
      const whose = row && row.slug === null ? `${row.name}: ` : '';
      if (table.status === 'shown' && row && row.record.gp > 0) {
        expect(s.line).toMatch(new RegExp(`^${whose}(T-)?\\d+(st|nd|rd|th) in ${jvTableTitle(t.division)} · \\d+-\\d+${SPORT.scoring.allowsTies ? '-\\d+' : ''}$`));
      } else {
        expect(s.line).toBeNull();
      }
    }
  });

  it('titles and anchors each block, and says why a block has no table', () => {
    expect(jvTableTitle('de-anza')).toBe('De Anza JV');
    expect(jvTableTitle('marin-county')).toBe('MCAL JV');
    for (const l of LEAGUES) {
      for (const v of buildJvTablesView(l.id)) {
        expect(v.anchor).toBe(l.divisions.length === 1 ? null : v.division);
        expect(v.emptyHeading === null).toBe(v.status === 'shown');
        expect(v.coverage.length).toBeGreaterThan(0);
      }
    }
  });

  it('names each uncounted game with its own reason, never a reason it does not have', () => {
    for (const l of LEAGUES) {
      const tables = getJvTables(l.id);
      for (const v of buildJvTablesView(l.id)) {
        const t = tables.find((x) => x.division === v.division)!;
        expect(v.uncountedNote === null).toBe(t.uncounted.length === 0);
        for (const g of t.uncounted) {
          const c = getJvClassification(g.contestId);
          expect(c?.kind).toBe('uncounted');
          if (c?.kind === 'uncounted') expect(v.uncountedNote).toContain(UNCOUNTED_REASON_WORDS[c.reason]);
        }
      }
    }
    expect(Object.keys(UNCOUNTED_REASON_WORDS).sort()).toEqual([
      'ambiguous',
      'no-varsity-counterpart',
      'varsity-postseason',
    ]);
  });

  it('chips a JV row by its classification, and none for an uncounted game', () => {
    for (const t of TEAMS) {
      for (const r of buildTeamJvView(t.slug)!.rows) {
        const kind = getJvClassification(r.game.contestId)?.kind;
        expect(r.chips).toBe(kind !== 'uncounted');
        expect(r.nonLeague).toBe(kind === 'non-league');
      }
    }
  });
});
