/**
 * Commits what a refresh changed, once its files have passed (check.ts): the results, and each group of files that is
 * not as it was committed. A fetch writes a group's files only when they say something new. The results carry the time
 * they were read, so of them it is the hash of their content that counts, and the day: the site's "today" is theirs.
 *
 *   SCVAL_SPORT=soccer tsx scripts/refresh/season/commit.ts
 *
 * Gives the workflow `changed`, whether there is a commit to push.
 */
import { appendFileSync, existsSync, readFileSync, rmSync } from 'node:fs';

import { localDateKey } from '../../../src/core/dates';
import { DATA_DIR, SPORT_ID } from '../../../src/catalog/sports/current';
import { FRESHMAN_LEVEL, SECOND_LEVEL } from '../../../src/site/words/level-words';
import type { SnapshotMeta } from '../../../src/ingest/pipeline/contract';
import { runCliIfMain } from '../../lib/cli';
import { commitStaged, git } from '../../lib/git';
import { builtFiles, changedGroups, filesOf, putBack, REGISTRY_GROUPS } from './files';

const SNAPSHOT = `${DATA_DIR}/snapshot.json`;
const META = `${DATA_DIR}/snapshot.meta.json`;
/** Where each result was read. It goes with the snapshot, and a new sport's is not in git yet. */
const CLAIMS = `${DATA_DIR}/claims.json`;

const meta = () => JSON.parse(readFileSync(META, 'utf8')) as SnapshotMeta;

function resultsChanged(): boolean {
  // A sport's first results.
  if (!git('ls-files', '--', META)) return true;
  const committed = JSON.parse(git('show', `HEAD:${META}`)) as SnapshotMeta;
  const { contentHash, today } = meta();
  return contentHash !== committed.contentHash || today !== committed.today;
}

function putResultsBack(): void {
  putBack('HEAD', [SNAPSHOT, META]);
  if (git('ls-files', '--', CLAIMS)) putBack('HEAD', [CLAIMS]);
  else rmSync(CLAIMS, { force: true });
}

/** '1121 games, 363 finals · 852 players · JV 647 games, 194 final · freshman 55 games, 16 final' */
function summary(): string {
  const { games, finals } = meta().counts;
  const parts = [`${games} games, ${finals} finals`];
  /** Adds what a group's file counts, when the sport has the file and it holds any. */
  const add = (file: string, counted: string, words: (counts: Record<string, number>) => string) => {
    if (!existsSync(`${DATA_DIR}/${file}`)) return;
    const { counts } = JSON.parse(readFileSync(`${DATA_DIR}/${file}`, 'utf8')) as { counts: Record<string, number> };
    if (counts[counted]) parts.push(words(counts));
  };
  add('player-stats.json', 'players', (c) => `${c.players} players`);
  add('jv.json', 'games', (c) => `${SECOND_LEVEL.short} ${c.games} games, ${c.finals} final`);
  add('freshman.json', 'games', (c) => `${FRESHMAN_LEVEL.long} ${c.games} games, ${c.finals} final`);
  return parts.join(' · ');
}

export function main(): number {
  const groups = changedGroups('HEAD');
  const results = resultsChanged();
  if (results) git('add', '--', SNAPSHOT, META, ...(existsSync(CLAIMS) ? [CLAIMS] : []));
  else putResultsBack();
  for (const group of groups) git('add', '--', ...filesOf(group));
  if (groups.some((group) => REGISTRY_GROUPS.includes(group))) git('add', '--', ...builtFiles());

  const changed = results || groups.length > 0;
  if (changed) {
    const subject = `data: refresh ${SPORT_ID} ${localDateKey(new Date().toISOString())} · ${summary()}`;
    commitStaged(subject, results ? meta().commitSummary : undefined);
  } else {
    console.log('nothing new: no commit');
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
  return 0;
}

runCliIfMain(import.meta.url, main);
