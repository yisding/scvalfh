/**
 * The build and the server the accessibility check runs against. The league ids and the pinned team's league come from the
 * snapshot of this tree, which the server was built from. This runs on plain node, which reads no TypeScript: what the
 * site's own modules know is written out here, and the test that holds each copy is named beside it.
 */
import { existsSync, readFileSync } from 'node:fs';

/** The build being checked (src/catalog/sports/current.ts SPORT_ID's rule): field hockey unless SCVAL_SPORT names another. */
export const SPORT = process.env.SCVAL_SPORT || 'field-hockey';
export const FIELD_HOCKEY = SPORT === 'field-hockey';

export const BASE = process.env.SCVAL_BASE_URL ?? 'http://127.0.0.1:3117';

/**
 * Where today's scores are (DESIGN §40): `/`, or `/schedule` in a build whose home is the club season
 * (src/catalog/sports/home.ts TODAY_SCORES_PATH), so the volleyball build's run sets SCVAL_A11Y_SCORE_VIEW=/schedule.
 */
export const SCORE_VIEW = process.env.SCVAL_A11Y_SCORE_VIEW ?? '/';

function readSnapshot() {
  // An empty SCVAL_SNAPSHOT means the bundled file, as src/store/season/snapshot.ts load() (the canonical rule) reads it.
  const file = process.env.SCVAL_SNAPSHOT || `data/${SPORT}/snapshot.json`;
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}
export const snapshot = readSnapshot();

/** League ids in config order; field hockey's when the script runs outside the repository. */
export const LEAGUES = snapshot
  ? snapshot.season.leagues.map((l) => l.id)
  : ['scval', 'bval', 'pcal', 'mcal', 'eal', 'sunset', 'city', 'north-county', 'metro', 'independents'];

/** Whether the build has a BVAL league: the keyboard probe and a fold run use it. */
export const HAS_BVAL = LEAGUES.includes('bval');

/** The SoCal leagues (DESIGN-socal §2.1.5). tests/site/prefs/prefs-script.test.ts holds the head script's own map to the config. */
const SOCAL_LEAGUES = new Set(['sunset', 'city', 'north-county', 'metro', 'independents']);

/**
 * The region a stored league stamps: 'socal', or null (no data-region: NorCal). Only field hockey has a SoCal region:
 * another build's `independents` is the CCS independents, and stamps none.
 */
export const regionStampOf = (league) => (FIELD_HOCKEY && league && SOCAL_LEAGUES.has(league) ? 'socal' : null);

/** The pinned team of the pin run (an MCAL team), and the league the head script derives from it. */
export const PIN = 'tamalpais';
export const PIN_LEAGUE = snapshot?.teams.find((t) => t.slug === PIN)?.league ?? 'mcal';
