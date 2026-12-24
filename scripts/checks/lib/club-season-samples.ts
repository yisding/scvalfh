/**
 * The NCVA league's pages that scripts/checks/smoke-server.sh and scripts/checks/a11y-axe.mjs sample (DESIGN §41.5), chosen from the
 * build's input (the event files as src/store/club-season/ncva.ts reads them, the clubs file through src/store/clubs/clubs.ts), never
 * from a server: an age group page (the one with the most standings lines), a round page (that age group's first
 * public round), a team page with players from the tracked rosters (the one with the most), a team page with none (the
 * empty state), a team entered under three rows (an 18s team in 18 Championship twice and in 18/17 League), or two
 * when no team has three; two club pages (item 6), the club with the most teams in the file and a club with teams
 * and no tracked player; and a day of play's page (the day with the most local matches, the page that weighs most: it
 * must hold its "teams you follow" list and the sentence that says it lists the local clubs' teams). Plus the counts of
 * each family and every former slug's redirect.
 *
 *   SCVAL_SPORT=volleyball node_modules/.bin/tsx scripts/checks/lib/club-season-samples.ts          # lines, for bash
 *   SCVAL_SPORT=volleyball node_modules/.bin/tsx scripts/checks/lib/club-season-samples.ts --json   # for a11y-axe.mjs
 *
 * Lines: `counts <age groups> <rounds> <teams> <days>`, then `sample <kind> <path> [<what it must hold>]`, then
 * `former <old path> <new path>`, then `nope <path>` (addresses in the families that must 404). Outside the volleyball
 * build: `counts 0 0 0 0` and the 404s alone.
 */
import {
  ageGroupParams,
  clubHasRecord,
  leagueEntries,
  roundParams,
  teamParams,
} from '../../../src/site/features/club-season/league/entries';
import { buildAgeGroupView } from '../../../src/site/features/club-season/league/age-group-view';
import { buildRoundView } from '../../../src/site/features/club-season/league/round-view';
import { teamSeasonPlayers } from '../../../src/site/features/club-season/league/team-players';
import { dayParams, buildDayView } from '../../../src/site/features/club-season/league/day-view';
import { dayIndex } from '../../../src/domain/club-season/club-day';
import { formerSlugRedirects, teamPath } from '../../../src/domain/club-season/addresses';
import { leagueOf } from '../../../src/domain/club-season/league-index';
import type { NcvaTeam } from '../../../src/domain/club-season/ncva-event-schema';
import { getClubAffiliations, getClubJvAffiliations } from '../../../src/store/clubs/clubs';

export interface LeagueSample {
  kind: 'age-group' | 'round' | 'team-players' | 'team-empty' | 'team-rows' | 'club-teams' | 'club-teams-empty' | 'day' | 'your-teams';
  path: string;
  /** A string the page must hold. */
  holds: string;
}

export function leagueSamples(): { counts: [number, number, number, number]; samples: LeagueSample[]; former: [string, string][]; nope: string[]; follow: { team: string; day: string } | null } {
  const ages = ageGroupParams();
  const rounds = roundParams();
  const teams = teamParams();
  const days = dayParams();
  const samples: LeagueSample[] = [];
  const entries = leagueEntries();
  const views = ages.map((a) => ({ a, view: buildAgeGroupView(a.season, a.key, a.ageGroup)! }));
  // The age group with the most standings lines over every event, and its own event's season and key from here on.
  const biggest = views.length === 0 ? undefined : views.reduce((m, x) => (x.view.standings.length > m.view.standings.length ? x : m));
  const entry = biggest && entries.find((e) => e.season === biggest.a.season && e.info.key === biggest.a.key);
  if (biggest && entry) {
    const { season } = entry;
    const key = entry.info.key;
    samples.push({ kind: 'age-group', path: `/club-season/${season}/${key}/${biggest.a.ageGroup}`, holds: 'id="standings"' });
    const round = rounds.find((r) => r.ageGroup === biggest.a.ageGroup && r.season === season && r.key === key);
    if (round) {
      const view = buildRoundView(round.season, round.key, round.ageGroup, round.round)!;
      const first = view.groups.flatMap((g) => g.pools).find((p) => p.kind === 'pool');
      samples.push({ kind: 'round', path: `/club-season/${season}/${key}/${round.ageGroup}/${round.round}`, holds: first ? `id="${first.anchor}"` : 'id="main"' });
    }
    // Each team page's players are its season's (every event it is in), read by its address.
    const withPlayers = entry.file.teams
      .filter((t) => teamPath(season, t, clubHasRecord) !== null)
      .map((t) => ({ t, players: teamSeasonPlayers(t.clubSlug!, season, t.slug) }));
    const most = withPlayers.reduce((m, x) => (x.players.length > m.players.length ? x : m), withPlayers[0]);
    if (most && most.players.length > 0) samples.push({ kind: 'team-players', path: teamPath(season, most.t, clubHasRecord)!, holds: `href="${most.players[0].school.href}"` });
    const none = withPlayers.find((x) => x.players.length === 0);
    if (none) samples.push({ kind: 'team-empty', path: teamPath(season, none.t, clubHasRecord)!, holds: 'is linked to this team' });
    const rows = withPlayers.map((x) => x.t).sort((a, b) => b.rows.length - a.rows.length)[0];
    if (rows && rows.rows.length > 1) samples.push({ kind: 'team-rows', path: teamPath(season, rows, clubHasRecord)!, holds: escapeHtml(rows.rows.at(-1)!.name) });
    // The club pages, the league's one home of a club (item 6): the club with the most teams in the file (its page the
    // longest team list) and the first club with teams and no tracked player (its teams beside the players' empty state).
    const teamsOf = new Map<string, NcvaTeam[]>();
    for (const t of entry.file.teams) if (t.clubSlug !== null && clubHasRecord(t.clubSlug)) teamsOf.set(t.clubSlug, [...(teamsOf.get(t.clubSlug) ?? []), t]);
    const clubs = [...teamsOf].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
    if (clubs[0]) samples.push({ kind: 'club-teams', path: `/clubs/${clubs[0][0]}`, holds: `href="${teamPath(season, clubs[0][1][0], clubHasRecord)}"` });
    const tied = new Set(withPlayers.filter((x) => x.players.length > 0).map((x) => x.t.clubSlug));
    const lone = clubs.find(([club]) => !tied.has(club) && getClubAffiliations(club).length + getClubJvAffiliations(club).length === 0);
    if (lone) samples.push({ kind: 'club-teams-empty', path: `/clubs/${lone[0]}`, holds: `href="${teamPath(season, lone[1][0], clubHasRecord)}"` });
  }
  // The day with the most local matches of the season's events: the day page that weighs most.
  const weight = (d: { season: string; date: string }) =>
    entries.filter((e) => e.season === d.season).reduce((n, e) => n + (dayIndex(leagueOf(e.file), clubHasRecord).days.get(d.date)?.local.length ?? 0), 0);
  const heaviest = days.length > 0 ? days.reduce((m, d) => (weight(d) > weight(m) ? d : m)) : null;
  let follow: { team: string; day: string } | null = null;
  if (heaviest) {
    const view = buildDayView(heaviest.season, heaviest.date)!;
    const day = `/club-season/${heaviest.season}/day/${heaviest.date}`;
    samples.push({ kind: 'day', path: day, holds: view.events[0].note.slice(0, 40) });
    // The axe follow runs: a team that plays that day, followed (its card and its starred name are rendered). `team` is
    // its follow entry (`<season>/<slug>`), what the list stores and the cards and names carry.
    if (view.teams.length > 0) follow = { team: view.teams[0].entry, day };
  }
  // The followed teams' page (noindex, no sitemap entry): its cards are in the HTML for every reader, hidden.
  if (entries.length > 0) samples.push({ kind: 'your-teams', path: '/club-season/your-teams', holds: 'data-club-card=' });
  const anyTeam = teams[0];
  const anyAge = ages[0];
  return {
    counts: [ages.length, rounds.length, teams.length, days.length],
    follow,
    samples,
    former: formerSlugRedirects(entries, clubHasRecord).map((r) => [r.source, r.destination]),
    nope: [
      '/club-season/2025-26/power-league/nope',
      '/club-season/2025-26/power-league/16/nope',
      '/club-season/1999-00/power-league/16',
      '/club-season/2025-26/nope/16',
      '/clubs/nope/2025-26/nope',
      '/club-season/2025-26/day/nope',
      '/club-season/2025-26/day/1999-01-01',
      '/club-season/1999-00/day/2026-01-10',
      '/club-season/2025-26/day',
      ...(anyTeam ? [`/clubs/${anyTeam.slug}/${anyTeam.season}/nope`, `/clubs/${anyTeam.slug}/1999-00/${anyTeam.team}`] : []),
      ...(anyAge ? [`/club-season/${anyAge.season}/${anyAge.key}/${anyAge.ageGroup}/nope`] : ['/club-season/2025-26/power-league/16']),
    ],
  };
}

/** A name as React writes it into HTML text. */
function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
}

const isMain = process.argv[1]?.endsWith('club-season-samples.ts');
if (isMain) {
  const s = leagueSamples();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(s));
  } else {
    console.log(`counts ${s.counts.join(' ')}`);
    for (const x of s.samples) console.log(`sample ${x.kind} ${x.path} ${x.holds}`);
    for (const [a, b] of s.former) console.log(`former ${a} ${b}`);
    for (const p of s.nope) console.log(`nope ${p}`);
  }
}
