#!/usr/bin/env tsx
/**
 * The weekly roster check's report of moved ties (lib/players/moved-ties.ts): each current tie in the build's
 * data/<sport>/clubs.json whose cited league roster the kept copy (data/<sport>/club-rosters.json) no longer lists the
 * player on, and each whose cited roster the copy no longer has, with where the copy lists her now.
 *
 *   pnpm moved-club-ties:volleyball                  print the report
 *   pnpm moved-club-ties:volleyball --json <path>    also write {findings, carried} to <path>
 *   pnpm moved-club-ties:volleyball --write          store the findings in the copy (`staleCitations`), then print the report
 *
 * Run `--write` after every fetch of the copy (the weekly workflow does, right after its fetch; README, "Club rosters in the
 * other sports"): tests/club-rosters-file.test.ts holds every citation of a kept roster to be backed by the copy or named in
 * `staleCitations`, so a copy fresh from the fetch, which writes no list, fails it until the list is written. The list is
 * written by this command and never by hand; it is left out when there are no findings. `--write` changes nothing else in the
 * file. Without it the command reads and reports only: a person moves the tie in clubs.json. It
 * checks the ties of the players on this season's rosters, the ones the pages show (`getClubsFile().affiliations` and
 * `jvAffiliations`); a tie whose player is on none is roster drift, which lib/players/roster-drift.ts reports.
 * The report has two sections: the findings, and the ties resting on a carried-forward roster (not findings). Exits 0 whatever
 * it finds: the workflow reads the counts from the JSON.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { validateData } from '../lib/data-file';
import { ClubRostersFileSchema } from '../lib/players/club-rosters';
import { getClubsFile } from '../lib/players/clubs';
import { findCarriedTies, findMovedTies, formatCarriedTies, formatMovedTies, staleCitationsOf, withStaleCitations } from '../lib/players/moved-ties';
import { DATA_DIR } from '../lib/sports/current';
import { getTeamBySlug } from '../lib/teams';
import { runCliIfMain } from './cli';

const USAGE = 'Usage: pnpm moved-club-ties:volleyball [--write] [--json <path>]';

export function main(argv: readonly string[] = process.argv.slice(2)): number {
  const jsonAt = argv.indexOf('--json');
  const jsonPath = jsonAt === -1 ? null : argv[jsonAt + 1];
  if (argv.some((a, i) => a !== '--json' && a !== '--write' && i !== jsonAt + 1) || (jsonAt !== -1 && !jsonPath)) {
    console.error(USAGE);
    return 2;
  }
  const at = path.join(DATA_DIR, 'club-rosters.json');
  const raw = JSON.parse(readFileSync(at, 'utf8')) as Record<string, unknown>;
  const file = validateData('club-rosters', ClubRostersFileSchema, raw);
  const clubs = getClubsFile();
  const ties = [...clubs.affiliations, ...clubs.jvAffiliations];
  const found = findMovedTies(ties, file);
  if (argv.includes('--write')) {
    const stale = staleCitationsOf(found);
    writeFileSync(at, `${JSON.stringify(withStaleCitations(raw, stale), null, 1)}\n`);
    console.log(`stored ${stale.length} stale citations in ${path.relative(process.cwd(), at)}`);
  }
  const school = (slug: string) => getTeamBySlug(slug)?.name ?? slug;
  const carried = findCarriedTies(ties, file);
  process.stdout.write(`${formatMovedTies(found, file, school)}\n${formatCarriedTies(carried, school)}`);
  if (jsonPath) writeFileSync(jsonPath, `${JSON.stringify({ findings: found, carried }, null, 1)}\n`);
  return 0;
}

runCliIfMain(import.meta.url, main);
