#!/usr/bin/env tsx
/**
 * Print the cron lines .github/workflows/update-data-festival.yml must carry for the committed
 * data/field-hockey/festival.json (src/domain/tournaments/event-crons.ts), as YAML ready to paste under `schedule:`; with
 * `--event shootingstar`, the lines update-data-shootingstar.yml must carry for shootingstar.json (DESIGN §37);
 * with `--event winterescape`, update-data-winterescape.yml's for winterescape.json (DESIGN §54). The NITQ season's
 * refresh (update-data-nitq.yml, DESIGN §49.8) runs on every game day of the season instead: its sites' slots are not
 * known until each is posted.
 *
 *   pnpm festival-crons
 *   pnpm festival-crons --event shootingstar
 *   pnpm festival-crons --event shootingstar --check   compare them with the workflow's, and exit 1 when they differ
 *
 * A refresh runs the check on what it just read: TourneyMachine moved or added a slot when the lines differ, and pasting
 * them is the fix. Another sport's build has no festival, so there is nothing to print (exit 0).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { festivalCrons } from '../../src/domain/tournaments/event-crons';
import { festivalSlots } from '../../src/domain/tournaments/event-slots';
import { FESTIVAL_EVENTS } from '../../src/domain/tournaments/live-events';
import { getFestival } from '../../src/store/tournaments/live-event-files';
import { runCliIfMain } from '../lib/cli';
import { readFlags, type FlagTable } from '../lib/flags';

const EVENTS = ['festival', 'shootingstar', 'winterescape'] as const;
type Event = (typeof EVENTS)[number];

const USAGE = `Usage: pnpm festival-crons [--event ${EVENTS.join('|')}] [--check]`;

interface Args {
  event: Event;
  check: boolean;
}

const FLAGS: FlagTable<Args> = {
  '--event': { to: 'event', read: asEvent },
  '--check': { to: 'check', is: true },
};

function asEvent(id: string): Event {
  const event = EVENTS.find((e) => e === id);
  if (!event) throw new Error(`unknown event ${id}\n${USAGE}`);
  return event;
}

/** Whether a workflow runs on these lines and no other. */
export const runsOn = (workflow: string, lines: string): boolean => workflow.includes(`  schedule:\n${lines}  workflow_dispatch:`);

export function main(argv: readonly string[]): number {
  const { event, check } = readFlags<Args>(argv, { event: 'festival', check: false }, FLAGS, USAGE);
  const info = FESTIVAL_EVENTS[event];
  const crons = festivalCrons(festivalSlots(getFestival(event), info.scheduleGameMinutes), info.cronClearHoursUtc);
  if (crons.length === 0) {
    console.log('festival-crons: this build has no festival games (field hockey only); nothing to schedule.');
    return 0;
  }
  const lines = crons.map((cron) => `    - cron: '${cron}'\n`).join('');
  if (check && runsOn(readFileSync(path.resolve(import.meta.dirname, '../../.github/workflows', info.workflow), 'utf8'), lines)) {
    console.log(`${info.workflow} has the lines the slots give`);
    return 0;
  }
  if (check) console.log(`${info.title}: TourneyMachine moved a slot. The schedule of ${info.workflow} becomes:\n`);
  console.log(lines);
  return check ? 1 : 0;
}

runCliIfMain(import.meta.url, main);
