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

import { festivalClubs, hasFestival, type FestivalKey } from './live-event-files';
import { getNationalClubs } from './national-clubs';
import { UPCOMING_EVENT_IDS, type UpcomingEventId } from '../../domain/tournaments/upcoming-events';
import { HAS_FESTIVAL } from '../../catalog/sports/features';
import { archiveEditionAt, archiveEditions, archiveSeriesOf, isArchiveEdition, type ArchiveEdition } from './archive';
import type { ClubSlugRename } from '../../domain/tournaments/redirects';
import { TOURNAMENT_EDITIONS, TOURNAMENT_SERIES, editionByParams, tournamentSeries, type TournamentEdition, type TournamentSeries } from '../../domain/tournaments/editions';

/** An edition with the festival family's pages (hub, schedule, clubs, teams, divisions) and its file's key. */
export type LiveEdition = TournamentEdition & { festivalKey: FestivalKey };

/** Whether a registry edition has pages in this build (an archive edition always does: it is its file's). */
export function editionHasPages(e: TournamentEdition): boolean {
  if (!HAS_FESTIVAL) return false;
  if (e.kind === 'season') return true;
  if (e.state === 'archive') return true;
  if (e.state === 'announced') return e.upcomingId !== null && (UPCOMING_EVENT_IDS as readonly string[]).includes(e.upcomingId);
  return e.festivalKey !== null && hasFestival(e.festivalKey);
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
 * editions, src/store/tournaments/archive.ts archiveSeriesOf), in name order.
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

/** The id of an announced edition's facts, from its route params. */
export function upcomingIdOf(e: TournamentEdition): UpcomingEventId {
  if (e.upcomingId === null) throw new Error(`tournaments: ${e.path} is not an announced event`);
  return e.upcomingId as UpcomingEventId;
}

/**
 * The params of a live-family edition's routes, generated bottom up as each page names its own segments: every
 * edition with a file, each with `each(key)`'s params ([{}] for a page with no segment of its own).
 */
export function liveEditionParams<T extends object>(each: (key: FestivalKey) => T[]): Array<{ series: string; edition: string } & T> {
  return liveEditions().flatMap((e) => each(e.festivalKey).map((p) => ({ series: e.series, edition: e.edition, ...p })));
}

/**
 * The club slugs renamed on the event pages when the per-event club files became one registry (DESIGN §56): a curated
 * club's former slugs (data/field-hockey/national-clubs.json `aliases`), per edition whose pages have the club, so its
 * old club page reaches the new one in one hop (src/domain/tournaments/redirects.ts clubRenameRedirects). Per edition, never
 * site-wide: a former slug that is another club's slug at an edition today (a team no curated club claims there takes
 * a slug from its own name) keeps its page.
 */
export function tournamentClubRenames(): ClubSlugRename[] {
  const registry = new Map(getNationalClubs().clubs.map((c) => [c.slug, c]));
  const out: ClubSlugRename[] = [];
  for (const e of liveEditions()) {
    const clubs = festivalClubs(e.festivalKey);
    const taken = new Set(clubs.map((c) => c.slug));
    for (const club of clubs) {
      if (!club.curated) continue;
      for (const from of registry.get(club.slug)?.aliases ?? []) {
        if (!taken.has(from)) out.push({ from, to: club.slug, festivalKeys: [e.festivalKey] });
      }
    }
  }
  return out;
}
