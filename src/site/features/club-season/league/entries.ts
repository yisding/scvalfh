/**
 * What the NCVA league pages exist for: the build's event files, and the addresses of their age groups, rounds and teams
 * (DESIGN §41; docs/design/club-season-plan.md, item 5a).
 *
 * The files are read through src/store/club-season/ncva.ts at build time, so every function here is called from a render,
 * `generateStaticParams` or `generateMetadata`, never at a module's top. Outside the volleyball build, and on the Worker,
 * there is no file: every params list is [] and every view null, so the routes prerender nothing and 404
 * (HAS_CLUB_LEAGUE).
 *
 * A team has a season page only where its `clubSlug` names a record of the clubs file (`clubHasRecord`, the one check of
 * every producer of a team address). Held by tests/site/features/club-season/club-league{,-states}.test.ts.
 */
import { HAS_CLUB_LEAGUE } from '../../../../catalog/sports/features';
import { leagueOf } from '../../../../domain/club-season/league-index';
import { teamPath, teamTitleAmong } from '../../../../domain/club-season/addresses';
import type { LeagueAgeGroup } from '../../../../domain/club-season/league-index';
import type { NcvaEventEntry } from '../../../../domain/club-season/ncva-event-files';
import type { NcvaTeam } from '../../../../domain/club-season/ncva-event-schema';
import { ncvaEventFile, ncvaEvents } from '../../../../store/club-season/ncva';
import { getClub } from '../../../../store/clubs/clubs';

/** A team in one event of a season. A team (its code) in two events of a season is one team, so pages take a list of these. */
export interface TeamInEvent {
  entry: NcvaEventEntry;
  team: NcvaTeam;
}

/** The build's league files: every registered NCVA event's, in the volleyball build at build time; [] anywhere else. */
export function leagueEntries(): readonly NcvaEventEntry[] {
  return HAS_CLUB_LEAGUE ? ncvaEvents() : [];
}

export function entryOf(season: string, key: string): NcvaEventEntry | undefined {
  return HAS_CLUB_LEAGUE ? ncvaEventFile(key, season) : undefined;
}

/** Whether a club slug has a record in the clubs file: the check every team address passes (`teamPath`, DESIGN §41.1). */
export function clubHasRecord(clubSlug: string): boolean {
  return getClub(clubSlug) !== undefined;
}

/** Every age group page: `{ season, key, ageGroup }`. */
export function ageGroupParams(): { season: string; key: string; ageGroup: string }[] {
  return leagueEntries().flatMap((e) => leagueOf(e.file).ageGroups.map((a) => ({ season: e.season, key: e.info.key, ageGroup: a.slug })));
}

/** Every round page with its results shown: `{ season, key, ageGroup, round }`. A hidden round has no page. */
export function roundParams(): { season: string; key: string; ageGroup: string; round: string }[] {
  return leagueEntries().flatMap((e) =>
    leagueOf(e.file).ageGroups.flatMap((a) =>
      a.rounds.filter((r) => r.shown).map((r) => ({ season: e.season, key: e.info.key, ageGroup: a.slug, round: r.slug })),
    ),
  );
}

/**
 * Every team season page: `{ slug, season, team }` for each team with a club record (`clubHasRecord`), once a season: a
 * team (its code) in two events of one season is one team with one page (`buildTeamView` shows each event).
 */
export function teamParams(): { slug: string; season: string; team: string }[] {
  const seen = new Set<string>();
  return leagueEntries().flatMap((e) =>
    e.file.teams
      .filter((t) => teamPath(e.season, t, clubHasRecord) !== null)
      .map((t) => ({ slug: t.clubSlug!, season: e.season, team: t.slug }))
      .filter((p) => {
        const k = `${p.slug}/${p.season}/${p.team}`;
        return seen.has(k) ? false : (seen.add(k), true);
      }),
  );
}

/**
 * Every team with a page (`teamPath` with `clubHasRecord`: a `clubSlug` with no record in the clubs file has none), once a
 * season and club whatever events hold it, with its events, in the registry's order.
 */
export function seasonTeams(entries: readonly NcvaEventEntry[]): { season: string; found: TeamInEvent[] }[] {
  const seen = new Set<string>();
  const out: { season: string; found: TeamInEvent[] }[] = [];
  for (const entry of entries) {
    for (const team of entry.file.teams) {
      if (team.clubSlug === null || teamPath(entry.season, team, clubHasRecord) === null) continue;
      const key = `${entry.season}/${team.clubSlug}/${team.slug}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ season: entry.season, found: teamInSeason(team.clubSlug, entry.season, team.slug, entries) });
    }
  }
  return out;
}

/** The events of a season a team is in, each with its record of the team, in the registry's order. */
export function teamInSeason(
  clubSlug: string,
  season: string,
  teamSlug: string,
  entries: readonly NcvaEventEntry[] = leagueEntries(),
): TeamInEvent[] {
  return entries.flatMap((entry) => {
    if (entry.season !== season) return [];
    const team = entry.file.teams.find((t) => t.slug === teamSlug);
    return team && team.clubSlug === clubSlug ? [{ entry, team }] : [];
  });
}

export function findAgeGroup(entry: NcvaEventEntry, slug: string): LeagueAgeGroup | undefined {
  return leagueOf(entry.file).ageGroups.find((a) => a.slug === slug);
}

/**
 * The team's name as its page heads it: with its code, or its row id, when a club-mate of the season shares it, in any
 * event of the season (not only the events this team is in: two teams of one name under two codes in two events are
 * two pages).
 */
export function teamTitle(
  events: readonly TeamInEvent[],
  season: string,
  entries: readonly NcvaEventEntry[] = leagueEntries(),
): string {
  return teamTitleAmong(entries, season, events[0].team);
}
