/**
 * The snapshot-level invariants (checkAgainstConfig): every id, count and cross-reference in a
 * snapshot checked against the config and the team registry, each failure a named issue with a path.
 * SnapshotSchema is the shapes (src/domain/snapshot/snapshot-schema.ts) refined by these checks.
 */

import { z } from 'zod';

import { classifyGame } from '../games/classify';
import { CCS, SECTIONS } from '../../catalog/leagues/config/sections';
import { mustHaveWinner } from '../postseason/tied-final';
import { CCS_LEAGUE_IDS, LEAGUES, findDivision, findLeague, getSection } from '../../catalog/leagues/leagues';
import { statusesOf } from '../../catalog/leagues/league-rules';
import { SnapshotObject } from './snapshot-schema';
import { TEAMS, getTeamBySlug } from '../../catalog/teams/teams';
import type { DivisionId } from '../../model/ids';
import type { Snapshot } from '../../model/snapshot';
import type { TiebreakStage } from '../../model/standings';
import { resolveResult } from '../results/resolve-result';
import { CIFSDS_ID_RE, OFFICIAL_ID_RE, SBLIVE_ID_RE } from './schema/ids';

type Ctx = z.RefinementCtx;

function issue(ctx: Ctx, path: Array<string | number>, message: string): void {
  ctx.addIssue({ code: 'custom', path, message });
}

/** Every chain stage a league may print as `resolvedBy`, plus 'points' (and 'play-in' for a tournament league). */
function allowedStages(leagueId: string): ReadonlySet<TiebreakStage> {
  const league = findLeague(leagueId);
  const out = new Set<TiebreakStage>(['points']);
  if (!league) return out;
  for (const s of league.rules.tiebreaks.default) out.add(s);
  for (const chain of Object.values(league.rules.tiebreaks.byBucketStart ?? {})) {
    for (const s of chain ?? []) out.add(s);
  }
  if (league.postseason.kind === 'league-tournament') out.add('play-in');
  return out;
}

/** The snapshot against the configuration: the ten numbered checks below. */
function checkAgainstConfig(s: z.infer<typeof SnapshotObject>, ctx: Ctx): void {
  // 1. teams = the registry, as sets AND in order; slug and abbr unique.
  const ids = s.teams.map((t) => t.id);
  const registry = TEAMS.map((t) => t.id);
  const missing = registry.filter((x) => !ids.includes(x));
  const extra = ids.filter((x) => !registry.includes(x));
  if (missing.length || extra.length || ids.join('|') !== registry.join('|')) {
    const slugOf = (x: string) => TEAMS.find((t) => t.id === x)?.slug ?? x;
    issue(
      ctx,
      ['teams'],
      `teams do not equal the registry (missing: ${missing.map(slugOf).join(', ') || 'none'}, extra: ${extra.join(', ') || 'none'}${missing.length || extra.length ? '' : '; order differs'})`,
    );
  }
  if (new Set(s.teams.map((t) => t.slug)).size !== s.teams.length) issue(ctx, ['teams'], 'duplicate team slug');
  if (new Set(s.teams.map((t) => t.abbr)).size !== s.teams.length) issue(ctx, ['teams'], 'duplicate team abbr');

  // 2. leagues, divisions, sections, per-division counts.
  const perDivision = new Map<string, number>();
  s.teams.forEach((t, i) => {
    const league = findLeague(t.league);
    if (!league) {
      issue(ctx, ['teams', i, 'league'], `unknown league ${t.league}`);
      return;
    }
    if (!league.divisions.some((d) => d.id === t.division)) {
      issue(ctx, ['teams', i, 'division'], `division ${t.division} is not in ${t.league}`);
    }
    if (t.section !== league.sectionId) issue(ctx, ['teams', i, 'section'], `section ${t.section} is not ${league.sectionId}`);
    perDivision.set(t.division, (perDivision.get(t.division) ?? 0) + 1);
  });
  for (const league of LEAGUES) {
    for (const d of league.divisions) {
      const n = perDivision.get(d.id) ?? 0;
      if (n !== d.expectedTeams) issue(ctx, ['teams'], `${d.id} has ${n} teams, expected ${d.expectedTeams}`);
    }
  }

  // 3. standings: one per team, division, points under the team's league, resolvedBy, status.
  const teamById = new Map(s.teams.map((t) => [t.id, t]));
  if (s.standings.length !== s.teams.length) issue(ctx, ['standings'], 'standings row count != team count');
  const seenStanding = new Set<string>();
  s.standings.forEach((r, i) => {
    if (seenStanding.has(r.teamId)) issue(ctx, ['standings', i], `duplicate standings row for ${r.slug}`);
    seenStanding.add(r.teamId);
    const team = teamById.get(r.teamId);
    if (!team) {
      issue(ctx, ['standings', i], `standings rows do not match the team registry (${r.slug})`);
      return;
    }
    if (r.division !== team.division) issue(ctx, ['standings', i, 'division'], `${r.slug}: division ${r.division} != ${team.division}`);
    const league = findLeague(team.league);
    if (!league) return;
    const p = league.rules.points;
    for (const key of ['computed', 'overall'] as const) {
      const c = r[key];
      if (c.pts !== p.win * c.w + p.tie * c.t + p.loss * c.l) {
        issue(ctx, ['standings', i, key, 'pts'], `pts is not ${p.win}w + ${p.tie}t under ${league.id}`);
      }
    }
    if (!allowedStages(team.league).has(r.tiebreak.resolvedBy)) {
      issue(ctx, ['standings', i, 'tiebreak', 'resolvedBy'], `${r.slug}: ${r.tiebreak.resolvedBy} is not a ${league.id} stage`);
    }
    if (r.hasReportedResults && !statusesOf(league.id).includes(r.playoffStatus)) {
      issue(ctx, ['standings', i, 'playoffStatus'], `${r.slug}: ${r.playoffStatus} is not a ${league.id} status`);
    }
  });
  for (const t of s.teams) {
    if (!seenStanding.has(t.id)) issue(ctx, ['standings'], `standings rows do not match the team registry (missing ${t.slug})`);
  }

  // 4. games.
  const degraded = new Set<DivisionId>();
  for (const h of s.leagueHealth) {
    for (const d of h.divisions) if (d.classification === 'fallback-contest-type') degraded.add(d.divisionId);
  }
  const contestIds = new Set<string>();
  const countedFixtures = new Map<string, string>();
  s.games.forEach((g, i) => {
    if (contestIds.has(g.contestId)) issue(ctx, ['games', i, 'contestId'], `duplicate contestId in games (${g.contestId})`);
    contestIds.add(g.contestId);
    for (const side of ['home', 'away'] as const) {
      const slug = g[side].slug;
      if (slug !== null && !getTeamBySlug(slug)) issue(ctx, ['games', i, side, 'slug'], `game side references an unknown slug (${slug})`);
    }
    if (g.leagueDivision !== null) {
      const ok = [g.home, g.away].every((side) => {
        const t = side.slug ? getTeamBySlug(side.slug) : undefined;
        return t?.division === g.leagueDivision;
      });
      if (!ok) issue(ctx, ['games', i, 'leagueDivision'], `leagueDivision ${g.leagueDivision} but a side is not a member`);
    }
    const expected = classifyGame(g, { degradedDivisions: degraded });
    if (g.countsFor !== expected) {
      issue(ctx, ['games', i, 'countsFor'], `countsFor ${g.countsFor} != classifyGame ${expected} (${g.contestId})`);
    }
    if (g.countsFor !== null && g.countsFor !== g.leagueDivision) {
      issue(ctx, ['games', i, 'countsFor'], 'countsFor differs from leagueDivision');
    }
    if (g.official) {
      const d = findDivision(g.official.division);
      if (!d) issue(ctx, ['games', i, 'official', 'division'], `unknown division ${g.official.division}`);
      else if (d.official.mode === 'none') {
        issue(ctx, ['games', i, 'official', 'division'], `${d.id} publishes no official schedule; a game cannot carry an official stamp for it`);
      } else if (g.official.source !== d.official.source) {
        issue(ctx, ['games', i, 'official', 'source'], `official source ${g.official.source} is not ${d.official.source}`);
      }
    }
    // 'SO' only between two teams of a section that decides a level varsity game by shootout (SectionConfig.
    // shootout: the Northern Section's 1 v 1s, the San Diego Section's shootout, which covers games between its
    // conferences too), or in a game that must have a winner (a postseason game; a sport with no ties:
    // src/domain/postseason/tied-final.ts); without a tally, a level score flagged W/L. Keyed on the section, as src/ingest/sources/maxpreps/games.ts is.
    if (g.decider === 'SO') {
      const home = g.home.slug ? getTeamBySlug(g.home.slug) : undefined;
      const away = g.away.slug ? getTeamBySlug(g.away.slug) : undefined;
      const section = home && away && home.section === away.section ? getSection(home.section) : undefined;
      if (mustHaveWinner(g)) {
        // A postseason or tournament game, or any game of a sport with no ties, marked W and L on a level score
        // is the marked side's win in any section (src/domain/postseason/tied-final.ts).
      } else if (!section?.shootout) {
        issue(ctx, ['games', i, 'decider'], `decider SO but the sides are not two teams of a section that decides level games by shootout, and the game is not one that must have a winner (${g.contestId})`);
      }
      if (g.shootout === null) {
        const flags = [g.home.result, g.away.result].sort().join('');
        if (g.home.score !== g.away.score || flags !== 'LW') {
          issue(ctx, ['games', i, 'decider'], `decider SO without a tally needs a level score flagged W/L (${g.contestId})`);
        }
      }
    }
    // A recorded result is exactly what src/domain/results/result.ts resolves from the game: the record cannot drift
    // from the score, flags, decider and tally it summarizes.
    if (g.result) {
      const now = resolveResult(g);
      if (!now || now.winner !== g.result.winner || now.ending !== g.result.ending || now.certainty !== g.result.certainty || now.basis !== g.result.basis) {
        issue(ctx, ['games', i, 'result'], `result is not what resolveResult gives (${g.contestId})`);
      }
    }
    if (g.provenance.shootoutSource && (g.shootout === null || g.decider !== 'SO')) {
      issue(ctx, ['games', i, 'provenance', 'shootoutSource'], 'a shootout source without a shootout tally');
    }
    if (SBLIVE_ID_RE.test(g.contestId)) {
      if (g.provenance.scores !== 'sblive') issue(ctx, ['games', i, 'provenance', 'scores'], 'a sblive: game must carry sblive scores');
      if (g.urls.maxpreps !== null) issue(ctx, ['games', i, 'urls', 'maxpreps'], 'a sblive: game has no MaxPreps URL');
      if (!g.urls.sblive) issue(ctx, ['games', i, 'urls', 'sblive'], 'a sblive: game needs its si.com URL');
      if (g.provenance.backfill?.rule !== 'absent-fixture') {
        issue(ctx, ['games', i, 'provenance', 'backfill'], "a sblive: game needs backfill rule 'absent-fixture'");
      }
    }
    if (g.provenance.backfill && g.provenance.scores !== 'sblive') {
      issue(ctx, ['games', i, 'provenance', 'scores'], 'a backfilled game must carry sblive scores');
    }
    // The San Diego Section's bracket sheet (src/ingest/crosscheck/sds-sheet-results.ts): a sheet score always says how it
    // got there and links the sheet, and a `cifsds:` game is a sheet game MaxPreps has no contest for.
    if ((g.provenance.scores === 'cifsds-sheet') !== (g.provenance.sectionSheet !== undefined)) {
      issue(ctx, ['games', i, 'provenance', 'sectionSheet'], 'a cifsds-sheet score needs its sectionSheet record, and only it has one');
    }
    if (g.provenance.scores === 'cifsds-sheet' && !g.urls.cifsds) {
      issue(ctx, ['games', i, 'urls', 'cifsds'], 'a cifsds-sheet score needs the bracket sheet URL');
    }
    if (CIFSDS_ID_RE.test(g.contestId)) {
      if (g.provenance.sectionSheet?.rule !== 'absent-game') {
        issue(ctx, ['games', i, 'provenance', 'sectionSheet'], "a cifsds: game needs sectionSheet rule 'absent-game'");
      }
      if (g.urls.maxpreps !== null) issue(ctx, ['games', i, 'urls', 'maxpreps'], 'a cifsds: game has no MaxPreps URL');
    }
    // One official fixture is one game: where the official schedule decides what counts, two counted
    // games stamped with the same fixture would count it twice.
    if (g.countsFor !== null && g.official) {
      const d = findDivision(g.countsFor);
      const league = d ? findLeague(d.leagueId) : undefined;
      if (league?.rules.classification === 'official-fixtures') {
        const prior = countedFixtures.get(g.official.fixtureId);
        if (prior !== undefined) {
          issue(
            ctx,
            ['games', i, 'official', 'fixtureId'],
            `official fixture ${g.official.fixtureId} is counted twice (${prior} and ${g.contestId})`,
          );
        } else countedFixtures.set(g.official.fixtureId, g.contestId);
      }
    }
  });

  // 5. official fixtures.
  (s.officialFixtures ?? []).forEach((f, i) => {
    const d = findDivision(f.division);
    if (!d) {
      issue(ctx, ['officialFixtures', i, 'division'], `unknown division ${f.division}`);
      return;
    }
    if (f.league !== d.leagueId) issue(ctx, ['officialFixtures', i, 'league'], `${f.league} is not the league of ${f.division}`);
    for (const key of ['awaySlug', 'homeSlug'] as const) {
      const slug = f[key];
      if (slug !== null && getTeamBySlug(slug)?.division !== f.division) {
        issue(ctx, ['officialFixtures', i, key], `${slug} is not a member of ${f.division}`);
      }
    }
    if (d.official.mode === 'none') {
      issue(ctx, ['officialFixtures', i, 'division'], `${d.id} publishes no official schedule; there is no official fixture for it`);
    } else if (f.source !== d.official.source) {
      issue(ctx, ['officialFixtures', i, 'source'], `source ${f.source} is not ${d.official.source}`);
    }
  });

  // 6. season = config (order included).
  const sectionIds = s.season.sections.map((x) => x.id).join('|');
  if (sectionIds !== SECTIONS.map((x) => x.id).join('|')) issue(ctx, ['season', 'sections'], 'season sections differ from config');
  if (s.season.leagues.map((l) => l.id).join('|') !== LEAGUES.map((l) => l.id).join('|')) {
    issue(ctx, ['season', 'leagues'], 'season leagues differ from config');
  }
  s.season.leagues.forEach((l, i) => {
    const league = findLeague(l.id);
    if (!league) return;
    if (l.divisions.map((d) => d.id).join('|') !== league.divisions.map((d) => d.id).join('|')) {
      issue(ctx, ['season', 'leagues', i, 'divisions'], `${l.id} divisions differ from config`);
    }
    l.divisions.forEach((d, j) => {
      const cfg = league.divisions.find((x) => x.id === d.id);
      if (cfg && cfg.maxprepsLeagueId !== d.maxprepsLeagueId) {
        issue(ctx, ['season', 'leagues', i, 'divisions', j, 'maxprepsLeagueId'], `${d.id} maxprepsLeagueId differs from config`);
      }
    });
    if (l.postseasonKind !== league.postseason.kind) {
      issue(ctx, ['season', 'leagues', i, 'postseasonKind'], `${l.id} postseasonKind differs from config`);
    }
  });

  // 7. the CCS field: none in a build with no CCS block (the VAL), whose snapshot has no playoffs block.
  const block = CCS;
  const playoffs = s.playoffs;
  if (block === null || playoffs === null) {
    if ((block === null) !== (playoffs === null)) issue(ctx, ['playoffs'], block === null ? 'a playoffs block in a build with no CCS block' : 'no playoffs block in a build with a CCS block');
  } else {
    const aq = playoffs.format.autoQualifiers;
    const keys = Object.keys(aq).sort().join('|');
    const expectedKeys = [...CCS_LEAGUE_IDS, 'atLarge', 'total'].sort().join('|');
    if (keys !== expectedKeys) issue(ctx, ['playoffs', 'format', 'autoQualifiers'], `autoQualifiers keys ${keys} != ${expectedKeys}`);
    let sum = aq.atLarge ?? 0;
    for (const leagueId of CCS_LEAGUE_IDS) {
      if (aq[leagueId] !== block.autoQualifiers[leagueId]) {
        issue(ctx, ['playoffs', 'format', 'autoQualifiers', leagueId], `${leagueId} has ${aq[leagueId]} berths, config ${block.autoQualifiers[leagueId]}`);
      }
      sum += aq[leagueId] ?? 0;
    }
    if (aq.total !== null && sum !== aq.total) issue(ctx, ['playoffs', 'format', 'autoQualifiers'], `autoQualifiers sum ${sum} != total ${aq.total}`);
  }

  // 8. one leagueHealth row per league, config order, with that league's divisions.
  if (s.leagueHealth.map((h) => h.leagueId).join('|') !== LEAGUES.map((l) => l.id).join('|')) {
    issue(ctx, ['leagueHealth'], 'leagueHealth rows must be one per configured league, config order');
  }
  s.leagueHealth.forEach((h, i) => {
    const league = findLeague(h.leagueId);
    if (!league) return;
    if (h.divisions.map((d) => d.divisionId).join('|') !== league.divisions.map((d) => d.id).join('|')) {
      issue(ctx, ['leagueHealth', i, 'divisions'], `${h.leagueId} health rows differ from its divisions`);
    }
  });

  // 9. cross-check slugs.
  s.crossCheck.forEach((r, i) => {
    if (!getTeamBySlug(r.slug)) issue(ctx, ['crossCheck', i, 'slug'], `unknown slug ${r.slug}`);
  });

  // 10. superseded si.com games, San Diego bracket sheet games and added games (the fixture ledger’s listings, src/domain/corrections/, `official:`).
  for (const [from, to] of Object.entries(s.supersededGames)) {
    if (!SBLIVE_ID_RE.test(from) && !CIFSDS_ID_RE.test(from) && !OFFICIAL_ID_RE.test(from)) {
      issue(ctx, ['supersededGames', from], 'a superseded key must be sblive:<digits>, cifsds:<away>-at-<home> or official:<date>-<away>-at-<home>');
    }
    if (contestIds.has(from)) issue(ctx, ['supersededGames', from], 'a superseded game is still in games');
    if (!contestIds.has(to)) issue(ctx, ['supersededGames', from], `superseding contest ${to} is not in games`);
  }

  // 11. game URLs (src/domain/games/game-urls.ts): each slug one game's, and an alias neither a slug in use (the redirect would
  // hide that game's page) nor two games'. A game with no slug is not refused here: src/domain/snapshot/snapshot-load.ts
  // names it (a file from before slugs, or a game a load step added), and the pipeline names every game it
  // assembles (src/ingest/pipeline/steps/assemble-step.ts gameUrlsOf); scripts/checks/lib/prerender/expected-families.ts fails a build
  // whose site has one.
  const slugs = new Map<string, number>();
  s.games.forEach((g, i) => {
    if (g.slug === undefined) return;
    if (slugs.has(g.slug)) issue(ctx, ['games', i, 'slug'], `duplicate slug in games (${g.slug})`);
    slugs.set(g.slug, i);
  });
  const aliasOwner = new Map<string, number>();
  s.games.forEach((g, i) => {
    for (const alias of g.aliases ?? []) {
      if (g.slug === undefined) issue(ctx, ['games', i, 'aliases'], 'aliases on a game with no slug');
      if (slugs.has(alias)) issue(ctx, ['games', i, 'aliases'], `alias ${alias} is the slug of a game`);
      if (aliasOwner.has(alias)) issue(ctx, ['games', i, 'aliases'], `alias ${alias} is listed on two games`);
      aliasOwner.set(alias, i);
    }
  });

  // counts in step with the arrays.
  if (s.counts.teams !== s.teams.length) issue(ctx, ['counts', 'teams'], 'counts.teams is stale');
  if (s.counts.games !== s.games.length) issue(ctx, ['counts', 'games'], 'counts.games is stale');
}

export const SnapshotSchema: z.ZodType<Snapshot> = SnapshotObject.superRefine(checkAgainstConfig);
