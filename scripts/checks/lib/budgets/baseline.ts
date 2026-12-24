/**
 * The weights every budget is relative to: the site's pages before the leagues were added, measured once on `main`
 * (tests/golden/page-weights-main.json, whose `_meta.method` says how). They never change; a line's multiple does.
 */
import { readFileSync } from 'node:fs';

interface Weights {
  html: number;
  htmlGzip: number;
  rsc: number;
  rscGzip: number;
  firstLoadJs: number;
}

export type BaselineName = 'index' | 'standings' | 'schedule' | 'playoffs' | 'teams';

export const baseline = JSON.parse(readFileSync('tests/golden/page-weights-main.json', 'utf8')) as Record<BaselineName, Weights> & {
  workerGzip: number | null;
};
