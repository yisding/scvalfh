/**
 * An archived edition's page (DESIGN §44, §58): its dates, whether it was still being played when it was read, and its
 * divisions. Pure, as every builder of the archive: it takes the edition it reads, so tests feed files built in memory.
 */
import { dateSpan, dateWithYear } from '../../../../core/dates';
import { ordinal, plural } from '../../../../core/words';
import type { PastEdition, PastGame } from '../../../../domain/tournaments/past-results-schema';
import type { NextLink } from './archive-links';
import { divisionHref, nextLink, teamHref } from './archive-links';
import type { LocalTeamRow } from './club-ties';
import { localTeams, localTeamsHeading } from './club-ties';

/** 'Jan 23–25, 2026'; 'Apr 18, 2026' for one day; 'Dec 20, 2025–Feb 14, 2026' for a winter league. */
export function editionWhen(e: Pick<PastEdition, 'start' | 'end'>): string {
  const end = e.end ?? e.start;
  if (e.start.slice(0, 4) !== end.slice(0, 4)) return `${dateWithYear(e.start)}–${dateWithYear(end)}`;
  return `${dateSpan(e.start, end)}, ${end.slice(0, 4)}`;
}

export const isForfeit = (g: Pick<PastGame, 'label'>) => /forfeit$/i.test(g.label ?? '');

/** Whether a game is over: a score, a winner alone (a forfeit), or a forfeit by both, which has neither (§68.3). */
const isDecided = (g: Pick<PastGame, 'score' | 'winner' | 'label'>) => g.score !== null || g.winner !== null || isForfeit(g);

/** Whether the file was read before the edition's last day: a league's season captured while it is played (DESIGN §68.3). */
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
  format: string | null;
  counts: string;
  placements: Array<{ place: string; team: string; href: string }>;
}

export interface EditionView {
  edition: PastEdition;
  when: string;
  divisions: EditionDivisionRow[];
  local: LocalTeamRow[];
  localHeading: string;
  next: NextLink | null;
}

export function buildEditionView(e: PastEdition): EditionView {
  const local = localTeams(e);
  return {
    edition: e,
    when: editionWhen(e),
    divisions: e.divisions.map((d) => {
      const teams = d.teams.length;
      const games = d.games.length;
      const parts: string[] = [];
      if (d.format) parts.push(d.format);
      if (teams > 0) parts.push(plural(teams, 'team'));
      if (games > 0) parts.push(plural(games, 'game'));
      const rosters = d.rosters?.length ?? 0;
      if (rosters > 0) parts.push(plural(rosters, 'roster'));
      return {
        slug: d.slug,
        name: d.name,
        href: divisionHref(e, d),
        format: d.format,
        counts: parts.join(' · '),
        placements: [...d.placements]
          .sort((a, b) => a.place - b.place)
          .map((p) => {
            const t = d.teams.find((x) => x.key === p.team)!;
            return { place: p.place === 1 ? 'Champion' : `${ordinal(p.place)} place`, team: t.name, href: teamHref(e, d, t) };
          }),
      };
    }),
    local,
    localHeading: localTeamsHeading(local.flatMap((t) => t.tie.clubs)),
    next: nextLink(e),
  };
}
