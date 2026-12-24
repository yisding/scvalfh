/**
 * An archived edition's page (DESIGN §44, §58): its dates, whether it was still being played when it was read, and its
 * divisions. Pure, as every builder of the archive: it takes the edition it reads, so tests feed files built in memory.
 */
import { plural } from '../../../../core/words';
import { playsForTitle, sharesFirst } from '../../../../domain/tournaments/archive-editions';
import type { PastDivision, PastEdition } from '../../../../domain/tournaments/past-results-schema';
import type { NextLink } from './archive-links';
import { divisionHref, editionWhen, nextLink } from './archive-links';
import type { LocalTeamRow } from './club-ties';
import { localTeams } from './club-ties';
import type { FirstsView, OutcomeView, TeamClubLookup } from './division-view';
import { divisionFirsts, divisionOutcome } from './division-view';
import { divisionWords } from './division-words';
import { isDecided, underWay } from './under-way';
import { teamCount } from './team-results';

/** Games that are over, forfeits included. */
export function playedGames(e: Pick<PastEdition, 'divisions'>): number {
  return e.divisions.reduce((n, d) => n + d.games.filter(isDecided).length, 0);
}

export interface EditionDivisionRow {
  slug: string;
  name: string;
  href: string;
  counts: string;
  /** Who won it and the final's line; null where the source names no champion and no game was a final. */
  outcome: Pick<OutcomeView, 'champion' | 'final'> | null;
  /** In place of a champion where the event has none: its pool winners. */
  firsts: FirstsView | null;
  /** The event plays for a title, its games are over, and the source names no champion here (DESIGN §74.2). */
  unnamed: string | null;
}

export interface EditionView {
  when: string;
  divisions: EditionDivisionRow[];
  /** The California clubs' teams, by division. */
  california: LocalTeamRow[];
  next: NextLink | null;
}

function counts(d: PastDivision): string {
  const parts: string[] = [];
  if (d.format) parts.push(d.format);
  if (d.pools.length > 0) parts.push(plural(d.pools.length, 'pool'));
  if (d.teams.length > 0) parts.push(plural(teamCount(d), 'team'));
  if (d.games.length > 0) parts.push(plural(d.games.length, 'game'));
  if (d.rosters && d.rosters.length > 0) parts.push(plural(d.rosters.length, 'roster'));
  return parts.join(' · ');
}

export function buildEditionView(e: PastEdition, clubOf?: TeamClubLookup): EditionView {
  const over = playsForTitle(e) && !underWay(e);
  return {
    when: editionWhen(e),
    divisions: e.divisions.map((d) => {
      const outcome = divisionOutcome(e, d, clubOf);
      return { slug: d.slug, name: divisionWords(d.name), href: divisionHref(e, d), counts: counts(d), outcome, firsts: playsForTitle(e) ? null : divisionFirsts(e, d, clubOf), unnamed: !over || outcome?.champion ? null : sharesFirst(d) ? '1st place shared' : 'no champion named' };
    }),
    california: localTeams(e, clubOf),
    next: nextLink(e),
  };
}
