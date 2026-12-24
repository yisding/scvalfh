/**
 * /club-season/your-teams as words and links (DESIGN §41.8, §41.9): one card for every team with a page, shipped
 * hidden, and what the stylesheet needs to reveal the followed ones. A card says only what the team's own page shows.
 * Held by tests/site/features/club-season/{club-hub,club-withheld}.test.ts.
 */
import { dateWithYear } from '../../../../core/dates';
import { ageGroupTitle, teamPath } from '../../../../domain/club-season/addresses';
import { leagueOf } from '../../../../domain/club-season/league-index';
import { teamSeason } from '../../../../domain/club-season/team-season';
import type { NcvaEventEntry } from '../../../../domain/club-season/ncva-event-files';
import type { ClubFollowTeam } from '../follow/follow-css';
import { aliasesOf } from '../follow/follow-script';
import { clubHasRecord, leagueEntries, seasonTeams, teamTitle } from './entries';
import type { HubDayLink } from './hub-view';
import { dayLink, entryState } from './hub-view';
import { stampLine } from './league-words';

export interface HubTeamCard {
  slug: string;
  /**
   * The team's follow entry, `<season>/<slug>`: its `data-club-card` and its React key (a slug alone repeats across
   * seasons).
   */
  entry: string;
  /**
   * The entries of the slugs the team had earlier in its season (what a stored list may still hold), no current one.
   */
  former: string[];
  /** The name as the team's page heads it (with its code when a club-mate of the season shares it). */
  name: string;
  href: string;
  /** '16s · Club · 2025-26' (both age groups of a 17s or 18s team). */
  facts: string;
  /**
   * 'Day of play when read', 'Next day of play when read' or 'Most recent day of play when read', with the day and its
   * page; null for a team with no shown match. `readDay` is the Pacific day of the read the words are anchored to (the
   * latest of the team's files); the followed teams' page names it in the label when it is not its stamp's day.
   */
  day: { label: string; link: HubDayLink; readDay: string } | null;
}

export interface HubFollow {
  /** Every team that has a page, with the entries it is followed by: what the stylesheet reveals a card for. */
  teams: ClubFollowTeam[];
  /** One hidden card per team with a page, in age group then name order within each event. */
  cards: HubTeamCard[];
}

/**
 * A team's day for its card: the day the file was read when the team plays on it, as "Day of play when read" (the read
 * may be in the middle of it, so it is neither next nor past); else the first day it plays after the read, as "Next day
 * of play when read"; with none ahead, the last day it played, as "Most recent day of play when read". Pure: `days` are
 * the team's days with a page, sorted.
 */
export function teamDayFor(days: readonly string[], readDay: string): { label: string; day: string } | null {
  const next = days.find((d) => d >= readDay);
  if (next !== undefined) return { label: next === readDay ? 'Day of play when read' : 'Next day of play when read', day: next };
  const last = days.at(-1);
  return last === undefined ? null : { label: 'Most recent day of play when read', day: last };
}

/**
 * The hub's "Your teams": a hidden card for each team with a page, and what the stylesheet needs to show one. One card
 * per team and season whatever events hold it (the team page's own rule, `seasonTeams`), named by the page's title. A
 * card says only what the team's own page shows: no standing (the page's standing line has its own gate), and a day
 * only when a shown match of the team is on it, so a hidden round or an event whose flag is off gives no day and a team
 * with no match none (DESIGN §41.9: a card was 497 B with a place; without it, and with the short date, it is under 300
 * B).
 */
export function hubFollow(entries: readonly NcvaEventEntry[] = leagueEntries()): HubFollow {
  const teams: ClubFollowTeam[] = [];
  const cards: HubTeamCard[] = [];
  const ranks: number[] = [];
  const multiple = new Set(entries.map((e) => e.season)).size > 1;
  for (const group of seasonTeams(entries)) {
    const { season, found } = group;
    const t = found[0].team;
    // A card only for a team with a page (seasonTeams keeps those alone; the check is the type's too).
    const href = teamPath(season, t, clubHasRecord);
    if (href === null) continue;
    const aliases = [...new Set(found.flatMap((f) => aliasesOf(season, f.team)))];
    teams.push({ entry: aliases[0], aliases });
    const ageGroups = new Map<string, number>();
    const days = new Set<string>();
    let readDay = '';
    for (const { entry, team } of found) {
      const league = leagueOf(entry.file);
      const order = new Map(league.ageGroups.map((a, i) => [a.ageGroup.id, i]));
      for (const id of new Set(team.rows.map((r) => r.ageGroupId))) ageGroups.set(ageGroupTitle(league.ageGroup.get(id)!), order.get(id) ?? 0);
      for (const d of teamSeason(league, team).days) days.add(d.day);
      const rd = entryState(entry).readDay;
      if (rd > readDay) readDay = rd;
    }
    const pick = teamDayFor([...days].sort(), readDay);
    ranks.push(Math.min(...[...ageGroups.values()]));
    cards.push({
      slug: t.slug,
      entry: aliases[0],
      former: aliases.slice(1),
      name: teamTitle(found, season, entries),
      href,
      facts: [[...ageGroups].sort((a, b) => a[1] - b[1]).map((a) => a[0]).join(' and '), t.club, multiple ? season : null].filter((x): x is string => !!x).join(' · '),
      day: pick ? { label: pick.label, link: dayLink(season, pick.day, true), readDay } : null,
    });
  }
  // Age group, then name: the order a revealed card list reads in.
  const order = cards.map((_, i) => i).sort((a, b) => ranks[a] - ranks[b] || cards[a].name.localeCompare(cards[b].name, 'en') || cards[a].entry.localeCompare(cards[b].entry));
  return { teams, cards: order.map((i) => cards[i]) };
}

/**
 * What the "Your teams" page prints: the cards, and the stamp of the oldest file they were read from; null where the
 * build has no league. A card's day is chosen against its own team's read, so where the cards were read on more than
 * one day (a second file read at another time) every card's label says its own: 'Next day of play when read on Jan 3,
 * 2027:', so no card says "when read" of a read the page does not name. Cards all read on one day carry the plain
 * label.
 */
export function yourTeamsView(entries: readonly NcvaEventEntry[] = leagueEntries()): (HubFollow & { stamp: string }) | null {
  if (entries.length === 0) return null;
  const oldest = [...entries].sort((a, b) => a.file.fetchedAt.localeCompare(b.file.fetchedAt))[0];
  const follow = hubFollow(entries);
  const several = new Set(follow.cards.flatMap((c) => (c.day ? [c.day.readDay] : []))).size > 1;
  const cards = !several
    ? follow.cards
    : follow.cards.map((c) => (c.day === null ? c : { ...c, day: { ...c.day, label: `${c.day.label} on ${dateWithYear(`${c.day.readDay}T12:00:00`)}:` } }));
  return { ...follow, cards, stamp: stampLine(oldest.file.fetchedAt) };
}
