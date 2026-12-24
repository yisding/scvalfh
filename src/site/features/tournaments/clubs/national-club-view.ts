/**
 * The views of /national-clubs and /national-clubs/<club> (DESIGN §59): every club of the national club registry with
 * a team at a tournament this site has pages for, and one page per club with its tournaments, newest first.
 *
 * Which team is whose is src/store/tournaments/national-club-directory.ts' rule. What a page says about a team is what the team's own
 * page says: a live edition's record and pool place from the festival views (src/site/features/tournaments/event/qualify-view.ts
 * `cardOf`, as the team page prints them), an archived edition's record and finish from the archive's
 * (src/site/features/tournaments/archive/team-results.ts `teamRecord`, `finishWords`). Nothing is computed that those pages do
 * not print. No player and no rating: these pages are about clubs and their teams (§17.2, §44.1, §51.8).
 *
 * The builders take the pages and the club lookups as parameters, so the tests feed them their own; the pages call
 * them with this build's.
 */

import { eventModel } from '../event/model/build-model';
import { cardOf } from '../event/qualify-view';
import { siteClubInfo, type SiteClubLookup } from '../event/site-clubs';
import { editionWhen } from '../archive/edition-view';
import { datesWithYear } from '../../../words/date-spans';
import { finishWords, recordWords, teamRecord } from '../archive/team-results';
import { teamAnchor } from '../archive/archive-links';
import { type ClubLink } from '../archive/club-ties';
import { getFestival } from '../../../../store/tournaments/live-event-files';
import { eventPlace } from '../../../words/event-place';
import { plural } from '../../../../core/words';
import { archiveDivisionPath, archiveEditionPath } from '../../../../domain/tournaments/archive-editions';
import { teamEditionStart, teamSeason } from '../../../../store/tournaments/national-club-directory';
import {
  nationalClubPath,
  teamEditionKey,
  type NationalClubPage,
  type NationalTeam,
} from '../../../../domain/club-rating/national-club-teams';
import type { NationalClub } from '../../../../domain/tournaments/national-clubs-schema';
import { nationalClubInstagramUrl } from '../../../../store/links/instagram';
import { stateName } from './states';

// ---------------------------------------------------------------- the index

export interface NationalClubRow {
  slug: string;
  name: string;
  href: string;
  /** Its hometown, as the registry has it ('Encinitas, Calif.'), else null. */
  region: string | null;
  /** '3 events'. */
  events: string;
  /** 'Joint squad of RUSH and VCRD', for a joint squad. */
  note: string | null;
}

export interface NationalClubGroup {
  /** The group's anchor: 'california', 'state-pa', 'no-state'. */
  id: string;
  heading: string;
  rows: NationalClubRow[];
}

export interface NationalIndexView {
  groups: NationalClubGroup[];
  clubs: number;
}

/** Whether a club is a California one as the registry has it: its state, its flag, or its page among this site's clubs (all Californian). */
export function isCaliforniaClub(c: Pick<NationalClub, 'state' | 'california' | 'siteClub'>): boolean {
  return c.state === 'CA' || c.california === true || c.siteClub !== undefined;
}

/** The editions a page lists: its own teams' and its squads'. */
export function pageEditionCount(p: NationalClubPage): number {
  return new Set([...p.own, ...p.squads.flatMap((s) => s.teams)].map((t) => teamEditionKey(t.team))).size;
}

/** 'Joint squad of RUSH and Ventura County Red Devils (VCRD)'; null for a club that is no joint squad. */
function squadNote(club: NationalClub, nameOf: (slug: string) => string): string | null {
  if (!club.joint) return null;
  const names = club.joint.members.map(nameOf);
  return `Joint squad of ${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/**
 * California's clubs first, then each state A to Z by its name, then the clubs the registry gives no state, each
 * group A to Z by club name.
 */
export function buildNationalIndex(pages: readonly NationalClubPage[], nameOf: (slug: string) => string): NationalIndexView {
  const byName = (a: NationalClubRow, b: NationalClubRow) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.slug.localeCompare(b.slug);
  const groups = new Map<string, NationalClubGroup>();
  for (const p of pages) {
    const c = p.club;
    const id = isCaliforniaClub(c) ? 'california' : c.state ? `state-${c.state.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : 'no-state';
    const heading = id === 'california' ? 'California' : c.state ? stateName(c.state) : 'No state listed';
    if (!groups.has(id)) groups.set(id, { id, heading, rows: [] });
    const n = pageEditionCount(p);
    groups.get(id)!.rows.push({
      slug: c.slug,
      name: c.name,
      href: nationalClubPath(c.slug),
      region: c.region ?? null,
      events: plural(n, 'event'),
      note: squadNote(c, nameOf),
    });
  }
  const all = [...groups.values()];
  for (const g of all) g.rows.sort(byName);
  const rank = (g: NationalClubGroup) => (g.id === 'california' ? 0 : g.id === 'no-state' ? 2 : 1);
  all.sort((a, b) => rank(a) - rank(b) || a.heading.localeCompare(b.heading));
  return { groups: all, clubs: pages.length };
}

// ---------------------------------------------------------------- a club

export interface NationalTeamRow {
  key: string;
  name: string;
  /** The team's page (a live edition), or its row on the archived division's page. */
  href: string;
  division: string;
  /** '3-1-0', once the team has a scored game. */
  record: string | null;
  /** 'Champion', '2nd in Pool C', '2nd of 6 in Pool A, final'; null when the source page prints none. */
  finish: string | null;
  /** At a qualifier: 'Qualified for the NIT' or 'Did not qualify for the NIT', once decided. */
  status: string | null;
  /** The program the team is of, for a club's program's team ('Omega Blue'). */
  program: string | null;
  /** A joint squad's team on a member club's page: the squad, and its other clubs, linked to their pages here. */
  squad: { name: string; href: string; with: ClubLink[] } | null;
}

export interface NationalEditionView {
  key: string;
  name: string;
  href: string;
  /** 'Nov 26–28, 2026'. */
  when: string;
  place: string | null;
  teams: NationalTeamRow[];
}

export interface NationalSeasonView {
  /** '2026-27'. */
  season: string;
  editions: NationalEditionView[];
}

export interface SiteLink {
  name: string;
  href: string;
}

export interface NationalClubView {
  slug: string;
  name: string;
  /** Its hometown as the registry has it, else its state's name, else null. */
  where: string | null;
  website: string | null;
  /** Its official Instagram account's address (data/field-hockey/instagram.json). */
  instagram: string | null;
  description: string | null;
  /** This club's pages on this site (/clubs/<slug>): its own, or a joint squad's clubs'. */
  site: SiteLink[];
  /** A joint squad's clubs, each linked to its page here when it has one. */
  jointOf: Array<{ name: string; href: string | null }> | null;
  /** For a member club: its joint squads, each with the squad's other clubs' names. */
  squads: Array<{ name: string; href: string; with: string[] }>;
  /** The programs whose teams are listed here ('Omega Blue'). */
  programs: string[];
  seasons: NationalSeasonView[];
  editions: number;
  teams: number;
}

export interface NationalViewDeps {
  /** A registry club by slug. */
  club: (slug: string) => NationalClub | undefined;
  /** Whether a registry club has a page here. */
  hasPage: (slug: string) => boolean;
  /** The /clubs clubs a joint squad is of (src/store/tournaments/national-club-directory.ts siteClubsOfSquad). */
  squadSiteClubs: (squad: string) => string[];
  site?: SiteClubLookup;
}

function liveRow(t: Extract<NationalTeam['team'], { kind: 'live' }>): Omit<NationalTeamRow, 'program' | 'squad'> {
  const m = eventModel(t.edition.festivalKey);
  const card = cardOf(m, t.teamId);
  const team = m.teamById.get(t.teamId)!;
  return {
    key: `${t.edition.path}/${card.team.slug}`,
    name: card.team.name,
    href: card.team.href,
    division: m.divisionByKey.get(team.divisionKey)!.name,
    record: card.record,
    // The team page's own words (src/site/features/tournaments/event/pages/TeamPage.tsx).
    finish: card.place ? `${card.place.words} in ${card.team.poolName}${card.place.final ? ', final' : ''}` : null,
    status: card.qualify?.state === 'qualified' ? 'Qualified for the NIT' : card.qualify?.state === 'out' ? 'Did not qualify for the NIT' : null,
  };
}

function archiveRow(t: Extract<NationalTeam['team'], { kind: 'archive' }>): Omit<NationalTeamRow, 'program' | 'squad'> {
  const row = t.division.teams.find((x) => x.key === t.teamKey)!;
  const r = teamRecord(t.division, t.teamKey);
  return {
    key: `${t.edition.id}/${t.division.slug}/${t.teamKey}`,
    name: row.name,
    href: `${archiveDivisionPath(t.edition, t.division)}#${teamAnchor(row)}`,
    division: t.division.name,
    record: r.games > 0 ? recordWords(r) : null,
    finish: finishWords(t.division, t.teamKey),
    status: null,
  };
}

function editionHead(t: NationalTeam['team']): Omit<NationalEditionView, 'teams'> {
  if (t.kind === 'live') {
    const { tournament } = getFestival(t.edition.festivalKey);
    return {
      key: teamEditionKey(t),
      name: tournament.name,
      href: t.edition.path,
      when: datesWithYear(tournament.startDate, tournament.endDate),
      place: eventPlace(tournament),
    };
  }
  return { key: teamEditionKey(t), name: t.edition.name, href: archiveEditionPath(t.edition), when: editionWhen(t.edition), place: t.edition.place };
}

/** The order of a team within its edition: its division's place in the file, then its name. */
function teamOrder(t: NationalTeam['team']): [number, string] {
  if (t.kind === 'archive') return [t.edition.divisions.indexOf(t.division), t.division.teams.find((x) => x.key === t.teamKey)!.name];
  const m = eventModel(t.edition.festivalKey);
  const team = m.teamById.get(t.teamId)!;
  return [m.file.divisions.findIndex((d) => d.key === team.divisionKey), team.name];
}

export function buildNationalClubView(page: NationalClubPage, deps: NationalViewDeps): NationalClubView {
  const site = deps.site ?? siteClubInfo;
  const c = page.club;
  const nameOf = (slug: string) => deps.club(slug)?.name ?? slug;
  // A squad's other club, linked to its page here, or to the squad's when it has none of its own.
  const linkOf = (slug: string, squad: string): ClubLink => ({ slug, name: nameOf(slug), href: nationalClubPath(deps.hasPage(slug) ? slug : squad), siteRegion: null });

  type Entry = { t: NationalTeam; squad: NationalClub | null };
  const entries: Entry[] = [...page.own.map((t) => ({ t, squad: null })), ...page.squads.flatMap((s) => s.teams.map((t) => ({ t, squad: s.squad })))];

  const seasons = new Map<string, Map<string, { head: Omit<NationalEditionView, 'teams'>; start: string; rows: Array<{ order: [number, string]; row: NationalTeamRow }> }>>();
  for (const { t, squad } of entries) {
    const season = teamSeason(t.team);
    if (!seasons.has(season)) seasons.set(season, new Map());
    const editions = seasons.get(season)!;
    const key = teamEditionKey(t.team);
    if (!editions.has(key)) editions.set(key, { head: editionHead(t.team), start: teamEditionStart(t.team), rows: [] });
    const base = t.team.kind === 'live' ? liveRow(t.team) : archiveRow(t.team);
    const program = t.club !== c.slug && !squad ? nameOf(t.club) : null;
    editions.get(key)!.rows.push({
      order: teamOrder(t.team),
      row: {
        ...base,
        program,
        squad: squad
          ? {
              name: squad.name,
              href: nationalClubPath(squad.slug),
              with: (squad.joint?.members ?? []).filter((m) => m !== c.slug).map((m) => linkOf(m, squad.slug)),
            }
          : null,
      },
    });
  }

  const seasonViews: NationalSeasonView[] = [...seasons.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([season, editions]) => ({
      season,
      editions: [...editions.values()]
        .sort((a, b) => b.start.localeCompare(a.start) || a.head.name.localeCompare(b.head.name))
        .map((e) => ({
          ...e.head,
          teams: e.rows.sort((a, b) => a.order[0] - b.order[0] || a.order[1].localeCompare(b.order[1])).map((r) => r.row),
        })),
    }));

  const siteSlugs = c.joint ? deps.squadSiteClubs(c.slug) : c.siteClub ? [c.siteClub] : [];
  const siteLinks = siteSlugs.flatMap((s) => {
    const info = site(s);
    return info ? [{ name: info.name, href: info.href }] : [];
  });

  return {
    slug: c.slug,
    name: c.name,
    where: c.region ?? (c.state ? stateName(c.state) : null),
    website: c.website ?? null,
    instagram: nationalClubInstagramUrl(c.slug, c.siteClub),
    description: c.description ?? null,
    site: siteLinks,
    jointOf: c.joint ? c.joint.members.map((m) => ({ name: nameOf(m), href: deps.hasPage(m) ? nationalClubPath(m) : null })) : null,
    squads: page.squads.map(({ squad }) => ({
      name: squad.name,
      href: nationalClubPath(squad.slug),
      with: (squad.joint?.members ?? []).filter((m) => m !== c.slug).map(nameOf),
    })),
    programs: [...new Set(page.own.filter((t) => t.club !== c.slug).map((t) => nameOf(t.club)))],
    seasons: seasonViews,
    editions: seasonViews.reduce((n, s) => n + s.editions.length, 0),
    teams: entries.length,
  };
}
