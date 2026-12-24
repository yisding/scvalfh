/**
 * The committed data/players.json against the files it was built from, and the files `pnpm build-players` writes
 * from it (each sport's player index and published rosters, the files filed by person).
 *
 * A data refresh runs this file on the registry it just rebuilt (scripts/refresh/refresh-player-registry.sh), so it holds
 * only what a rebuild must keep whatever the rosters posted: ids, a rebuild that changes nothing, generated files
 * in step. The resolver's rules on made-up rows are tests/ingest/player-registry/build; the overlays' stamped player ids,
 * which a refresh cannot rewrite, are tests/ingest/player-registry/overlay-stamps.test.ts; the import scan is tests/architecture/registry-internal.test.ts.
 *
 * The checks tolerate a registry that LAGS its sources (a weekly roster refresh can add a row before anyone runs
 * `pnpm build-players`): they hold what the file says to be true and stable, not complete.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO as ROOT } from '../../support/helpers';
import { buildRegistry } from '../../../src/ingest/player-registry/build/build-registry';
import type { BuildInput } from '../../../src/ingest/player-registry/build/sightings';
import {
  COMMITMENTS_FILE,
  PLAYER_ACCOUNTS_FILE,
  playerIndexFile,
  readAccountsFile,
  readBuildInput,
  readClubPeople,
  readPlayerIdentity,
  readPlayersFile,
  readTeamRostersInput,
  sportDataDir,
  teamRostersFile,
  withClubPeople,
} from '../../../src/ingest/player-registry/registry-file';
import { buildTeamRosters } from '../../../src/ingest/player-registry/team-rosters/build-team-rosters';
import { TeamRostersFileSchema, formatTeamRosters } from '../../../src/domain/players/team-rosters-schema';
import {
  buildPlayerIndex,
  careerOfAnotherSport,
  formatPlayerIndex,
} from '../../../src/ingest/player-registry/player-index-build';
import { identifierKey, type PlayersFile } from '../../../src/ingest/player-registry/registry-schema';
import { CLUB_PEOPLE_FILE, ClubPeopleFileSchema } from '../../../src/ingest/player-registry/club-people-schema';
import {
  buildClubPlayerIndex,
  formatClubPlayerIndex,
} from '../../../src/ingest/player-registry/club-player-index-build';
import { CLUB_PLAYER_INDEX_PATH } from '../../../src/domain/clubs/club-player-index';
import { SPORT_IDS } from '../../../src/catalog/sports/current';
import { SPORT_LISTS_PLAYERS } from '../../../src/catalog/sports/features';
import type { RosterDrift } from '../../../src/domain/players/roster-drift';
import { BUILT_BY } from '../../../src/ingest/pipeline/built-by';

const committed = readPlayersFile(ROOT);
if (committed === null) throw new Error('data/players.json is missing: run pnpm build-players');

describe('data/players.json', () => {
  const file: PlayersFile = committed;

  it('holds players from every sport, and follows some across seasons', () => {
    const sports = new Set(file.players.flatMap((p) => p.stints.map((s) => s.sport)));
    // Every build that lists players; the VAL's middle school build lists none (SPORT_LISTS_PLAYERS).
    expect([...sports].sort()).toEqual(SPORT_IDS.filter((s) => SPORT_LISTS_PLAYERS[s]).sort());
    expect(file.counts.players).toBeGreaterThan(2500);
    expect(file.counts.nameOnly).toBeGreaterThan(0);
    expect(file.counts.multiSeason).toBeGreaterThan(0);
  });

  // One rebuild from the committed files, shared by the three checks that need it: a build takes most of a
  // minute on a slow machine, and each check building its own ran past the default timeout.
  const REBUILD_TIMEOUT = 300_000;
  let shared: { input: BuildInput; rebuilt: PlayersFile; drift: RosterDrift[] } | null = null;
  // Settled as pnpm build-players settles it: the school registry, then the volleyball club people beside it.
  const settle = (input: BuildInput, school: PlayersFile) => withClubPeople(school, readClubPeople(ROOT, input.previous, school));
  const rebuild = () => {
    if (!shared) {
      const input = readBuildInput(ROOT, file.builtBy);
      const drift: RosterDrift[] = [];
      shared = { input, rebuilt: settle(input, buildRegistry(input, { onDrift: (d) => drift.push(d) })), drift };
    }
    return shared;
  };

  it('a rebuild from the committed files keeps every id', () => {
    const { rebuilt } = rebuild();
    const where = new Map(rebuilt.players.flatMap((p) => [p.id, ...p.formerIds].map((id) => [id, p] as const)));
    const keyOwner = new Map(rebuilt.players.flatMap((p) => p.identifiers.map((i) => [identifierKey(i), p.id] as const)));
    for (const p of file.players) {
      const now = where.get(p.id);
      // A player whose every row has left the sources may be gone; one still listed keeps her id.
      const stillListed = p.identifiers.some((i) => keyOwner.has(identifierKey(i)));
      if (!stillListed) continue;
      expect(now, `${p.id} (${p.name}) lost its id`).toBeDefined();
    }
  }, REBUILD_TIMEOUT);

  it('a rebuild of what has not changed changes nothing', () => {
    const { input, rebuilt: once } = rebuild();
    const again = { ...input, previous: once };
    expect(settle(again, buildRegistry(again))).toEqual(once);
  }, REBUILD_TIMEOUT);

  it('every review item names players the file holds', () => {
    const ids = new Set(file.players.map((p) => p.id));
    for (const r of file.review) for (const id of r.players) expect(ids.has(id)).toBe(true);
  });

  // A curated career the sources no longer list is curation drift, not a failure here: this suite runs in the
  // refreshes, and a roster refresh that drops a career must not hold back its rosters. CI's roster-drift step
  // (scripts/checks/roster-drift.ts --base) fails a pull request whose own entries drift; this holds the build to report
  // every one of them.
  it('reports as curation drift every career the curation file names that the registry\'s sources do not', () => {
    const identity = readPlayerIdentity(ROOT);
    const careers = new Set(file.players.flatMap((p) => p.identifiers.flatMap((i) => (i.kind === 'maxpreps-career' ? [i.careerId] : []))));
    const reported = rebuild().drift.map((d) => d.what);
    const missing = [
      ...identity.rowSplits.filter((e) => !careers.has(e.careerId)).map((e) => e.careerId),
      ...identity.sameAs.flatMap((e) => (e.careerId && !careers.has(e.careerId) ? [e.careerId] : [])),
      ...identity.distinct.flatMap((e) => e.careerIds.filter((id) => !careers.has(id))),
    ];
    for (const id of missing) expect(reported.some((w) => w.includes(`career ${id},`)), `career ${id}`).toBe(true);
  }, REBUILD_TIMEOUT);

  describe('the files filed by person name the registry\'s players', () => {
    type Rec = Record<string, unknown>;
    const read = (rel: string): Rec | null => (existsSync(path.join(ROOT, rel)) ? (JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8')) as Rec) : null);
    const byId = new Map(file.players.map((p) => [p.id, p]));
    const accounts = readAccountsFile(ROOT);
    // Every sport's committed rosters, as the index reads them (careerOfAnotherSport); the test below holds each current.
    const committedRosters = new Map(
      SPORT_IDS.flatMap((sport) => {
        const rel = teamRostersFile(sport);
        return existsSync(path.join(ROOT, rel)) ? [[sport, TeamRostersFileSchema.parse(JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8')))] as const] : [];
      }),
    );
    const persons: Array<{ where: string; playerId: string; name: string }> = [
      ...(accounts?.players ?? []).map((p) => ({ where: `${PLAYER_ACCOUNTS_FILE} ${p.name}`, playerId: p.playerId, name: p.name })),
      ...SPORT_IDS.flatMap((sport) =>
        (((read(`${sportDataDir(sport)}/clubs.json`)?.memberships ?? []) as Array<{ playerId: string; name: string; club: string }>).map((m) => ({
          where: `${sportDataDir(sport)}/clubs.json ${m.name} (${m.club})`,
          playerId: m.playerId,
          name: m.name,
        }))),
      ),
      ...(((read(COMMITMENTS_FILE)?.commitments ?? []) as Array<{ playerId: string; name: string }>).map((c) => ({ where: `${COMMITMENTS_FILE} ${c.name}`, playerId: c.playerId, name: c.name }))),
      ...(((read(CLUB_PEOPLE_FILE)?.players ?? []) as Array<{ playerId: string; name: string }>).map((c) => ({ where: `${CLUB_PEOPLE_FILE} ${c.name}`, playerId: c.playerId, name: c.name }))),
      // Records set aside for a person to move (src/ingest/player-registry/club-people-schema.ts `toMove`) follow their people too.
      ...(((read(CLUB_PEOPLE_FILE)?.toMove ?? []) as Array<{ playerId: string; name: string }>).map((c) => ({ where: `${CLUB_PEOPLE_FILE} toMove ${c.name}`, playerId: c.playerId, name: c.name }))),
    ];

    it('every record names a player by her current id and her official name (pnpm build-players keeps them so)', () => {
      expect(persons.length).toBeGreaterThan(0);
      for (const r of persons) {
        const p = byId.get(r.playerId);
        expect(p, `${r.where}: ${r.playerId} is no current id: run pnpm build-players`).toBeDefined();
        expect(r.name, r.where).toBe(p?.name);
      }
    });

    // A MaxPreps career page that is no career of its person any more is roster drift, not a failure here: the row
    // leaves the link out and `pnpm roster-drift` reports it (src/domain/players/row-profiles.ts pagesForRow,
    // tests/domain/players/row-profiles.test.ts). Held as a failure, one player leaving a MaxPreps roster kept every basketball
    // roster of the 2026-12-03 refresh from being committed (issue #275).

    it('the volleyball club people\'s index is what pnpm build-players writes, and every club-people record is a club person\'s', () => {
      const raw = read(CLUB_PEOPLE_FILE);
      const people = raw === null ? null : ClubPeopleFileSchema.parse(raw);
      for (const r of people?.players ?? []) {
        const p = byId.get(r.playerId);
        // A club person: her stints are all a club's (src/ingest/player-registry/club-people.ts); a school's player's club tie is clubs.json's.
        expect(p?.stints.every((st) => st.level === 'club'), `${CLUB_PEOPLE_FILE} ${r.name}`).toBe(true);
      }
      expect(readFileSync(path.join(ROOT, CLUB_PLAYER_INDEX_PATH), 'utf8'), `${CLUB_PLAYER_INDEX_PATH} is stale: run pnpm build-players`).toBe(
        formatClubPlayerIndex(buildClubPlayerIndex(file, 'volleyball', BUILT_BY.players, accounts, people)),
      );
    });

    for (const sport of SPORT_IDS) {
      it(`${sport}: the player index is what pnpm build-players writes from the committed registry`, () => {
        const rel = playerIndexFile(sport);
        const members = ((read(`${sportDataDir(sport)}/clubs.json`)?.memberships ?? []) as Array<{ playerId: string }>).map((m) => m.playerId);
        const committed = ((read(COMMITMENTS_FILE)?.commitments ?? []) as Array<{ playerId: string }>).map((c) => c.playerId);
        const filed = new Set([...(accounts?.players ?? []).map((p) => p.playerId), ...members, ...committed]);
        expect(readFileSync(path.join(ROOT, rel), 'utf8'), `${rel} is stale: run pnpm build-players`).toBe(
          formatPlayerIndex(buildPlayerIndex(file, sport, BUILT_BY.players, accounts, filed, careerOfAnotherSport(committedRosters, sport))),
        );
      });

      it(`${sport}: the rosters the pages read are what pnpm build-players writes from the committed registry and lists`, () => {
        const rel = teamRostersFile(sport);
        const from = readTeamRostersInput(ROOT, sport, file, BUILT_BY.players);
        expect(from === null, rel).toBe(!existsSync(path.join(ROOT, rel)));
        if (!from) return;
        const text = readFileSync(path.join(ROOT, rel), 'utf8');
        expect(text, `${rel} is stale: run pnpm build-players`).toBe(formatTeamRosters(buildTeamRosters(from)));
        const published = TeamRostersFileSchema.parse(JSON.parse(text));
        expect(published.sport).toBe(sport);
        for (const t of published.teams) {
          for (const level of ['varsity', 'jv'] as const) {
            const squad = t[level];
            const keys = squad.players.map((p) => p.key);
            expect(new Set(keys).size, `${t.slug} ${level}: a key twice`).toBe(keys.length);
            // No list of record, no players; and the list of record is the first of the squad's lists.
            if (squad.record === null) expect(squad.players, `${t.slug} ${level}`).toEqual([]);
            else expect(squad.lists[0]?.source, `${t.slug} ${level}`).toBe(squad.record);
            // A row is a registry person under her current id and official name, or nobody's (`row:…`).
            for (const p of squad.players) {
              if (p.playerId === null) expect(p.key, `${t.slug} ${level} / ${p.name}`).toMatch(/^row:/);
              else expect([p.key, byId.get(p.playerId)?.id], `${t.slug} ${level} / ${p.name}`).toEqual([p.playerId, p.playerId]);
            }
          }
          // Nobody is on both of a team's squads: a varsity player a JV list also names is left off the JV squad.
          const varsity = new Set(t.varsity.players.flatMap((p) => (p.playerId === null ? [] : [p.playerId])));
          expect(t.jv.players.filter((p) => p.playerId !== null && varsity.has(p.playerId)).map((p) => p.name), t.slug).toEqual([]);
        }
      });
    }
  });
});
