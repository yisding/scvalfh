/**
 * What tells one side of a game from another school: our slug, else its MaxPreps team id, else its printed name, for a
 * side that has neither. The name alone is not enough: two outside schools share one (two Centennials).
 */
import type { GameSide } from '../../model/game';

export function sideKey(side: Pick<GameSide, 'slug' | 'teamId' | 'name'>): string {
  return side.slug ?? side.teamId ?? `name:${side.name.trim().toLowerCase()}`;
}
