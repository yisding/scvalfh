/**
 * One line of a squad, from the rows of the list of record that are one person (or the one row that is nobody's): her name
 * (line-name.ts), her number, grade, positions and height with what disagrees (line-values.ts), and the MaxPreps rows that
 * are hers. A captain is a captain where any list marks one.
 */

import { shownName } from '../../../domain/names/name-parts';
import { isPlaceholderName } from '../../../domain/names/placeholder-name';
import type { Cite, RosterLine } from '../../../domain/players/team-rosters-schema';
import type { Observation } from '../registry-schema';
import { nameOfLine } from './line-name';
import { srcOf, type LineSources } from './line-sources';
import { valuesOfLine } from './line-values';
import type { Entry } from './list-rows';

export function lineOf(rows: Entry, sources: LineSources): RosterLine {
  const { level, record, other } = sources;
  const [first] = rows;
  const { placed } = first;
  const observations = placed?.stint.observations ?? [];
  // A list put together here cites, for each player, the page that places her; a school's own list, its one page.
  const recordUrl = record.assembled === true ? (first.url ?? record.url) : record.url;
  const recordCite: Cite = { src: srcOf(record, level), ...(record.source === 'school' && recordUrl ? { url: recordUrl } : {}) };

  const { name, firstName, lastName, listedAs, from: nameFrom } = nameOfLine(first, sources, recordCite);
  // Another source's spelling, as a person recorded it (the overlay's sourceName: a statement of a name and nothing else).
  const alsoSpelled = observations.find((o) => o.src === 'enrichment' && o.kind === undefined && o.name !== undefined && o.name !== name)?.name ?? null;
  const { shown, from, positions, conflicts } = valuesOfLine(rows, sources, recordCite, recordUrl);
  const shownAs = placed && name === placed.player.name ? shownName(placed.player.nameParts) : name;
  const playerId = placed?.player.id ?? null;
  return {
    key: playerId ?? `row:${first.rowKey}`,
    playerId,
    name,
    shownName: shownAs !== name ? shownAs : null,
    firstName,
    lastName,
    alsoSpelled,
    listedAs: listedAs ?? onMaxPreps(name, observations, sources),
    jersey: shown.jersey,
    grade: shown.grade === null ? null : Number(shown.grade),
    positions,
    height: shown.height,
    captain: rows.some((r) => r.captain) || observations.some((o) => other !== null && o.src === srcOf(other, level) && o.captain === true),
    ...(first.squadName !== undefined ? { squadName: first.squadName } : {}),
    from: { name: nameFrom, jersey: from.jersey, grade: from.grade, positions: from.positions, height: from.height },
    conflicts,
    maxpreps: maxprepsOf(rows, observations, sources),
  };
}

/**
 * MaxPreps' own spelling of a line read from the school's list, where it is another than the line shows: the name its stat
 * lines are filed under. Its stand-in for a number nobody named is no spelling.
 */
function onMaxPreps(name: string, observations: readonly Observation[], { level, other }: LineSources): string | null {
  if (other?.source !== 'maxpreps') return null;
  const row = observations.find((o) => o.src === srcOf(other, level) && o.name !== undefined && o.rejected !== true);
  return row?.name === undefined || row.name === name || isPlaceholderName(row.name) ? null : row.name;
}

const MAXPREPS_PAGES: ReadonlySet<Observation['src']> = new Set(['maxpreps-roster', 'maxpreps-jv-roster', 'maxpreps-freshman-roster']);

/** The MaxPreps rows that are this line: its own on MaxPreps' page, else every MaxPreps row the registry read into her stint. */
function maxprepsOf(rows: Entry, observations: readonly Observation[], { record, pageRow }: LineSources): RosterLine['maxpreps'] {
  const own = rows.flatMap((r) => r.maxpreps?.athleteId ?? []);
  const viaStint = observations.flatMap((o) => (MAXPREPS_PAGES.has(o.src) && o.athleteId ? [o.athleteId] : []));
  const athleteIds = [...new Set(record.source === 'maxpreps' ? own : viaStint)];
  if (athleteIds.length === 0) return null;
  const pageRows = athleteIds.map(pageRow);
  const link = record.source === 'maxpreps' ? rows[0].maxpreps : (pageRows.find((r) => r !== undefined) ?? null);
  const careerIds = [...new Set([link?.careerId ?? null, ...pageRows.map((r) => r?.careerId ?? null)].filter((c) => c !== null))];
  return { athleteIds, careerIds, careerId: link?.careerId ?? null, careerProfileId: link?.careerProfileId ?? null, careerUrl: link?.careerUrl ?? null };
}
