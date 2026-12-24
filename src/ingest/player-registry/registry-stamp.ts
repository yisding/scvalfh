/**
 * The registry's ids written into the hand-kept roster overlays (data/<sport>/rosters-enrichment.json), whose records name
 * a roster row by team and MaxPreps' per-season athlete id. A new season makes that key meaningless; the `playerId`
 * beside it lets a record follow its person. The site never reads it.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { SportId } from '../../catalog/sports/current';
import { isPlaceholderName, isPlaceholderRow } from '../../domain/names/placeholder-name';
import { joinOverlay, overlayPeople } from './overlay-join';
import { sportDataDir } from './registry-file';
import type { PlayersFile } from './registry-schema';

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
