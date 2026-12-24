/**
 * The overlay's records no MaxPreps row answers to, by the record's own row keys or by its person (../overlay-join.ts):
 * nothing of them is read, here or by the registry (../registry-sources.ts). And the statements of a record that is read
 * which no squad shows. Both are said (`unplaced`), never silently dropped.
 */

import type { SportId } from '../../../catalog/sports/current';
import type { TeamRostersFile } from '../../../domain/players/team-rosters-schema';
import { joinOverlay, overlayPeople } from '../overlay-join';
import type { PlayersFile } from '../registry-schema';
import type { CaptureRow, RosterCapture, RosterOverlay } from './inputs';
import { isStandIn } from './list-rows';

type OverlayTeam = RosterOverlay['teams'][number];
type OverlayRecord = OverlayTeam['players'][number];

export function unplacedRecords(sport: SportId, rosters: RosterCapture, overlay: RosterOverlay | null, registry: PlayersFile | null): TeamRostersFile['unplaced'] {
  const rowsOf = new Map(rosters.teams.map((t) => [t.slug, t.players]));
  const people = overlayPeople(registry);
  return (overlay?.teams ?? []).flatMap((team) => {
    const rows = rowsOf.get(team.slug) ?? [];
    const joined = joinOverlay(
      { sport, season: rosters.season, team: team.slug },
      rows.map((row) => ({ athleteId: row.athleteId, careerId: row.careerId, fullName: row.fullName, placeholder: isStandIn(row) })),
      team.players,
      people,
    );
    const why = new Map(joined.unplaced.map((u) => [u.record, u.what]));
    return team.players.flatMap((record): TeamRostersFile['unplaced'] => {
      const about = { teamSlug: team.slug, name: record.fullName, key: record.athleteId };
      const at = joined.placed.get(record);
      if (at === undefined) return [{ ...about, what: why.get(record) as string }];
      return statementsNotShown(record, rows[at.row]).map((what) => ({ ...about, what, field: true }));
    });
  });
}

function statementsNotShown(record: OverlayRecord, row: CaptureRow): string[] {
  const conflicts = record.conflicts ?? [];
  return [
    // A name is for MaxPreps' "Player #11" stand-in only: a row MaxPreps names keeps its name.
    ...(record.name != null && !isStandIn(row) ? ['name would overwrite a MaxPreps name'] : []),
    ...(row.grade === null && conflicts.some((c) => c.rosterBehind === true) ? ["rosterBehind says MaxPreps shows last season's grade, but MaxPreps shows no grade"] : []),
    // A page preferred over a value MaxPreps no longer shows is an ordinary disagreement again: a person re-reads it. Not
    // when MaxPreps now shows the page's own value: that is settled, like any disagreement the list catches up on.
    ...conflicts.flatMap((c) => {
      const listShows = c.preferred === true ? shownBy(row, c.field) : undefined;
      if (listShows === undefined || listShows === (c.kept ?? null) || listShows === c.other) return [];
      return [`preferred was recorded against MaxPreps' ${c.field} ${c.kept ?? 'none'}, and MaxPreps shows ${listShows ?? 'none'}`];
    }),
  ];
}

/** What a MaxPreps row shows for a field of the overlay's; undefined for a field no row has. */
function shownBy(row: CaptureRow, field: string | undefined): string | null | undefined {
  if (field === 'grade') return row.grade === null ? null : String(row.grade);
  if (field === 'jersey') return row.jersey;
  if (field === 'position') return row.positions.length > 0 ? row.positions.join(', ') : null;
  if (field === 'height') return row.height;
  return undefined;
}
