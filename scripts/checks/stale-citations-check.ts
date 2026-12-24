#!/usr/bin/env tsx
/**
 * On a pull request (`ci`'s "Stale citations" step): fail when the change stores a stale citation
 * (data/volleyball/club-rosters.json `staleCitations`) for a tie source that the same change adds or edits in
 * data/volleyball/clubs.json. `pnpm moved-club-ties:volleyball --write` stores whatever the copy does not back, so run
 * after a hand edit it would excuse a wrong tie from the suite; this is what stops that
 * (src/ingest/club-rosters/moved-ties.ts `staleEntriesForEditedTies`, the rule, tested in
 * tests/scripts/moved-club-ties.test.ts).
 *
 *   pnpm stale-citations-check --base origin/main [--github]
 *
 * Reads both files in the working tree and as <ref> has them (`git show`; a file <ref> does not have counts as empty).
 * Exit 1 when an entry is the change's own, 0 otherwise, 2 for a usage error or a base that is not a commit here. The
 * weekly roster check's commits are pushes to main, never a pull request, so they are not subject to it.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

import { ClubRostersFileSchema } from '../../src/ingest/club-rosters/club-rosters';
import { findMovedTies, staleCitationsOf, staleEntriesForEditedTies, staleEntryKey, type MembershipForCheck, type StaleCitation, type TieToCheck } from '../../src/ingest/club-rosters/moved-ties';
import { runCliIfMain } from '../lib/cli';

const CLUBS = 'data/volleyball/clubs.json';
const COPY = 'data/volleyball/club-rosters.json';
const USAGE = 'Usage: pnpm stale-citations-check --base <git ref> [--github]';

/** The file at `rel` as `ref` has it, or as the working tree has it (ref null), or null when there is none. */
function readAt(ref: string | null, rel: string): Record<string, unknown> | null {
  try {
    const text = ref === null ? readFileSync(rel, 'utf8') : execFileSync('git', ['show', `${ref}:${rel}`], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] });
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

const side = (ref: string | null) => ({
  memberships: ((readAt(ref, CLUBS)?.memberships ?? []) as MembershipForCheck[]),
  stale: ((readAt(ref, COPY)?.staleCitations ?? []) as StaleCitation[]),
});

export function main(argv: readonly string[] = process.argv.slice(2)): number {
  const at = argv.indexOf('--base');
  const base = at === -1 ? undefined : argv[at + 1];
  if (!base || base.startsWith('--') || argv.some((a, i) => a !== '--github' && i !== at && i !== at + 1)) {
    console.error(USAGE);
    return 2;
  }
  // A base that does not resolve (not fetched) would read as a base with no ties, and every entry as the change's own.
  try {
    execFileSync('git', ['rev-parse', '--verify', '--quiet', `${base}^{commit}`], { stdio: 'ignore' });
  } catch {
    console.error(`stale-citations-check: ${base} is not a commit here (fetch it first)`);
    return 2;
  }
  // The entries the working tree's copy needs now, for its memberships (by the name each membership keeps): a base
  // entry for an edited tie fails only while it still excuses one of them.
  const copy = ClubRostersFileSchema.safeParse(readAt(null, COPY));
  const after = side(null);
  const stillFound = copy.success
    ? new Set(staleCitationsOf(findMovedTies(after.memberships.map((m) => ({ ...m, fullName: m.name ?? '', teamSlug: '', clubTeam: m.clubTeam ?? null }) as unknown as TieToCheck), copy.data)).map(staleEntryKey))
    : undefined;
  const own = staleEntriesForEditedTies(side(base), after, stillFound);
  for (const c of own) {
    const line = `${COPY}: staleCitations stores ${c.kind} for ${c.playerId} ${c.url}, a tie source this change adds or edits in ${CLUBS}: the copy does not back it, so fix the tie (or remove the entry); --write is for after a fetch, never to excuse a tie just written or edited`;
    console.log(line);
    if (argv.includes('--github')) console.log(`::error file=${COPY}::${line}`);
  }
  console.log(`stale citations: ${own.length} stored for a tie this change adds or edits (against ${base})`);
  return own.length > 0 ? 1 : 0;
}

runCliIfMain(import.meta.url, main);
