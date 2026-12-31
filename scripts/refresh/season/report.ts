/**
 * What became of a refresh: a table on the run's page, and an issue for each group of files that needs a person. A refresh
 * ends green over such a group, since a red one would push nothing; the issue is how a person hears of it. There are two:
 *
 * - **Held back**: the tests or the registry refused the files. Closed by the first run that commits the group again, or
 *   reads it and finds nothing new.
 * - **Could not read**: a source gave nothing for the same teams at two runs in a row (unread.ts), or the read ended before
 *   it wrote anything. Closed by the first run of which neither is true.
 *
 *   SCVAL_SPORT=soccer STEPS='{…}' tsx scripts/refresh/season/report.ts
 *
 * STEPS is the workflow's `steps`, as JSON: a group is read by the step of its name.
 */
import { appendFileSync } from 'node:fs';

import { localDateKey } from '../../../src/core/dates';
import { SPORT_ID } from '../../../src/catalog/sports/current';
import { inSeasonWindow } from '../../../src/ingest/pipeline/steps/window-step';
import { runCliIfMain } from '../../lib/cli';
import { closeIssue, writeIssue } from '../../lib/issues';
import { codeBlock } from '../../lib/markdown';
import { changedGroups, filesOf, GROUPS, WORDS, type Group } from './files';
import { heldBack } from './hold-back';
import { unreadTwice } from './unread';

type Steps = Readonly<Record<string, { outcome: string; outputs: Readonly<Record<string, string>> } | undefined>>;

/** What a run did with a group. `not read`: this run did not ask, or it is out of season. `not all read`: a page failed. */
export type Fate = 'committed' | 'held back' | 'nothing new' | 'not read' | 'not all read' | 'not pushed';

export function fateOf(group: Group, steps: Steps, { committed, held, inSeason }: { committed: readonly Group[]; held: boolean; inSeason: boolean }): Fate {
  if (held) return 'held back';
  if (committed.includes(group)) return steps.push?.outcome === 'success' ? 'committed' : 'not pushed';
  if (steps[group]?.outcome === 'failure') return 'not all read';
  return steps[group]?.outcome === 'success' && inSeason ? 'nothing new' : 'not read';
}

const titleOf = (group: Group) => `Data refresh held back: ${SPORT_ID} ${WORDS[group]}`;

function heldBackIssue(group: Group, why: string, run: string): string {
  return `The ${SPORT_ID} refresh read new ${WORDS[group]}, and the tests or the player registry refused them. The site keeps showing the last ones committed. The rest of the refresh was committed as usual.

**The last run that held them back:** ${run}

${codeBlock(why, 6000)}

Correct the data, or the test that refuses it. The next refresh that commits the ${WORDS[group]} closes this issue; starting the workflow by hand is the quickest.
`;
}

/** Not the rosters: a school with no JV list on MaxPreps answers 404 for it, every time. */
const TOLD_OF: readonly Group[] = ['jv', 'freshman', 'stats'];

const unreadTitleOf = (group: Group) => `Data refresh could not read: ${SPORT_ID} ${WORDS[group]}`;

function unreadIssue(group: Group, teams: readonly string[] | null, wrote: boolean, run: string): string {
  const what =
    teams === null
      ? `The ${SPORT_ID} refresh ended its read of the ${WORDS[group]} before it had written any. The site keeps showing the last ones committed.`
      : `The ${SPORT_ID} refresh could not read the ${WORDS[group]} of these teams, at two runs in a row. The site keeps showing what was last read of them.

${codeBlock(teams.join('\n'), 20_000)}${wrote ? '' : '\n\nThe last run changed nothing in the file, so these are the errors of the one before: either they came again, or the read ended before it wrote any. The log of its step says which.'}`;
  return `${what}

**The last run:** ${run}

What to do: docs/operations/runbook.md, “A sport's refresh”. The first refresh that reads them closes this issue.
`;
}

/** Opens, keeps or closes the issue of a group this run read. */
function tellOfUnread(group: Group, outcome: string, { base, wrote, run }: { base: string; wrote: boolean; run: string }): void {
  const teams = outcome === 'failure' ? unreadTwice(group, base) : [];
  if (teams === null || teams.length > 0) writeIssue(unreadTitleOf(group), unreadIssue(group, teams, wrote, run));
  else closeIssue(unreadTitleOf(group), `Read again: ${run}.`);
}

export function main(): number {
  const { STEPS = '{}', FORCED, FLAGS = '', RUN_URL = 'this run', GITHUB_STEP_SUMMARY } = process.env;
  const steps = JSON.parse(STEPS) as Steps;
  const committedAny = steps.commit?.outputs.changed === 'true';
  const committed = committedAny ? changedGroups('HEAD~1') : [];
  const inSeason = FORCED === 'true' || inSeasonWindow(localDateKey(new Date().toISOString()));
  const fates = GROUPS.filter((group) => filesOf(group).length > 0).map((group) => ({ group, why: heldBack(group), fate: fateOf(group, steps, { committed, held: heldBack(group) !== null, inSeason }) }));

  const rows = fates.map(({ group, fate }) => `| ${WORDS[group]} | ${steps[group]?.outcome ?? 'skipped'} | ${fate} |`);
  const table = [`### ${SPORT_ID}`, '', `Committed: ${committedAny ? 'yes' : 'nothing'}`, '', '| | Read | Result |', '| --- | --- | --- |', ...rows, ''].join('\n');
  console.log(table);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, table);

  // A run that ended before its commit held nothing back and accepted nothing.
  if (steps.commit?.outcome !== 'success') return 0;
  for (const { group, why, fate } of fates) {
    if (why !== null) writeIssue(titleOf(group), heldBackIssue(group, why, RUN_URL));
    else if (fate === 'committed' || fate === 'nothing new') closeIssue(titleOf(group), `Flowing again: ${RUN_URL} (${fate}).`);

    // The files of a group held back are the last run's, and a run of some leagues says nothing of the others' teams.
    const outcome = steps[group]?.outcome;
    const read = inSeason && why === null && !FLAGS.includes('--leagues') && (outcome === 'success' || outcome === 'failure');
    if (read && TOLD_OF.includes(group)) tellOfUnread(group, outcome, { base: committedAny ? 'HEAD~1' : 'HEAD', wrote: committed.includes(group), run: RUN_URL });
  }
  return 0;
}

runCliIfMain(import.meta.url, main);
