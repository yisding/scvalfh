/** The two lists a squad's line can be read from, and how a line says which of them, or which page, a value came from. */

import type { ObservationSource } from '../../../domain/names/observation-sources';
import type { Cite, RosterListSource, SquadLevel } from '../../../domain/players/team-rosters-schema';
import type { Observation } from '../registry-schema';
import type { CaptureRow } from './inputs';

export interface ListInfo {
  source: RosterListSource;
  url: string | null;
  /** A list this site put together (../school-lists.ts `assembled`): its rows are `assembled-roster`'s. */
  assembled?: boolean;
}

/** What the lines of one squad are read from. */
export interface LineSources {
  level: SquadLevel;
  /** The list of record. */
  record: ListInfo;
  /** The level's other list, where it names anyone. */
  other: ListInfo | null;
  /** The team's MaxPreps row under an athlete id, on any level's page. */
  pageRow: (athleteId: string) => CaptureRow | undefined;
}

export const PAGE_SRC: Record<RosterListSource, Record<SquadLevel, ObservationSource>> = {
  maxpreps: { varsity: 'maxpreps-roster', jv: 'maxpreps-jv-roster', freshman: 'maxpreps-freshman-roster' },
  school: { varsity: 'school-roster', jv: 'school-jv-roster', freshman: 'school-freshman-roster' },
};

/** The source a list's rows are read as. */
export function srcOf(info: ListInfo, level: SquadLevel): ObservationSource {
  return info.assembled === true ? 'assembled-roster' : PAGE_SRC[info.source][level];
}

export function citeOf(o: Observation): Cite {
  return { src: o.src, ...(o.kind ? { kind: o.kind } : {}), ...(o.url ? { url: o.url } : {}), ...(o.derived ? { derived: true as const } : {}) };
}

/** An observation's citation, with the other list's address where it is that list's. */
export function citeWithList(o: Observation, { level, other }: LineSources): Cite {
  return { ...citeOf(o), ...(other?.url && o.src === srcOf(other, level) ? { url: other.url } : {}) };
}
