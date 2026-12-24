#!/usr/bin/env tsx
/**
 * The next season's MaxPreps ids (DATA-SOURCES §1.1h; docs/season-rollover.md). Run once, by hand, when the season
 * rolls over.
 *
 *   pnpm discover-season
 *   pnpm discover-season --ssid <sportSeasonId>   pin the season explicitly
 *   pnpm discover-season --teams los-altos,mitty  probe these teams instead of one per division
 *   pnpm discover-season --help                   print usage, no request
 *
 * Reads the season ids from the state hub, resolves one team per division to its league, checks the league is that
 * season's, and prints a DIFF against the season constants (src/catalog/sports/) and the league files
 * (src/catalog/leagues/config/) with a ready-to-paste block. It NEVER writes a file: a wrong season id would silently
 * publish last year's table, so a person edits those files after reading the diff.
 *
 * A team's context is ~738 KB (its school's whole history), so the default pass moves ~13 MB and no scheduled job runs
 * this. A group with no league (the LA independents, DESIGN §24.9) is probed member by member: MaxPreps lists a league
 * for each, which is expected and never counted as a change, and a person checks that the school is still its only
 * field hockey team.
 */

import { MaxPrepsClient } from '../../src/ingest/sources/maxpreps/requests';
import { MaxPrepsError } from '../../src/ingest/sources/maxpreps/error';
import { TBA_TEAM_ID } from '../../src/ingest/sources/maxpreps/tba-rows';
import { ALL_DIVISIONS, isIndependentDivision } from '../../src/catalog/leagues/leagues';
import {
  ALL_SEASON_ID,
  BOOTSTRAP_URL,
  GENDER_SPORT,
  SEASON_LABEL,
  SEASON_YEAR,
  SPORT_SEASON_ID,
  TEAM_LEVEL,
} from '../../src/catalog/sports/current-season';
import { TEAMS, teamsInDivision } from '../../src/catalog/teams/teams';
import type { Team } from '../../src/model/team';
import { runCliIfMain } from '../lib/cli';
import { asText, readFlags, type FlagTable } from '../lib/flags';
import { requireMaxpreps } from '../../src/ingest/team-files/require-maxpreps';

const USAGE = `Usage: pnpm discover-season [--ssid <sportSeasonId>] [--teams <slug,slug,...>] [--help]

Next-season bootstrap: reads the MaxPreps state hub, resolves each division's league through
team-context/v1, asserts leagues/{id}/v1 agrees, and prints a diff plus a paste block. Never writes a file.

  --ssid <id>        pin the sportSeasonId instead of reading it from the hub
  --teams <slugs>    probe exactly these registry teams (default: one representative team per division,
                     about 738 KB each)
  --help, -h         print this text and exit without making any request
`;

interface Args {
  ssid: string | null;
  teams: string[] | null;
  help: boolean;
}

const FLAGS: FlagTable<Args> = {
  '--ssid': { to: 'ssid', read: asText },
  '--teams': { to: 'teams', read: (value) => value.split(',').map((s) => s.trim()).filter(Boolean) },
  '--help': { to: 'help', is: true },
  '-h': { to: 'help', is: true },
};

interface Row {
  slug: string;
  name: string;
  teamId: string;
  leagueId: string | null;
  leagueName: string | null;
  year: string | null;
  level: string | null;
  sportSeasonName: string | null;
  error: string | null;
}

const diffs: string[] = [];
function compare(label: string, ours: string | null, theirs: string | null | undefined): void {
  const t = theirs ?? null;
  if (t === null) {
    console.log(`  ${label}: (absent upstream) — ours ${ours ?? 'null'}`);
    return;
  }
  if (t === ours) {
    console.log(`  ${label}: unchanged (${t})`);
    return;
  }
  console.log(`  ${label}: CHANGED — ours ${ours ?? 'null'} → upstream ${t}`);
  diffs.push(`${label}: ${ours ?? 'null'} → ${t}`);
}

export async function main(argv: readonly string[]): Promise<number> {
  const notMaxpreps = requireMaxpreps('discover-season');
  if (notMaxpreps !== null) return notMaxpreps;
  const args = readFlags<Args>(argv, { ssid: null, teams: null, help: false }, FLAGS);
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  const client = new MaxPrepsClient({ onLog: (l) => console.log(`  ${l}`) });

  // ---- 1. the state hub
  console.log(`discover-season: reading ${BOOTSTRAP_URL}`);
  const boot = await client.getBootstrap();
  const ssid = args.ssid ?? boot.data.sportSeasonId;
  if (!ssid) {
    console.error(
      'FAILED: the hub page exposed no sportSeasonId. Pass one with --ssid after reading ' +
        '__NEXT_DATA__.query.ssid by hand.',
    );
    return 1;
  }
  console.log('\nseason keys from the hub:');
  compare('sportSeasonId', SPORT_SEASON_ID, boot.data.sportSeasonId);
  compare('allSeasonId', ALL_SEASON_ID, boot.data.allSeasonId);
  compare('genderSport', GENDER_SPORT, boot.data.genderSport);
  compare('teamLevel', TEAM_LEVEL, boot.data.teamLevel);
  if (args.ssid) console.log(`  (using --ssid ${args.ssid})`);

  // ---- 2. per-team league resolution
  const wanted: Team[] = args.teams
    ? TEAMS.filter((t) => args.teams?.includes(t.slug))
    : ALL_DIVISIONS.flatMap((d) => {
        const members = teamsInDivision(d.id);
        // The independents share no MaxPreps league (two sit in its Sunset table, three alone in their all-sports
        // leagues), so one of them says nothing about the others.
        if (isIndependentDivision(d.id)) return members;
        const rep = members.find((t) => t.dataCoverage !== 'none') ?? members[0];
        return rep ? [rep] : [];
      });
  if (wanted.length === 0) {
    console.error('FAILED: --teams matched no registry team.');
    return 1;
  }
  console.log(`\nresolving ${wanted.length} team context(s) at ~738 KB each — this is slow`);

  const rows: Row[] = [];
  for (const team of wanted) {
    try {
      const res = await client.getTeamContext(team.id, ssid);
      const d = res.data.teamData;
      rows.push({
        slug: team.slug,
        name: team.name,
        teamId: team.id,
        leagueId: d.leagueId ?? null,
        leagueName: d.leagueName ?? null,
        year: d.year ?? null,
        level: d.level ?? null,
        sportSeasonName: d.sportSeasonName ?? null,
        error: null,
      });
      console.log(
        `  ${team.slug.padEnd(18)} ${d.leagueName || '(no league)'} · ${d.year ?? '?'} · ${d.level ?? '?'}`,
      );
    } catch (err) {
      const message = err instanceof MaxPrepsError ? `${err.message} (${err.httpStatus ?? '-'})` : (err as Error).message;
      rows.push({
        slug: team.slug,
        name: team.name,
        teamId: team.id,
        leagueId: null,
        leagueName: null,
        year: null,
        level: null,
        sportSeasonName: null,
        error: message,
      });
      console.log(`  ${team.slug.padEnd(18)} ERROR ${message}`);
    }
  }

  // ---- 3. group by leagueId and assert each league's own metadata
  const byLeague = new Map<string, { name: string; slugs: string[] }>();
  for (const row of rows) {
    // MaxPreps gives a team with no league this season the all-zero GUID (the five Orange County Sunset
    // teams in 2026-27): that is "no league", never a league to read metadata for.
    if (!row.leagueId || row.leagueId === TBA_TEAM_ID) continue;
    const entry = byLeague.get(row.leagueId) ?? { name: row.leagueName ?? '', slugs: [] };
    entry.slugs.push(row.slug);
    if (!entry.name && row.leagueName) entry.name = row.leagueName;
    byLeague.set(row.leagueId, entry);
  }

  console.log('\nleagues discovered:');
  const resolved: Array<{ leagueId: string; name: string; slugs: string[]; ok: boolean }> = [];
  // SEASON_LABEL comes from `leagues/{id}/v1`.sportSeasonName, NOT from team-context, which spells
  // the same season differently ("Girls Field Hockey Varsity Fall 26-27").
  let sportSeasonName: string | null = null;
  for (const [leagueId, entry] of [...byLeague.entries()].sort((a, b) => b[1].slugs.length - a[1].slugs.length)) {
    let ok = false;
    let detail = '';
    try {
      const meta = await client.getLeagueMeta(leagueId);
      if (!sportSeasonName && meta.data.sportSeasonName) sportSeasonName = meta.data.sportSeasonName;
      ok = meta.data.sportSeasonId === ssid;
      detail = `year ${meta.data.year} · ssid ${ok ? 'matches' : `MISMATCH (${meta.data.sportSeasonId})`}`;
    } catch (err) {
      detail = `league metadata unreadable: ${(err as Error).message}`;
    }
    console.log(`  ${leagueId}  ${entry.name}  (${entry.slugs.length} teams) — ${detail}`);
    console.log(`      ${entry.slugs.join(', ')}`);
    resolved.push({ leagueId, name: entry.name, slugs: entry.slugs, ok });
  }

  const noLeague = rows.filter((r) => (!r.leagueId || r.leagueId === TBA_TEAM_ID) && !r.error).map((r) => r.slug);
  if (noLeague.length) console.log(`  (no leagueName — independents or not fielding: ${noLeague.join(', ')})`);
  const failed = rows.filter((r) => r.error);
  if (failed.length) console.log(`  (failed: ${failed.map((r) => r.slug).join(', ')})`);

  // ---- 4. the diff against src/catalog/leagues/config/ (match by maxprepsLeagueId, guess by maxprepsName)
  console.log('\ndiff against the src/catalog/leagues/config/ divisions:');
  const guesses = new Map<string, { leagueId: string; name: string } | null>();
  for (const division of ALL_DIVISIONS) {
    const probed = wanted.some((t) => t.division === division.id);
    if (isIndependentDivision(division.id)) {
      // Each independent has a MaxPreps league upstream (Bonita and Chaminade the Sunset; the other three each
      // the only field hockey team in their all-sports league: src/catalog/leagues/config/field-hockey/independents.ts
      // INDEPENDENTS), so one is expected.
      // Whether the grouping still holds is a question for a human: a league's MaxPreps standings page lists
      // every field hockey team it has.
      const members = rows.filter((r) => wanted.some((t) => t.slug === r.slug && t.division === division.id));
      if (members.length === 0) {
        console.log(`  ${division.id}: a group with no league, not probed (no --teams member is in this division)`);
      } else {
        console.log(`  ${division.id}: a group with no league; check by hand that each is still its league's only field hockey team:`);
        for (const r of members) {
          console.log(`      ${r.slug}: ${r.error ? `failed (${r.error})` : `${r.leagueName || '(no league)'} ${r.leagueId ?? ''}`.trim()}`);
        }
      }
      guesses.set(division.id, null);
      continue;
    }
    if (division.maxprepsLeagueId === null) {
      // Config says MaxPreps publishes no table for this division (the San Diego Section's Valley in
      // 2026-27: none of its members carries a MaxPreps league). Steps 03 and 04 skip it; here we only
      // say whether a probed member now carries a league, so a human can decide whether one appeared.
      const memberLeagues = rows.filter((r) => r.leagueId && r.leagueId !== TBA_TEAM_ID && wanted.some((t) => t.slug === r.slug && t.division === division.id));
      if (!probed) {
        console.log(`  ${division.id}: no MaxPreps table in config, not probed (no --teams member is in this division)`);
      } else if (memberLeagues.length === 0) {
        console.log(`  ${division.id}: no MaxPreps table in config, and no probed member carries a league upstream — unchanged`);
      } else {
        const named = memberLeagues.map((r) => `${r.slug}: ${r.leagueName || '(unnamed)'} ${r.leagueId}`).join('; ');
        diffs.push(`${division.id}: config has no MaxPreps table, but probed members now carry a league (${named}) — check by hand`);
        console.log(`  ${division.id}: no MaxPreps table in config, but upstream lists ${named}`);
      }
      guesses.set(division.id, null);
      continue;
    }
    const match = resolved.find((r) => r.leagueId === division.maxprepsLeagueId);
    if (match) {
      console.log(`  ${division.id}: maxprepsLeagueId unchanged (${division.maxprepsLeagueId}) — ${match.slugs.length} probed team(s)`);
      if (match.name !== division.maxprepsName) {
        diffs.push(`${division.id} maxprepsName: ${division.maxprepsName} → ${match.name}`);
        console.log(`    name CHANGED: ${division.maxprepsName} → ${match.name}`);
      }
      guesses.set(division.id, { leagueId: match.leagueId, name: match.name });
    } else if (!probed) {
      // A --teams probe that skipped this division says nothing about its league id.
      console.log(`  ${division.id}: not probed (no --teams member is in this division)`);
      guesses.set(division.id, null);
    } else {
      const guess = resolved.find((r) => r.name.toLowerCase() === (division.maxprepsName ?? '').toLowerCase());
      diffs.push(
        `${division.id} maxprepsLeagueId: ${division.maxprepsLeagueId} → ${guess ? guess.leagueId : 'NOT FOUND — look it up by hand'}`,
      );
      console.log(
        `  ${division.id}: maxprepsLeagueId CHANGED — ours ${division.maxprepsLeagueId}, upstream ${guess ? `${guess.leagueId} (${guess.name})` : 'not found'}`,
      );
      guesses.set(division.id, guess ? { leagueId: guess.leagueId, name: guess.name } : null);
    }
  }

  console.log('\n--- paste into FIELD_HOCKEY_GIRLS_SEASON in src/catalog/sports/field-hockey.ts (after checking every line) ---');
  console.log(`  year: '${rows.find((r) => r.year)?.year ?? SEASON_YEAR}',`);
  console.log(`  label: '${sportSeasonName ?? SEASON_LABEL}',`);
  console.log(`  sportSeasonId: '${ssid}',`);
  console.log(`  allSeasonId: '${boot.data.allSeasonId ?? ALL_SEASON_ID}',`);
  console.log(`  genderSport: '${boot.data.genderSport ?? GENDER_SPORT}',`);
  console.log(`  level: '${boot.data.teamLevel ?? TEAM_LEVEL}',`);
  console.log('--- end paste block ---');

  console.log('\n--- divisions block for src/catalog/leagues/config/field-hockey/<league>.ts (only the two MaxPreps fields per division) ---');
  for (const division of ALL_DIVISIONS) {
    const g = guesses.get(division.id) ?? null;
    console.log(`  // ${division.id}`);
    if (!g && division.maxprepsLeagueId === null) {
      console.log('  maxprepsLeagueId: null, maxprepsName: null, maxprepsSlug: null, // unchanged: MaxPreps publishes no table');
      continue;
    }
    console.log(`  maxprepsLeagueId: '${g?.leagueId ?? division.maxprepsLeagueId}',${g ? '' : ' // unchanged: not resolved this run'}`);
    console.log(`  maxprepsName: '${g?.name ?? division.maxprepsName}',`);
  }
  console.log('--- end divisions block ---');

  console.log(
    `\n${diffs.length === 0 ? 'NO CHANGES: the season constants still match upstream.' : `${diffs.length} change(s) to apply:`}`,
  );
  for (const d of diffs) console.log(`  - ${d}`);
  console.log(
    '\nAlso check by hand: the registry in src/catalog/teams/registry/field-hockey/ (membership comes from each league\'s alignment ' +
      'source, LeagueConfig.alignmentSource, not from these leagueIds), CCS.keyDates, each league\'s keyDates and the ' +
      'postseason dates. Provenance by league: SCVAL from the two scval.com PDFs, BVAL/PCAL/MCAL from their bundled ' +
      'official documents, EAL from MaxPreps\' table and league flag, the Sunset from MaxPreps\' 2024-25 and 2025-26 ' +
      'Sunset tables, City/North County/Metro from the CIF-SDS League Alignment, the LA independents ' +
      'from each school\'s MaxPreps team page (each the only field hockey team in its all-sports league).',
  );
  return 0;
}

runCliIfMain(import.meta.url, main);
