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
 *
 * update-data-festival.yml's "Schedule drift check" step compares these lines with the workflow's after each refresh
 * and warns when they differ (TourneyMachine moved or added a slot); pasting them is the fix. Another sport's build has
 * no festival, so there is nothing to print (exit 0).
 */

import { festivalCrons } from '../../src/domain/tournaments/event-crons';
import { getFestival } from '../../src/store/tournaments/live-event-files';
import { festivalSlots } from '../../src/domain/tournaments/event-slots';
import { FESTIVAL_EVENTS } from '../../src/domain/tournaments/live-events';

const EVENTS = ['festival', 'shootingstar', 'winterescape'] as const;
import { runCliIfMain } from '../lib/cli';

export function main(argv: readonly string[]): number {
  const event = argv.length === 2 && argv[0] === '--event' ? argv[1] : argv.length === 0 ? 'festival' : null;
  if (event === null || !(EVENTS as readonly string[]).includes(event)) {
    console.error(`Usage: pnpm festival-crons [--event ${EVENTS.join('|')}]`);
    return argv.includes('--help') ? 0 : 1;
  }
  const id = event as (typeof EVENTS)[number];
  const lines = festivalCrons(festivalSlots(getFestival(id), FESTIVAL_EVENTS[id].scheduleGameMinutes), FESTIVAL_EVENTS[id].cronClearHoursUtc);
  if (lines.length === 0) {
    console.log('festival-crons: this build has no festival games (field hockey only); nothing to schedule.');
    return 0;
  }
  for (const line of lines) console.log(`    - cron: '${line}'`);
  return 0;
}

runCliIfMain(import.meta.url, main);
