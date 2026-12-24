/**
 * An archived edition's page (DESIGN §44, §58): its dates, whether it was still being played when it was read, and its
 * divisions. Pure, as every builder of the archive: it takes the edition it reads, so tests feed files built in memory.
 */
import { plural } from '../../../../core/words';
import { playsForTitle } from '../../../../domain/tournaments/archive-editions';
import type { PastDivision, PastEdition, PastGame } from '../../../../domain/tournaments/past-results-schema';
import type { NextLink } from './archive-links';
import { divisionHref, editionWhen, nextLink } from './archive-links';
import type { LocalTeamRow } from './club-ties';
import { localTeams } from './club-ties';
import type { OutcomeView, TeamClubLookup } from './division-view';
import { divisionOutcome } from './division-view';
import { divisionWords } from './division-words';
import { isForfeit } from './team-results';

/** Whether a game is over: a score, a winner alone (a forfeit), or a forfeit by both, which has neither (§68.3). */
const isDecided = (g: Pick<PastGame, 'score' | 'winner' | 'label'>) => g.score !== null || g.winner !== null || isForfeit(g);

/**
 * Whether the file was read before the edition's last day: a league's season captured while it is played (DESIGN
 * §68.3).
 */
export function underWay(e: Pick<PastEdition, 'start' | 'end' | 'capturedOn' | 'divisions'>): boolean {
  return e.capturedOn <= (e.end ?? e.start) && e.divisions.some((d) => d.games.some((g) => !isDecided(g)));
}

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
  /** The event plays for a title, its games are over, and the source names no champion here (DESIGN §74.2). */
  unnamed: boolean;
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
  if (d.teams.length > 0) parts.push(plural(d.teams.length, 'team'));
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
      return { slug: d.slug, name: divisionWords(d.name), href: divisionHref(e, d), counts: counts(d), outcome, unnamed: over && !outcome?.champion };
    }),
    california: localTeams(e),
    next: nextLink(e),
  };
}
