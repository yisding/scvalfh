#!/usr/bin/env tsx
/**
 * Build data/players.json, the player registry (src/ingest/player-registry/registry-schema.ts): one record per
 * person across every sport and season the repository holds, from every roster, overlay, stat
 * sheet, school list and all-league list in it.
 *
 *   pnpm build-players             rebuild the registry, and write each player's id into the
 *                                  hand-curated files that name players
 *   pnpm build-players --check     build and compare: exit 1 when a run would change a file
 *   pnpm build-players --dry-run   build and report, write nothing
 *   pnpm build-players --review    also list everything left for a person to decide: the
 *                                  questions by pattern with each side's evidence and links, what a
 *                                  rule decided, and official names chosen on a tie
 *                                  (src/ingest/player-registry/review-report.ts)
 *   pnpm build-players --drafts <file>
 *                                  write a draft answer for each question and tie to <file>, as
 *                                  data/player-identity.json entries whose basis says "DRAFT": check
 *                                  each, rewrite its basis, and move it into the curation file
 *   pnpm build-players --no-stamp  leave data/<sport>/rosters-enrichment.json alone (below)
 *
 * One run covers every sport whatever SCVAL_SPORT is: a player is one person in every sport.
 * It reads only files in the repository and fetches nothing, so it is safe to run at any time; run
 * it after `pnpm fetch-rosters`, after editing an overlay, data/player-identity.json or a file filed by
 * person, and BEFORE a season rollover overwrites the rosters (a season this file has seen stays in it; one
 * it has not is gone with the files).
 *
 * Ids are stable: a rebuild keeps every id the previous file gave (src/ingest/player-registry/build/assign-ids.ts).
 *
 * WHAT IT WRITES beside the registry, every run:
 *   - data/<sport>/player-index.json, each sport's row → person index (src/domain/players/player-index-schema.ts):
 *     what a page finds a person's recruiting pages, club ties and commitment through, and the pages
 *     themselves as the build shows them;
 *   - the files filed by person, keyed to the registry as it now is: data/player-accounts.json, each sport's
 *     clubs.json `memberships` and data/commitments.json. An id the registry has retired (two records found to
 *     be one person) becomes the id that stayed, and every `name` the person's official one. Nothing else in
 *     them is touched.
 *
 * STAMPING (not with --no-stamp). data/<sport>/rosters-enrichment.json names a roster row by team and MaxPreps'
 * per-season athlete id, which a new season makes meaningless. Each record gains a `playerId`, written beside
 * that key and never read by the site. A file is rewritten only when an id in it changes, and then as
 * JSON.stringify writes it (two-space indent, a final newline).
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { AccountsFileSchema, accountGroups, type Account, type AccountsFile } from '../../src/domain/players/accounts-schema';
import { joinOverlay, overlayPeople } from '../../src/ingest/player-registry/overlay-join';
import { isPlaceholderName, isPlaceholderRow } from '../../src/domain/names/placeholder-name';
import {
  buildPlayerIndex,
  careerOfAnotherSport,
  formatPlayerIndex,
} from '../../src/ingest/player-registry/player-index-build';
import {
  buildClubPlayerIndex,
  formatClubPlayerIndex,
} from '../../src/ingest/player-registry/club-player-index-build';
import { CLUB_PLAYER_INDEX_PATH } from '../../src/domain/clubs/club-player-index';
import { CLUB_PEOPLE_FILE, ClubPeopleFileSchema, type ClubPlayerRecord } from '../../src/ingest/player-registry/club-people-schema';
import {
  COMMITMENTS_FILE,
  PLAYER_ACCOUNTS_FILE,
  PLAYERS_FILE,
  playerIndexFile,
  readAccountsFile,
  buildSettledRegistry,
  readCareerUrls,
  readTeamRostersInput,
  sportDataDir,
  teamRostersFile,
} from '../../src/ingest/player-registry/registry-file';
import { buildTeamRosters } from '../../src/ingest/player-registry/team-rosters-build';
import { isAnotherFormOf } from '../../src/ingest/club-rosters/club-rosters';
import { nameKey } from '../../src/domain/names/name-compare';
import { formatTeamRosters, type TeamRostersFile } from '../../src/domain/players/team-rosters-schema';
import { buildReviewReport, formatReviewReport } from '../../src/ingest/player-registry/review-report';
import type { PlayersFile } from '../../src/ingest/player-registry/registry-schema';
import { SPORT_IDS, type SportId } from '../../src/catalog/sports/current';
import { stableStringify } from '../../src/core/stable-json';
import { describeDrift } from '../../src/domain/players/roster-drift';
import { runCliIfMain } from '../lib/cli';
import { BUILT_BY } from '../../src/ingest/pipeline/built-by';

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

type Json = Record<string, unknown>;

/** `record` with `playerId` set right after `after`, every other key in its place. */
function withPlayerId(record: Json, after: string, id: string): Json {
  const out: Json = {};
  for (const [k, v] of Object.entries(record)) {
    if (k === 'playerId') continue;
    out[k] = v;
    if (k === after) out.playerId = id;
  }
  if (!('playerId' in out)) out.playerId = id;
  return out;
}

/** Every id the registry has given a player, current or former → the player now. */
export function currentPlayers(file: PlayersFile): Map<string, PlayersFile['players'][number]> {
  return new Map(file.players.flatMap((p) => [p.id, ...p.formerIds].map((id) => [id, p] as const)));
}

type PersonRecord = { playerId: string; name: string };

/**
 * The player a record filed by person is about now: the one its id names, current or former, unless a wrong join of
 * two teammates was undone and the id stayed with the other one. Then the id's player goes by another name altogether
 * and exactly one teammate goes by the record's, and the record is that teammate's: what it holds was found for the
 * name (soccer 2026-12-21: a senior's club tie went to the freshman MaxPreps had listed under her name). A name that
 * was only corrected has no such teammate, and the record follows its id. Undefined for an id the registry never gave.
 */
export function playerOfRecord(record: PersonRecord, file: PlayersFile, now = currentPlayers(file)): PlayersFile['players'][number] | undefined {
  const p = now.get(record.playerId);
  if (!p || [p.name, ...p.names].some((n) => nameKey(n) === nameKey(record.name) || isAnotherFormOf(n, record.name))) return p;
  const teams = new Set(p.stints.map((s) => s.team));
  const named = file.players.filter(
    (q) => q !== p && [q.name, ...q.names].some((n) => nameKey(n) === nameKey(record.name)) && q.stints.some((s) => teams.has(s.team)),
  );
  return named.length === 1 ? named[0] : p;
}

/**
 * Records filed by person (a club membership, a commitment) keyed to the registry as it now is: an id the registry
 * has since retired becomes the id that stayed, and `name` the person's official name (`playerOfRecord`). Two records that become one
 * person's under one `same` key (one club; a commitment) are one: the first, with the other's sources it lacks.
 * Throws on an id the registry never gave, and on two that cannot be one (two colleges for one person).
 */
export function rekeyRecords<R extends PersonRecord & { sources: ReadonlyArray<{ url: string }> }>(
  records: readonly R[],
  file: PlayersFile,
  label: string,
  same: (r: R) => string,
  merge: (had: R, rec: R) => R = (had, rec) => ({ ...had, sources: [...had.sources, ...rec.sources.filter((x) => !had.sources.some((y) => y.url === x.url))] }),
): R[] {
  const now = currentPlayers(file);
  const out = new Map<string, R>();
  for (const r of records) {
    const p = playerOfRecord(r, file, now);
    if (!p) throw new Error(`${label}: ${r.playerId} (${r.name}) is no player of the registry`);
    const rec = { ...r, playerId: p.id, name: p.name };
    const key = `${p.id} ${same(rec)}`;
    const had = out.get(key);
    if (!had) {
      out.set(key, rec);
      continue;
    }
    out.set(key, merge(had, rec));
  }
  return [...out.values()];
}

/**
 * Two records of data/volleyball/club-people.json that became one person's (an `alsoOn` join of two people already
 * researched): one, with what each says. A school or a commitment only one of them gives is kept; two that differ
 * cannot be one person's: null, and the caller sets the second aside (`settleClubPersonRecords`). Their rows, sources
 * and bases are put together.
 */
export function mergeClubPersonRecords(had: ClubPlayerRecord, rec: ClubPlayerRecord): ClubPlayerRecord | null {
  const differ = <T>(a: T | null, b: T | null) => a !== null && b !== null && JSON.stringify(a) !== JSON.stringify(b);
  if (differ(had.school, rec.school) || differ(had.commitment, rec.commitment)) return null;
  const alsoOn = [...(had.alsoOn ?? []), ...(rec.alsoOn ?? []).filter((x) => !(had.alsoOn ?? []).some((y) => y.url === x.url && y.name === x.name))];
  return {
    ...had,
    school: had.school ?? rec.school,
    commitment: had.commitment ?? rec.commitment,
    ...(alsoOn.length > 0 ? { alsoOn } : {}),
    confidence: had.confidence === 'high' && rec.confidence === 'high' ? 'high' : 'medium',
    sources: [...had.sources, ...rec.sources.filter((x) => !had.sources.some((y) => y.url === x.url))],
    basis: had.basis === rec.basis ? had.basis : `${had.basis} ${rec.basis}`,
  };
}

/**
 * data/volleyball/club-people.json's records keyed to the registry as it now is, never failing the build (a refresh
 * runs it: scripts/refresh/refresh-player-registry.sh). One record a club person: two that became one person's are merged
 * (`mergeClubPersonRecords`). A record is set aside in `toMove`, with a line in `moved` saying why, when its person
 * is a school player's now (a club tie took her rows), or when it is the second of two of one person's that disagree;
 * that second one's `alsoOn` joins stay on the kept record as well, so the next build still joins her rows.
 * Records already set aside stay, re-keyed, until a person moves what they hold and deletes them.
 */
export function settleClubPersonRecords(
  players: readonly ClubPlayerRecord[],
  toMove: readonly ClubPlayerRecord[],
  file: PlayersFile,
): { players: ClubPlayerRecord[]; toMove: ClubPlayerRecord[]; moved: string[] } {
  const byId = (a: ClubPlayerRecord, b: ClubPlayerRecord) => (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0);
  // Each record on its own (a key no other record has), so that nothing is merged before it is looked at.
  const each = (records: readonly ClubPlayerRecord[]) => records.flatMap((r) => rekeyRecords([r], file, CLUB_PEOPLE_FILE, () => 'one'));
  const clubOnly = new Set(file.players.filter((p) => p.stints.length > 0 && p.stints.every((s) => s.level === 'club')).map((p) => p.id));
  const kept = new Map<string, ClubPlayerRecord>();
  const aside = [...each(toMove)];
  const moved: string[] = [];
  const what = (r: ClubPlayerRecord) =>
    `school ${r.school?.name ?? 'none'}, commitment ${r.commitment?.college ?? 'none'}, sources ${r.sources.map((x) => x.url).join(' ') || 'none'}`;
  for (const r of each(players)) {
    if (!clubOnly.has(r.playerId)) {
      aside.push(r);
      moved.push(`${CLUB_PEOPLE_FILE}: ${r.playerId} (${r.name}) is a school player's now: the record is set aside in toMove (${what(r)}). Move what it holds to his files, then delete it.`);
      continue;
    }
    const had = kept.get(r.playerId);
    const merged = had === undefined ? r : mergeClubPersonRecords(had, r);
    if (merged === null) {
      aside.push(r);
      // Her joins are who she is, not a disputed fact: they stay on the kept record, which the next build reads
      // (src/ingest/player-registry/registry-file.ts readClubPeople reads no set-aside record), so she is not split in two.
      const joins = [...(had!.alsoOn ?? []), ...(r.alsoOn ?? []).filter((x) => !(had!.alsoOn ?? []).some((y) => y.url === x.url && y.name === x.name))];
      if (joins.length > 0) kept.set(r.playerId, { ...had!, alsoOn: joins });
      moved.push(`${CLUB_PEOPLE_FILE}: ${r.playerId} (${r.name}) has two records that disagree on her school or commitment: the second is set aside in toMove (${what(r)}). Settle which is right, then delete it.`);
      continue;
    }
    kept.set(r.playerId, merged);
  }
  return { players: [...kept.values()].sort(byId), toMove: aside.sort(byId), moved };
}

/** Records that only name a person (a clubs file's `notSame`): each under her current id and official name. Throws on an id the registry never gave. */
export function rekeyPeople<R extends PersonRecord>(records: readonly R[], file: PlayersFile, label: string): R[] {
  const now = currentPlayers(file);
  return records.map((r) => {
    const p = playerOfRecord(r, file, now);
    if (!p) throw new Error(`${label}: ${r.playerId} (${r.name}) is no player of the registry`);
    return { ...r, playerId: p.id, name: p.name };
  });
}

/**
 * data/player-accounts.json keyed to the registry as it now is: a person filed under an id the registry has
 * since retired is filed under the id that stayed (her pages merged with any already there, a page once, the pages
 * filed under the id that stayed first), and every `name` is the person's official one. Two records found to be one
 * person may each have a page on one platform in one sport: both are kept, and `settlePrimaries` says which is
 * primary, so a merge never stops a build. Throws on an id the registry never gave.
 */
export function rekeyAccounts(accounts: AccountsFile, file: PlayersFile): AccountsFile {
  const now = currentPlayers(file);
  const filed = new Map<string, AccountsFile['players'][number][]>();
  for (const person of accounts.players) {
    const p = playerOfRecord(person, file, now);
    if (!p) throw new Error(`${PLAYER_ACCOUNTS_FILE}: ${person.playerId} (${person.name}) is no player of the registry`);
    filed.set(p.id, [...(filed.get(p.id) ?? []), person]);
  }
  const merged = [...filed].map(([id, people]): AccountsFile['players'][number] => {
    const p = now.get(id)!;
    const stayed = [...people].sort((a, b) => Number(b.playerId === id) - Number(a.playerId === id));
    const list: Account[] = [];
    for (const person of stayed) for (const a of person.accounts) if (!list.some((b) => b.url === a.url)) list.push(a);
    return { playerId: p.id, name: p.name, accounts: people.length > 1 ? settlePrimaries(list) : list };
  });
  const out = { ...accounts, players: merged.sort((a, b) => (a.playerId < b.playerId ? -1 : 1)) };
  const parsed = AccountsFileSchema.safeParse(out);
  if (!parsed.success) {
    const at = parsed.error.issues.map((i) => {
      const person = typeof i.path[1] === 'number' ? out.players[i.path[1]] : undefined;
      return `  ${person ? `${person.name} (${person.playerId}${now.get(person.playerId)?.formerIds.length ? `, formerly ${now.get(person.playerId)!.formerIds.join(', ')}` : ''})` : i.path.join('.')}: ${i.message}`;
    });
    throw new Error(`${PLAYER_ACCOUNTS_FILE}: keyed to the registry as it now is, the file no longer holds:\n${at.join('\n')}\nMark one page of each platform primary by hand.`);
  }
  return parsed.data;
}

/**
 * Two records' pages made one person's (rekeyAccounts): where a platform in a sport now has several pages, exactly one
 * is primary, and a page is primary in every sport it names. The choice searched for keeps as many pages already
 * marked primary as it can, and after that prefers pages earlier in the list (the id that stayed first; a person may
 * move the mark to the page she keeps up). A mark on a page alone on its platform goes. When no choice gives every
 * such group exactly one primary (three pages on two sports each, each pair sharing one), the pages are returned
 * unmarked and the caller's schema check reports it, for a person to settle.
 */
export function settlePrimaries(accounts: readonly Account[]): Account[] {
  const groups = [...accountGroups(accounts).values()].filter((g) => g.length > 1);
  const groupsOf = new Map<Account, Account[][]>();
  for (const g of groups) for (const a of g) groupsOf.set(a, [...(groupsOf.get(a) ?? []), g]);
  // A choice's cost: first the pages already marked primary it unmarks, then how late in the list its pages are.
  const cost = (chosen: ReadonlySet<Account>) =>
    accounts.filter((a) => a.primary && groupsOf.has(a) && !chosen.has(a)).length * (accounts.length * accounts.length + 1) +
    [...chosen].reduce((n, a) => n + accounts.indexOf(a), 0);
  let best: { chosen: Set<Account>; cost: number } | null = null;
  const search = (i: number, chosen: Set<Account>): void => {
    if (i === groups.length) {
      const c = cost(chosen);
      if (best === null || c < best.cost) best = { chosen: new Set(chosen), cost: c };
      return;
    }
    const group = groups[i];
    const has = group.filter((a) => chosen.has(a)).length;
    if (has > 1) return;
    if (has === 1) return search(i + 1, chosen);
    for (const a of group) {
      // A page is primary in every group it is in: none of them may hold a primary already.
      if ((groupsOf.get(a) ?? []).some((g) => g.some((b) => chosen.has(b)))) continue;
      chosen.add(a);
      search(i + 1, chosen);
      chosen.delete(a);
    }
  };
  search(0, new Set());
  const chosen: Set<Account> = (best as { chosen: Set<Account> } | null)?.chosen ?? new Set();
  return accounts.map((a) => {
    const rest: Account = { ...a };
    delete rest.primary;
    return chosen.has(a) ? { ...rest, primary: true as const } : rest;
  });
}

/**
 * One sport's curated files with `playerId` set on every record the registry can place. Returns the
 * new text of each file that would change, and what could not be placed.
 *
 * rosters-enrichment.json: a record is about a person (src/ingest/player-registry/overlay-join.ts). One that sits on its own row
 * (its `athleteId`, under its `fullName`) is filed under that row's person. One that followed its person to another
 * row (the coach re-entered the roster, MaxPreps corrected a spelling) keeps her, and its `athleteId` and `fullName`
 * are rewritten to the row she is on now, so the file reads as MaxPreps does. One that joins no row is left as it
 * is, under her current id: who it is about is still true, and a person decides what becomes of it
 * (`pnpm roster-drift`).
 */
export function stampCuratedFiles(root: string, sport: SportId, registry: PlayersFile, overrides: Readonly<Record<string, unknown>> = {}): { changed: Map<string, string>; unplaced: string[] } {
  const dir = sportDataDir(sport);
  const changed = new Map<string, string>();
  const unplaced: string[] = [];
  /** A file of the sport, or what `overrides` gives in its place (a test's changed copy, as src/ingest/player-registry/registry-file.ts reads one). */
  const load = (name: string): { rel: string; text: string; json: Json } | null => {
    const rel = `${dir}/${name}`;
    if (rel in overrides) return { rel, text: JSON.stringify(overrides[rel]), json: overrides[rel] as Json };
    const file = path.join(root, rel);
    if (!existsSync(file)) return null;
    const text = readFileSync(file, 'utf8');
    return { rel, text, json: JSON.parse(text) as Json };
  };
  // A file is rewritten only when an id in it changes: one a person saved with other line endings
  // or escapes is not "changed" by that. When it is rewritten, it is as JSON.stringify writes it.
  const finish = (f: { rel: string; text: string; json: Json }, json: Json) => {
    if (JSON.stringify(json) !== JSON.stringify(f.json)) changed.set(f.rel, `${JSON.stringify(json, null, 2)}\n`);
  };

  const overlay = load('rosters-enrichment.json');
  if (overlay && Array.isArray(overlay.json.teams)) {
    const people = overlayPeople(registry);
    const capture = load('rosters.json')?.json;
    const season = String(overlay.json.season);
    // Rows of another season are not this file's (a rollover moves one file before the other): nothing joins.
    const captured = capture && capture.season === overlay.json.season && Array.isArray(capture.teams) ? (capture.teams as Json[]) : [];
    const rowsOf = new Map(captured.map((t) => [String(t.slug), (t.players as CaptureRow[] | undefined) ?? []]));
    const json = {
      ...overlay.json,
      teams: (overlay.json.teams as Json[]).map((t) => {
        const scope = { sport, season, team: String(t.slug) };
        const rows = rowsOf.get(scope.team) ?? [];
        const records = (t.players as OverlayRecord[] | undefined) ?? [];
        const joined = joinOverlay(
          scope,
          rows.map((row) => ({
            athleteId: row.athleteId,
            careerId: row.careerId,
            fullName: row.fullName,
            placeholder: isPlaceholderRow(row) || isPlaceholderName(row.fullName.replace(/^null\s+/, '')),
          })),
          records,
          people,
        );
        return {
          ...t,
          players: records.map((r) => {
            const label = `${overlay.rel}: ${scope.team} / ${r.fullName}`;
            const at = joined.placed.get(r);
            if (at === undefined) {
              const person = typeof r.playerId === 'string' ? people.person(r.playerId) : null;
              if (!person) unplaced.push(label);
              return person && person.id !== r.playerId ? withPlayerId(r, 'athleteId', person.id) : r;
            }
            const row = rows[at.row];
            const id = row.athleteId === null ? null : people.ownerOf(scope, row.athleteId);
            if (!id) {
              unplaced.push(label);
              return r;
            }
            const out = withPlayerId(r, 'athleteId', id);
            return at.via === 'person' && row.athleteId !== null ? { ...out, athleteId: row.athleteId, fullName: row.fullName } : out;
          }),
        };
      }),
    };
    finish(overlay, json);
  }

  return { changed, unplaced };
}

/** A MaxPreps roster row and an overlay record, as far as stamping reads them. */
type CaptureRow = { athleteId: string | null; careerId: string | null; firstName: string | null; lastName: string | null; fullName: string };
type OverlayRecord = Json & { athleteId: string; playerId?: string | null; fullName: string; name?: { value: string } | null };

export function main(argv: readonly string[]): number {
  const args = parseArgs(argv);
  const root = process.cwd();
  // Curation the sources no longer support (a roster refresh dropped a career): a warning, on a refresh's run page
  // an annotation, never a failed build (src/domain/players/roster-drift.ts; `pnpm roster-drift` fails a change that made it).
  // The build may run more than once to settle (src/ingest/player-registry/registry-file.ts buildSettledRegistry): each line is said once.
  const drift = new Set<string>();
  const { registry: file, input } = buildSettledRegistry(root, BUILT_BY.players, {}, { onDrift: (d) => drift.add(describeDrift(d)) });
  for (const line of input.skipped) console.warn(`WARN ${line}`);
  for (const line of drift) console.warn(process.env.GITHUB_ACTIONS === 'true' ? `::warning title=Player registry curation drift::${line}` : `WARN ${line}`);
  const text = stableStringify(file);
  const out = path.join(root, PLAYERS_FILE);
  const before = existsSync(out) ? readFileSync(out, 'utf8') : null;

  const c = file.counts;
  console.log(
    `build-players: ${input.built.map((b) => `${b.sport} ${b.season}${b.sources ? ' (topped up)' : ''}`).join(', ')}\n` +
      `${c.players} players (${c.withCareer} with a MaxPreps career, ${c.nameOnly} known by name) · ${c.stints} stints · ` +
      `${c.observations} observations · ${c.multiSeason} in more than one season · ${c.multiSport} in more than one sport\n` +
      `${c.stintConflicts} conflicts inside a stint · ${c.classOfConflicts} class-year conflicts · ${c.review} for review`,
  );
  if (input.previous) {
    const had = new Set(input.previous.players.flatMap((p) => [p.id, ...p.formerIds]));
    const has = new Set(file.players.flatMap((p) => [p.id, ...p.formerIds]));
    const gone = [...had].filter((id) => !has.has(id));
    const added = file.players.filter((p) => !had.has(p.id)).length;
    console.log(`${added} new player(s) · ${gone.length} id(s) no source lists any more${gone.length ? `: ${gone.slice(0, 12).join(', ')}${gone.length > 12 ? ', …' : ''}` : ''}`);
  }
  if (args.review || args.drafts) {
    const report = buildReviewReport(file, input.identity, { careerUrls: readCareerUrls(root), today: new Date().toISOString().slice(0, 10) });
    if (args.review) console.log(`\n${formatReviewReport(report)}`);
    if (args.drafts) {
      const d = report.drafts;
      writeFileSync(path.resolve(root, args.drafts), `${JSON.stringify(d, null, 2)}\n`, 'utf8');
      console.log(`\nwrote ${d.sameAs.length} sameAs, ${d.notSame.length} notSame and ${d.names.length} names draft(s) to ${args.drafts}`);
    }
  }

  const writes = new Map<string, string>();
  if (text !== before) writes.set(PLAYERS_FILE, text);
  // The person-keyed files follow the registry's ids and official names. Part of the registry, so written with
  // it, --no-stamp or not: an id a merge retired would otherwise name nobody.
  const accountsBefore = readAccountsFile(root);
  const accounts = accountsBefore ? rekeyAccounts(accountsBefore, file) : null;
  if (accounts && accountsBefore && JSON.stringify(accounts) !== JSON.stringify(accountsBefore)) {
    writes.set(PLAYER_ACCOUNTS_FILE, `${JSON.stringify(accounts, null, 2)}\n`);
  }
  // Each sport's club memberships and the commitments, the same way (src/domain/clubs/clubs-schema.ts, commits-schema.ts).
  /** Rekeys one file's list; returns the ids its records name now. */
  const rekeyFile = <R extends PersonRecord & { sources: ReadonlyArray<{ url: string }> }>(
    rel: string,
    list: string,
    same: (r: R) => string,
    check?: (records: R[]) => R[] | void,
    merge?: (had: R, rec: R) => R,
  ): string[] => {
    const at = path.join(root, rel);
    if (!existsSync(at)) return [];
    const raw = readFileSync(at, 'utf8');
    const json = JSON.parse(raw) as Json;
    const rekeyed = rekeyRecords(json[list] as R[], file, rel, same, merge);
    const records = check?.(rekeyed) ?? rekeyed;
    const next = { ...json, [list]: records };
    // A clubs file's roster rows ruled out for a player (`notSame`) follow her id and name the same way.
    if (Array.isArray(json.notSame)) next.notSame = rekeyPeople(json.notSame as PersonRecord[], file, rel);
    if (JSON.stringify(next) !== JSON.stringify(json)) writes.set(rel, `${JSON.stringify(next, null, 2)}\n`);
    return records.map((r) => r.playerId);
  };
  const clubPeople = new Map(
    SPORT_IDS.map((sport) => [sport, rekeyFile<PersonRecord & { club: string; sources: { url: string }[] }>(`${sportDataDir(sport)}/clubs.json`, 'memberships', (r) => r.club)] as const),
  );
  // What is known of a club person beyond her rows (src/ingest/player-registry/club-people-schema.ts): one record a person. A record
  // the build cannot keep there (her person a school player's now; two of one person's that disagree) is set aside in
  // the file's `toMove` for a person, and said here: never dropped, and never a failed build, which would hold back a
  // refresh's rosters (scripts/refresh/refresh-player-registry.sh).
  {
    const at = path.join(root, CLUB_PEOPLE_FILE);
    if (existsSync(at)) {
      const json = JSON.parse(readFileSync(at, 'utf8')) as Json;
      const settled = settleClubPersonRecords((json.players ?? []) as ClubPlayerRecord[], (json.toMove ?? []) as ClubPlayerRecord[], file);
      for (const line of settled.moved) console.warn(process.env.GITHUB_ACTIONS === 'true' ? `::warning title=Club people record set aside::${line}` : `WARN ${line}`);
      const next: Json = { ...json, players: settled.players, toMove: settled.toMove };
      if (settled.toMove.length === 0) delete next.toMove;
      if (JSON.stringify(next) !== JSON.stringify(json)) writes.set(CLUB_PEOPLE_FILE, `${JSON.stringify(next, null, 2)}\n`);
    }
  }
  // Keyed by what the commitment is, so two records that became one person's are only folded together when they agree;
  // two that do not reach the check below as two, and the build refuses them.
  const committed = rekeyFile<PersonRecord & { college: string; sport: string; sources: { url: string }[] }>(COMMITMENTS_FILE, 'commitments', (r) => `${r.college} ${r.sport}`, (records) => {
    // A person has one commitment: two records that became one person's must already agree on it.
    const seen = new Map<string, string>();
    for (const r of records) {
      const what = `${r.college} ${r.sport}`;
      if (seen.has(r.playerId) && seen.get(r.playerId) !== what) throw new Error(`${COMMITMENTS_FILE}: ${r.name} (${r.playerId}) would have two commitments`);
      seen.set(r.playerId, what);
    }
  });
  // Each sport's rosters as the site shows them (src/domain/players/team-rosters-schema.ts): who is on each squad, by
  // the registry's people, from the list of record and what the other sources add. Built before the indexes, which
  // read every sport's rows for the MaxPreps careers a person has in each (careerOfAnotherSport).
  const builtRosters = new Map<SportId, TeamRostersFile>();
  for (const sport of SPORT_IDS) {
    const from = readTeamRostersInput(root, sport, file, BUILT_BY.players);
    if (!from) continue;
    const rel = teamRostersFile(sport);
    const rosters = buildTeamRosters(from, { onWarning: (line) => console.warn(`WARN ${line}`) });
    builtRosters.set(sport, rosters);
    const body = formatTeamRosters(rosters);
    const had = existsSync(path.join(root, rel)) ? readFileSync(path.join(root, rel), 'utf8') : null;
    if (body !== had) writes.set(rel, body);
  }
  // Each sport's row → person index (src/domain/players/player-index-schema.ts): what the pages find a person's
  // accounts, club ties and commitment through.
  for (const sport of SPORT_IDS) {
    const rel = playerIndexFile(sport);
    // Only the people something is filed under: what a page can show of anyone else is nothing.
    const filed = new Set([...(accounts?.players ?? []).map((p) => p.playerId), ...(clubPeople.get(sport) ?? []), ...committed]);
    const body = formatPlayerIndex(buildPlayerIndex(file, sport, BUILT_BY.players, accounts, filed, careerOfAnotherSport(builtRosters, sport)));
    const had = existsSync(path.join(root, rel)) ? readFileSync(path.join(root, rel), 'utf8') : null;
    if (body !== had) writes.set(rel, body);
  }
  // The volleyball club people's index (src/store/clubs/club-player-index.ts): what a club team's page shows of each.
  {
    const raw = writes.get(CLUB_PEOPLE_FILE) ?? (existsSync(path.join(root, CLUB_PEOPLE_FILE)) ? readFileSync(path.join(root, CLUB_PEOPLE_FILE), 'utf8') : null);
    const people = raw === null ? null : ClubPeopleFileSchema.parse(JSON.parse(raw));
    if (people !== null || file.players.some((p) => p.stints.some((s) => s.level === 'club'))) {
      const body = formatClubPlayerIndex(buildClubPlayerIndex(file, 'volleyball', BUILT_BY.players, accounts, people));
      const had = existsSync(path.join(root, CLUB_PLAYER_INDEX_PATH)) ? readFileSync(path.join(root, CLUB_PLAYER_INDEX_PATH), 'utf8') : null;
      if (body !== had) writes.set(CLUB_PLAYER_INDEX_PATH, body);
    }
  }
  if (args.stamp) {
    for (const sport of SPORT_IDS) {
      const { changed, unplaced } = stampCuratedFiles(root, sport, file);
      for (const [rel, body] of changed) writes.set(rel, body);
      for (const u of unplaced) console.warn(`WARN no player for ${u}`);
    }
  }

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
  for (const [rel, body] of writes) {
    writeFileSync(path.join(root, rel), body, 'utf8');
    console.log(`wrote ${rel}`);
  }
  return 0;
}

runCliIfMain(import.meta.url, main);
