/**
 * The pages behind the values a roster shows that its list of record does not carry: one link a page, so each † can be
 * checked, and the footnote's words for the kinds of page they are.
 */

import { reporterPost } from '../../../domain/clubs/reporter-posts';
import type { MergedTeamRoster } from '../../../store/players/rosters';
import type { MergedPlayer, RowSourceKind } from '../../../domain/players/roster-row';
import { elsewhereSource, hostLabel, seasonPage } from './roster-pages';

/** How the † footnote names each kind of source a shown value came from. */
const FOOTNOTE_WORDS: Partial<Record<RowSourceKind, [one: string, many: string]>> = {
  'maxpreps-roster': ['MaxPreps’ roster', 'MaxPreps’ roster'],
  'school-site': ['the school’s athletics site', 'the school’s athletics site'],
  'school-pdf': ['the school’s roster PDF', 'the school’s roster PDF'],
  news: ['a news story', 'news stories'],
  'maxpreps-jv': ['MaxPreps’ JV roster', 'MaxPreps’ JV rosters'],
  'maxpreps-freshman': ['MaxPreps’ freshman roster', 'MaxPreps’ freshman rosters'],
  'maxpreps-career': ['a MaxPreps career page', 'MaxPreps career pages'],
  'maxpreps-team': ['MaxPreps’ team page', 'MaxPreps’ team page'],
  hudl: ['the team’s Hudl page', 'the team’s Hudl page'],
  placement: ['the page that places a player on the team', 'the pages that place each player on the team'],
};

export interface RosterSourceLink {
  label: string;
  url: string;
}

/** What a source link backs up, in the order its label lists them. */
const USE_WORDS = {
  name: ['name', 'names'],
  grade: ['grade', 'grades'],
  position: ['position', 'positions'],
  number: ['number', 'numbers'],
  height: ['height', 'heights'],
  coaches: ['coaches', 'coaches'],
} as const;

type SourceUse = keyof typeof USE_WORDS;

const PROVENANCE_USE: Record<keyof MergedPlayer['provenance'], SourceUse> = {
  name: 'name',
  grade: 'grade',
  positions: 'position',
  jersey: 'number',
  height: 'height',
};

/** More pages than this from one site and kind fold into that site's team page. */
const FOLD_OVER = 2;

/** A source link's label: the site, or for MaxPreps what the page is (by its URL, not its kind). */
function siteLabel(kind: RowSourceKind, host: string, url: string): string {
  // A list put together here may place a player by a MaxPreps roster of another season: it says which.
  const page = kind.startsWith('maxpreps-') || kind === 'placement' ? seasonPage(url) : null;
  if (page) return `MaxPreps ${page.label}`;
  // Or by a named reporter's post: whose it is says more than "x.com".
  const reporter = kind === 'placement' ? reporterPost(url) : null;
  if (reporter) return `${reporter.name} (${reporter.outlet}) on X`;
  switch (kind) {
    case 'maxpreps-roster':
      return 'MaxPreps roster';
    case 'maxpreps-team':
      return 'MaxPreps team page';
    case 'maxpreps-jv':
      return 'MaxPreps JV roster';
    case 'maxpreps-freshman':
      return 'MaxPreps freshman roster';
    case 'maxpreps-career':
      return 'MaxPreps career';
    case 'school-pdf':
      return `${host} roster PDF`;
    default:
      return host;
  }
}

function usesText(uses: Map<SourceUse, number>): string {
  return (Object.keys(USE_WORDS) as SourceUse[])
    .filter((u) => uses.has(u))
    .map((u) => USE_WORDS[u][uses.get(u)! === 1 ? 0 : 1])
    .join(', ');
}

/**
 * Every page behind a value the list shows, so each † can be checked: MaxPreps' roster first,
 * then one link per source URL in first-use order, labelled with the site and what it supplied
 * ("MaxPreps JV roster: grade", "losgatosathletics.org: coaches").
 *
 * Deduplicated by URL, never by site: MaxPreps' career, JV and team pages each back up values the
 * roster page does not carry. Where one site supplied a value from a separate page per player
 * (Saratoga's and Lynbrook's player profiles), the pages fold into the one team roster page the
 * enrichment file lists for that site, which links to every profile. Disagreements are linked
 * where they are listed, not here: they are not values the list shows.
 */
export function sourceLinks(team: MergedTeamRoster, players: MergedPlayer[]): RosterSourceLink[] {
  interface Entry {
    url: string;
    host: string;
    kind: RowSourceKind;
    uses: Map<SourceUse, number>;
    names: string[];
  }
  const entries = new Map<string, Entry>();
  const note = (url: string | null, kind: RowSourceKind, use: SourceUse, name?: string) => {
    // A list no public page carries has nothing to link; MaxPreps' roster page is the first link already.
    if (url === null || url === team.rosterUrl) return;
    const host = hostLabel(url);
    if (!host) return;
    let e = entries.get(url);
    if (!e) {
      e = { url, host, kind, uses: new Map(), names: [] };
      entries.set(url, e);
    }
    e.uses.set(use, (e.uses.get(use) ?? 0) + 1);
    if (name && !e.names.includes(name)) e.names.push(name);
  };
  for (const p of players) {
    for (const field of Object.keys(PROVENANCE_USE) as Array<keyof MergedPlayer['provenance']>) {
      const source = elsewhereSource(p.provenance[field]);
      if (source) note(source.source, source.kind, PROVENANCE_USE[field], p.lastName ?? p.fullName);
    }
  }
  for (const c of team.coaches) {
    const kind =
      team.sources.find((s) => s.url === c.source)?.kind ??
      (hostLabel(c.source) === 'maxpreps.com' ? 'maxpreps-team' : 'school-site');
    note(c.source, kind, 'coaches');
  }

  const groups = new Map<string, Entry[]>();
  for (const e of entries.values()) {
    // A coaches page is linked as itself: only runs of per-player pages fold into the roster page.
    const coachesOnly = e.uses.size === 1 && e.uses.has('coaches');
    const key = `${e.host} ${e.kind}${coachesOnly ? ' coaches' : ''}`;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  const links: RosterSourceLink[] = [];
  if (team.rosterUrl) links.push({ label: 'MaxPreps roster', url: team.rosterUrl });
  for (const group of groups.values()) {
    const { host, kind } = group[0];
    const label = siteLabel(kind, host, group[0].url);
    // MaxPreps career and JV pages are never folded: each backs up values the roster page lacks.
    if (group.length > FOLD_OVER && !kind.startsWith('maxpreps-')) {
      const teamPage = team.sources.find(
        (s) => s.kind === kind && hostLabel(s.url) === host && !entries.has(s.url),
      );
      if (teamPage) {
        const uses = new Map<SourceUse, number>();
        for (const e of group) for (const [u, n] of e.uses) uses.set(u, (uses.get(u) ?? 0) + n);
        links.push({ label: `${label}: ${usesText(uses)} (player pages)`, url: teamPage.url });
        continue;
      }
    }
    const labels = group.map((e) => `${siteLabel(e.kind, e.host, e.url)}: ${usesText(e.uses)}`);
    group.forEach((e, i) => {
      // Two pages that would read the same ("lahstalon.org: grade" twice) say whose values they hold.
      const clash = labels.filter((l) => l === labels[i]).length > 1;
      const who =
        e.names.length > 2 ? `${e.names.slice(0, 2).join(', ')} +${e.names.length - 2}` : e.names.join(', ');
      links.push({ label: clash && who ? `${labels[i]} (${who})` : labels[i], url: e.url });
    });
  }
  return links;
}

/**
 * The kinds of page the list's †-marked values came from, in first-use order, as the footnote
 * names them ("the school's athletics site", "a news story", "MaxPreps' 2025-26 roster"): the
 * footnote names only sources this team's list actually uses.
 */
export function elsewhereSources(players: MergedPlayer[]): string[] {
  const urls = new Map<string, Set<string>>();
  for (const p of players) {
    for (const tag of Object.values(p.provenance)) {
      const source = elsewhereSource(tag);
      if (!source) continue;
      const page =
        source.source !== null && (source.kind.startsWith('maxpreps-') || source.kind === 'placement') ? seasonPage(source.source) : null;
      const key = page ? `MaxPreps’ ${page.label}` : source.kind;
      urls.set(key, (urls.get(key) ?? new Set()).add(source.source ?? ''));
    }
  }
  return [...urls].map(([key, set]) => {
    const words = FOOTNOTE_WORDS[key as RowSourceKind];
    return words ? words[set.size === 1 ? 0 : 1] : key;
  });
}
