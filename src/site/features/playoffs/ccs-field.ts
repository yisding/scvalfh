/**
 * The field CCS seeded, for the postseason line of a team that is not in it (./team-postseason-line.ts): the owner's
 * seed file (field hockey), or, for a championship whose divisions this site does not name (volleyball, soccer and
 * basketball), every team of the published brackets and the games of any division played as a round robin.
 *
 * The published field counts only once it is whole, so no team is told it is out while a division is still missing:
 * every bracket block of the tournament page (CcsConfig.tournament) is read, and no opening game waits for a team.
 * Pure: held by tests/site/features/playoffs/ccs-field.test.ts.
 */

import type { CcsConfig } from '../../../catalog/leagues/config/shape';
import { getTeamById } from '../../../catalog/teams/teams';
import type { CcsSeeds } from '../../../domain/postseason/ccs-bracket-schema';
import type { TeamSlug } from '../../../model/ids';
import type { CcsPlayoffs } from '../../../model/postseason';
import { isPoolGame } from '../../shared/brackets/round-robin-view';

export interface CcsField {
  /** How many teams it holds, any outside the registry included. */
  size: number;
  /** The registry's teams among them. */
  slugs: ReadonlySet<TeamSlug>;
}

/** The published field, or null while the brackets do not hold all of it. */
function publishedField(playoffs: Pick<CcsPlayoffs, 'brackets' | 'games'>, tournament: CcsConfig['tournament']): CcsField | null {
  if (tournament === null) return null;
  const brackets = (playoffs.brackets ?? []).filter((b) => b.event === 'ccs');
  const read = new Set<string | null | undefined>([
    ...brackets.map((b) => b.bracketId),
    ...playoffs.games.filter(isPoolGame).map((g) => g.bracket?.bracketId),
  ]);
  const blocks = [tournament.division1BracketId, tournament.division2BracketId, ...(tournament.otherBrackets ?? []).map((b) => b.id)];
  if (!blocks.every((id) => read.has(id))) return null;
  const matchups = brackets.flatMap((b) => b.matchups);
  if (matchups.some((m) => !m.bye && m.sides.some((s) => s.teamId === null && s.from === null))) return null;
  const ids = new Set(
    [...matchups.flatMap((m) => m.sides), ...playoffs.games.flatMap((g) => [g.home, g.away])].flatMap((s) => (s.teamId === null ? [] : [s.teamId])),
  );
  return { size: ids.size, slugs: new Set([...ids].flatMap((id) => getTeamById(id)?.slug ?? [])) };
}

/** The field CCS seeded, or null before `seededOn` (the seeding meeting's day) and while nothing gives the whole of it. */
export function ccsField(input: {
  seeds: CcsSeeds | null;
  playoffs: Pick<CcsPlayoffs, 'brackets' | 'games'>;
  tournament: CcsConfig['tournament'];
  seededOn: string;
  today: string;
}): CcsField | null {
  if (input.today < input.seededOn) return null;
  if (input.seeds === null) return publishedField(input.playoffs, input.tournament);
  const seeded = input.seeds.divisions.flatMap((d) => d.seeds);
  return { size: seeded.length, slugs: new Set(seeded.map((s) => s.slug)) };
}
