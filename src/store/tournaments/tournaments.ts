/**
 * Which tournament editions (src/domain/tournaments/editions.ts) have pages in this build, and the route params of their
 * pages (DESIGN §57.2). Field hockey's alone (HAS_FESTIVAL): another sport's build has no edition, and every
 * /tournaments route is a 404 there.
 *
 * An edition has pages when its build has what they read: a live-family edition its file (an NITQ site has none until
 * USA Field Hockey posts its schedule, src/store/tournaments/live-event-files.ts hasFestival), an announced one its facts in
 * src/domain/tournaments/upcoming-events.ts, the NITQ season always, an archive edition its file (src/store/tournaments/archive.ts,
 * DESIGN §58). A series has a page when one of its editions does.
 *
 * Server-only: it reads src/store/tournaments/live-event-files.ts, which loads the events' files, and the archive's files at build time.
 * `builtEditions` and `builtSeries` take the archive's editions as an argument, read from the working directory by
 * default; the prerender gate passes them read from the repository.
 */

import { HAS_FESTIVAL } from '../../catalog/sports/features';
import type { ArchiveEdition } from '../../domain/tournaments/archive-editions';
import { archiveEditionPath, archiveSeriesOf, isArchiveEdition } from '../../domain/tournaments/archive-editions';
import type { TournamentEdition, TournamentSeries } from '../../domain/tournaments/editions';
import { editionByParams, editionOfCalendarId, editionTitle, editionYears, TOURNAMENT_EDITIONS, TOURNAMENT_SERIES, tournamentSeries } from '../../domain/tournaments/editions';
import type { FestivalKey, LiveEdition } from '../../domain/tournaments/event-keys';
import type { ClubPageMove } from '../../domain/tournaments/redirects';
import { UPCOMING_EVENT_IDS } from '../../domain/tournaments/upcoming-events';
import { archiveEditionAt, archiveEditions } from './archive';
import { festivalClubs, hasFestival } from './live-event-files';
import { getNationalClubs } from './national-clubs';
import { pastEditionForCalendarEvent } from './past-results';

/** Whether a registry edition has pages in this build (an archive edition always does: it is its file's). */
export function editionHasPages(e: TournamentEdition): boolean {
  if (!HAS_FESTIVAL) return false;
  if (e.kind === 'season') return true;
  if (e.state === 'archive') return true;
  if (e.state === 'announced') return e.upcomingId !== null && (UPCOMING_EVENT_IDS as readonly string[]).includes(e.upcomingId);
  return e.festivalKey !== null && hasFestival(e.festivalKey);
}

/**
 * The page with a club-calendar entry's own results, once the entry is over: its archived edition, or the event's own
 * pages. Null for one with none here. An entry with such a page leaves the calendar when it is over (DESIGN §74.6).
 */
export function resultsPathOfCalendarEvent(calendarId: string): string | null {
  const past = pastEditionForCalendarEvent(calendarId);
  if (past?.relation === 'this') return archiveEditionPath(past.edition);
  const edition = editionOfCalendarId(calendarId);
  return edition?.state === 'live' && editionHasPages(edition) ? edition.path : null;
}

/** The registry's editions with pages, in its order: the live, announced and season editions. */
export function registryEditions(): TournamentEdition[] {
  return TOURNAMENT_EDITIONS.filter(editionHasPages);
}

/** Every edition with pages: the registry's, in its order, then the archive's, oldest first. */
export function builtEditions(archive: readonly ArchiveEdition[] = archiveEditions()): TournamentEdition[] {
  return HAS_FESTIVAL ? [...registryEditions(), ...archive] : [];
}

/** Every live-family edition with a file, in the registry's order. */
export function liveEditions(): LiveEdition[] {
  return registryEditions().filter((e): e is LiveEdition => e.kind === 'event' && e.state === 'live' && e.festivalKey !== null);
}

/**
 * Every series with an edition that has pages: the registry's, in its order, then the archive's own (named from their
 * editions, src/domain/tournaments/archive-editions.ts archiveSeriesOf), in name order.
 */
export function builtSeries(archive: readonly ArchiveEdition[] = archiveEditions()): TournamentSeries[] {
  const built = new Set(builtEditions(archive).map((e) => e.series));
  return [...TOURNAMENT_SERIES.filter((s) => built.has(s.slug)), ...(HAS_FESTIVAL ? archiveSeriesOf(archive) : [])];
}

/** A series with pages, by slug, the archive's own included; undefined for none. */
export function builtSeriesOf(slug: string): TournamentSeries | undefined {
  return builtSeries().find((s) => s.slug === slug);
}

/** A series' name, the archive's own included ('Cal Cup'). */
export function seriesName(slug: string): string {
  return (tournamentSeries(slug) ?? builtSeriesOf(slug))?.name ?? slug;
}

/** An edition as its pages are titled: 'National Club Championship 2026', 'NIT Qualifier, Brighton, 2025–26' (DESIGN §74.2). */
export function editionHeading(e: Pick<TournamentEdition, 'series' | 'edition'>): string {
  return editionTitle(seriesName(e.series), editionYears(e.series, e.edition));
}

/** The edition at these route params when it has pages, or undefined: the registry's, else the archive's. */
export function builtEdition(series: string, edition: string): TournamentEdition | undefined {
  if (!HAS_FESTIVAL) return undefined;
  const e = editionByParams(series, edition);
  if (e) return editionHasPages(e) ? e : undefined;
  return archiveEditionAt(series, edition);
}

/** The archive edition at these route params, or undefined. */
export function builtArchiveEdition(series: string, edition: string): ArchiveEdition | undefined {
  const e = builtEdition(series, edition);
  return e && isArchiveEdition(e) ? e : undefined;
}

/**
 * The newest archive edition of an edition's series (DESIGN §58.4): what a live hub and an announced event's page
 * call last year's results. Through the series, not the archive file's `next.href`: an NITQ site's hub finds its
 * site's last qualifier the same way the festival's finds last year's festival.
 */
export function lastArchiveEdition(e: Pick<TournamentEdition, 'series' | 'path'>): ArchiveEdition | undefined {
  return archiveEditions()
    .filter((x) => x.series === e.series && x.path !== e.path)
    .at(-1);
}

/** The live-family edition at these route params, or undefined. */
export function liveEdition(series: string, edition: string): LiveEdition | undefined {
  const e = builtEdition(series, edition);
  return e && e.kind === 'event' && e.state === 'live' && e.festivalKey !== null ? (e as LiveEdition) : undefined;
}

/** The key of a live-family edition's file, from its route params; the params are generated from it, so it exists. */
export function festivalKeyOfParams(series: string, edition: string): FestivalKey {
  const e = liveEdition(series, edition);
  if (!e) throw new Error(`tournaments: no live edition /tournaments/${series}/${edition}`);
  return e.festivalKey;
}

/**
 * The params of a live-family edition's routes, generated bottom up as each page names its own segments: every
 * edition with a file, each with `each(key)`'s params ([{}] for a page with no segment of its own).
 */
export function liveEditionParams<T extends object>(each: (key: FestivalKey) => T[]): Array<{ series: string; edition: string } & T> {
  return liveEditions().flatMap((e) => each(e.festivalKey).map((p) => ({ series: e.series, edition: e.edition, ...p })));
}

/**
 * The clubs whose page at a live event had another slug than their one page now (src/domain/tournaments/redirects.ts
 * clubPageRedirects, DESIGN §74.1): a club made from a team's name, which has no page; a program, whose page is its
 * club's, listed at the event or not; and a registry club's former slug (`aliases`, DESIGN §56) at the event's older address, unless another club
 * there has that slug. Only at the events that had club pages of their own: one posted since has no such address to move.
 */
const HAD_CLUB_PAGES: ReadonlySet<string> = new Set(['festival', 'shootingstar', 'winterescape', 'nitq/collegeville', 'nitq/brighton', 'nitq/ithaca', 'nitq/downingtown', 'nitq/fitchburg']);

export function clubPageMoves(): ClubPageMove[] {
  const registry = new Map(getNationalClubs().clubs.map((c) => [c.slug, c]));
  return liveEditions().filter((e) => HAD_CLUB_PAGES.has(e.festivalKey)).flatMap(({ festivalKey }) => {
    const clubs = festivalClubs(festivalKey);
    const taken = new Set(clubs.map((c) => c.slug));
    return clubs.flatMap((c): ClubPageMove[] => [
      ...(c.page === c.slug ? [] : [{ festivalKey, from: c.slug, to: c.page }]),
      ...[...registry.values()].filter((x) => x.programOf === c.page && !taken.has(x.slug)).map((x) => ({ festivalKey, from: x.slug, to: c.page })),
      ...(registry.get(c.slug)?.aliases ?? []).filter((from) => !taken.has(from)).map((from) => ({ festivalKey, from, to: c.page, olderOnly: true })),
    ]);
  });
}
