/**
 * tests/refresh/ is what a data refresh runs on the files it just fetched, and nothing else of the suite: each
 * update-data workflow's Test step runs this directory with its job's SCVAL_SPORT. A test here holds only what must
 * be true of a committed data file whatever the sources posted: it loads through its validating loader, its joins
 * hold, its pages render. No names, no counts, no dates of one season; a test of fixed logic or of one day's state
 * belongs with the fixtures (tests/fixtures), where no refresh can fail it.
 *
 * A full run (ci.yml's `pnpm test`, no SCVAL_SPORT) checks every sport's files, and renders field hockey's pages; a
 * refresh checks and renders its own. ci.yml's job for each other sport runs the directory as that sport's refresh does.
 */
import { SPORT_IDS, type SportId } from '../../src/catalog/sports/current';

function refreshSport(): SportId | null {
  const raw = process.env.SCVAL_SPORT;
  if (raw === undefined || raw === '') return null;
  if ((SPORT_IDS as readonly string[]).includes(raw)) return raw as SportId;
  throw new Error(`tests/refresh/sport.ts: SCVAL_SPORT=${raw} is not one of ${SPORT_IDS.join(', ')}`);
}

/** The sport of the refresh running these tests (its job's SCVAL_SPORT); null in a full run of the suite. */
export const REFRESH_SPORT: SportId | null = refreshSport();

/** The sports this run checks: the refresh's own, else every sport. */
export const REFRESH_SPORTS: readonly SportId[] = REFRESH_SPORT === null ? SPORT_IDS : [REFRESH_SPORT];

/**
 * Whether this run checks `sport`'s files. For a file that reads one sport's data by path (not through the loaders
 * of the build SCVAL_SPORT picks): `describe.skipIf(!checks('field-hockey'))(…)`.
 */
export function checks(sport: SportId): boolean {
  return REFRESH_SPORTS.includes(sport);
}

/**
 * Whether the loaders imported at module scope (src/store/season/ and the rest, which read the build SCVAL_SPORT picks, field
 * hockey when unset) are reading `sport`'s files in this run.
 */
export function buildIs(sport: SportId): boolean {
  return (REFRESH_SPORT ?? 'field-hockey') === sport;
}
