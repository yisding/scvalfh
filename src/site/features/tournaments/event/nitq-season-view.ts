import { nitqSites, type NitqSiteData } from '../../../../store/tournaments/live-event-files';
import { NITQ_SEASON, nitqPlaces, nitqWeekends, type NitqAge, type NitqSite, type NitqWeekend } from '../../../../domain/tournaments/nitq-season';
import { dateSpan, monthDay } from '../../../../core/dates';
import { plural } from '../../../../core/words';
import { eventModel } from './model/build-model';
import { type EventModel } from './model/event-model';
import { type TeamCardModel } from './model/team-card';
import { statusLine } from './event-hub-view';
import { cardOf, qualifiedByDivision, type QualifiedDivisionModel } from './qualify-view';

/**
 * The NITQ season's page (DESIGN §49.8): where the season stands, the weekend being played (or the last one) and the
 * next, every team that has gone on to the NIT so far by age group and site, the California teams wherever they
 * played, and every site of the season with its status. Each site's own pages are a live event's.
 *
 * Pure apart from the committed files: what has started and finished is the files' game statuses, never the clock,
 * as on every event page. A weekend is under way while one of its sites has a game played and one not; the page
 * leads with that weekend, or else the last one played, and names the next.
 */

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
   * 'Final results', 'Day 2 of 2 · 86 of 96 games final', 'Starts Sun Dec 27, 8:00 AM ET', 'Schedule not posted yet'.
   */
  status: string;
  /** 'U16 12 of 12 · U19 6 of 12 qualified'; null before a crossover is played. */
  qualified: string | null;
  /** Whether USA Field Hockey has posted the site's lists. */
  official: boolean;
  /** 'U16 · U19' or 'U16 only'. */
  ages: string;
  state: 'final' | 'playing' | 'scheduled' | 'unposted';
}

export interface NitqWeekendModel {
  /** 'This weekend', 'Last weekend', 'Next weekend', 'Next'. */
  heading: string;
  dates: string;
  sites: NitqSiteCardModel[];
}

export interface NitqQualifiedSiteModel extends Pick<QualifiedDivisionModel, 'teams' | 'winners' | 'others'> {
  slug: string;
  place: string;
  /** The age group's division page at the site. */
  href: string;
  /** 'Dec 12'. */
  date: string;
  official: boolean;
  /** '12 of 12', '6 of 12'. */
  decided: string;
}

export interface NitqAgeModel {
  age: NitqAge;
  /** 'U-16 Girls'. */
  name: string;
  /** 'Feb 19–21'. */
  nit: string;
  places: number;
  filled: number;
  /** '36 of 168 places decided'. */
  meta: string;
  sites: NitqQualifiedSiteModel[];
}

export interface NitqCaliforniaModel {
  slug: string;
  place: string;
  href: string;
  dates: string;
  cards: TeamCardModel[];
}

export interface NitqSeasonViewModel {
  title: string;
  /** '2026–27 · 14 sites · Dec 12–Jan 18'. */
  meta: string;
  /** 'Weekend 2 of 6 · 3 of 14 sites played · 48 of 324 NIT places decided'. */
  status: string;
  /** The weekend under way, else the last one played; null before the first. */
  current: NitqWeekendModel | null;
  /** The first weekend after it, when the season has one. */
  next: NitqWeekendModel | null;
  ages: NitqAgeModel[];
  california: NitqCaliforniaModel[];
  sites: NitqSiteCardModel[];
  places: number;
  filled: number;
  infoUrl: string;
  qualifiedUrl: string;
  /** Every team slug the page names, for its followed-team marks. */
  slugs: string[];
}

const AGE_NAMES: Readonly<Record<NitqAge, string>> = { U16: 'U-16 Girls', U19: 'U-19 Girls' };

function siteState(m: EventModel | null): NitqSiteCardModel['state'] {
  if (!m) return 'unposted';
  const games = m.file.games;
  if (games.length > 0 && games.every((g) => g.status === 'final')) return 'final';
  return games.some((g) => g.status !== 'scheduled') ? 'playing' : 'scheduled';
}

function siteCard(site: NitqSite, data: NitqSiteData | undefined): NitqSiteCardModel {
  const m = data ? eventModel(data.key) : null;
  const divisions = m ? qualifiedByDivision(m) : [];
  const decided = divisions.reduce((n, d) => n + Math.min(d.teams.length, d.places), 0);
  return {
    slug: site.slug,
    place: site.place,
    href: m ? m.base : null,
    venue: m ? m.file.tournament.venue.name : null,
    dates: dateSpan(site.startDate, site.endDate),
    status: m ? statusLine(m).text : 'Schedule not posted yet',
    qualified: decided > 0 ? `${divisions.map((d) => `${d.short} ${Math.min(d.teams.length, d.places)} of ${d.places}`).join(' · ')} qualified` : null,
    official: divisions.length > 0 && divisions.every((d) => d.official),
    ages: site.ages.length === 1 ? `${site.ages[0]} only` : site.ages.join(' · '),
    state: siteState(m),
  };
}

export function buildNitqSeasonView(sites: readonly NitqSiteData[] = nitqSites()): NitqSeasonViewModel {
  const bySlug = new Map(sites.map((s) => [s.site.slug, s]));
  const cards = new Map(NITQ_SEASON.sites.map((s) => [s.slug, siteCard(s, bySlug.get(s.slug))]));
  const weekends = nitqWeekends();
  const stateOf = (w: NitqWeekend) => w.sites.map((s) => cards.get(s.slug)!.state);
  const begun = (w: NitqWeekend) => stateOf(w).some((st) => st === 'final' || st === 'playing');
  const lastBegun = weekends.findLastIndex(begun);
  const weekendModel = (w: NitqWeekend, heading: string): NitqWeekendModel => ({
    heading,
    dates: dateSpan(w.startDate, w.endDate),
    sites: w.sites.map((s) => cards.get(s.slug)!),
  });
  const currentWeekend = lastBegun >= 0 ? weekends[lastBegun]! : null;
  const underway = currentWeekend !== null && stateOf(currentWeekend).some((st) => st !== 'final');
  const nextWeekend = weekends[lastBegun + 1] ?? null;

  // Every model once: the qualified lists, the California cards and the marks all read the same ones.
  const models = sites.map((s) => ({ data: s, m: eventModel(s.key) }));

  const ages: NitqAgeModel[] = (['U16', 'U19'] as const).map((age) => {
    const groups: NitqQualifiedSiteModel[] = [];
    for (const { data, m } of models) {
      for (const d of qualifiedByDivision(m)) {
        if (d.short.slice(0, 3) !== age || d.teams.length === 0) continue;
        const division = m.divisionBySlug.get(d.slug)!;
        const day = m.file.games.find((g) => g.divisionKey === division.key)?.start.slice(0, 10) ?? data.site.startDate;
        groups.push({
          slug: data.site.slug,
          place: data.site.place,
          href: d.href,
          date: monthDay(day),
          official: d.official,
          decided: `${Math.min(d.teams.length, d.places)} of ${d.places}`,
          teams: d.teams,
          winners: d.winners,
          others: d.others,
        });
      }
    }
    const places = nitqPlaces(age);
    const filled = groups.reduce((n, g) => n + g.teams.length, 0);
    return { age, name: AGE_NAMES[age], nit: NITQ_SEASON.nit[age], places, filled, meta: `${filled} of ${places} places decided`, sites: groups };
  });

  const california: NitqCaliforniaModel[] = models.flatMap(({ data, m }) => {
    const teamIds = m.clubs.filter((c) => c.california).flatMap((c) => c.teamIds);
    if (teamIds.length === 0) return [];
    return [{ slug: data.site.slug, place: data.site.place, href: m.base, dates: dateSpan(data.site.startDate, data.site.endDate), cards: teamIds.map((id) => cardOf(m, id)) }];
  });

  const places = ages.reduce((n, a) => n + a.places, 0);
  const filled = ages.reduce((n, a) => n + a.filled, 0);
  const played = [...cards.values()].filter((c) => c.state === 'final').length;
  const first = NITQ_SEASON.sites[0]!;
  const last = NITQ_SEASON.sites.at(-1)!;
  const slugs = new Set<string>([...ages.flatMap((a) => a.sites.flatMap((g) => g.teams.map((t) => t.team.slug))), ...california.flatMap((c) => c.cards.map((k) => k.team.slug))]);
  return {
    title: NITQ_SEASON.title,
    meta: `${NITQ_SEASON.season} · ${plural(NITQ_SEASON.sites.length, 'site')} · ${dateSpan(first.startDate, last.endDate)}`,
    status: [
      currentWeekend ? `Weekend ${lastBegun + 1} of ${weekends.length}` : `${plural(weekends.length, 'weekend')}, starting ${monthDay(first.startDate)}`,
      `${played} of ${plural(NITQ_SEASON.sites.length, 'site')} played`,
      `${filled} of ${places} NIT places decided`,
    ].join(' · '),
    current: currentWeekend ? weekendModel(currentWeekend, underway ? 'This weekend' : 'Last weekend') : null,
    next: nextWeekend ? weekendModel(nextWeekend, currentWeekend ? 'Next' : 'First weekend') : null,
    ages,
    california,
    sites: [...cards.values()],
    places,
    filled,
    infoUrl: NITQ_SEASON.infoUrl,
    qualifiedUrl: NITQ_SEASON.qualifiedUrl,
    slugs: [...slugs],
  };
}
