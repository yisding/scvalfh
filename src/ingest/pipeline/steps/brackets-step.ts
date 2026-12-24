/**
 * Step 09, brackets: the published brackets, whole, for a championship whose divisions this site does not name itself
 * (CCS.ccsDivisions empty: volleyball's Open Division and Divisions 1-5).
 *
 * Reads   the tournament page ./ccs-step.ts just read, then one page per CIF State division: the pages our games name
 *         (their `bracket.url`), and every other division from the list those pages link. A SoCal-only division is not
 *         read.
 * Decides each bracket's matchups (src/ingest/sources/maxpreps/tournament.ts), in the order the divisions rank.
 * Writes  `playoffs.brackets` and a source row per CIF page.
 * Fails   never the run. PER BRACKET carry: one whose page was not read or did not parse keeps the previous snapshot's
 *         copy.
 *
 * Held by tests/ingest/pipeline/volleyball-brackets.test.ts.
 */

import { requireCcs } from '../../../catalog/leagues/config/sections';
import { CIF_STATE_RE } from '../../../domain/games/classify';
import type { Game } from '../../../model/game';
import type { TournamentBracket } from '../../../model/postseason';
import {
  isTournamentPageUrl,
  parseTournamentBrackets,
  parseTournamentDivisions,
  tournamentDivisionsRef,
  tournamentDivisionsUrl,
} from '../../sources/maxpreps/tournament';
import type { TournamentDivisionLink } from '../../sources/maxpreps/tournament';
import type { PipelineContext } from '../context';
import { classifyFetchError } from '../read';

/** 'Open Division' first, then 'Division I' / 'Division 1' … in number order, then anything else by name. */
function divisionRank(name: string): number {
  if (/\bopen\b/i.test(name)) return 0;
  const word = /\bdivision\s+([ivx]+|\d+)\b/i.exec(name)?.[1].toUpperCase();
  if (!word) return 99;
  if (/^\d+$/.test(word)) return Number(word);
  const roman: Record<string, number> = { I: 1, V: 5, X: 10 };
  return [...word].reduce((sum, ch, i) => sum + (roman[ch] < (roman[word[i + 1]] ?? 0) ? -roman[ch] : roman[ch]), 0);
}

/** A CIF State bracket for Southern California alone ('SoCal Division VI'): never requested. */
const SOCAL_ONLY_RE = /\bSoCal\b/i;

/**
 * One CIF State division's page, read whole into `cif` (or its previous copy kept, and named in `carried`). The page's
 * body whenever it was fetched, parsed or not, for the link to the championship's division list; null when it was not
 * fetched.
 */
async function readCifBracket(
  ctx: PipelineContext,
  bracketId: string,
  target: { url: string; name: string },
  previous: readonly TournamentBracket[],
  cif: TournamentBracket[],
  carried: string[],
): Promise<string | null> {
  const base = {
    id: 'maxpreps-html' as const,
    kind: 'tournament-bracket' as const,
    label: `cif bracket ${target.name}`,
    url: target.url,
    fetchedAt: ctx.fetchedAt,
  };
  const before = previous.find((b) => b.event === 'cif' && b.bracketId === bracketId);
  const keep = (why: string) => {
    if (before) {
      cif.push(structuredClone(before));
      carried.push(`CIF ${before.name}`);
    }
    ctx.log(`  cif bracket ${target.name}: ${why}${before ? ' — carried from the previous snapshot' : ''}`);
  };
  try {
    const res = await ctx.transport.get({ kind: 'tournament-bracket', bracketId, url: target.url });
    const page = parseTournamentBrackets(res.body);
    const found = page.brackets.find((b) => b.bracketId === bracketId);
    if (!found) {
      const reason = page.problems.join('; ') || 'the bracket is not on the page';
      // A division the list names whose bracket MaxPreps has not posted yet is no failure.
      if (page.problems.some((p) => /: not published$/.test(p))) {
        ctx.source({ ...base, status: 'skipped', httpStatus: res.httpStatus, error: 'not published yet' });
        keep('not published yet');
        return res.body;
      }
      ctx.warn(`cif bracket ${target.name}: not read (${reason})`);
      ctx.source({ ...base, status: 'error', httpStatus: res.httpStatus, error: `bracket not read: ${reason}` });
      keep('not read');
      // The page still links the championship's division list: the other divisions are read all the same.
      return res.body;
    }
    cif.push({ event: 'cif', url: target.url, ...found });
    ctx.source({ ...base, status: 'ok', httpStatus: res.httpStatus, rowCount: found.matchups.length });
    ctx.log(`  cif bracket ${found.name}: ${found.matchups.length} matchups`);
    return res.body;
  } catch (err) {
    const failed = classifyFetchError(err);
    if (failed.status === 'error') ctx.warn(`cif bracket ${target.name} failed: ${failed.error}`);
    ctx.source({ ...base, ...failed });
    keep(failed.status === 'skipped' ? 'not in corpus' : 'page failed');
    return null;
  }
}

/** The divisions of a CIF State championship, from MaxPreps' select page; [] when it was not read. */
async function readCifDivisions(
  ctx: PipelineContext,
  ref: { tournamentId: string; sportSeasonId: string },
): Promise<TournamentDivisionLink[]> {
  const base = {
    id: 'maxpreps-html' as const,
    kind: 'tournament-bracket' as const,
    label: 'cif divisions',
    url: tournamentDivisionsUrl(ref),
    fetchedAt: ctx.fetchedAt,
  };
  try {
    const res = await ctx.transport.get({ kind: 'tournament-divisions', ...ref });
    const divisions = parseTournamentDivisions(res.body);
    if (divisions.length === 0) {
      ctx.warn('cif divisions: the list names no division');
      ctx.source({ ...base, status: 'error', httpStatus: res.httpStatus, error: 'the list names no division' });
      return [];
    }
    ctx.source({ ...base, status: 'ok', httpStatus: res.httpStatus, rowCount: divisions.length });
    ctx.log(`  cif divisions: ${divisions.map((d) => d.name).join(' · ')}`);
    return divisions;
  } catch (err) {
    const failed = classifyFetchError(err);
    if (failed.status === 'error') ctx.warn(`cif divisions failed: ${failed.error}`);
    ctx.source({ ...base, ...failed });
    ctx.log(`  cif divisions: ${failed.status === 'skipped' ? 'not in corpus' : 'list failed'}`);
    return [];
  }
}

/**
 * The published brackets, whole (src/model/postseason.ts CcsPlayoffs.brackets): the CCS divisions from `ccsPage` (the
 * tournament page stepCcs read and recognised; null = not read), then every CIF State division of a championship a
 * team of ours plays in, one page each. A bracket not read this run is the previous snapshot's. Only where this site names no CCS
 * division of its own (CCS.ccsDivisions empty); elsewhere undefined, and nothing is requested.
 */
export async function stepBrackets(
  ctx: PipelineContext,
  games: readonly Game[],
  polled: boolean,
  ccsPage: string | null,
): Promise<TournamentBracket[] | undefined> {
  if (requireCcs().ccsDivisions.length > 0) return undefined;
  const previous = ctx.previous?.playoffs?.brackets ?? [];
  const carry = (list: readonly TournamentBracket[]): TournamentBracket[] => list.map((b) => structuredClone(b));
  // The CCS sources were not polled (--no-ccs, no CCS league in the run, the season gate): everything stays.
  if (!polled) return previous.length > 0 ? carry(previous) : undefined;

  const out: TournamentBracket[] = [];
  const carried: string[] = [];

  // 1. The CCS divisions, in page order; one the page no longer gives whole keeps its previous copy, in place.
  const previousCcs = previous.filter((b) => b.event === 'ccs');
  if (ccsPage === null || requireCcs().bracketUrl === null) {
    out.push(...carry(previousCcs));
    carried.push(...previousCcs.map((b) => `CCS ${b.name}`));
  } else {
    const page = parseTournamentBrackets(ccsPage);
    const read = page.brackets.map((b): TournamentBracket => ({ event: 'ccs', url: requireCcs().bracketUrl as string, ...b }));
    const kept = previousCcs.filter((b) => !read.some((r) => r.bracketId === b.bracketId));
    out.push(...[...read, ...carry(kept)].sort((a, b) => divisionRank(a.name) - divisionRank(b.name) || a.name.localeCompare(b.name)));
    carried.push(...kept.map((b) => `CCS ${b.name}`));
    for (const problem of page.problems.filter((p) => !/: (not published|pool play)$/.test(p))) ctx.warn(`ccs brackets: ${problem}`);
    ctx.log(`  ccs brackets: ${read.length} read whole (${read.map((b) => `${b.name} ${b.matchups.length}`).join(' · ') || 'none published'})`);
  }

  // 2. Every CIF State division but a SoCal-only one: the pages our games' bracket fields name, then every other
  //    division of the same championship, from the division list each page read links (2026-11-29, owner decision:
  //    every NorCal regional is drawn, not only the ones our teams play in).
  const targets = new Map<string, { url: string; name: string }>();
  for (const g of games) {
    const b = g.bracket;
    if (!b || !b.published || !b.url || !b.bracketId || !isTournamentPageUrl(b.url)) continue;
    if (!CIF_STATE_RE.test(b.tournament ?? '') || !(g.home.slug || g.away.slug)) continue;
    if (!targets.has(b.bracketId)) targets.set(b.bracketId, { url: b.url, name: b.name ?? b.bracketId });
  }
  const cif: TournamentBracket[] = [];
  const listed = new Set<string>();
  const queue = [...targets];
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    const [bracketId, target] = next;
    const page = await readCifBracket(ctx, bracketId, target, previous, cif, carried);
    const ref = page === null ? null : tournamentDivisionsRef(page);
    if (ref === null || listed.has(ref.tournamentId)) continue;
    listed.add(ref.tournamentId);
    for (const d of await readCifDivisions(ctx, ref)) {
      if (SOCAL_ONLY_RE.test(d.name) || targets.has(d.bracketId)) continue;
      targets.set(d.bracketId, { url: d.url, name: d.name });
      queue.push([d.bracketId, { url: d.url, name: d.name }]);
    }
  }
  // A division read before that this run did not reach (the division list failed, or no game of ours names the
  // championship yet) keeps its previous copy.
  for (const before of previous.filter((b) => b.event === 'cif' && !targets.has(b.bracketId) && !SOCAL_ONLY_RE.test(b.name))) {
    cif.push(structuredClone(before));
    carried.push(`CIF ${before.name}`);
  }
  out.push(...cif.sort((a, b) => divisionRank(a.name) - divisionRank(b.name) || a.name.localeCompare(b.name)));
  if (carried.length > 0) ctx.log(`  brackets carried from the previous snapshot: ${carried.join(', ')}`);
  return out.length > 0 ? out : undefined;
}
