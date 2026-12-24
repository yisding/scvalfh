/**
 * The five sports' refreshes, one workflow each, as the job each one runs. Soccer's, basketball's and volleyball's are
 * one shared job, update-data-sport.yml, that each of their workflows calls with its own inputs; such a refresh is read
 * here as the caller's own text followed by the shared job with the caller's sport written in, so a rule about every
 * refresh is checked in one loop over REFRESHES.
 */
import { readWorkflow, withOf } from './workflow';

/** A sport's refresh: the workflow that rewrites data/<sport>/. */
interface Refresh {
  sport: string;
  file: string;
  yml: string;
}

/** The one job soccer's, basketball's and volleyball's refreshes call (`on: workflow_call`). */
export const SHARED_JOB = readWorkflow('update-data-sport.yml');

/** The refreshes that call it, each with its own text: crons, manual input, permissions, concurrency group, inputs. */
export const CALLERS = [
  { sport: 'soccer', file: 'update-data-soccer.yml' },
  { sport: 'basketball', file: 'update-data-basketball.yml' },
  { sport: 'volleyball', file: 'update-data-volleyball.yml' },
].map((r) => ({ ...r, own: readWorkflow(r.file) }));

/**
 * A calling refresh as the job it runs: its own text, then the shared job's with what the caller's inputs make of
 * it written in. The sport is the job's SCVAL_SPORT, `"$dir/<file>"` is `data/<sport>/<file>` (each step that names
 * a file sets `dir="data/$SCVAL_SPORT"`; update-data-sport.test.ts holds it to that), and the roster gate's cron is
 * the caller's.
 */
function sharedJob(own: string, sport: string): string {
  const cron = withOf(own).rosters_cron;
  const job = SHARED_JOB.slice(SHARED_JOB.indexOf('\njobs:\n'))
    .replaceAll('${{ inputs.sport }}', sport)
    .replaceAll('"$SCVAL_SPORT"', sport)
    .replace(/"\$dir\/([\w.-]+)"/g, `data/${sport}/$1`);
  // A caller that names no cron reads the rosters on every run: its gate names none.
  return `${own}\n${cron ? job.replaceAll('"$ROSTERS_CRON"', `'${cron}'`) : job}`;
}

/** Field hockey's, which is a job of its own; the three that share one; the VAL's, which reads no player. */
export const REFRESHES: Refresh[] = [
  { sport: 'field-hockey', file: 'update-data.yml', yml: readWorkflow('update-data.yml') },
  ...CALLERS.map((c) => ({ sport: c.sport, file: c.file, yml: sharedJob(c.own, c.sport) })),
  { sport: 'val-soccer', file: 'update-data-val-soccer.yml', yml: readWorkflow('update-data-val-soccer.yml') },
];
