/**
 * Commits what the refresh of a TourneyMachine event changed: data/field-hockey/<event>.json, and for the indoor
 * qualifiers USA Field Hockey's lists of the teams that qualified. A fetch writes a file only when it says something new.
 *
 *   tsx scripts/refresh/commit-tournament.ts <event>
 *
 * Gives the workflow `changed`, whether there is a commit.
 */
import { appendFileSync, readFileSync } from 'node:fs';

import type { FestivalFile } from '../../src/domain/tournaments/event-file-schema';
import type { NitqSeasonFile } from '../../src/domain/tournaments/nitq-schema';
import { runCliIfMain } from '../lib/cli';
import { commitStaged, git } from '../lib/git';

type EventFile = FestivalFile | NitqSeasonFile;

const finals = ({ games }: Pick<FestivalFile, 'games'>) => `${games.filter((g) => g.status === 'final').length} of ${games.length} games final`;

/** '31 of 96 games final', and of the qualifiers each site that changed: 'brighton 12 of 40 games final, ithaca …'. */
function results(now: EventFile, before: EventFile): string[] {
  if (!('sites' in now)) return [finals(now)];
  const committed = 'sites' in before ? before.sites : {};
  return Object.entries(now.sites)
    .filter(([slug, site]) => JSON.stringify(site) !== JSON.stringify(committed[slug]))
    .map(([slug, site]) => `${slug} ${finals(site)}`);
}

export function main([event]: readonly string[]): number {
  if (!event) throw new Error('usage: commit-tournament.ts <event>');
  const file = `data/field-hockey/${event}.json`;
  const lists = `data/field-hockey/${event}-qualified.json`;
  const changed = git('diff', '--name-only', '--', file, lists).split('\n').filter(Boolean);
  if (changed.length > 0) {
    const said = [
      ...(changed.includes(file) ? results(JSON.parse(readFileSync(file, 'utf8')) as EventFile, JSON.parse(git('show', `HEAD:${file}`)) as EventFile) : []),
      ...(changed.includes(lists) ? ['USA Field Hockey’s qualified lists'] : []),
    ];
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
    git('add', '--', ...changed);
    commitStaged(`data: refresh ${event} ${day} · ${said.join(', ')}`);
  } else {
    console.log('nothing new: no commit');
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed.length > 0}\n`);
  return 0;
}

runCliIfMain(import.meta.url, main);
