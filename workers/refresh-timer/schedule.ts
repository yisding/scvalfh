/**
 * What the refresh timer starts, and when: the cron lines of each tournament refresh, of the NCVA league's and of the
 * hourly check, copied from its workflow.
 * tests/operations/refresh-timer.test.ts holds every list here to the workflow's own, so a new season's lines go in both.
 *
 * The lines carry no year, as GitHub's do not. The workflow's `window` job is what stops a run in a later year.
 */

/** One workflow, and the lines of its own that the timer keeps. */
export interface TimedRefresh {
  /** Its file in .github/workflows/. */
  workflow: string;
  crons: readonly string[];
  /** The inputs of the run it starts. A run given none takes the workflow's defaults. */
  inputs?: Readonly<Record<string, string>>;
  /** What the title of a run must hold for the run to be this one (the workflow's `run-name`). Without it any run is. */
  title?: string;
  /**
   * The committed file the workflow writes, whose tournaments are watched while the lines are due: a change of one's
   * version stamp starts a run at once (scripts/refresh/watch-tournaments.ts). Without it the lines alone do.
   */
  watch?: string;
}

export const TIMED_REFRESHES: readonly TimedRefresh[] = [
  {
    workflow: 'update-data-festival.yml',
    crons: ['7,17,27,37,47,57 14-22 26 11 *', '7,17,27,37,47,57 14-23 27 11 *', '7,17,27,37,47,57 0,14-20 28 11 *', '10 0 27 11 *', '10 2,22 28 11 *'],
    watch: 'data/field-hockey/festival.json',
  },
  {
    workflow: 'update-data-shootingstar.yml',
    crons: ['7,17,27,37,47,57 14-23 27 11 *', '7,17,27,37,47,57 0,1,14-23 28 11 *', '7,17,27,37,47,57 0,1,14-19 29 11 *', '10 3 28 11 *', '10 3,21 29 11 *'],
    watch: 'data/field-hockey/shootingstar.json',
  },
  {
    // The game days. A manual run reads every site whatever its version: `daily` off has it check for a change first.
    workflow: 'update-data-nitq.yml',
    crons: [
      '9,19,29,39,49,59 14-23 19,20,27 12 *',
      '9,19,29,39,49,59 0,1 20,21,28 12 *',
      '9,19,29,39,49,59 14-23 2,3,9,10,16,17,18 1 *',
      '9,19,29,39,49,59 0,1 3,4,10,11,17,18,19 1 *',
    ],
    inputs: { daily: 'false' },
    watch: 'data/field-hockey/nitq.json',
  },
  {
    // The daily run, which finds a site posted overnight: without it the day's other runs do not know the site.
    workflow: 'update-data-nitq.yml',
    crons: ['17 11 * 12,1 *'],
    inputs: { daily: 'true' },
    title: '(daily)',
  },
  {
    workflow: 'update-data-winterescape.yml',
    crons: ['7,17,27,37,47,57 16-23 15 1 *', '7,17,27,37,47,57 0-3,14-23 16 1 *', '7,17,27,37,47,57 0-3,14-19 17 1 *', '10 5 16 1 *', '10 5,21 17 1 *'],
    watch: 'data/field-hockey/winterescape.json',
  },
  {
    // The NCVA league's two reads a day: the first follows a league day's last match.
    workflow: 'update-data-ncva.yml',
    crons: ['20 13 * 1-5,12 *', '20 7 * 1-5,12 *'],
  },
  {
    // The hourly look at all the workflows, which starts any other that GitHub never did.
    workflow: 'check-refreshes.yml',
    crons: ['47 * * * *'],
  },
];

/** The workflow that asks TourneyMachine for changes while a tournament is played, and that the timer keeps running. */
export const WATCH = 'watch-tournaments.yml';

/** Minutes between two ticks (wrangler.jsonc `triggers`), each of which looks that the watch is there when it should be. */
export const TICK_MINUTES = 2;

/** Minutes between two ticks that also look for a line GitHub dropped: the ones at :04, :14 … :54 (`isLineTick`). */
export const LINE_TICK_MINUTES = 10;

/** How long GitHub has to start a line's run itself. It is usually two to five minutes late. */
export const GRACE_MINUTES = 5;

/** How far back such a tick looks, before those: three of them, so the next two make good a start that failed, or a tick that never came. */
export const LOOK_BACK_MINUTES = 3 * LINE_TICK_MINUTES;

const MINUTE = 60_000;

/** Whether a tick is one that looks for dropped lines. The tournaments' own are due five to seven minutes before one. */
export const isLineTick = (tick: number): boolean => new Date(tick).getUTCMinutes() % LINE_TICK_MINUTES === 4;

/** Whether one cron field (`*`, or a list of numbers and ranges) holds `value`. */
function holds(field: string, value: number): boolean {
  if (field === '*') return true;
  return field.split(',').some((part) => {
    const [from, to = from] = part.split('-').map(Number);
    return value >= from! && value <= to!;
  });
}

/** Whether a line fires at a minute, UTC. Day of week is not read: no line restricts it (the test holds that). */
function fires(cron: string, at: Date): boolean {
  const [minute, hour, day, month] = cron.split(' ') as [string, string, string, string];
  return holds(minute, at.getUTCMinutes()) && holds(hour, at.getUTCHours()) && holds(day, at.getUTCDate()) && holds(month, at.getUTCMonth() + 1);
}

/** The latest minute of the last `within`, a tick's own included, at which one of the lines was due, or null. */
export function lastDue(crons: readonly string[], tick: number, within = LOOK_BACK_MINUTES): Date | null {
  const last = Math.floor(tick / MINUTE) * MINUTE;
  for (let ago = 0; ago < within; ago++) {
    const at = new Date(last - ago * MINUTE);
    if (crons.some((cron) => fires(cron, at))) return at;
  }
  return null;
}

/** Whether a tournament's scores are to be watched: it has a file to compare, and one of its lines was due in the last ten minutes. */
export const isPlaying = ({ crons, watch }: TimedRefresh, now: number): boolean => watch !== undefined && lastDue(crons, now, LINE_TICK_MINUTES) !== null;
