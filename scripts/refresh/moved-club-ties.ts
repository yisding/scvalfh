#!/usr/bin/env tsx
/**
 * The weekly roster check's report of moved ties (src/ingest/club-rosters/moved-ties.ts): each tie in the build's
 * data/<sport>/clubs.json whose cited roster the kept copy (data/<sport>/club-rosters.json) no longer backs (she is not
 * listed, the roster spells her name otherwise, the team is another club's or was renamed, the roster is gone), with where
 * the copy lists her now.
 *
 *   pnpm moved-club-ties:volleyball                  print the report
 *   pnpm moved-club-ties:volleyball --json <path>    also write {findings, past, carried} to <path>
 *   pnpm moved-club-ties:volleyball --write          store the findings in the copy (`staleCitations`), then print the report
 *
 * Run `--write` after a fetch of the copy (the weekly workflow does, right after its fetch, and again after a rebase;
 * docs/people/club-rosters.md, "Club rosters in the other sports"), and for the pull-request skew (a tie merged after
 * the weekly commit), never to make a hand-edited tie pass: it prints each entry it newly stores, and `ci` fails a pull
 * request that stores an entry for a tie it adds or edits (scripts/checks/stale-citations-check.ts).
 * tests/data/club-rosters-file.test.ts requires every problem `checkCitations` (in moved-ties.ts) finds to be named in `staleCitations`,
 * so a copy fresh from the fetch, which writes no list, fails it until the list is written. The list is written by this
 * command and never by hand; it is left out when there are no findings. `--write` changes nothing else in the file.
 * Without it the command reads and reports only: a person moves the tie in clubs.json.
 *
 * It checks the ties of the players on this season's rosters, the ones the pages show (`getClubsFile().affiliations` and
 * `jvAffiliations`), of any status; a tie whose player is on none is roster drift, which src/domain/players/roster-drift.ts
 * reports. The report has three sections: the current ties' findings (the rows a person acts on, which open the issue), the
 * findings of ties that are not current (stored, nothing to do), and the ties resting on a carried-forward roster (not
 * findings). Exits 0 whatever it finds: the workflow reads the counts from the JSON (`findings` holds the current ties'
 * findings only, `past` the others).
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { validateData } from '../../src/core/schema-primitives';
import { ClubRostersFileSchema } from '../../src/ingest/club-rosters/club-rosters';
import { getClubTiesForCopy } from '../../src/store/clubs/clubs';
import { findCarriedTies, findMovedTies, formatCarriedTies, formatMovedTies, formatNewlyStored, formatPastFindings, writeStaleCitations } from '../../src/ingest/club-rosters/moved-ties';
import { DATA_DIR } from '../../src/catalog/sports/current';
import { getTeamBySlug } from '../../src/catalog/teams/teams';
import { runCliIfMain } from '../lib/cli';

const USAGE = 'Usage: pnpm moved-club-ties:volleyball [--write] [--json <path>]';

/** The command line: `--write`, and `--json <path>` with a path that is not a flag; null for anything else (usage). */
export function parseArgs(argv: readonly string[]): { write: boolean; jsonPath: string | null } | null {
  let write = false;
  let jsonPath: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--write' && !write) write = true;
    else if (argv[i] === '--json' && jsonPath === null && argv[i + 1] !== undefined && argv[i + 1] !== '' && !argv[i + 1].startsWith('-')) jsonPath = argv[++i];
    else return null;
  }
  return { write, jsonPath };
}

export function main(argv: readonly string[] = process.argv.slice(2)): number {
  // Checked before anything is read or written: a misspelt flag never runs as a read-only report.
  const args = parseArgs(argv);
  if (args === null) {
    console.error(USAGE);
    return 2;
  }
  const { jsonPath } = args;
  const at = path.join(DATA_DIR, 'club-rosters.json');
  const text = readFileSync(at, 'utf8');
  const file = validateData('club-rosters', ClubRostersFileSchema, JSON.parse(text));
  // Every tie of a player on this season's rows, before the pages' drift filter: the list the file test holds the copy to.
  const ties = getClubTiesForCopy();
  const found = findMovedTies(ties, file);
  if (args.write) {
    const written = writeStaleCitations(text, ties);
    if (written.text !== text) writeFileSync(at, written.text);
    console.log(`stored ${written.stale.length} stale citations in ${path.relative(process.cwd(), at)}${written.text === text ? ' (unchanged)' : ''}`);
    // Never a silent bypass: each entry this write adds is a tie the suite no longer asks the copy to back.
    for (const line of formatNewlyStored(file.staleCitations ?? [], written.stale, ties)) console.log(line);
  }
  const school = (slug: string) => getTeamBySlug(slug)?.name ?? slug;
  const carried = findCarriedTies(ties, file);
  const current = found.filter((f) => f.status === 'current');
  const past = found.filter((f) => f.status !== 'current');
  process.stdout.write(`${formatMovedTies(found, file, school)}\n${formatPastFindings(past, school)}\n${formatCarriedTies(carried, school)}`);
  if (jsonPath) writeFileSync(jsonPath, `${JSON.stringify({ findings: current, past, carried }, null, 1)}\n`);
  return 0;
}

runCliIfMain(import.meta.url, main);
