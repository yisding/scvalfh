/**
 * What a run of scripts/checks/assert-budgets.ts found: a row a line of the budget, the lines that are over, and what
 * could not be measured.
 *
 * A page's weight and the snapshot's grow with the season's data (more games, more finals, more players), not only with
 * the code, so one over its line is a warning (`checkData`): a busy week of games never turns ci red. What the code
 * alone moves, first-load JS and the Worker's size, fails (`check`), as does anything missing.
 */
import { gzipSync } from 'node:zlib';

export const KB = 1024;

/** gzip as the baselines were taken: node:zlib, level 9. */
export const gz = (buf: Buffer): number => gzipSync(buf, { level: 9 }).length;

export const fmt = (n: number) => (n >= 10 * KB ? `${(n / KB).toFixed(1)} KB` : `${n} B`);

export class BudgetReport {
  private readonly rows: string[] = [];
  private readonly warnings: string[] = [];
  private readonly failures: string[] = [];

  check(label: string, actual: number, limit: number, rule: string): void {
    this.hold(label, actual, limit, rule, 'FAIL', this.failures);
  }

  checkData(label: string, actual: number, limit: number, rule: string): void {
    this.hold(label, actual, limit, rule, 'WARN', this.warnings);
  }

  private hold(label: string, actual: number, limit: number, rule: string, over: string, list: string[]): void {
    const ok = actual <= limit;
    this.rows.push(`${ok ? 'ok  ' : over} ${label.padEnd(40)} ${fmt(actual).padStart(10)}  ≤ ${fmt(limit).padStart(10)}  (${rule})`);
    if (!ok) list.push(`${label}: ${actual} > ${limit} (${rule})`);
  }

  /** A row that holds nothing: a line not measured in this run, and why. */
  note(row: string): void {
    this.rows.push(row);
  }

  fail(problem: string): void {
    this.failures.push(problem);
  }

  /** Prints the run; true when nothing failed. */
  print(): boolean {
    for (const row of this.rows) console.log(row);
    // A GitHub annotation each, so a page that keeps growing is seen without failing the build.
    for (const w of this.warnings) console.log(`::warning title=Weight budget (data-driven)::${w}`);
    for (const f of this.failures) console.error(`FAIL ${f}`);
    if (this.failures.length > 0) return false;
    console.log('assert-budgets: ok');
    return true;
  }
}
