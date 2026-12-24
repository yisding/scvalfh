/**
 * The read API for last season's club results (DESIGN §44): every file in data/field-hockey/past-results/, one per
 * finished edition (src/domain/tournaments/past-results-schema.ts), and data/field-hockey/past-results-missing.json, the events whose
 * last edition published no results we could find. Each edition's pages are /tournaments/<series>/<edition>
 * (src/store/tournaments/archive.ts, DESIGN §58); /club-results redirects there.
 *
 * READ AT BUILD TIME, NEVER IMPORTED, as src/store/club-season/ncva.ts reads the NCVA files (its header has the full rules). An
 * edition is hundreds of games (a national event's file is near a megabyte) and every page that shows one is
 * prerendered, so the files are read with node:fs from the project folder on the first call, during the build's
 * prerender, and the Worker carries none of them. So:
 *
 *   - Call these functions inside a render, `generateStaticParams`, `generateMetadata` or the sitemap, never at a
 *     module's top level.
 *   - A route that shows an edition is wholly static (`dynamicParams = false`); on the Worker the editions are []
 *     (`onWorker`), so a page asked for one there answers `notFound()`.
 *   - Never `import` an edition file: tests/data/past-results-file.test.ts fails on one. Adding an edition is adding its
 *     file; the folder is read whole.
 *
 * Each file is validated against the schema, then the joins it cannot see are checked: every team's `club` and each of
 * a joint squad's `joint` clubs a club of data/field-hockey/clubs.json, every `calendarId` and `next.calendarId` an event of
 * data/field-hockey/club-events.json, ids unique and each the file's name. A bad file throws on the first read, and
 * so `pnpm test` and the build fail. The small missing-events file is imported as the other data files are.
 *
 * Field hockey's alone (src/catalog/sports/features.ts HAS_CLUB_RESULTS). The test is the literal `process.env.SCVAL_SPORT`,
 * which the bundler folds, so no other sport's build reads or carries anything.
 *
 * No src/store/season/ or lib/sources import (tests/architecture/data-boundary.test.ts, tests/architecture/build-only-boundary.test.ts).
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import missingRaw from '../../../data/field-hockey/past-results-missing.json';
import { validateData } from '../../core/schema-primitives';
import { onWorker } from '../../core/on-worker';
import { getClub } from '../clubs/clubs';
import { getClubEvents } from '../clubs/club-events';
import { PastEditionSchema, PastMissingFileSchema, teamClubSlugs, type PastDivision, type PastEdition, type PastMissingFile, type PastTeam } from '../../domain/tournaments/past-results-schema';

/** One file, validated against the schema. Tests call it on files built in memory. */
export function loadPastEdition(raw: unknown): PastEdition {
  return validateData('past-results', PastEditionSchema, raw);
}

export interface PastJoins {
  hasClub: (slug: string) => boolean;
  hasCalendarEvent: (id: string) => boolean;
}

const SITE_JOINS: PastJoins = {
  hasClub: (s) => getClub(s) !== undefined,
  hasCalendarEvent: (id) => getClubEvents().some((e) => e.id === id),
};

/** The editions, checked against each other and the site's clubs and calendar, oldest first. Throws on a failure. */
export function checkPastEditions(editions: readonly PastEdition[], joins: PastJoins = SITE_JOINS): PastEdition[] {
  const ids = new Set<string>();
  for (const e of editions) {
    if (ids.has(e.id)) throw new Error(`past-results: two editions are ${e.id}`);
    ids.add(e.id);
    for (const id of [e.calendarId, e.next.calendarId]) {
      if (id !== null && !joins.hasCalendarEvent(id)) {
        throw new Error(`past-results: ${e.id} names calendar event ${id}, which is not in data/field-hockey/club-events.json`);
      }
    }
    for (const d of e.divisions) {
      for (const t of d.teams) {
        for (const club of [...(t.club !== null ? [t.club] : []), ...(t.joint ?? [])]) {
          if (!joins.hasClub(club)) {
            throw new Error(`past-results: ${e.id} ${d.slug} ${t.key} names club ${club}, which is not in data/field-hockey/clubs.json`);
          }
        }
      }
    }
  }
  return [...editions].sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
}

/** The folder of edition files, relative to the project root. */
export const PAST_RESULTS_DIR = 'data/field-hockey/past-results';

/** Every edition file under `root`, validated and checked, oldest first. Throws when one cannot be read. */
export function readPastEditions(root: string, joins: PastJoins = SITE_JOINS): PastEdition[] {
  const dir = path.join(root, PAST_RESULTS_DIR);
  if (!existsSync(dir)) {
    throw new Error(
      `src/store/tournaments/past-results.ts: cannot read ${PAST_RESULTS_DIR}/ (no such folder under ${root}). An edition file is read at build time only, from the project folder: a page must not be rendered on a request.`,
    );
  }
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort();
  return checkPastEditions(
    files.map((f) => {
      const edition = loadPastEdition(JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as unknown);
      if (`${edition.id}.json` !== f) throw new Error(`past-results: ${PAST_RESULTS_DIR}/${f} holds edition ${edition.id}`);
      return edition;
    }),
    joins,
  );
}

/**
 * Each edition file's id and series under `root`, read without the schema: what next.config.ts' redirects need at
 * config time (src/domain/tournaments/redirects.ts clubResultsRedirects, DESIGN §58.5). The build reads and checks the files
 * whole (readPastEditions), so a bad file still fails it. [] when the folder is not there.
 */
export function readPastEditionKeys(root: string): Array<{ id: string; series: string }> {
  const dir = path.join(root, PAST_RESULTS_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => {
      const { id, series } = JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as { id: string; series: string };
      return { id, series };
    });
}

let cached: readonly PastEdition[] | null = null;

function editions(): readonly PastEdition[] {
  if ((process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey') {
    if (onWorker()) return [];
    cached ??= readPastEditions(process.cwd());
    return cached;
  }
  return [];
}

const EMPTY_MISSING: PastMissingFile = { checkedOn: '1970-01-01', events: [] };

const MISSING: PastMissingFile =
  (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey'
    ? validateData('past-results-missing', PastMissingFileSchema, missingRaw)
    : EMPTY_MISSING;

/** Every edition, oldest first: read on the first call (the header), [] in another sport's build and on the Worker. */
export function getPastEditions(): readonly PastEdition[] {
  return editions();
}

export function getPastEdition(id: string): PastEdition | undefined {
  return editions().find((e) => e.id === id);
}

export function getPastDivision(editionId: string, slug: string): { edition: PastEdition; division: PastDivision } | undefined {
  const edition = getPastEdition(editionId);
  const division = edition?.divisions.find((d) => d.slug === slug);
  return edition && division ? { edition, division } : undefined;
}

/** The events whose last edition published no results we found. */
export function getPastMissing(): PastMissingFile {
  return MISSING;
}

/**
 * The archived edition a club-calendar entry leads to: the entry's own results (`this`, an entry among the
 * calendar's earlier events) or the last edition of the event the entry is the next one of (`previous`).
 */
export function pastEditionForCalendarEvent(calendarId: string): { edition: PastEdition; relation: 'this' | 'previous' } | null {
  const own = editions().find((e) => e.calendarId === calendarId);
  if (own) return { edition: own, relation: 'this' };
  const previous = editions()
    .filter((e) => e.next.calendarId === calendarId)
    .at(-1);
  return previous ? { edition: previous, relation: 'previous' } : null;
}

export interface PastClubTeam {
  edition: PastEdition;
  division: PastDivision;
  team: PastTeam;
}

/** Every archived team a club entered, its joint squads' included, in edition order, then division order, then name. */
export function pastTeamsForClub(club: string): PastClubTeam[] {
  const out: PastClubTeam[] = [];
  for (const edition of editions()) {
    for (const division of edition.divisions) {
      for (const team of division.teams) if (teamClubSlugs(team).includes(club)) out.push({ edition, division, team });
    }
  }
  return out;
}

/** Every club with an archived team (a joint squad's included), by slug. */
export function pastClubSlugs(): string[] {
  return [...new Set(editions().flatMap((e) => e.divisions.flatMap((d) => d.teams.flatMap(teamClubSlugs))))].sort();
}
