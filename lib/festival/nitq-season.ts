/**
 * The 2026-27 National Indoor Tournament Qualifier season (DESIGN §49.8): USA Field Hockey's fourteen regional
 * qualifiers, Dec 12, 2026 to Jan 18, 2027, each its own TourneyMachine tournament, each sending 12 U-16 and 12 U-19
 * girls' teams to the NIT in February. Owner ask, 2026-12-20: "I want the NITQ page to continue to track the
 * qualifiers through each weekend."
 *
 * The hosts are USA Field Hockey's "2026-27 NITQ Host Locations" table on the season page (`NITQ_SEASON.infoUrl`,
 * read 2026-12-20), verbatim in dates, towns and age groups. A site's TourneyMachine tournament is not listed here:
 * scripts/fetch-nitq.ts finds it in TourneyMachine's search (customer "USA Field Hockey", the site's town and first
 * day) once USA Field Hockey posts it, and the committed data file (data/field-hockey/nitq.json) keeps it from then
 * on. So a site needs no code change to appear: its pages follow its schedule.
 *
 * Pure and import-free, like lib/festival/events.ts.
 */

export type NitqAge = 'U16' | 'U19';

export interface NitqSite {
  /** Its pages' segment: /nitq/<slug>. */
  slug: string;
  /** The town as USA Field Hockey's table gives it. */
  city: string;
  /** Two-letter state. */
  state: string;
  /** 'Collegeville, Pa.': the site's AP style. */
  place: string;
  /** The first and last game days, Eastern (YYYY-MM-DD). */
  startDate: string;
  endDate: string;
  /** The age groups it hosts, as the table lists them. */
  ages: readonly NitqAge[];
  /**
   * The venue when a source names it before TourneyMachine does (the Legacy Center's address is the organizer's
   * page's); otherwise the fetch takes the name from TourneyMachine's tournament title ("2026 Ithaca College NITQ").
   */
  venue: { name: string; address?: string; city: string; state: string; zip?: string } | null;
}

export interface NitqSeason {
  /** 'National Indoor Tournament Qualifiers'. */
  title: string;
  /** '2026–27'. */
  season: string;
  /** USA Field Hockey's season page: the host table, registration, the NIT's dates. */
  infoUrl: string;
  /** USA Field Hockey's page of the teams qualified so far, one table per site and age group. */
  qualifiedUrl: string;
  /** Teams of each age group each site sends on. */
  perSite: number;
  /** The NIT's own dates by age group, as the season page gives them. */
  nit: Readonly<Record<NitqAge, string>>;
  sites: readonly NitqSite[];
}

/** AP state abbreviations for the host states. */
const AP_STATE: Readonly<Record<string, string>> = {
  PA: 'Pa.',
  MI: 'Mich.',
  NY: 'N.Y.',
  MD: 'Md.',
  MA: 'Mass.',
  NH: 'N.H.',
  NC: 'N.C.',
  VA: 'Va.',
};

const BOTH: readonly NitqAge[] = ['U16', 'U19'];

export const NITQ_SEASON: NitqSeason = {
  title: 'National Indoor Tournament Qualifiers',
  season: '2026–27',
  infoUrl: 'https://www.usafieldhockey.com/events/2026/december/12/2026-27-nitq',
  qualifiedUrl: 'https://www.usafieldhockey.com/events/2027/february/12/nit/qualified',
  perSite: 12,
  nit: { U16: 'Feb 19–21', U19: 'Feb 26–28' },
  sites: [
    site('collegeville', 'Collegeville', 'PA', '2026-12-12', '2026-12-13', BOTH),
    site('brighton', 'Brighton', 'MI', '2026-12-19', '2026-12-20', BOTH, {
      name: 'Legacy Center',
      address: '9299 Goble Dr',
      city: 'Brighton',
      state: 'MI',
      zip: '48116',
    }),
    site('ithaca', 'Ithaca', 'NY', '2026-12-19', '2026-12-20', BOTH),
    site('downingtown', 'Downingtown', 'PA', '2026-12-27', '2026-12-27', BOTH),
    site('meadowbrook', 'Meadowbrook', 'MD', '2027-01-02', '2027-01-03', BOTH),
    site('fitchburg', 'Fitchburg', 'MA', '2027-01-02', '2027-01-03', BOTH),
    site('state-college', 'State College', 'PA', '2027-01-02', '2027-01-03', BOTH),
    site('hampton', 'Hampton', 'NH', '2027-01-09', '2027-01-10', BOTH),
    site('charlotte', 'Charlotte', 'NC', '2027-01-09', '2027-01-10', BOTH),
    site('millersville', 'Millersville', 'PA', '2027-01-09', '2027-01-10', BOTH),
    site('york', 'York', 'PA', '2027-01-09', '2027-01-10', BOTH),
    site('virginia-beach', 'Virginia Beach', 'VA', '2027-01-09', '2027-01-10', BOTH),
    site('spring-city', 'Spring City', 'PA', '2027-01-16', '2027-01-17', BOTH),
    // The table's last row: Spring City again, Monday Jan 18, U-16 only. Its own qualifier.
    site('spring-city-jan-18', 'Spring City', 'PA', '2027-01-18', '2027-01-18', ['U16']),
  ],
};

function site(
  slug: string,
  city: string,
  state: string,
  startDate: string,
  endDate: string,
  ages: readonly NitqAge[],
  venue: NitqSite['venue'] = null,
): NitqSite {
  return { slug, city, state, place: `${city}, ${AP_STATE[state] ?? state}`, startDate, endDate, ages, venue };
}

/** The site of a slug, or undefined. */
export function nitqSite(slug: string): NitqSite | undefined {
  return NITQ_SEASON.sites.find((s) => s.slug === slug);
}

/** A weekend of the season: the sites whose first day falls in one Saturday-to-Monday span, in table order. */
export interface NitqWeekend {
  /** The first site's first day. */
  startDate: string;
  /** The latest last day among its sites. */
  endDate: string;
  sites: NitqSite[];
}

const DAY_MS = 86_400_000;
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_MS;

/**
 * The season's weekends, in order: a site joins the weekend before it when it starts within two days of that
 * weekend's first day (Jan 16-17 and Jan 18 at Spring City are one weekend; Dec 19-20 and Dec 27 are two).
 */
export function nitqWeekends(sites: readonly NitqSite[] = NITQ_SEASON.sites): NitqWeekend[] {
  const out: NitqWeekend[] = [];
  for (const s of [...sites].sort((a, b) => a.startDate.localeCompare(b.startDate))) {
    const last = out.at(-1);
    if (last && dayNumber(s.startDate) - dayNumber(last.startDate) <= 2) {
      last.sites.push(s);
      if (s.endDate > last.endDate) last.endDate = s.endDate;
    } else {
      out.push({ startDate: s.startDate, endDate: s.endDate, sites: [s] });
    }
  }
  return out;
}

/** How many places an age group has across the season: 12 for each site that hosts it. */
export function nitqPlaces(age: NitqAge, sites: readonly NitqSite[] = NITQ_SEASON.sites): number {
  return sites.filter((s) => s.ages.includes(age)).length * NITQ_SEASON.perSite;
}

/**
 * Whether a site's refresh window holds `date` (an Eastern YYYY-MM-DD): from 14 days before its first day, when a
 * schedule is likely posted, through the day after its last, when late scores still come in. scripts/fetch-nitq.ts
 * reads the sites in it.
 */
export function nitqSiteActive(s: Pick<NitqSite, 'startDate' | 'endDate'>, date: string): boolean {
  const d = dayNumber(date);
  return d >= dayNumber(s.startDate) - 14 && d <= dayNumber(s.endDate) + 1;
}

/**
 * The venue name a TourneyMachine NITQ title carries: '2026 Ithaca College NITQ' → 'Ithaca College',
 * '2026 Legacy Center Sports Complex NITQ' → 'Legacy Center Sports Complex'. Null when the title is not of that shape.
 */
export function nitqVenueFromTitle(title: string): string | null {
  const m = /^\s*(?:20\d\d(?:-\d\d)?\s+)?(.+?)\s+NITQ\b/i.exec(title);
  return m ? m[1]!.trim() : null;
}

/**
 * The single-site /nitq pages' addresses before the season hub (Dec 18-20, 2026: Brighton's alone, DESIGN §49): each a
 * permanent redirect to the same page under /nitq/brighton, so a link shared that weekend still opens Brighton's.
 * Brighton's division slugs were 'u16' and 'u19'. Field hockey's build alone (`enabled`).
 */
export function nitqLegacyRedirects(enabled: boolean): Array<{ source: string; destination: string; permanent: true }> {
  if (!enabled) return [];
  const to = '/nitq/brighton';
  return [
    { source: '/nitq/schedule', destination: `${to}/schedule`, permanent: true },
    { source: '/nitq/clubs', destination: `${to}/clubs`, permanent: true },
    { source: '/nitq/clubs/:club', destination: `${to}/clubs/:club`, permanent: true },
    { source: '/nitq/teams/:team', destination: `${to}/teams/:team`, permanent: true },
    { source: '/nitq/u16', destination: `${to}/u16`, permanent: true },
    { source: '/nitq/u19', destination: `${to}/u19`, permanent: true },
  ];
}

/** The season's span as the home page's notice takes it: the first site's first day to the last site's last, Eastern. */
export function nitqSeasonSpan(): { startDate: string; endDate: string; utcOffset: string } {
  const sites = NITQ_SEASON.sites;
  return {
    startDate: sites.map((s) => s.startDate).sort()[0]!,
    endDate: sites.map((s) => s.endDate).sort().at(-1)!,
    // Every site is in the Eastern zone, on standard time from December to January.
    utcOffset: '-05:00',
  };
}
