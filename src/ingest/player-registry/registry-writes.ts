/**
 * Everything `pnpm build-players` would write for a registry just built: each file whose bytes would change, by its path,
 * with its new text. Nothing is written here, so a check, a dry run and a real run are the same plan read three ways.
 *
 * The order is a rule. The files filed by person are keyed to the registry first (an id it retired would otherwise name
 * nobody), because the derived files are built from them: each sport's rosters, then the indexes, which read every
 * sport's rosters. The stamps on the roster overlays come last.
 *
 * tests/ingest/player-registry/registry-writes.test.ts holds the plan to the committed files.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { SPORT_IDS, type SportId } from '../../catalog/sports/current';
import { stableStringify } from '../../core/stable-json';
import { CLUB_PLAYER_INDEX_PATH } from '../../domain/clubs/club-player-index';
import { formatTeamRosters, type TeamRostersFile } from '../../domain/players/team-rosters-schema';
import { CLUB_PEOPLE_FILE, ClubPeopleFileSchema, type ClubPlayerRecord } from './club-people-schema';
import { buildClubPlayerIndex, formatClubPlayerIndex } from './club-player-index-build';
import { buildPlayerIndex, careerOfAnotherSport, formatPlayerIndex } from './player-index-build';
import {
  COMMITMENTS_FILE,
  PLAYERS_FILE,
  PLAYER_ACCOUNTS_FILE,
  playerIndexFile,
  readAccountsFile,
  readTeamRostersInput,
  sportDataDir,
  teamRostersFile,
} from './registry-file';
import { rekeyPeople, rekeyRecords, type PersonRecord } from './registry-rekey';
import type { PlayersFile } from './registry-schema';
import { stampCuratedFiles } from './registry-stamp';
import { rekeyAccounts } from './rekey-accounts';
import { settleClubPersonRecords } from './rekey-club-people';
import { buildTeamRosters } from './team-rosters/build-team-rosters';

export interface RegistryWritesOptions {
  /** What the derived files say built them (`builtBy`). */
  builtBy: string;
  /** Write each record's `playerId` into the hand-kept roster overlays. */
  stamp: boolean;
  /** Said as each is found, so a build that stops part way has said what it saw. */
  onWarning: (line: string) => void;
  /** A club person's record set aside for a person to move (rekey-club-people.ts). */
  onSetAside: (line: string) => void;
}

/** A record filed by person that cites its pages: a club membership, a commitment. */
type SourcedRecord = PersonRecord & { sources: ReadonlyArray<{ url: string }> };

export function planRegistryWrites(root: string, registry: PlayersFile, options: RegistryWritesOptions): Map<string, string> {
  const writes = new Map<string, string>();
  const plan = (rel: string, text: string) => {
    if (text !== readIfThere(root, rel)) writes.set(rel, text);
  };
  /** A hand-kept file changes only when what it says does: its line endings or escapes are its editor's. */
  const planJson = (rel: string, before: unknown, after: unknown) => {
    if (JSON.stringify(after) !== JSON.stringify(before)) writes.set(rel, `${JSON.stringify(after, null, 2)}\n`);
  };

  plan(PLAYERS_FILE, stableStringify(registry));

  // The files filed by person, keyed to the registry's ids and official names.
  const accountsBefore = readAccountsFile(root);
  const accounts = accountsBefore ? rekeyAccounts(accountsBefore, registry) : null;
  if (accounts) planJson(PLAYER_ACCOUNTS_FILE, accountsBefore, accounts);

  /** Keys one file's `list` to the registry; returns the people its records are filed under. */
  const planRekeyed = <R extends SourcedRecord>(rel: string, list: string, same: (r: R) => string, check: (records: readonly R[]) => void = () => {}): string[] => {
    const text = readIfThere(root, rel);
    if (text === null) return [];
    const before = JSON.parse(text) as Record<string, unknown>;
    const records = rekeyRecords(before[list] as R[], registry, rel, same);
    check(records);
    const after: Record<string, unknown> = { ...before, [list]: records };
    // A clubs file's roster rows ruled out for a player (`notSame`) follow her id and name the same way.
    if (Array.isArray(before.notSame)) after.notSame = rekeyPeople(before.notSame as PersonRecord[], registry, rel);
    planJson(rel, before, after);
    return records.map((r) => r.playerId);
  };
  const clubMembers = new Map(
    SPORT_IDS.map((sport) => [sport, planRekeyed<SourcedRecord & { club: string }>(`${sportDataDir(sport)}/clubs.json`, 'memberships', (r) => r.club)] as const),
  );

  const clubPeopleText = readIfThere(root, CLUB_PEOPLE_FILE);
  if (clubPeopleText !== null) {
    const before = JSON.parse(clubPeopleText) as { players?: ClubPlayerRecord[]; toMove?: ClubPlayerRecord[] };
    const { moved, ...settled } = settleClubPersonRecords(before.players ?? [], before.toMove ?? [], registry);
    for (const line of moved) options.onSetAside(line);
    const after: typeof before = { ...before, ...settled };
    if (settled.toMove.length === 0) delete after.toMove;
    planJson(CLUB_PEOPLE_FILE, before, after);
  }

  // Keyed by what the commitment is, so two records that became one person's are one only when they agree.
  const committed = planRekeyed<SourcedRecord & Commitment>(COMMITMENTS_FILE, 'commitments', commitmentOf, refuseTwoCommitments);

  // Each sport's rosters as the site shows them.
  const rosters = new Map<SportId, TeamRostersFile>();
  for (const sport of SPORT_IDS) {
    const input = readTeamRostersInput(root, sport, registry, options.builtBy);
    if (!input) continue;
    const file = buildTeamRosters(input, { onWarning: options.onWarning });
    rosters.set(sport, file);
    plan(teamRostersFile(sport), formatTeamRosters(file));
  }

  // Each sport's row → person index. Only the people something is filed under: a page shows nothing of anyone else.
  for (const sport of SPORT_IDS) {
    const filed = new Set([...(accounts?.players ?? []).map((p) => p.playerId), ...(clubMembers.get(sport) ?? []), ...committed]);
    const index = buildPlayerIndex(registry, sport, options.builtBy, accounts, filed, careerOfAnotherSport(rosters, sport));
    plan(playerIndexFile(sport), formatPlayerIndex(index));
  }

  // What a club team's page shows of each player on it: written while there is a club person, or a file of them.
  const clubPeopleNow = writes.get(CLUB_PEOPLE_FILE) ?? clubPeopleText;
  const clubPeople = clubPeopleNow === null ? null : ClubPeopleFileSchema.parse(JSON.parse(clubPeopleNow));
  if (clubPeople !== null || registry.players.some((p) => p.stints.some((s) => s.level === 'club'))) {
    plan(CLUB_PLAYER_INDEX_PATH, formatClubPlayerIndex(buildClubPlayerIndex(registry, 'volleyball', options.builtBy, accounts, clubPeople)));
  }

  if (options.stamp) {
    for (const sport of SPORT_IDS) {
      const { changed, unplaced } = stampCuratedFiles(root, sport, registry);
      for (const [rel, text] of changed) writes.set(rel, text);
      for (const record of unplaced) options.onWarning(`no player for ${record}`);
    }
  }
  return writes;
}

function readIfThere(root: string, rel: string): string | null {
  const file = path.join(root, rel);
  return existsSync(file) ? readFileSync(file, 'utf8') : null;
}

interface Commitment {
  college: string;
  sport: string;
}
const commitmentOf = (r: Commitment): string => `${r.college} ${r.sport}`;

/** A person has one commitment: two records that became one person's must already agree on it. */
function refuseTwoCommitments(records: ReadonlyArray<PersonRecord & Commitment>): void {
  const seen = new Map<string, string>();
  for (const r of records) {
    const what = commitmentOf(r);
    if (seen.has(r.playerId) && seen.get(r.playerId) !== what) throw new Error(`${COMMITMENTS_FILE}: ${r.name} (${r.playerId}) would have two commitments`);
    seen.set(r.playerId, what);
  }
}
