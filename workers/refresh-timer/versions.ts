/**
 * The version stamps a tick compares: the one each committed event file was read at, and TourneyMachine's now.
 *
 * The committed file is searched, not parsed: the qualifiers' is over half a megabyte, and a tick has 10 ms of CPU on
 * Cloudflare's free plan, which JSON.parse alone would take. tests/operations/refresh-timer.test.ts holds the search to
 * what a parse of the real files finds.
 */

export interface PlayedTournament {
  /** TourneyMachine's id. */
  id: string;
  /** The file's `sourceVersion`. */
  version: string;
  startDate: string;
  endDate: string;
}

/** Each tournament of a committed event file: the one of its own, or one a site of the qualifiers'. */
export function committedTournaments(text: string): PlayedTournament[] {
  const found: PlayedTournament[] = [];
  const versions = /"sourceVersion": ("(?:[^"\\]|\\.)*")/g;
  for (let m = versions.exec(text); m; m = versions.exec(text)) {
    // The keys are sorted, so a file's own `tournament` is the first after its version.
    const at = text.indexOf('"tournament": {', versions.lastIndex);
    if (at < 0) break;
    const near = text.slice(at, at + 2_000);
    const field = (name: string) => new RegExp(`"${name}": "([^"]*)"`).exec(near)?.[1] ?? '';
    found.push({ id: field('id'), version: JSON.parse(m[1]!) as string, startDate: field('startDate'), endDate: field('endDate') });
  }
  return found;
}

const day = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(ms);

/** Whether a tournament plays today or played yesterday, Eastern: the workflows' own rule (their "Upstream change check"). */
export const isOn = ({ startDate, endDate }: PlayedTournament, now: number): boolean =>
  startDate <= day(now) && endDate >= day(now - 24 * 60 * 60_000);

export const lastUpdatedUrl = (id: string): string =>
  `https://tourneymachine.com/Public/Service/JSON/TournamentResultsLastUpdated.aspx?IDTournament=${encodeURIComponent(id)}`;

/**
 * What a run started for some new versions is called, in its title: the versions themselves, so a later tick knows the
 * run. TourneyMachine's are like 'v6_12/27/2026 9:27:40 PM', with a narrow no-break space; anything stranger is left out.
 */
export const changeTitle = (versions: readonly string[]): string =>
  versions
    .map((v) => v.replace(/\s+/g, ' ').replace(/[^\w./: -]/g, '').slice(0, 40))
    .sort()
    .join(', ');
