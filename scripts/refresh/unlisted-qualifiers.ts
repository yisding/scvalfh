/**
 * An issue for each indoor qualifier being played that TourneyMachine's search does not give: the site has none of its
 * games, and nothing else would say so, since a run that waits for a site to be posted is green. Closed once it is read.
 *
 *   UNLISTED='{"sites":["hampton"],"others":[]}' tsx scripts/refresh/unlisted-qualifiers.ts
 *
 * UNLISTED is fetch-nitq's output of that name.
 */
import { readFileSync } from 'node:fs';

import { dateSpan } from '../../src/core/dates';
import type { NitqSeasonFile } from '../../src/domain/tournaments/nitq-schema';
import { NITQ_SEASON, type NitqSite } from '../../src/domain/tournaments/nitq-season';
import { runCliIfMain } from '../lib/cli';
import { closeIssue, openTitles, writeIssue } from '../lib/issues';
import { codeBlock } from '../lib/markdown';
import type { Unlisted } from './fetch-nitq';

const titleOf = ({ slug }: NitqSite) => `Indoor qualifier not on TourneyMachine: ${slug}`;

const issueOn = ({ place, towns, startDate, endDate }: NitqSite, others: readonly string[], run: string) => `The indoor qualifier in ${place} (${dateSpan(startDate, endDate)}) has begun, and TourneyMachine's search gives no tournament of USA Field Hockey's in ${towns.join(' or ')} that starts on its first day. The site shows none of its games.

${others.length > 0 ? `USA Field Hockey's tournaments there that are no site of ours:\n\n${codeBlock(others.join('\n'), 20_000)}` : 'It gives no other tournament of USA Field Hockey\'s either.'}

**The last run:** ${run}

What to do: docs/operations/runbook.md, “A tournament's refresh”. Every run looks again, and the first that reads the site closes this issue.
`;

export function main(): number {
  const { UNLISTED, RUN_URL = 'this run' } = process.env;
  if (!UNLISTED) throw new Error('UNLISTED is not set');
  const { sites, others } = JSON.parse(UNLISTED) as Unlisted;
  const { sites: read } = JSON.parse(readFileSync('data/field-hockey/nitq.json', 'utf8')) as NitqSeasonFile;
  const open = openTitles();
  for (const site of NITQ_SEASON.sites) {
    if (sites.includes(site.slug)) writeIssue(titleOf(site), issueOn(site, others, RUN_URL));
    else if (site.slug in read && open.has(titleOf(site))) closeIssue(titleOf(site), `Read: ${RUN_URL}.`);
  }
  return 0;
}

runCliIfMain(import.meta.url, main);
