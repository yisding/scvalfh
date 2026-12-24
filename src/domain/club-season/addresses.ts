/**
 * The addresses and titles of the NCVA league's pages (DESIGN §41): an age group, a round, a day, a club team's season, and
 * where a team's old address leads.
 */

import { slugifyName } from '../games/game-slug';
import type { NcvaAgeGroup, NcvaEventFile, NcvaRound, NcvaTeam } from './ncva-event-schema';

/** An age group's address word: its name as a slug ('16', '18-championship', '18-17-league'). */
export function ageGroupSlug(ageGroup: Pick<NcvaAgeGroup, 'name'>): string {
  return slugifyName(ageGroup.name);
}

/**
 * An age group as a heading names it: a bare age ('16') as the age group people say ('16s'); any other name as the
 * source gives it ('18 Championship', '18/17 League').
 */
export function ageGroupTitle(ageGroup: Pick<NcvaAgeGroup, 'name'>): string {
  return /^\d+$/.test(ageGroup.name) ? `${ageGroup.name}s` : ageGroup.name;
}

/**
 * Each round's address word within its age group: its name as a slug ('league-1', 'region-championships-round-1'). When
 * two rounds of one age group have one name (none in 2136), the first by order keeps the bare word and each later one
 * takes its order as a suffix ('round-1', 'round-1-2'), so a round added mid-season never moves a published address.
 * Words are given in order, each the first of its candidates still free (`uniqueSlugs`): a later round whose own name
 * slugs to a word an earlier round already holds ('Round 1-2' after a second 'Round 1') takes the suffixed form, and a
 * taken suffixed form a further number. A renamed round still moves (DESIGN §41.1).
 */
export function roundSlugs(rounds: readonly Pick<NcvaRound, 'id' | 'name' | 'order'>[]): ReadonlyMap<number, string> {
  return uniqueSlugs(rounds);
}

/**
 * Each age group's address word within its event, by the rule rounds follow (`roundSlugs`): its name as a slug when no
 * earlier age group (by order) holds it, else with its order as a suffix ('18-17-league' for "18/17 League", then
 * '18-17-league-8' for a later "18-17 League"). The params, the links and the prerender gate all read this word.
 */
export function ageGroupSlugs(ageGroups: readonly Pick<NcvaAgeGroup, 'id' | 'name' | 'order'>[]): ReadonlyMap<number, string> {
  return uniqueSlugs(ageGroups);
}

/**
 * One address word each, unique within the list: in order (then id), each takes the first free of its name's slug,
 * the slug with its order ('round-1-2'), then that with 2, 3, … ('round-1-2-2'). A word once given is held by the
 * earliest item that has it, so an item added later (a higher order) never moves an earlier item's word.
 */
function uniqueSlugs(items: readonly { id: number; name: string; order: number }[]): ReadonlyMap<number, string> {
  const taken = new Set<string>();
  const slugs = new Map<number, string>();
  for (const r of [...items].sort((a, b) => a.order - b.order || a.id - b.id)) {
    const base = slugifyName(r.name);
    let slug = taken.has(base) ? `${base}-${r.order}` : base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${r.order}-${n}`;
    slugs.set(r.id, slug);
    taken.add(slug);
  }
  return new Map(items.map((r) => [r.id, slugs.get(r.id)!]));
}

/** The age group page: `/club-season/<season>/<key>/<age group>`, by its word in the index (`ageGroupSlugs`). */
export function ageGroupPath(season: string, key: string, ageGroup: { slug: string }): string {
  return `/club-season/${season}/${key}/${ageGroup.slug}`;
}

/** A day of play's page: `/club-season/<season>/day/<date>` (`<date>` a Pacific day, 'YYYY-MM-DD'; one page for every event of the season played that day). */
export function dayPath(season: string, day: string): string {
  return `/club-season/${season}/day/${day}`;
}

/**
 * A team's name as its page titles it: with its code, or its first row's id, when another team of its club has the
 * same name in any event of the season ("Danville 13 Mikey (G13DANVB1NC)"); two such teams are two pages, so wherever
 * one is named or linked it reads as its page does. `entries` are the build's event entries (any seasons).
 */
export function teamTitleAmong(
  entries: readonly { season: string; file: Pick<NcvaEventFile, 'teams'> }[],
  season: string,
  team: Pick<NcvaTeam, 'slug' | 'clubSlug' | 'name' | 'code' | 'rows'>,
): string {
  const twin = entries.some(
    (entry) => entry.season === season && entry.file.teams.some((t) => t.slug !== team.slug && t.clubSlug === team.clubSlug && t.name === team.name),
  );
  return twin ? `${team.name} (${team.code ?? `row ${team.rows[0].id}`})` : team.name;
}

/**
 * Whether a club slug names a record of the clubs file (src/store/clubs/clubs.ts `getClub`). The one check every producer
 * of a team address passes (the params, the links, the sitemap through the params, the redirects and the prerender
 * gate), so a slug with no record is plain text everywhere rather than a link to a page that 404s (DESIGN §41.1).
 */
export type ClubCheck = (clubSlug: string) => boolean;

/** A team's season page, `/clubs/<club>/<season>/<team>`, or null: only a team whose club slug has a record has one. */
export function teamPath(season: string, team: Pick<NcvaTeam, 'slug' | 'clubSlug'>, isClub: ClubCheck): string | null {
  return team.clubSlug === null || !isClub(team.clubSlug) ? null : `/clubs/${team.clubSlug}/${season}/${team.slug}`;
}

/**
 * The 308s for a team's earlier slugs, for next.config.ts `redirects()`: a code-less row given a code mid-season is the
 * code's team from then on, so the code's page takes over and the old address forwards to it (docs/MULTI-SPORT.md).
 * Only a team with a page has any. `entries` is `ncvaEvents()`: [] outside the volleyball build.
 */
export function formerSlugRedirects(
  entries: readonly { season: string; file: Pick<NcvaEventFile, 'teams'> }[],
  isClub: ClubCheck,
): { source: string; destination: string; permanent: true }[] {
  return entries.flatMap((e) =>
    e.file.teams.flatMap((t) => {
      const to = teamPath(e.season, t, isClub);
      if (to === null) return [];
      return (t.formerSlugs ?? []).map((old) => ({ source: `/clubs/${t.clubSlug}/${e.season}/${old}`, destination: to, permanent: true as const }));
    }),
  );
}
