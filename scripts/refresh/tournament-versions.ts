/**
 * The version stamps the watch compares (watch-tournaments.ts): the one each committed event file was read at, and
 * TourneyMachine's now.
 */

export interface PlayedTournament {
  /** TourneyMachine's id. */
  id: string;
  /** The file's `sourceVersion`. */
  version: string;
  startDate: string;
  endDate: string;
}

interface EventFile {
  sourceVersion: string;
  tournament: { id: string; startDate: string; endDate: string };
}

/** Each tournament of a committed event file: the one of its own, or one a site of the qualifiers'. */
export function committedTournaments(text: string): PlayedTournament[] {
  const json = JSON.parse(text) as EventFile | { sites: Record<string, EventFile> };
  return ('sites' in json ? Object.values(json.sites) : [json]).map(({ sourceVersion, tournament: { id, startDate, endDate } }) => ({ id, version: sourceVersion, startDate, endDate }));
}

const day = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(ms);

/** Whether a tournament plays today or played yesterday, Eastern: when the watch looks at it, and `--playing` reads it. */
export const isOn = ({ startDate, endDate }: Pick<PlayedTournament, 'startDate' | 'endDate'>, now: number): boolean =>
  startDate <= day(now) && endDate >= day(now - 24 * 60 * 60_000);

export const lastUpdatedUrl = (id: string): string =>
  `https://tourneymachine.com/Public/Service/JSON/TournamentResultsLastUpdated.aspx?IDTournament=${encodeURIComponent(id)}`;

/**
 * What a run started for some new versions is called, in its title: the versions themselves, so a later look knows the
 * run. TourneyMachine's are like 'v6_12/27/2026 9:27:40 PM', with a narrow no-break space; anything stranger is left out.
 */
export const changeTitle = (versions: readonly string[]): string =>
  versions
    .map((v) => v.replace(/\s+/g, ' ').replace(/[^\w./: -]/g, '').slice(0, 40))
    .sort()
    .join(', ');
