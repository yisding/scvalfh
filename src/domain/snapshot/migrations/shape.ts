/**
 * What the upgrades share: raw JSON tested as an object, and a game side read again through the registry.
 */

import { getTeamById } from '../../../catalog/teams/teams';
import type { GameSide } from '../../../model/game';
import type { Team } from '../../../model/team';

export type Json = Record<string, unknown>;

export const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * A side re-resolved by teamId through the registry (a now-registry opponent gains its slug and name: the
 * San Diego teams NorCal teams have already played become registry sides when their leagues are added).
 */
export function upgradeSide(side: GameSide): GameSide {
  const team: Team | undefined = side.teamId ? getTeamById(side.teamId) : undefined;
  if (!team) return { ...side };
  return { ...side, slug: team.slug, name: team.name };
}
