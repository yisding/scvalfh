/**
 * What the registry of teams has to satisfy, one function per numbered rule. `assertRegistry()` runs when
 * src/catalog/teams/teams.ts loads and throws on the first rule broken; the alias index this module imports has by then
 * refused any spelling two teams share (src/catalog/teams/alias-index.ts).
 *
 * The rules of the league config that name teams by slug are checked here too, since the config never reads the
 * registry (src/catalog/leagues/assert-leagues.ts).
 */

import { ConfigError } from '../../core/config-error';
import { SLUG_PATTERN } from '../../core/schema-primitives';
import { SECTIONS } from '../leagues/config/sections';
import { LEAGUES, findLeague, getLeague } from '../leagues/leagues';
import { bySport } from '../sports/current';
import { ACRONYM_COLLISIONS } from './alias-index';
import { TEAM_TABLE } from './table';

/** Runs at import. Throws `src/catalog/teams/teams.ts: <message>` on the first violated rule. */
export function assertRegistry(): void {
  assertTeams();
  assertPlaces();
  assertCounts();
  assertConfigSlugs();
  assertOutsideEntrants();
  assertAcronyms();
}

function fail(message: string): never {
  throw new ConfigError(`src/catalog/teams/teams.ts: ${message}`);
}

const byId = new Map(TEAM_TABLE.map((t) => [t.id, t]));
const bySlug = new Map(TEAM_TABLE.map((t) => [t.slug, t]));

/** True when `part` is `whole`, or a run of whole words of it ('Mitty' of 'Archbishop Mitty'). */
function isWholeWordsOf(part: string, whole: string): boolean {
  return ` ${whole} `.includes(` ${part} `);
}

/** 1. Ids, slugs and abbrs are unique and well formed, and a short name is a name the school goes by. */
function assertTeams(): void {
  const columns: Array<[string, string[]]> = [
    ['id', TEAM_TABLE.map((t) => t.id)],
    ['slug', TEAM_TABLE.map((t) => t.slug)],
    ['abbr', TEAM_TABLE.map((t) => t.abbr)],
  ];
  for (const [label, values] of columns) {
    const dupes = values.filter((v, i) => values.indexOf(v) !== i);
    if (dupes.length) fail(`duplicate ${label}: ${[...new Set(dupes)].join(', ')}`);
  }
  for (const t of TEAM_TABLE) {
    if (!SLUG_PATTERN.test(t.slug)) fail(`bad slug "${t.slug}"`);
    if (!/^[A-Z]{2}$/.test(t.abbr)) fail(`${t.slug}: abbr "${t.abbr}" is not 2 capital letters`);
    if (t.shortName.length > 16) fail(`${t.slug}: shortName longer than 16 characters`);
    // One full name and one short name per school. The short name is the name the school goes by
    // ('Mitty', 'Sobrato', 'Convent'): the full name itself, whole words of it, or a spelling a
    // source uses (an alias: 'SF University'), never an abbreviation made up for width ('Valley Chr.').
    if (!isWholeWordsOf(t.shortName, t.name) && !t.aliases.includes(t.shortName)) {
      fail(`${t.slug}: shortName "${t.shortName}" is not "${t.name}", whole words of it, or an alias`);
    }
  }
}

/** 2. League, division and section agree with the config. */
function assertPlaces(): void {
  for (const t of TEAM_TABLE) {
    const league = findLeague(t.league);
    if (!league) fail(`${t.slug}: unknown league ${t.league}`);
    if (!league.divisions.some((d) => d.id === t.division)) fail(`${t.slug}: division ${t.division} is not in ${t.league}`);
    if (t.section !== league.sectionId) fail(`${t.slug}: section ${t.section}, league ${t.league} is ${league.sectionId}`);
  }
}

/**
 * The registry's size, written out beside the config's own counts on purpose: a team dropped from its seed file and
 * from its division's `expectedTeams` in one edit still changes this number.
 */
const EXPECTED_TEAMS = bySport({ 'field-hockey': 102, soccer: 138, basketball: 158, volleyball: 160, 'val-soccer': 11 });

/**
 * 3. Each division has the teams its config expects, and the build its known total, every one with a schedule to fetch.
 */
function assertCounts(): void {
  for (const l of LEAGUES) {
    for (const d of l.divisions) {
      const n = TEAM_TABLE.filter((t) => t.division === d.id).length;
      if (n !== d.expectedTeams) fail(`${d.id} has ${n} teams, expected ${d.expectedTeams}`);
    }
  }
  const expectedTotal = LEAGUES.reduce((n, l) => n + l.divisions.reduce((m, d) => m + d.expectedTeams, 0), 0);
  if (TEAM_TABLE.length !== expectedTotal || TEAM_TABLE.length !== EXPECTED_TEAMS) {
    fail(`expected ${EXPECTED_TEAMS} teams, got ${TEAM_TABLE.length}`);
  }
  const fetchable = TEAM_TABLE.filter((t) => t.dataCoverage !== 'none').length;
  if (fetchable !== TEAM_TABLE.length) fail(`expected ${TEAM_TABLE.length} fetchable teams, got ${fetchable}`);
}

/** 4. Every slug a league's config names is a team of that league (its rules 5 and 7). */
function assertConfigSlugs(): void {
  for (const l of LEAGUES) {
    const slugs = new Set(TEAM_TABLE.filter((t) => t.league === l.id).map((t) => t.slug));
    for (const [field, map] of [['officialCodes', l.officialCodes], ['officialNames', l.officialNames]] as const) {
      for (const [token, slug] of Object.entries(map)) {
        if (!slugs.has(slug)) fail(`${l.id}.${field}["${token}"] = ${slug} is not a ${l.id} slug`);
      }
    }
    const draw = l.rules.drawNumbers;
    if (draw) {
      const keys = Object.keys(draw).sort();
      if (keys.join() !== [...slugs].sort().join()) fail(`${l.id}.drawNumbers keys do not equal its slugs`);
    }
    const site = l.postseason.kind === 'league-tournament' ? l.postseason.finalSite : null;
    if (site !== null && !slugs.has(site.slug)) {
      fail(`${l.id}: finalSite ${site.slug} is not a ${l.id} slug`);
    }
    for (const d of l.divisions) {
      for (const slug of d.maxprepsMissing) {
        if (bySlug.get(slug)?.division !== d.id) fail(`${d.id}.maxprepsMissing: ${slug} is not a member`);
      }
      // A known non-member row is never a member of this division: a school outside the registry (EAL: Red
      // Bluff), or a registry team of another division (Sunset: Bonita and Chaminade, MaxPreps' Sunset rows
      // this site lists with the LA independents, DESIGN §24.10).
      for (const id of Object.keys(d.maxprepsExtraRows)) {
        const team = byId.get(id);
        if (team && team.division === d.id) fail(`${d.id}.maxprepsExtraRows: ${id} is a member (${team.slug})`);
      }
    }
  }
}

/**
 * 4b. A section's outside tournament names its entrants by slug: teams of that section, in a league with no postseason.
 */
function assertOutsideEntrants(): void {
  for (const s of SECTIONS) {
    const event = s.outsideTournament;
    if (!event) continue;
    for (const slug of event.entrants) {
      const team = bySlug.get(slug);
      if (!team || team.section !== s.id) fail(`${s.id}.outsideTournament ${event.id}: entrant ${slug} is not a ${s.name} team`);
      else if (getLeague(team.league).postseason.kind !== 'no-postseason') {
        fail(`${s.id}.outsideTournament ${event.id}: entrant ${slug} is in ${team.league}, which has a postseason of its own`);
      }
    }
  }
}

/**
 * Acronyms (MaxPreps `schoolNameAcronym`, copied verbatim) that two or more of a build's teams share, so none of them
 * is a key. That is acceptable: no league document, schedule or feed this site reads keys a team on its acronym (the
 * codes of an official grid are league-scoped, LeagueConfig.officialCodes), and every school keeps its name, aliases,
 * slug and GUID. To recompute a list, run the assertion over the seeds and read its message.
 *
 * The three builds that cover the whole CCS share one list: MVHS is Mountain View and Monta Vista, NDHS the two Notre
 * Dames, SFHS the two Saint Francises, STHS Santa Teresa and Summit Tahoma, and the rest are common initials.
 */
const CCS_COLLISIONS = ['AHS', 'BHS', 'CHS', 'GHS', 'HHS', 'LHS', 'MHS', 'MVHS', 'NDHS', 'OHS', 'PHS', 'SCHS', 'SFHS', 'SHS', 'STHS', 'WHS'];
const EXPECTED_ACRONYM_COLLISIONS = bySport<readonly string[]>({
  'field-hockey': ['BHS', 'BVHS', 'CHS', 'EHS', 'FHS', 'GHS', 'HHS', 'LHS', 'MCHS', 'MHS', 'MVHS', 'PHS', 'SCHS', 'SHS', 'VCHS', 'WHS'],
  soccer: CCS_COLLISIONS,
  // Neither Notre Dame plays in the basketball build; MPHS is Mt. Pleasant and Mid-Peninsula.
  basketball: [...CCS_COLLISIONS.filter((a) => a !== 'NDHS'), 'MPHS'].sort(),
  volleyball: [...CCS_COLLISIONS, 'MPHS'].sort(),
  // The VAL's Columbia, Crittenden and Cupertino Middle Schools are all CMS.
  'val-soccer': ['CMS'],
});

/** 5. The acronyms two teams share are the known ones: a new collision takes a key away from a team that had it. */
function assertAcronyms(): void {
  if (ACRONYM_COLLISIONS.join() !== EXPECTED_ACRONYM_COLLISIONS.join()) {
    fail(`ACRONYM_COLLISIONS is [${ACRONYM_COLLISIONS.join(', ')}], expected [${EXPECTED_ACRONYM_COLLISIONS.join(', ')}]`);
  }
}
