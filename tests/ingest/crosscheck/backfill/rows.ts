/**
 * Hand-built rows for the backfill tests: an official fixture, a si.com game with each side resolved as asked, the
 * input `applyBackfill` takes, and the check that no unplayed game was given a score.
 */

import { expect } from 'vitest';

import { getDivision } from '../../../../src/catalog/leagues/leagues';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import type { BackfillInput } from '../../../../src/ingest/crosscheck/backfill/types';
import type { SbliveGame, SbliveSide } from '../../../../src/ingest/sources/sblive/games';
import type { Game, OfficialFixture } from '../../../../src/model/game';
import type { DivisionId } from '../../../../src/model/ids';
import type { Snapshot } from '../../../../src/model/snapshot';

export const TODAY = '2026-10-02';
export const AT = '2026-10-02T15:00:00.000Z';

export function fixture(division: DivisionId, date: string, away: string, home: string): OfficialFixture {
  const a = getTeamBySlug(away)!;
  const h = getTeamBySlug(home)!;
  const official = getDivision(division).official;
  if (official.mode === 'none') throw new Error(`${division} publishes no official schedule`);
  return {
    id: `${division}:${date}:${away}@${home}`,
    league: getTeamBySlug(home)!.league,
    division,
    dateKey: date,
    time: '16:00',
    awayName: a.name,
    homeName: h.name,
    awaySlug: away,
    homeSlug: home,
    source: official.source,
  };
}

export type SideSpec = [slug: string, score: number | null, via?: SbliveSide['via']];

let nextId = 7_000_000;
export function sb(date: string, a: SideSpec, b: SideSpec, over: Partial<SbliveGame> = {}): SbliveGame {
  const side = ([slug, score, via = 'team-id']: SideSpec): SbliveSide => {
    const t = getTeamBySlug(slug);
    return {
      name: t?.name ?? slug,
      sbliveTeamId: t?.external.sbliveTeamId ?? null,
      slug: t ? (via === null ? null : slug) : null,
      via: t ? via : null,
      score,
    };
  };
  const sides = [side(a), side(b)].sort((x, y) => (x.slug ?? x.name).localeCompare(y.slug ?? y.name)) as [SbliveSide, SbliveSide];
  const id = over.sbliveGameId ?? String((nextId += 1));
  const scored = sides.every((s) => s.score !== null);
  return {
    sbliveGameId: id,
    dateIso: `${date}T16:00:00.000-07:00`,
    dateKey: date,
    sides,
    isFinal: scored,
    isScored: scored,
    url: `https://www.si.com/high-school/stats/california/field-hockey/games/${id}-x-vs-y`,
    gameTypeLabel: null,
    origin: 'team-games',
    ...over,
  };
}

export function input(over: Partial<BackfillInput>): BackfillInput {
  return { games: [], unmatched: [], sblive: [], today: TODAY, previous: null, sbliveFailed: false, fetchedAt: AT, ...over };
}

/** A snapshot carrying only what applyBackfill reads (games, supersededGames). */
export function previousWith(games: Game[], supersededGames: Record<string, string> = {}): Snapshot {
  return { games, supersededGames } as unknown as Snapshot;
}

export const GRE_AT_CAT = fixture('pcal', '2026-09-04', 'greenfield', 'santa-catalina');
export const HOL_AT_GRE = fixture('pcal', '2026-09-30', 'hollister', 'greenfield');

export function nonFinalsNeverScored(games: readonly Game[]): void {
  for (const g of games) {
    if (g.status !== 'final') {
      expect(g.home.score, g.contestId).toBeNull();
      expect(g.away.score, g.contestId).toBeNull();
    } else {
      expect(g.home.score, g.contestId).not.toBeNull();
      expect(g.away.score, g.contestId).not.toBeNull();
    }
  }
}
