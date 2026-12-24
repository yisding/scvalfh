/**
 * Every expectation the test suite holds of a kept club-roster copy as it is on disk (data/<sport>/club-rosters.json),
 * in one place, so the copy as committed and the copies the weekly roster check could commit
 * (.github/workflows/update-club-rosters-volleyball.yml) are held to the same list:
 * tests/data/club-rosters-file.test.ts runs it on each sport's committed copy, one `it` per group, and
 * tests/scripts/moved-club-ties.test.ts on copies built from volleyball's the way the weekly run builds them (a player
 * leaves, a carried roster refills, a new read date, stale citations of every kind). A test that wants to ask something
 * more of the live copy adds it here, or it is a test the weekly run can turn red.
 *
 * Only invariants, true of any copy the fetch and `pnpm moved-club-ties:volleyball --write` can write: nothing counts
 * what the copy holds today (its carried teams, its stale citations, its read date). What a copy must back is decided
 * by one rule, src/ingest/club-rosters/moved-ties.ts `checkCitations`; this asks it, and asks every problem it finds to
 * be stored. What does not depend on the copy (the tie's own quote and fields) is asked of every citation always,
 * stored or not.
 *
 * Returns the failures by group (an empty list is a group that holds), not `expect` calls, so a built copy that SHOULD
 * fail (its stored list removed, a wrong tie added) can be shown to.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ClubRostersFileSchema, clubKey, rosterName, rosterSource } from '../../src/ingest/club-rosters/club-rosters';
import type { ClubRostersFile } from '../../src/ingest/club-rosters/club-rosters';
import { birthYearClassYears } from '../../src/ingest/club-rosters/roster-class-years';
import { isAnotherFormOf } from '../../src/ingest/player-registry/name-forms';
import { describeChange } from '../../src/ingest/club-rosters/club-rosters-change';
import type { ClubsView } from '../../src/domain/clubs/clubs-schema';
import {
  checkCitations,
  copyText,
  findCarriedTies,
  findMovedTies,
  staleCitationsOf,
} from '../../src/ingest/club-rosters/moved-ties';
import { nameKey } from '../../src/domain/names/name-compare';
import { recaseName } from '../../src/domain/names/recase-name';
import { rosterTeamId } from '../../src/domain/clubs/tm2-roster-address';
import { eventUrl, rosterUrl } from '../../src/ingest/sources/tm2sign/requests';

export type CopySport = 'soccer' | 'volleyball' | 'basketball' | 'field-hockey';
export type ClubsForCopy = Pick<ClubsView, 'season' | 'clubs' | 'affiliations' | 'jvAffiliations'>;

const shownBySport = new Map<string, Map<string, string>>();
/**
 * The name the site shows for `name` on `slug`'s rosters in `sport` (data/<sport>/team-rosters.json `shownName`: the
 * nickname in quotes, src/domain/names/name-parts.ts), else `name`. Read from the sport's file, as these checks run
 * over every sport's data whichever sport the build is.
 */
export function shownNameIn(sport: string, slug: string, name: string): string {
  let shown = shownBySport.get(sport);
  if (shown === undefined) {
    const file = JSON.parse(readFileSync(join(__dirname, '..', '..', 'data', sport, 'team-rosters.json'), 'utf8')) as {
      teams: Array<{ slug: string } & Partial<Record<'varsity' | 'jv', { players: Array<{ name: string; shownName?: string | null }> } | null>>>;
    };
    shown = new Map();
    for (const t of file.teams) for (const l of ['varsity', 'jv'] as const) for (const p of t[l]?.players ?? []) if (p.shownName) shown.set(`${t.slug}\n${p.name}`, p.shownName);
    shownBySport.set(sport, shown);
  }
  return shown.get(`${slug}\n${name}`) ?? name;
}

/** The groups, in the order tests/data/club-rosters-file.test.ts names them. */
export const COPY_CHECKS = ['contract', 'season', 'player fields', 'club map', 'addresses', 'citations', 'as written', 'carried', 'content key'] as const;
export type CopyCheck = (typeof COPY_CHECKS)[number];

/** The sources each sport's rosters are read from, for the three with one kind of page per source. */
export const COPY_SOURCES: Readonly<Record<CopySport, readonly string[] | undefined>> = {
  soccer: undefined,
  volleyball: ['tm2'],
  basketball: ['passport', 'circuitstats'],
  'field-hockey': ['sportsrecruits', 'club-site'],
};

/** The groups that apply to a sport's copy. */
export function copyChecksFor(sport: CopySport): CopyCheck[] {
  return COPY_CHECKS.filter((c) => {
    if (c === 'citations') return sport !== 'soccer';
    if (c === 'addresses' || c === 'as written' || c === 'carried' || c === 'content key') return sport === 'volleyball';
    return true;
  });
}

const READ_ON = /read on \d{4}-\d{2}-\d{2}/;

/**
 * The failures of each group that applies to `sport`, for the copy whose text is `text`, against clubs.json as the
 * pages read it.
 */
export function copyFailures(sport: CopySport, text: string, clubs: ClubsForCopy): Record<CopyCheck, string[]> {
  const out = Object.fromEntries(copyChecksFor(sport).map((c) => [c, [] as string[]])) as Record<CopyCheck, string[]>;
  const fail = (c: CopyCheck, msg: string) => void out[c].push(msg);
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text) as Record<string, unknown>;
  } catch (e) {
    for (const c of copyChecksFor(sport)) fail(c, `not JSON: ${String(e)}`);
    return out;
  }
  const parsed = ClubRostersFileSchema.safeParse(raw);
  if (!parsed.success) {
    fail('contract', parsed.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
    for (const c of copyChecksFor(sport)) if (c !== 'contract') fail(c, 'not checked: the copy fails its contract');
    return out;
  }
  const file: ClubRostersFile = parsed.data;
  const ties = [...clubs.affiliations, ...(clubs.jvAffiliations ?? [])];

  // This season's, from its own sources, keeping only players who can be in high school now.
  if (file.season !== clubs.season) fail('season', `season ${file.season}, clubs.json's ${clubs.season}`);
  if (file.teams.length === 0) fail('season', 'no teams');
  const sources = COPY_SOURCES[sport];
  if (sources) {
    const have = [...new Set(file.teams.map((t) => rosterSource(t)))].sort();
    if (have.join() !== [...sources].sort().join()) fail('season', `sources ${have.join(', ')}, not ${sources.join(', ')}`);
  }
  const first = 2000 + Number(file.season.slice(3));
  for (const t of file.teams) {
    for (const p of t.players) {
      if (p.gradYear === null) continue;
      if (p.gradYear > first + 3) fail('season', `${t.teamName}: ${rosterName(p)} graduates ${p.gradYear}`);
      // A soccer league roster keeps a graduate its page still lists; the other sports' copies hold this season's
      // classes only.
      if (sport !== 'soccer' && p.gradYear < first) fail('season', `${t.teamName}: ${rosterName(p)} graduated ${p.gradYear}`);
    }
    for (const y of t.classYears ?? []) if (y < first || y > first + 3) fail('season', `${t.teamName}: class ${y}`);
    if (t.birthYears && birthYearClassYears(t.birthYears).first > first + 3) fail('season', `${t.teamName}: born ${t.birthYears.join('/')}`);
  }

  // Nothing but a name, a class year, a position and the roster label for a player; and in volleyball's copy, whose
  // NCVA rosters a team page lists, her jersey number there (DESIGN §43.5).
  const keys = [...new Set(file.teams.flatMap((t) => t.players.flatMap((p) => Object.keys(p))))].filter((k) => !(sport === 'volleyball' && k === 'number')).sort();
  if (keys.join() !== 'firstName,gradYear,lastName,playerType,position') fail('player fields', `a player keeps ${keys.join(', ')}`);

  // A club maps only to a record clubs.json has, and only a club the copy holds.
  const slugs = new Set(clubs.clubs.map((c) => c.slug));
  const held = new Set(file.teams.map((t) => clubKey(t)));
  if (Object.keys(file.clubSlugs).length === 0) fail('club map', 'clubSlugs is empty');
  for (const [key, slug] of Object.entries(file.clubSlugs)) {
    if (!held.has(key)) fail('club map', `club ${key} is mapped but the copy holds no team of it: remove the entry`);
    if (!slugs.has(slug)) fail('club map', `club ${key} maps to ${slug}, which clubs.json has no record of`);
  }

  if (sport === 'volleyball') {
    // TM2Sign's addresses as src/ingest/sources/tm2sign/ writes them.
    for (const t of file.teams) {
      if (t.url !== rosterUrl(t.teamId as number) || rosterTeamId(t.url) !== t.teamId) fail('addresses', `${t.teamName}: ${t.url} is not team ${t.teamId}'s roster address`);
    }
    for (const l of file.leagues) if (l.eventId !== undefined && l.url !== eventUrl(l.eventId)) fail('addresses', `${l.id}: ${l.url}`);
    if (!file.leagues.some((l) => l.eventId !== undefined)) fail('addresses', 'no league with an event id');
  }

  if (sport !== 'soccer') {
    // Every citation the copy answers for: the tie's own form always, and each problem the one rule finds stored.
    const stored = new Set((file.staleCitations ?? []).map((c) => `${c.playerId}\n${c.url}\n${c.kind}`));
    for (const { tie: a, source: s, team, problems } of checkCitations(ties, file)) {
      const label = `${a.teamSlug} / ${a.fullName} (${a.club}, ${a.status}) cites ${team?.teamName ?? s.url}`;
      // A roster that lists the player under another form of the name (src/domain/clubs/clubs-schema.ts `rosterName`)
      // names it on the source.
      if (s.rosterName !== undefined && !isAnotherFormOf(a.fullName, s.rosterName) && !isAnotherFormOf(shownNameIn(sport, a.teamSlug, a.fullName), s.rosterName)) fail('citations', `${label}: ${s.rosterName} is not another form of ${a.fullName}`);
      if (rosterTeamId(s.url) !== null) {
        // A TM2Sign roster states no class year: the tie's quote names the team and the age group, then the row as
        // "Last, First". That row is the tied player's (her name as the site spells it, after NAME_SPELLINGS): another
        // player on the roster never stands in for her.
        const quote = s.quote ?? '';
        const [last, firstName] = quote.slice(quote.indexOf(' | ') + 3).split(', ');
        if (nameKey(recaseName(`${firstName} ${last}`)) !== nameKey(s.rosterName ?? a.fullName)) fail('citations', `${label}: the quote names another player (${quote})`);
        if ((s.statedClassYear ?? null) !== null) fail('citations', `${label}: a TM2Sign roster states no class year, the source says ${s.statedClassYear}`);
      }
      for (const kind of problems) {
        if (!stored.has(`${a.playerId}\n${s.url}\n${kind}`)) fail('citations', `${label}: ${kind} ${s.url}, not in staleCitations (pnpm moved-club-ties:${sport} --write stores it; a tie added by hand must be backed by the copy)`);
      }
    }
  }

  if (sport === 'volleyball') {
    // As `pnpm moved-club-ties:volleyball --write` writes it: writing the stored list again changes no byte (its
    // format, the key's place, the list sorted and without repeats, the key left out when empty). A stored entry that
    // is no longer a finding (a person moved the tie) is allowed; the next weekly write drops it.
    const stored = file.staleCitations ?? [];
    if (copyText(raw, staleCitationsOf(stored.map((c) => ({ playerId: c.playerId, url: c.url, kinds: [c.kind] })))) !== text) {
      fail('as written', 'the copy is not as pnpm moved-club-ties:volleyball --write writes it (its format, the place of staleCitations, or a stored list unsorted or repeated)');
    }

    // Carried-forward teams: the fetch's note says so, with no read date in it, and a tie resting on one is no finding.
    const carriedTeams = file.teams.filter((t) => t.carriedForward);
    const note = file.notes.filter((n) => n.startsWith('Carried forward '));
    if (carriedTeams.length > 0 && note.length !== 1) fail('carried', `${carriedTeams.length} carried teams, ${note.length} carry notes`);
    if (carriedTeams.length === 0 && note.length > 0) fail('carried', 'a carry note and no carried team');
    for (const n of note) if (READ_ON.test(n)) fail('carried', `the carry note dates a read: ${n}`);
    const findings = new Set(findMovedTies(ties, file).map((f) => `${f.playerId}\n${f.url}`));
    // The cited team as checkCitations finds it: by address, else by the row id in it (a citation may spell the id
    // "09201").
    const citedTeam = (url: string) => file.teams.find((t) => t.url === url) ?? file.teams.find((t) => rosterTeamId(url) !== null && rosterTeamId(t.url) === rosterTeamId(url));
    for (const c of findCarriedTies(ties, file)) {
      if (!citedTeam(c.url)?.carriedForward) fail('carried', `${c.fullName}: ${c.url} is not carried`);
      if (findings.has(`${c.playerId}\n${c.url}`)) fail('carried', `${c.fullName}: ${c.url} is both carried and a finding`);
    }

    // The content key: the same copy read a week later (its read time and its notes' dates moved) is no change.
    if (!file.notes.some((n) => READ_ON.test(n))) fail('content key', 'no note dates its read');
    const day = new Date(Date.parse(file.fetchedAt) + 7 * 86_400_000).toISOString();
    const later = { ...file, fetchedAt: day, notes: file.notes.map((n) => n.replace(/read on \d{4}-\d{2}-\d{2}/g, `read on ${day.slice(0, 10)}`)) };
    const change = describeChange(file, later);
    if (change.changed || change.shrunk.length > 0 || change.rosters.added + change.rosters.dropped + change.rosters.changed > 0) {
      fail('content key', `the copy a week later reads as a change: ${JSON.stringify(change)}`);
    }
  }
  return out;
}
