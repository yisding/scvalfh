/**
 * The corrections ledger's host on a game (./ledger.ts LEDGER_VIEW.hosts): a contest played at the other school than
 * MaxPreps lists, or at neither (a tournament game at a third school's field). The two sides are swapped, so the school
 * that hosted is `home` everywhere the site reads a host: the "at" on the game page, the address, the bracket, the home
 * edge in the ratings. A neutral site keeps MaxPreps' sides and sets `site`: the game reads "vs", has no host's
 * address, and counts in neither side's home or away record. MaxPreps' host and the citation are kept in
 * `provenance.hostCorrection`, which the game page prints.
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
 * `game` hosted by the school its fixture names: the sides swapped when MaxPreps lists the other school as host,
 * with MaxPreps' host and the citation recorded. The same object when the ledger cites no host for the contest,
 * when the named school is already home, or when it is neither side (src/domain/corrections/ledger.ts `ledgerProblems`
 * reports that; tests/domain/corrections/host-correction.test.ts checks each against the committed snapshot).
 */
export function applyHostCorrection(game: Game, overrides: HostCorrections = LEDGER_VIEW.hosts): Game {
  const o = overrides[game.contestId];
  if (o?.neutral) {
    if (game.site === 'neutral' || sideSlug(game.home) !== o.home) return game;
    return {
      ...game,
      site: 'neutral',
      provenance: { ...game.provenance, hostCorrection: { maxprepsHome: o.home, neutral: true, source: o.source, url: o.url } },
    };
  }
  if (!o || game.home.slug === o.home || game.away.slug !== o.home || !game.home.slug) return game;
  const swapped = swapSides(game);
  return {
    ...swapped,
    provenance: { ...swapped.provenance, hostCorrection: { maxprepsHome: game.home.slug, source: o.source, url: o.url } },
  };
}

/**
 * A host-corrected game as MaxPreps lists it: the sides swapped back (or a neutral site back at MaxPreps' host) and
 * `provenance.hostCorrection` gone; the same
 * object when no host correction was applied. Used to seed the claims of a stored game
 * (src/ingest/claims/from-snapshot.ts).
 */
export function unswapHost(game: Game): Game {
  if (!game.provenance.hostCorrection) return game;
  const { hostCorrection: applied, ...provenance } = game.provenance;
  if (applied.neutral) return { ...game, site: 'home', provenance };
  return swapSides({ ...game, provenance });
}
