/**
 * The corrections ledger's host on a game (./ledger.ts LEDGER_VIEW.hosts): a contest played at the other school than
 * MaxPreps lists, at one of the two where MaxPreps has a neutral site, or at neither (a tournament game at a third
 * school's field). The school that hosted is `home`, its sides swapped where they have to be, everywhere the site reads
 * a host: the "at" on the game page, the address, the bracket, the home edge in the ratings. A neutral site keeps
 * MaxPreps' sides and sets `site`: the game reads "vs", has no host's address, and counts in neither side's home or
 * away record. What MaxPreps has and the citation are kept in `provenance.hostCorrection`, whose citation the game
 * page prints. The host is settled then, so a stored file's note that the league's schedule names the other school
 * (`provenance.hostConflict`) goes.
 *
 * Applied twice, to the same effect: when the pipeline resolves a MaxPreps contest
 * (src/ingest/sources/maxpreps/games.ts, src/ingest/claims/resolve.ts), before anything reads the game, and when a
 * stored file is loaded (../snapshot/migrations/recorded-results.ts), so an edit to the ledger reaches the committed
 * data without a refetch. A second pass changes nothing. Pure.
 */

import { LEDGER_VIEW, type HostCorrections } from './ledger';
import { sideSlug } from '../games/game-slug';
import type { Game } from '../../model/game';

type Pair<T> = { home: T; away: T };

function flip<T>(p: Pair<T>): Pair<T> {
  return { home: p.away, away: p.home };
}

/** Every side-keyed fact of `game` mirrored: the sides, the side-keyed evidence, the winner. The site is a host's. */
export function swapSides(game: Game): Game {
  const p = game.provenance;
  return {
    ...game,
    home: game.away,
    away: game.home,
    site: 'home',
    contestTypes: flip(game.contestTypes),
    forfeitBy: game.forfeitBy === 'home' ? 'away' : game.forfeitBy === 'away' ? 'home' : null,
    shootout: game.shootout ? flip(game.shootout) : null,
    ...(game.result
      ? { result: { ...game.result, winner: game.result.winner === 'home' ? 'away' : game.result.winner === 'away' ? 'home' : null } }
      : {}),
    provenance: {
      ...p,
      ...(p.scoreConflict ? { scoreConflict: { ...p.scoreConflict, sblive: flip(p.scoreConflict.sblive) } } : {}),
      ...(p.backfill ? { backfill: { ...p.backfill, maxpreps: p.backfill.maxpreps ? flip(p.backfill.maxpreps) : null } } : {}),
      ...(p.cifssScore ? { cifssScore: { ...p.cifssScore, home: p.cifssScore.away, away: p.cifssScore.home } } : {}),
      ...(p.shootoutSource ? { shootoutSource: { ...p.shootoutSource, score: flip(p.shootoutSource.score) } } : {}),
      ...(p.boxScore ? { boxScore: { ...(p.boxScore.away ? { home: p.boxScore.away } : {}), ...(p.boxScore.home ? { away: p.boxScore.home } : {}) } } : {}),
      ...(p.adjudicated
        ? {
            adjudicated: {
              ...p.adjudicated,
              maxpreps: {
                home: p.adjudicated.maxpreps.away,
                away: p.adjudicated.maxpreps.home,
                homeResult: p.adjudicated.maxpreps.awayResult,
                awayResult: p.adjudicated.maxpreps.homeResult,
              },
            },
          }
        : {}),
      ...(p.resultCorrection
        ? {
            resultCorrection: {
              ...p.resultCorrection,
              maxpreps: p.resultCorrection.maxpreps
                ? { ...p.resultCorrection.maxpreps, home: p.resultCorrection.maxpreps.away, away: p.resultCorrection.maxpreps.home }
                : null,
            },
          }
        : {}),
    },
  };
}

/**
 * `game` hosted by the school its fixture names: the sides swapped when MaxPreps lists the other school first, and the
 * site that school's where MaxPreps has a neutral one, with MaxPreps' version and the citation recorded and no
 * `provenance.hostConflict`. The same object when the ledger cites no host for the contest, when the named school
 * already hosts and no conflict is noted, or when it is neither side (src/domain/corrections/ledger.ts `ledgerProblems`
 * reports that; tests/domain/corrections/host-correction.test.ts checks each against the committed snapshot).
 */
export function applyHostCorrection(game: Game, overrides: HostCorrections = LEDGER_VIEW.hosts): Game {
  const o = overrides[game.contestId];
  if (!o) return game;
  const first = sideSlug(game.home);
  if (o.neutral ? first !== o.home : first !== o.home && sideSlug(game.away) !== o.home) return game;
  const site = o.neutral ? 'neutral' : 'home';
  if (first === o.home && game.site === site) return withoutHostConflict(game);
  const hosted: Game = first === o.home ? { ...game, site } : swapSides(game);
  const applied = o.neutral ? { neutral: true as const } : game.site === 'neutral' ? { maxprepsNeutral: true as const } : {};
  return withoutHostConflict({
    ...hosted,
    provenance: { ...hosted.provenance, hostCorrection: { maxprepsHome: first, ...applied, source: o.source, url: o.url } },
  });
}

function withoutHostConflict(game: Game): Game {
  if (game.provenance.hostConflict === undefined) return game;
  const { hostConflict: _settled, ...provenance } = game.provenance;
  void _settled;
  return { ...game, provenance };
}

/**
 * A host-corrected game as MaxPreps lists it: the sides swapped back where they were swapped, the site MaxPreps gives
 * (its host's, or a neutral one) and `provenance.hostCorrection` gone; the same object when no host correction was
 * applied. Used to seed the claims of a stored game (src/ingest/claims/from-snapshot.ts).
 */
export function unswapHost(game: Game): Game {
  if (!game.provenance.hostCorrection) return game;
  const { hostCorrection: applied, ...provenance } = game.provenance;
  const listed = sidesWereSwapped(game) ? swapSides({ ...game, provenance }) : { ...game, provenance };
  return { ...listed, site: applied.maxprepsNeutral ? 'neutral' : 'home' };
}

/** Whether the ledger's host swapped the two sides of `game`: not at a neutral site, nor where MaxPreps lists the host first. */
export function sidesWereSwapped(game: Game): boolean {
  const applied = game.provenance.hostCorrection;
  return applied !== undefined && !applied.neutral && applied.maxprepsHome !== sideSlug(game.home);
}
