/**
 * The host of a JV or freshman game, where MaxPreps' row names the other of the two schools: the level's counterpart of
 * the varsity ledger's host (src/domain/corrections/host-correction.ts), whose `swapSides` it uses. The games are named
 * one by one in ./level-host-fixes.ts, each on the word of a better source, because no rule over the varsity game is
 * safe: in SCCAL basketball a pair's JV and varsity teams play the same evening at opposite schools.
 *
 * A stream is on the channel of the school whose cameras take it, and a school sells the tickets of its own gate, so
 * either names the host.
 *
 * A fix applies only while MaxPreps still has the host the entry names, so a row MaxPreps corrects is left alone and
 * the entry is reported unused. Pure: no I/O.
 */

import { getTeamBySlug } from '../../catalog/teams/teams';
import type { Game } from '../../model/game';
import type { ContestId } from '../../model/ids';
import { swapSides } from '../corrections/host-correction';
import { baseGameSlug, sideSlug } from '../games/game-slug';

/** Each school as a game's address names it: its registry slug, or its name slugged (src/domain/games/game-slug.ts). */
export interface LevelHostFix {
  /** The home side MaxPreps lists; the fix applies only while it does. */
  wrongHome: string;
  /** The school that hosts, which MaxPreps lists as the away side. */
  home: string;
  /** One sentence, with no final period: the evidence, and whom MaxPreps lists. The game page prints it. */
  source: string;
}

export type LevelHostFixes = Readonly<Record<ContestId, LevelHostFix>>;

export interface LevelHostResult {
  games: Game[];
  /** The games given the other host. */
  hosted: Array<{ game: Game; source: string }>;
  /** Entries that matched no row, or a row MaxPreps has since corrected. */
  unused: ContestId[];
}

/** A note that only names the host MaxPreps lists ("@ Hollister High School Gym") is not said of a game played elsewhere. */
function noteAt(game: Game, slug: string): boolean {
  const name = getTeamBySlug(slug)?.name;
  return name !== undefined && (game.venue.text ?? '').startsWith(`@ ${name}`);
}

/** The games with the sides swapped where an entry names the other school as host, and the citation kept. */
export function applyLevelHosts(games: readonly Game[], fixes: LevelHostFixes): LevelHostResult {
  const hosted: LevelHostResult['hosted'] = [];
  const out = games.map((g) => {
    const fix = fixes[g.contestId];
    if (!fix || sideSlug(g.home) !== fix.wrongHome || sideSlug(g.away) !== fix.home) return g;
    const swapped = swapSides(g);
    const game: Game = {
      ...swapped,
      ...(noteAt(g, fix.wrongHome) ? { venue: { ...g.venue, text: null } } : {}),
      provenance: { ...swapped.provenance, hostCorrection: { maxprepsHome: fix.wrongHome, source: fix.source, url: null } },
    };
    hosted.push({ game, source: fix.source });
    return game;
  });
  const seen = new Set(hosted.map((h) => h.game.contestId));
  return { games: out, hosted, unused: Object.keys(fixes).filter((id) => !seen.has(id)) };
}

/**
 * The address each game an entry names has with MaxPreps' sides, and the one it has now: a level's file keeps no slug
 * history, so the old address is a redirect to the new one (src/store/redirects/jv-games.ts). It holds for a row
 * MaxPreps has since corrected too, whose published address was the wrong host's.
 */
export function rehostedSlugs(
  games: readonly Game[],
  slugOf: (contestId: ContestId) => string | undefined,
  fixes: LevelHostFixes,
): Record<string, string> {
  const moved: Record<string, string> = {};
  for (const g of games) {
    const fix = fixes[g.contestId];
    const slug = slugOf(g.contestId);
    if (!fix || slug === undefined || sideSlug(g.home) !== fix.home) continue;
    const rematch = slug.slice(baseGameSlug(g).length);
    moved[`${baseGameSlug({ ...g, home: g.away, away: g.home })}${rematch}`] = slug;
  }
  return moved;
}
