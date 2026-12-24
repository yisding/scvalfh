/**
 * A club's public player list on SportsRecruits and an athlete's public profile, as far as
 * data/volleyball/club-recruiting.json keeps them (src/store/clubs/club-recruiting.ts is the file's contract and the
 * rule its pages read it by; scripts/by-hand/fetch-club-recruiting.mjs is the read). Pure: text in, rows out.
 *
 * THE LIST is the page a club embeds on its own site (`…/organization/<club>/embed/?type=players&teamid=all`): its
 * teams, each a heading and its players, a player a link to her profile whose text is "Name, 2028" (her graduating
 * class; some rows give none) and a line of positions. Only the team, the name, the class and the link are read.
 *
 * THE PROFILE is the athlete's own page. Its body is drawn in the browser; what is read is its description line alone
 * ("Watch Kaylin's recruiting video • 2028 • Defensive Specialist, Libero • City Beach Volleyball • San Jose, CA";
 * a profile with no video opens "Review Chloe's academic and athletic recruiting information"),
 * for her class, her club as she gives it, and the college she says she has committed to. Positions, town and every
 * other part are left unread.
 */

import { nameKey } from '../../domain/names/name-compare';

export interface ListedPlayer {
  /** The team heading she is under ("Academy West 16 National"); null for a row under none. */
  team: string | null;
  name: string;
  /** null where the row gives no class. */
  classYear: number | null;
  /** `https://my.sportsrecruits.com/athlete/<id>`. */
  url: string;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function unescape(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, code: string) => {
    if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? all;
    const n = code[1].toLowerCase() === 'x' ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
    return Number.isFinite(n) ? String.fromCodePoint(n) : all;
  });
}

const tidy = (s: string): string => unescape(s).replace(/\s+/g, ' ').trim();

/** The players of a club's list, in the page's order, each under her team heading. A page with no player link gives []. */
export function parseClubPlayerList(html: string): ListedPlayer[] {
  const out: ListedPlayer[] = [];
  const parts = html.split(/<h3\b[^>]*>/);
  parts.forEach((part, i) => {
    // Before the first heading there is no team; a heading's text is its link's.
    const head = i === 0 ? null : /^\s*(?:<a\b[^>]*>)?([^<]*)/.exec(part);
    const team = head && tidy(head[1]) !== '' ? tidy(head[1]) : null;
    for (const m of part.matchAll(/<a\b[^>]*href="(https:\/\/my\.sportsrecruits\.com\/athlete\/[a-z0-9_]+)"[^>]*>([^<]*)<\/a>/g)) {
      const label = tidy(m[2]);
      const withClass = /^(.*\S),\s*(\d{4})$/.exec(label);
      const name = withClass ? withClass[1].trim() : label;
      if (name === '') continue;
      out.push({ team, name, classYear: withClass ? Number(withClass[2]) : null, url: m[1] });
    }
  });
  return out;
}

export interface AthleteHead {
  /** The class the profile gives, or null. */
  classYear: number | null;
  /** The parts of the description after the class: positions, club, town, as the profile orders them. */
  parts: string[];
  /** The college of "Committed to …", in the profile's words; null for none. */
  commitment: string | null;
}

/** An athlete page's description line, read (the header). null for a page with none: not a profile, or a private one. */
export function parseAthleteHead(html: string): AthleteHead | null {
  const m = /<meta\s+name="description"\s+content="([^"]*)"/.exec(html);
  if (!m) return null;
  const parts = unescape(m[1])
    .split('•')
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p !== '');
  // The line opens with a sentence about the profile ("Watch Kaylin's recruiting video", or, with no video, "Review
  // Chloe's academic and athletic recruiting information"); a page whose line does not is not an athlete's profile.
  if (parts.length === 0 || !/\brecruiting (video|information)\b/i.test(parts[0])) return null;
  const rest = parts.slice(1);
  const year = rest.find((p) => /^\d{4}$/.test(p));
  const committed = rest.map((p) => /^Committed to (.+)$/i.exec(p)?.[1].trim()).find((c) => c !== undefined && c !== '');
  return { classYear: year === undefined ? null : Number(year), parts: rest.filter((p) => p !== year), commitment: committed ?? null };
}

/** One team of the club on a league roster, as the selection needs it. */
export interface RosterTeam {
  /** The club season ("2026-27"). */
  season: string;
  /** The team's roster address: what tells two teams apart. */
  url: string;
  /** The classes its age group admits (src/domain/clubs/club-recruiting.ts `classesOfTeam`). */
  classes: { first: number; last: number };
  /** Its players' names. */
  names: readonly string[];
}

/** A list player whose name is on the club's league rosters, with the classes those teams admit. */
export interface ListedOnRoster {
  player: ListedPlayer;
  /** The classes of each team that lists her name. */
  classes: { first: number; last: number }[];
}

/**
 * The list players to read a profile for (src/store/clubs/club-recruiting.ts, the rule and what the file is held to): one
 * whose name the list gives once and whose name is on a league roster of the club, on one team a season (a name on
 * two teams of a season may be two girls, and is left out), and whose class, where the list gives it, one of those
 * teams admits. A row with no class is kept for its profile to give one (`admitsClass`).
 */
export function selectListed(listed: readonly ListedPlayer[], teams: readonly RosterTeam[]): ListedOnRoster[] {
  const count = new Map<string, number>();
  for (const p of listed) count.set(nameKey(p.name), (count.get(nameKey(p.name)) ?? 0) + 1);
  const teamsOf = new Map<string, RosterTeam[]>();
  for (const t of teams) {
    for (const k of new Set(t.names.map(nameKey))) if (k !== '') (teamsOf.get(k) ?? teamsOf.set(k, []).get(k)!).push(t);
  }
  return listed.flatMap((player) => {
    const k = nameKey(player.name);
    if (k === '' || count.get(k) !== 1) return [];
    const on = teamsOf.get(k) ?? [];
    if (on.length === 0) return [];
    const seasons = new Map<string, Set<string>>();
    for (const t of on) (seasons.get(t.season) ?? seasons.set(t.season, new Set()).get(t.season)!).add(t.url);
    if ([...seasons.values()].some((urls) => urls.size > 1)) return [];
    const row = { player, classes: on.map((t) => t.classes) };
    return player.classYear === null || admitsClass(row, player.classYear) ? [row] : [];
  });
}

/** Whether one of the teams that list her name admits the class. */
export function admitsClass(row: ListedOnRoster, classYear: number): boolean {
  return row.classes.some((c) => classYear >= c.first && classYear <= c.last);
}
