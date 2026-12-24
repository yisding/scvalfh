/**
 * A contest played at the other school than MaxPreps lists as host, or at neither (a tournament game at a third
 * school's field, its fixture citing a neutral site): its fixture in the ledger names the school
 * that hosted and cites a source for it (src/domain/corrections/ledger.ts LEDGER_VIEW.hosts). The game with its two sides
 * swapped, so the school that hosted is `home` everywhere the site reads a host (the game page's "at", the
 * address, the bracket, the home edge in the ratings). MaxPreps' host and the fixture's citation are kept in
 * `provenance.hostCorrection`, which the game page prints. A neutral site keeps MaxPreps' sides and sets `site`, so
 * the game reads "vs", has no host's address, and counts in neither side's home or away record.
 *
 * Applied twice, to the same effect: by the pipeline's normalize step (src/ingest/sources/maxpreps-games.ts), before anything
 * reads the game, and by the snapshot loader to a stored file (src/domain/snapshot/snapshot-migrate.ts), so an edit to
 * the ledger reaches the committed data without a refetch. A game whose home is already the override's school is returned
 * as it is, so a second pass changes nothing. Pure.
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
 * object when no host correction was applied. Used to seed the claims of a stored game (src/ingest/claims/from-snapshot.ts).
 */
export function unswapHost(game: Game): Game {
  if (!game.provenance.hostCorrection) return game;
  const { hostCorrection: applied, ...provenance } = game.provenance;
  if (applied.neutral) return { ...game, site: 'home', provenance };
  return swapSides({ ...game, provenance });
}
