import { tournamentDataDay } from '../../../../store/tournaments/data-day';
import { getNitqOfficial, nitqSites, type NitqSiteData } from '../../../../store/tournaments/live-event-files';
import { editionTitle } from '../../../../domain/tournaments/editions';
import type { FestivalFile } from '../../../../domain/tournaments/event-file-schema';
import { isOver } from '../../../../domain/tournaments/event-slots';
import type { NitqOfficialList } from '../../../../domain/tournaments/nitq-schema';
import { NITQ_SEASON, nitqWeekends, type NitqAge, type NitqSite, type NitqWeekend } from '../../../../domain/tournaments/nitq-season';
import { dateSpan, monthDay } from '../../../../core/dates';
import { listWords, plural } from '../../../../core/words';
import { eventModel } from './model/build-model';
import { type EventModel } from './model/event-model';
import { opponentWords } from './model/sides';
import { statusLine } from './event-hub-view';
import { cardOf, officialIds, qualifiedByDivision, type QualifiedDivisionModel } from './qualify-view';
import { liveTeamRow, type ClubTeamRow } from './team-row';

/**
 * The NITQ season's page (DESIGN §49.8, §74.4): where the season stands, the weekend being played or the next one, the
 * California teams wherever they play, every team that has gone on to the NIT so far by age group and site, and every
 * site of the season with its status. Each site's own pages are a live event's.
 *
 * Pure apart from the committed files: what has started and finished is the files' game statuses and the day they were
 * read, never the clock, as on every event page. A weekend is under way while a posted site of it has a game to come,
 * through its last day: one whose schedule was never posted, or whose last game was never scored, does not keep it so.
 * A site's number of places is said only where a source gives it (qualify-view.ts readsTwelve), so no season total is.
 */

/** Where a site stands: `missed` once its last day is past with no schedule posted. */
export type NitqSiteState = 'final' | 'playing' | 'scheduled' | 'unposted' | 'missed';

export interface NitqSiteCardModel {
  slug: string;
  /** 'Brighton, Mich.'. */
  place: string;
  /** Its hub, once its schedule is posted. */
  href: string | null;
  venue: string | null;
  /** 'Dec 19–20'. */
  dates: string;
  /**
   * 'Final results', 'Day 2 of 2 · 86 of 96 games final', 'Starts Sun Dec 27, 8:00 AM ET', 'Schedule not posted yet',
   * 'No schedule was posted'.
   */
  status: string;
  /** 'U16 12 of 12 · U19 6 of 12 qualified'; null before a crossover is played, or where no source says how many go on. */
  qualified: string | null;
  /** Whether USA Field Hockey has posted the site's lists. */
  official: boolean;
  /** 'U16 · U19' or 'U16 only'. */
  ages: string;
  state: NitqSiteState;
}

export interface NitqWeekendModel {
  /** 'This weekend', 'Next', 'First weekend'. */
  heading: string;
  dates: string;
  sites: NitqSiteCardModel[];
}

export interface NitqQualifiedSiteModel extends Pick<QualifiedDivisionModel, 'teams' | 'winners' | 'others' | 'places'> {
  slug: string;
  place: string;
  /** The age group's division page at the site. */
  href: string;
  /** 'Dec 12'. */
  date: string;
  official: boolean;
  /** '6 of 12 decided'; 'how many go on is not posted'; null once all are. */
  undecided: string | null;
  /** Of the latest weekend with a list, so nothing of it is folded. */
  latest: boolean;
}

export interface NitqAgeModel {
  age: NitqAge;
  /** 'Feb 19–21'. */
  nit: string;
  /** Teams that have qualified so far. */
  filled: number;
  /** The latest played first. */
  sites: NitqQualifiedSiteModel[];
  /** USA Field Hockey's lists from sites with no results here: 'Meadowbrook Athletic Complex · January 2'. */
  lists: Array<{ heading: string; teams: readonly string[] }>;
}

export interface NitqCaliforniaModel {
  slug: string;
  place: string;
  href: string;
  dates: string;
  /** 'Final results', 'Starts Sun Dec 27, 8:00 AM ET'. */
  status: string;
  teams: ClubTeamRow[];
}

export interface NitqSeasonViewModel {
  title: string;
  /** '14 sites · Dec 12–Jan 18'. */
  meta: string;
  /** 'Weekend 2 of 6 · 3 of 14 sites played · 72 teams qualified so far'. */
  status: string;
  /** The weekend under way, and the first after the last one begun, when the season has one. */
  weekends: Array<NitqWeekendModel & { id: string }>;
  ages: NitqAgeModel[];
  california: NitqCaliforniaModel[];
  sites: NitqSiteCardModel[];
  /** Posted sites no source says the number of places for: 'Fitchburg, Mass.'. */
  uncounted: string[];
  /** What the rule of 12 leaves out: those sites, and one whose number is known from USA Field Hockey's list alone. */
  exceptions: string[];
  filled: number;
  infoUrl: string;
  qualifiedUrl: string;
  /** Every team slug the page names, for its followed-team marks. */
  slugs: string[];
}

export function siteState(site: NitqSite, file: FestivalFile | undefined, day: string): NitqSiteState {
  if (!file) return site.endDate < day ? 'missed' : 'unposted';
  if (isOver(file, day)) return 'final';
  return file.games.some((g) => g.status !== 'scheduled') ? 'playing' : 'scheduled';
}

/** Whether a site is still to begin. A schedule that is never posted has no game to say so: its first day does. */
export function isAhead(site: NitqSite, state: NitqSiteState, day: string): boolean {
  return (state === 'scheduled' || state === 'unposted') && site.startDate >= day;
}

function siteCard(site: NitqSite, data: NitqSiteData | undefined, day: string): NitqSiteCardModel {
  const m = data ? eventModel(data.key) : null;
  const state = siteState(site, data?.file, day);
  const divisions = m ? qualifiedByDivision(m) : [];
  const counted = divisions.flatMap(({ short, teams, places }) => (places === null ? [] : [{ short, places, in: Math.min(teams.length, places) }]));
  return {
    slug: site.slug,
    place: site.place,
    href: m ? m.base : null,
    venue: m ? m.file.tournament.venue.name : null,
    dates: dateSpan(site.startDate, site.endDate),
    status: m ? statusLine(m).text : state === 'missed' ? 'No schedule was posted' : 'Schedule not posted yet',
    qualified: counted.some((d) => d.in > 0) ? `${counted.map((d) => `${d.short} ${d.in} of ${d.places}`).join(' · ')} qualified` : null,
    official: divisions.length > 0 && divisions.every((d) => d.official),
    ages: site.ages.length === 1 ? `${site.ages[0]} only` : site.ages.join(' · '),
    state,
  };
}

/** A California team's row: how it did, or its next game while it has one. */
function californiaRow(m: EventModel, id: string): ClubTeamRow {
  const row = { ...liveTeamRow(m, id), jointWith: [] };
  const { next } = cardOf(m, id);
  return next && row.status === null ? { ...row, status: `${next.when} v ${opponentWords(next.opponent)}` } : row;
}

/** Whether a list is the site's: its link opens the site's tournament, or every team on it is one of a division there. */
function isListOf(m: EventModel, list: NitqOfficialList): boolean {
  const tournamentId = m.file.tournament.id;
  return list.tournamentId === tournamentId || m.file.divisions.some((d) => officialIds(m, d.key, [{ ...list, tournamentId }]) !== null);
}

export function buildNitqSeasonView(
  sites: readonly NitqSiteData[] = nitqSites(),
  day: string = tournamentDataDay(),
  lists: readonly NitqOfficialList[] = getNitqOfficial().lists,
): NitqSeasonViewModel {
  const bySlug = new Map(sites.map((s) => [s.site.slug, s]));
  const cards = new Map(NITQ_SEASON.sites.map((s) => [s.slug, siteCard(s, bySlug.get(s.slug), day)]));
  const weekends = nitqWeekends();
  const stateOf = (w: NitqWeekend) => w.sites.map((s) => cards.get(s.slug)!.state);
  const lastBegun = weekends.findLastIndex((w) => w.sites.some((s) => !isAhead(s, cards.get(s.slug)!.state, day)));
  const weekendModel = (w: NitqWeekend, id: string, heading: string): NitqWeekendModel & { id: string } => ({
    id,
    heading,
    dates: dateSpan(w.startDate, w.endDate),
    sites: w.sites.map((s) => cards.get(s.slug)!),
  });
  const currentWeekend = lastBegun >= 0 ? weekends[lastBegun]! : null;
  const underway = currentWeekend !== null && day <= currentWeekend.endDate && stateOf(currentWeekend).some((st) => st === 'playing' || st === 'scheduled');
  const nextWeekend = weekends[lastBegun + 1] ?? null;

  // Every model once: the qualified lists, the California cards and the marks all read the same ones.
  const models = sites.map((s) => ({ data: s, m: eventModel(s.key) }));
  const ofNoSite = lists.filter((l) => !models.some(({ m }) => isListOf(m, l)));

  const ages: NitqAgeModel[] = (['U16', 'U19'] as const).map((age) => {
    const groups: Array<NitqQualifiedSiteModel & { weekend: number }> = [];
    for (const { data, m } of models) {
      for (const d of qualifiedByDivision(m)) {
        if (d.short.slice(0, 3) !== age || d.teams.length + d.winners.length + d.others.length === 0) continue;
        const division = m.divisionBySlug.get(d.slug)!;
        const day = m.file.games.find((g) => g.divisionKey === division.key)?.start.slice(0, 10) ?? data.site.startDate;
        groups.push({
          slug: data.site.slug,
          place: data.site.place,
          href: d.href,
          date: monthDay(day),
          official: d.official,
          undecided: d.places === null ? 'how many go on is not posted' : d.teams.length < d.places ? `${d.teams.length} of ${d.places} decided` : null,
          weekend: weekends.findIndex((w) => w.sites.some((x) => x.slug === data.site.slug)),
          latest: false,
          teams: d.teams,
          winners: d.winners,
          others: d.others,
          places: d.places,
        });
      }
    }
    const own = ofNoSite.filter((l) => l.age === age).map((l) => ({ heading: l.heading.replaceAll(' | ', ' · '), teams: l.teams }));
    const filled = [...groups, ...own].reduce((n, g) => n + g.teams.length, 0);
    // The season's sites are in date order: the last to be played first, each weekend's own order kept.
    const newest = Math.max(...groups.map((g) => g.weekend));
    const ordered = groups.map((g) => ({ ...g, latest: g.weekend === newest })).sort((a, b) => b.weekend - a.weekend);
    return { age, nit: dateSpan(NITQ_SEASON.nit[age].start, NITQ_SEASON.nit[age].end), filled, sites: ordered, lists: own };
  });

  const california: NitqCaliforniaModel[] = models.flatMap(({ data, m }) => {
    const teamIds = m.clubs.filter((c) => c.california).flatMap((c) => c.teamIds);
    if (teamIds.length === 0) return [];
    return [{ slug: data.site.slug, place: data.site.place, href: m.base, dates: dateSpan(data.site.startDate, data.site.endDate), status: statusLine(m).text, teams: teamIds.map((id) => californiaRow(m, id)) }];
  });

  // The sites with an age group the rule of 12 does not fit (qualify-view.ts readsTwelve), before and after its list.
  const others = models.map(({ data, m }) => ({ place: data.site.place, divisions: qualifiedByDivision(m).filter((d) => !d.standard) }));
  const open = others.map((s) => ({ ...s, divisions: s.divisions.filter((d) => d.places === null) })).filter((s) => s.divisions.length > 0);
  const listed = others.map((s) => ({ ...s, divisions: s.divisions.filter((d) => d.places !== null) })).filter((s) => s.divisions.length > 0);

  const filled = ages.reduce((n, a) => n + a.filled, 0);
  const played = [...cards.values()].filter((c) => c.state === 'final').length;
  const first = NITQ_SEASON.sites[0]!;
  const last = NITQ_SEASON.sites.at(-1)!;
  const slugs = new Set<string>([...ages.flatMap((a) => a.sites.flatMap((g) => [...[...g.teams, ...g.others].map((t) => t.team.slug), ...g.winners.flatMap((w) => w.sides.flatMap((s) => s.team?.slug ?? []))])), ...california.flatMap((c) => c.teams.flatMap((t) => t.slug ?? []))]);
  return {
    title: editionTitle(NITQ_SEASON.title, NITQ_SEASON.season),
    meta: `${plural(NITQ_SEASON.sites.length, 'site')} · ${dateSpan(first.startDate, last.endDate)}`,
    status: [
      currentWeekend ? `Weekend ${lastBegun + 1} of ${weekends.length}` : `${plural(weekends.length, 'weekend')}, starting ${monthDay(first.startDate)}`,
      `${played} of ${plural(NITQ_SEASON.sites.length, 'site')} played`,
      ...(filled > 0 ? [`${plural(filled, 'team')} qualified so far`] : []),
    ].join(' · '),
    weekends: [
      ...(currentWeekend && underway ? [weekendModel(currentWeekend, 'weekend', 'This weekend')] : []),
      ...(nextWeekend ? [weekendModel(nextWeekend, 'next', currentWeekend ? 'Next' : 'First weekend')] : []),
    ],
    ages,
    california,
    sites: [...cards.values()],
    uncounted: open.map((s) => s.place),
    exceptions: [
      ...(open.length > 0
        ? [`USA Field Hockey has not said how many go on from ${listWords(open.map((s) => s.place))}${open.every((s) => s.divisions.every((d) => d.morePools)) ? `, which ${open.length === 1 ? 'has' : 'have'} more pools` : ''}.`]
        : []),
      ...listed.map((s) => `Its list has ${listWords(s.divisions.map((d) => `${d.places} ${d.short} teams`))} from ${s.place}.`),
    ],
    filled,
    infoUrl: NITQ_SEASON.infoUrl,
    qualifiedUrl: NITQ_SEASON.qualifiedUrl,
    slugs: [...slugs],
  };
}
