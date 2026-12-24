/**
 * Reading one sport's roster captures from disk, under their own contracts: MaxPreps' varsity and JV roster pages
 * (data/<sport>/rosters.json, jv-rosters.json: src/domain/players/roster-capture-schema.ts RostersSchema) and the schools' own
 * JV and freshman lists (jv-rosters-school-sites.json, freshman-rosters-school-sites.json: src/domain/levels/school-site-rosters-schema.ts).
 *
 * For scripts and tests only. The site does not read a capture: it reads the rosters `pnpm build-players` publishes
 * from the registry (data/<sport>/team-rosters.json, src/store/players/rosters.ts), so no capture is bundled and no module
 * under app/ or components/ may reach this file (tests/architecture/registry-internal.test.ts holds that). The schools' lists are
 * checked against this build's teams (src/catalog/teams/teams.ts), so read the sport SCVAL_SPORT names.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { validateData } from '../../core/schema-primitives';
import { FreshmanSiteRostersFileSchema, JvSiteRostersFileSchema, type FreshmanSiteRostersFile, type JvSiteRostersFile } from '../../domain/levels/school-site-rosters-schema';
import { DATA_DIR } from '../../catalog/sports/current';
import { RostersSchema, type Rosters } from '../../domain/players/roster-capture-schema';

const read = (root: string, name: string): unknown => JSON.parse(readFileSync(path.join(root, DATA_DIR, name), 'utf8'));

/** This build's MaxPreps roster capture: the varsity pages', or the JV pages'. */
export function readRosterCapture(level: 'varsity' | 'jv' = 'varsity', root: string = process.cwd()): Rosters {
  const name = level === 'jv' ? 'jv-rosters' : 'rosters';
  return validateData(name, RostersSchema, read(root, `${name}.json`));
}

/** This build's JV lists from the schools' own sites. */
export function readJvSiteRosters(root: string = process.cwd()): JvSiteRostersFile {
  return validateData('jv-rosters-school-sites', JvSiteRostersFileSchema, read(root, 'jv-rosters-school-sites.json'));
}

/** This build's freshman lists from the schools' own sites; null for a sport with no such file. */
export function readFreshmanSiteRosters(root: string = process.cwd()): FreshmanSiteRostersFile | null {
  const file = path.join(root, DATA_DIR, 'freshman-rosters-school-sites.json');
  if (!existsSync(file)) return null;
  return validateData('freshman-rosters-school-sites', FreshmanSiteRostersFileSchema, read(root, 'freshman-rosters-school-sites.json'));
}
