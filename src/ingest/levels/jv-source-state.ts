/**
 * How a read of one source went for one school, as a level's file records it: read, carried forward from the previous
 * file, failed, not reached, or not a source this school has.
 */

import type { JvSourceState } from '../../domain/levels/level-file-schema';
import type { Game } from '../../model/game';

export const readState = (rowCount: number, fetchedAt: string): JvSourceState => ({ status: 'ok', rowCount, fetchedAt, error: null });

export function failedState(prior: JvSourceState | undefined, error: string, canCarry: boolean): JvSourceState {
  if (canCarry && prior && (prior.status === 'ok' || prior.status === 'carried-forward')) {
    return { status: 'carried-forward', rowCount: prior.rowCount, fetchedAt: prior.fetchedAt, error };
  }
  return { status: 'error', rowCount: null, fetchedAt: null, error };
}

export const PENDING: JvSourceState = { status: 'pending', rowCount: null, fetchedAt: null, error: null };

export const UNAVAILABLE: JvSourceState = { status: 'unavailable', rowCount: null, fetchedAt: null, error: null };

export const involves = (g: Pick<Game, 'home' | 'away'>, slug: string) => g.home.slug === slug || g.away.slug === slug;
