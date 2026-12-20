#!/usr/bin/env tsx
/**
 * Write data/field-hockey/nitq-previous.json, the qualifier the /nitq hub shows as "Last weekend" (DESIGN §49.7), from
 * its capture in data/field-hockey/ranking-results/ and USA Field Hockey's list of the teams it sent to the NIT
 * (PREVIOUS below, copied from the list page by hand; the list is HTML text with no ids).
 *
 *   pnpm build-nitq-previous            write the file
 *   pnpm build-nitq-previous --check    fail if the committed file differs from what would be written
 *
 * Each listed name is tied to the one team of its age group whose name has the same words, leaving out "U16" and
 * "U19" and the letter case ("Next Level (PA) Maize" is TourneyMachine's "Next Level (PA) U16 Maize"); a name that ties
 * to none or to two fails the run, and so does a list that is not 12 names. To show another weekend, capture it first
 * (scripts/lib/nitq-editions.ts), then change PREVIOUS.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { NitqPreviousFileSchema, type NitqPreviousFile } from '../lib/festival/nitq-previous-schema';
import type { PastDivision, PastEdition } from '../lib/past-results/schema';
import { stableStringify } from '../lib/stable-json';
import { runCliIfMain } from './cli';
import { readRankingEditions } from './lib/ranking-results';

export const NITQ_PREVIOUS_FILE = 'data/field-hockey/nitq-previous.json';

interface PreviousDivision {
  /** The capture's division slug. */
  from: string;
  slug: string;
  short: string;
  date: string;
  resultsUrl: string;
  /** USA Field Hockey's list, verbatim and in its order. */
  qualified: readonly string[];
}

interface Previous {
  edition: string;
  qualifiedUrl: string;
  divisions: readonly PreviousDivision[];
}

const TM = 'https://tourneymachine.com/Public/Results/Division.aspx?IDTournament=h2026120222322767611717e9ef87146&IDDivision=';

/**
 * Collegeville, Pa., December 12-13, 2026: "2027 NIT Qualified Teams", U-16 Girls "Ursinus College | December 12 |
 * Results" and U-19 Girls "Ursinus College | December 13 | Results", read 2026-12-20. Each "Results" link is the
 * division's TourneyMachine page.
 */
export const PREVIOUS: Previous = {
  edition: 'nitq-collegeville-2027',
  qualifiedUrl: 'https://www.usafieldhockey.com/events/2027/february/12/nit/qualified',
  divisions: [
    {
      from: 'u16-girls',
      slug: 'u16',
      short: 'U16',
      date: '2026-12-12',
      resultsUrl: `${TM}h20261202223227677083db833a74f40`,
      qualified: [
        'Electric Surge',
        'Hammers Blue',
        'Hymax Lions',
        'Mayhem Blaze',
        'Mayhem Blizzard',
        'Next Level (PA) Maize',
        'New Heights Black',
        'New Heights Blue',
        'New York Elite',
        'PA Revs Ignite',
        'PA United Silver',
        'X-Calibur FHC Steel',
      ],
    },
    {
      from: 'u19-girls',
      slug: 'u19',
      short: 'U19',
      date: '2026-12-13',
      resultsUrl: `${TM}h20261202223227677a9801512c7c54e`,
      qualified: [
        'Empower Red',
        'Horizon Storm',
        'Hymax Tigers',
        'Mayhem Firecrackers',
        'Mayhem Force',
        'Mayhem Fusion',
        'New Heights Red',
        'Next Level PA',
        'PA Revs Coral',
        'PA Revs Graphite',
        'Powerhouse Bronze',
        'X-Calibur FHC Scorpions',
      ],
    },
  ],
};

/** A name's words, for tying a listed name to a team: lower case, without "U16"/"U19" or punctuation, sorted. */
export function nameWords(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, ' ')
    .split(/[\s]+/)
    .filter((w) => w && !/^u1[69]$/.test(w))
    .sort()
    .join(' ');
}

function division(edition: PastEdition, spec: PreviousDivision): NitqPreviousFile['divisions'][number] {
  const d: PastDivision | undefined = edition.divisions.find((x) => x.slug === spec.from);
  if (!d) throw new Error(`${edition.id}: no division ${spec.from}`);
  const name = new Map(d.teams.map((t) => [t.key, t.name]));
  const poolOf = new Map<string, { pool: string; place: number }>();
  const pools = d.pools.map((p) => ({
    name: p.name,
    rows: p.rows.map((r, i) => {
      poolOf.set(r.team, { pool: p.name, place: i + 1 });
      if (r.w === null || r.l === null || r.t === null || r.pts === null || r.gf === null || r.gd === null) {
        throw new Error(`${edition.id} ${p.name}: ${r.team} has a column TourneyMachine did not print`);
      }
      return { team: name.get(r.team)!, w: r.w, l: r.l, t: r.t, pts: r.pts, gf: r.gf, gd: r.gd };
    }),
  }));
  const crossovers = d.games
    .filter((g) => g.stage !== 'pool')
    .map((g) => {
      if (!g.score) throw new Error(`${edition.id} ${g.number}: no score`);
      const sides = g.sides.map((s) => {
        const at = s.team ? poolOf.get(s.team) : undefined;
        if (!s.team || !at) throw new Error(`${edition.id} ${g.number}: a side with no pool team`);
        if (s.seed !== null && s.seed !== at.place) throw new Error(`${edition.id} ${g.number}: ${s.team} is ${at.place} in ${at.pool}, seeded ${s.seed}`);
        return { team: name.get(s.team)!, pool: at.pool, place: at.place };
      });
      return { number: g.number ?? '', sides: [sides[0]!, sides[1]!] as [typeof sides[0], typeof sides[0]], score: g.score, winner: g.winner };
    })
    .sort((a, b) => Number(a.number.slice(1)) - Number(b.number.slice(1)));
  if (spec.qualified.length !== 12) throw new Error(`${spec.short}: the list has ${spec.qualified.length} names, not 12`);
  const qualified = spec.qualified.map((listed) => {
    const hits = d.teams.filter((t) => nameWords(t.name) === nameWords(listed));
    if (hits.length !== 1) throw new Error(`${spec.short}: "${listed}" names ${hits.length} teams of the capture`);
    return { listed, team: hits[0]!.name };
  });
  return { slug: spec.slug, name: d.name, short: spec.short, date: spec.date, resultsUrl: spec.resultsUrl, pools, crossovers, qualified };
}

export function buildNitqPrevious(editions: readonly PastEdition[] = readRankingEditions(), spec: Previous = PREVIOUS): NitqPreviousFile {
  const edition = editions.find((e) => e.id === spec.edition);
  if (!edition) throw new Error(`no capture ${spec.edition} in data/field-hockey/ranking-results`);
  // TourneyMachine's own source line, by its host (the URL's hostname, not a substring of the URL).
  const tm = edition.sources.find((s) => new URL(s.url).hostname === 'tourneymachine.com');
  return NitqPreviousFileSchema.parse({
    id: edition.id,
    name: tm ? tm.what.replace(/^TourneyMachine’s results for the /, '') : edition.name,
    venue: edition.venue,
    place: edition.place,
    start: edition.start,
    end: edition.end,
    resultsUrl: edition.resultsUrl,
    qualifiedUrl: spec.qualifiedUrl,
    divisions: spec.divisions.map((d) => division(edition, d)),
  });
}

export async function main(argv: readonly string[]): Promise<number> {
  const root = path.resolve(import.meta.dirname, '..');
  const file = path.join(root, NITQ_PREVIOUS_FILE);
  const text = stableStringify(buildNitqPrevious(readRankingEditions(root)));
  if (argv.includes('--check')) {
    if (readFileSync(file, 'utf8') !== text) {
      console.error(`${NITQ_PREVIOUS_FILE} is not what pnpm build-nitq-previous writes`);
      return 1;
    }
    return 0;
  }
  writeFileSync(file, text);
  console.log(`wrote ${NITQ_PREVIOUS_FILE}`);
  return 0;
}

runCliIfMain(import.meta.url, main);
