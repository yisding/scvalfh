/**
 * The roster overlays (data/<sport>/rosters-enrichment.json) carry each record's player id, as `pnpm build-players`
 * stamps it: every record names the person its row is, and stamping again refiles nobody. A record the rosters no
 * longer support is roster drift (`pnpm roster-drift` reports it) and is not held to its id here.
 *
 * Not for a data refresh: a refresh builds with --no-stamp and can fix nothing this reports, so it is apart from
 * tests/ingest/player-registry/players-registry.test.ts, which a refresh runs.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO as ROOT } from '../../support/helpers';
import { readPlayersFile, sportDataDir, teamRostersFile } from '../../../src/ingest/player-registry/registry-file';
import { TeamRostersFileSchema } from '../../../src/domain/players/team-rosters-schema';
import { type PlayersFile } from '../../../src/ingest/player-registry/registry-schema';
import { overlayPeople } from '../../../src/ingest/player-registry/overlay-join';
import { SPORT_IDS, type SportId } from '../../../src/catalog/sports/current';
import { stampCuratedFiles } from '../../../src/ingest/player-registry/registry-stamp';

const committed = readPlayersFile(ROOT);
if (committed === null) throw new Error('data/players.json is missing: run pnpm build-players');
const file: PlayersFile = committed;

describe('the roster overlays carry each row\'s player id', () => {
  const people = overlayPeople(file);
  const byId = new Map(file.players.flatMap((p) => [p.id, ...p.formerIds].map((id) => [id, p] as const)));
  type Rec = Record<string, unknown>;
  const read = (rel: string): Rec | null => (existsSync(path.join(ROOT, rel)) ? (JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8')) as Rec) : null);

  /**
   * The overlay records of `sport` that roster drift leaves out (src/domain/players/roster-drift.ts), as
   * `<team> <athleteId>`: the published rosters' `unplaced` records, which is what src/store/players/rosters.ts reports.
   * After a refresh dropped or respelled their rows the registry cannot place them, and a refresh may not stamp
   * the overlays (--no-stamp): they wait for a person, as `pnpm roster-drift` says, and are not held to their ids
   * here.
   */
  const driftOf = (sport: SportId): Set<string> => {
    const published = read(teamRostersFile(sport));
    const unplaced = published === null ? [] : TeamRostersFileSchema.parse(published).unplaced;
    return new Set(unplaced.filter((u) => u.field !== true).map((u) => `${u.teamSlug} ${u.key}`));
  };

  for (const sport of SPORT_IDS) {
    const dir = sportDataDir(sport);
    const drifted = driftOf(sport);
    it(`${sport}: every overlay record has a playerId, and it is that row's player`, () => {
      const overlay = read(`${dir}/rosters-enrichment.json`);
      for (const t of ((overlay?.teams as Rec[] | undefined) ?? [])) {
        for (const r of ((t.players as Rec[] | undefined) ?? [])) {
          if (drifted.has(`${String(t.slug)} ${String(r.athleteId)}`)) continue;
          const where = `rosters-enrichment.json ${String(t.slug)} / ${String(r.fullName)}`;
          expect(r.playerId, `${where} has no playerId: run pnpm build-players`).toBeTypeOf('string');
          const expected = people.ownerOf({ sport, season: String(overlay?.season), team: String(t.slug) }, String(r.athleteId));
          // A row the registry does not hold (the record followed its person to a row a refresh re-entered, and
          // no build has rewritten its row keys since) is not a failure; a row it holds under another player is.
          if (expected !== null) expect(byId.get(r.playerId as string)?.id, where).toBe(expected);
          else expect(byId.has(r.playerId as string), `${where}: ${String(r.playerId)} is not a player`).toBe(true);
        }
      }
    });

    it(`${sport}: stamping again files no record under another person`, () => {
      const { changed, unplaced } = stampCuratedFiles(ROOT, sport, file);
      const restamped: string[] = [];
      for (const [rel, text] of changed) {
        const before = read(rel)!;
        const after = JSON.parse(text) as Rec;
        ((before.teams as Rec[] | undefined) ?? []).forEach((t, i) => {
          ((t.players as Rec[] | undefined) ?? []).forEach((r, j) => {
            // A record a refresh moved to another row of its person's has its row keys rewritten by the next
            // build a person runs (a refresh stamps nothing): only another PERSON would be a record refiled.
            if (r.playerId === ((after.teams as Rec[])[i].players as Rec[])[j].playerId) return;
            if (!drifted.has(`${String(t.slug)} ${String(r.athleteId)}`)) restamped.push(`${rel} ${String(t.slug)} / ${String(r.fullName)}`);
          });
        });
      }
      expect(restamped).toEqual([]);
      const waiting = new Set<string>();
      for (const t of ((read(`${dir}/rosters-enrichment.json`)?.teams as Rec[] | undefined) ?? [])) {
        for (const r of ((t.players as Rec[] | undefined) ?? [])) {
          if (drifted.has(`${String(t.slug)} ${String(r.athleteId)}`)) waiting.add(`${dir}/rosters-enrichment.json: ${String(t.slug)} / ${String(r.fullName)}`);
        }
      }
      expect(unplaced.filter((label) => !waiting.has(label))).toEqual([]);
    });
  }
});
