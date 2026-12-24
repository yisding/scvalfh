/**
 * Build data/players.json, the player registry (src/ingest/player-registry/registry-schema.ts): one record per person
 * across every sport and season the repository holds, from every roster, overlay, stat sheet, school list and
 * all-league list in it.
 *
 *   pnpm build-players                  rebuild the registry and every file that follows it
 *   pnpm build-players --check          build and compare: exit 1 when a run would change a file
 *   pnpm build-players --dry-run        build and report, write nothing
 *   pnpm build-players --review         also list everything left for a person to decide (review-report.ts)
 *   pnpm build-players --drafts <file>  write a draft answer for each question and tie to <file>, as
 *                                       data/player-identity.json entries whose basis says "DRAFT": check each, rewrite
 *                                       its basis, and move it into the curation file
 *   pnpm build-players --no-stamp       leave data/<sport>/rosters-enrichment.json alone
 *
 * One run covers every sport whatever SCVAL_SPORT is, reads only files in the repository and fetches nothing. Run it
 * after `pnpm fetch-rosters`, after editing an overlay, data/player-identity.json or a file filed by person, and BEFORE a
 * season rollover overwrites the rosters: a season this file has seen stays in it, one it has not is gone with the files.
 *
 * What it writes beside the registry, and in what order: src/ingest/player-registry/registry-writes.ts.
 */

import { writeFileSync } from 'node:fs';
import path from 'node:path';

import { describeDrift } from '../../src/domain/players/roster-drift';
import { BUILT_BY } from '../../src/ingest/pipeline/built-by';
import type { BuildInput } from '../../src/ingest/player-registry/build/sightings';
import { buildSettledRegistry, readCareerUrls } from '../../src/ingest/player-registry/registry-file';
import type { PlayersFile } from '../../src/ingest/player-registry/registry-schema';
import { planRegistryWrites } from '../../src/ingest/player-registry/registry-writes';
import { buildReviewReport, formatReviewReport } from '../../src/ingest/player-registry/review-report';
import { runCliIfMain } from '../lib/cli';

const USAGE = 'Usage: pnpm build-players [--check | --dry-run] [--review] [--drafts <file>] [--no-stamp]';

interface Args {
  check: boolean;
  dryRun: boolean;
  review: boolean;
  drafts: string | null;
  stamp: boolean;
}

function parseArgs(argv: readonly string[]): Args {
  const args: Args = { check: false, dryRun: false, review: false, drafts: null, stamp: true };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--check') args.check = true;
    else if (flag === '--dry-run') args.dryRun = true;
    else if (flag === '--review') args.review = true;
    else if (flag === '--drafts') {
      const file = argv[i + 1];
      if (!file || file.startsWith('--')) throw new Error(`--drafts needs a file\n${USAGE}`);
      args.drafts = file;
      i += 1;
    } else if (flag === '--no-stamp') args.stamp = false;
    else throw new Error(`unknown flag ${flag}\n${USAGE}`);
  }
  return args;
}

/** Something for a person to look at, never a failed build: an annotation on a refresh's run page, a warning elsewhere. */
const warnUnder = (title: string) => (line: string) =>
  console.warn(process.env.GITHUB_ACTIONS === 'true' ? `::warning title=${title}::${line}` : `WARN ${line}`);

export function main(argv: readonly string[]): number {
  const args = parseArgs(argv);
  const root = process.cwd();
  // The build may run more than once to settle (registry-file.ts buildSettledRegistry): each line is said once.
  const drift = new Set<string>();
  const { registry, input } = buildSettledRegistry(root, BUILT_BY.players, {}, { onDrift: (d) => drift.add(describeDrift(d)) });
  for (const line of input.skipped) console.warn(`WARN ${line}`);
  drift.forEach((line) => warnUnder('Player registry curation drift')(line));
  printCounts(registry, input);
  if (args.review || args.drafts) reportReview(root, registry, input, args);

  const writes = planRegistryWrites(root, registry, {
    builtBy: BUILT_BY.players,
    stamp: args.stamp,
    onWarning: (line) => console.warn(`WARN ${line}`),
    onSetAside: warnUnder('Club people record set aside'),
  });
  if (writes.size === 0) {
    console.log('\nno change: every file is as a build would write it');
    return 0;
  }
  if (args.check) {
    console.error(`\nFAILED: a build would change ${[...writes.keys()].join(', ')}. Run pnpm build-players and commit the result.`);
    return 1;
  }
  if (args.dryRun) {
    console.log(`\ndry run: would write ${[...writes.keys()].join(', ')}`);
    return 0;
  }
  for (const [rel, text] of writes) {
    writeFileSync(path.join(root, rel), text, 'utf8');
    console.log(`wrote ${rel}`);
  }
  return 0;
}

function printCounts(registry: PlayersFile, input: BuildInput): void {
  const c = registry.counts;
  console.log(
    `build-players: ${input.built.map((b) => `${b.sport} ${b.season}${b.sources ? ' (topped up)' : ''}`).join(', ')}\n` +
      `${c.players} players (${c.withCareer} with a MaxPreps career, ${c.nameOnly} known by name) · ${c.stints} stints · ` +
      `${c.observations} observations · ${c.multiSeason} in more than one season · ${c.multiSport} in more than one sport\n` +
      `${c.stintConflicts} conflicts inside a stint · ${c.classOfConflicts} class-year conflicts · ${c.review} for review`,
  );
  if (!input.previous) return;
  const had = new Set(input.previous.players.flatMap((p) => [p.id, ...p.formerIds]));
  const has = new Set(registry.players.flatMap((p) => [p.id, ...p.formerIds]));
  const gone = [...had].filter((id) => !has.has(id));
  const added = registry.players.filter((p) => !had.has(p.id)).length;
  console.log(`${added} new player(s) · ${gone.length} id(s) no source lists any more${gone.length ? `: ${gone.slice(0, 12).join(', ')}${gone.length > 12 ? ', …' : ''}` : ''}`);
}

/** --review prints the report, --drafts writes its draft answers. */
function reportReview(root: string, registry: PlayersFile, input: BuildInput, args: Pick<Args, 'review' | 'drafts'>): void {
  const report = buildReviewReport(registry, input.identity, { careerUrls: readCareerUrls(root), today: new Date().toISOString().slice(0, 10) });
  if (args.review) console.log(`\n${formatReviewReport(report)}`);
  if (args.drafts) {
    const d = report.drafts;
    writeFileSync(path.resolve(root, args.drafts), `${JSON.stringify(d, null, 2)}\n`, 'utf8');
    console.log(`\nwrote ${d.sameAs.length} sameAs, ${d.notSame.length} notSame and ${d.names.length} names draft(s) to ${args.drafts}`);
  }
}

runCliIfMain(import.meta.url, main);
