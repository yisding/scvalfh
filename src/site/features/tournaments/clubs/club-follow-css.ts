/**
 * The stars and bold names of followed teams on a club's page (DESIGN §35, §74.1). The page lists the teams of several
 * live events, which keep separate follow lists and repeat each other's slugs, so each event's rules reach only its own
 * blocks (`data-fest-event`).
 */
import type { FestivalEventId } from '../../../../domain/tournaments/live-events';
import { buildEventFollowCss } from '../event/event-follow-css';
import type { NationalClubView } from './club-page-view';

export function clubFollowCss(view: Pick<NationalClubView, 'next' | 'seasons'>): string {
  const slugs = new Map<FestivalEventId, Set<string>>();
  const add = (event: FestivalEventId | null, list: ReadonlyArray<string | null>) => {
    if (event === null) return;
    const set = slugs.get(event) ?? new Set<string>();
    for (const s of list) if (s !== null) set.add(s);
    if (set.size > 0) slugs.set(event, set);
  };
  for (const e of view.next.events) {
    if (e.kind === 'live') {
      add(e.event, e.slugs);
      add(e.event, (e.days ?? []).flatMap((d) => d.slots.flatMap((s) => s.rows.map((g) => g.opponent.team?.slug ?? null))));
    } else add('nitq', e.teams.map((t) => t.slug));
  }
  for (const s of view.seasons) for (const e of s.events) add(e.event, e.teams.map((t) => t.slug));
  return [...slugs].map(([event, set]) => buildEventFollowCss([...set].sort(), { event, scoped: true })).join('');
}
