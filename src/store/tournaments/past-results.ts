/**
 * The read API for last season's club results (DESIGN §44): every file in data/field-hockey/past-results/, one per
 * finished edition (src/domain/tournaments/past-results-schema.ts), and data/field-hockey/past-results-missing.json, the
 * events whose last edition published no results we could find. Each edition's pages are /tournaments/<series>/<edition>
 * (src/store/tournaments/archive.ts, DESIGN §58).
 *
 * An edition is hundreds of games and every page that shows one is prerendered, so the files are read at build time and
 * never imported (src/store/build-file.ts has the rules; tests/data/past-results-file.test.ts fails on an import of
 * one). Adding an edition is adding its file: the folder is read whole. The small missing-events file is imported as
 * the other data files are.
 *
 * Each file is validated against the schema, then the editions against each other and the site's clubs and calendar
 * (src/domain/tournaments/past-editions.ts), and each id is its file's name. A bad file throws on the first read, and so
 * `pnpm test` and the build fail.
 *
 * Field hockey's alone (src/catalog/sports/features.ts HAS_CLUB_RESULTS): the test is the literal
 * `process.env.SCVAL_SPORT`, which the bundler folds, so no other sport's build reads or carries anything.
 */

import missingRaw from '../../../data/field-hockey/past-results-missing.json';
import { validateData } from '../../core/schema-primitives';
import type { PastJoins } from '../../domain/tournaments/past-editions';
import { checkPastEditions } from '../../domain/tournaments/past-editions';
import type {
  PastDivision,
  PastEdition,
  PastMissingFile,
  PastTeam,
} from '../../domain/tournaments/past-results-schema';
import type { ArchiveEditionKey } from '../../domain/tournaments/redirects';
import { PastMissingFileSchema, loadPastEdition, teamClubSlugs } from '../../domain/tournaments/past-results-schema';
import { cannotRead, jsonNamesIn, readBuildJson, readOnFirstCall } from '../build-file';
import { getClubEvents } from '../clubs/club-events';
import { getClub } from '../clubs/clubs';

/** This build's clubs and club calendar. */
export const SITE_JOINS: PastJoins = {
  hasClub: (s) => getClub(s) !== undefined,
  hasCalendarEvent: (id) => getClubEvents().some((e) => e.id === id),
};

/** The folder of edition files, relative to the project root. */
export const PAST_RESULTS_DIR = 'data/field-hockey/past-results';

const READER = { module: 'src/store/tournaments/past-results.ts', what: 'An edition file is' };

/** Every edition file under `root`, validated and checked, oldest first. Throws when one cannot be read. */
export function readPastEditions(root: string, joins: PastJoins = SITE_JOINS): PastEdition[] {
  const files = jsonNamesIn(root, PAST_RESULTS_DIR);
  if (files === null) throw cannotRead(READER, `${PAST_RESULTS_DIR}/`, `no such folder under ${root}`);
  return checkPastEditions(
    files.map((f) => {
      const edition = loadPastEdition(readBuildJson(READER, root, `${PAST_RESULTS_DIR}/${f}`));
      if (`${edition.id}.json` !== f) throw new Error(`past-results: ${PAST_RESULTS_DIR}/${f} holds edition ${edition.id}`);
      return edition;
    }),
    joins,
  );
}

/**
 * What scripts/bundler/print-redirects.ts asks of a folder's files under `root`, read at config time without the schema:
 * each edition's id and series, and its division when it has one alone.
 */
export function readArchiveEditionKeys(root: string, folder: string): ArchiveEditionKey[] {
  return (jsonNamesIn(root, folder) ?? []).map((f) => {
    const e = readBuildJson(READER, root, `${folder}/${f}`) as Pick<PastEdition, 'id' | 'series' | 'start' | 'end' | 'capturedOn' | 'divisions'>;
    const [only, ...others] = e.divisions;
    return { id: e.id, series: e.series, onlyDivision: only && others.length === 0 ? only.slug : null, ended: e.capturedOn > (e.end ?? e.start) };
  });
}

const NO_EDITIONS: readonly PastEdition[] = [];

const kept = /* @__PURE__ */ readOnFirstCall<readonly PastEdition[]>(readPastEditions, NO_EDITIONS);

/** Every edition, oldest first: [] in another sport's build and on the Worker. */
export function getPastEditions(): readonly PastEdition[] {
  if ((process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey') return kept();
  return NO_EDITIONS;
}

const EMPTY_MISSING: PastMissingFile = { checkedOn: '1970-01-01', events: [] };

const MISSING: PastMissingFile =
  (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey'
    ? validateData('past-results-missing', PastMissingFileSchema, missingRaw)
    : EMPTY_MISSING;

export function getPastEdition(id: string): PastEdition | undefined {
  return getPastEditions().find((e) => e.id === id);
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
  const own = getPastEditions().find((e) => e.calendarId === calendarId);
  if (own) return { edition: own, relation: 'this' };
  const previous = getPastEditions()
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
  for (const edition of getPastEditions()) {
    for (const division of edition.divisions) {
      for (const team of division.teams) if (teamClubSlugs(team).includes(club)) out.push({ edition, division, team });
    }
  }
  return out;
}
