/**
 * The 102-team membership registry (SPEC §3; DESIGN §24 for the Southern California amendment):
 * NorCal — SCVAL 15, BVAL 12, PCAL 7, MCAL 9, EAL 6 (49); SoCal — the Southern Section's Sunset 10,
 * the San Diego Section's City 12, North County 19 and Metro 9, and the Southern Section's three
 * independents, five schools in no league with a table of their own (53; DESIGN §24.9, §24.10).
 *
 * THIS is the set of leagues, not the feed: every table is built from this constant and
 * left-joined against the feed. Seeds live in
 * src/catalog/teams/registry/field-hockey/{scval,bval,pcal,mcal,eal,sunset,city,north-county,metro,independents}.ts; TEAMS is
 * assembled here in LEAGUES order (src/catalog/leagues/leagues.ts), so the 49 NorCal teams keep their places, the SoCal
 * 48 follow the EAL, and the five independents come last.
 *
 * ids are MaxPreps GUIDs. Slugs and 2-letter abbrs are OURS and are never derived by string
 * munging. `assertRegistry()` runs at module load and throws `src/catalog/teams/teams.ts: …` on any violation.
 */

import { SECTIONS } from '../leagues/config/sections';
import { LEAGUES, findLeague, getLeague } from '../leagues/leagues';
import { BVAL_SEEDS } from './registry/field-hockey/bval';
import { CITY_SEEDS } from './registry/field-hockey/city';
import { EAL_SEEDS } from './registry/field-hockey/eal';
import { INDEPENDENTS_SEEDS } from './registry/field-hockey/independents';
import { MCAL_SEEDS } from './registry/field-hockey/mcal';
import { METRO_SEEDS } from './registry/field-hockey/metro';
import { NORTH_COUNTY_SEEDS } from './registry/field-hockey/north-county';
import { PCAL_SEEDS } from './registry/field-hockey/pcal';
import { SCVAL_SEEDS } from './registry/field-hockey/scval';
import { AAA_BASKETBALL_SEEDS } from './registry/basketball/aaa';
import { BVAL_BASKETBALL_SEEDS } from './registry/basketball/bval';
import { CCS_INDEPENDENTS_BASKETBALL_SEEDS } from './registry/basketball/independents';
import { PAL_BASKETBALL_SEEDS } from './registry/basketball/pal';
import { PCAL_BASKETBALL_SEEDS } from './registry/basketball/pcal';
import { PSAL_BASKETBALL_SEEDS } from './registry/basketball/psal';
import { SCCAL_BASKETBALL_SEEDS } from './registry/basketball/sccal';
import { SCVAL_BASKETBALL_SEEDS } from './registry/basketball/scval';
import { WBAL_BASKETBALL_SEEDS } from './registry/basketball/wbal';
import { WCAL_BASKETBALL_SEEDS } from './registry/basketball/wcal';
import { AAA_SOCCER_SEEDS } from './registry/soccer/aaa';
import { BVAL_SOCCER_SEEDS } from './registry/soccer/bval';
import { CCS_INDEPENDENTS_SOCCER_SEEDS } from './registry/soccer/independents';
import { PAL_SOCCER_SEEDS } from './registry/soccer/pal';
import { PCAL_SOCCER_SEEDS } from './registry/soccer/pcal';
import { PSAL_SOCCER_SEEDS } from './registry/soccer/psal';
import { SCCAL_SOCCER_SEEDS } from './registry/soccer/sccal';
import { SCVAL_SOCCER_SEEDS } from './registry/soccer/scval';
import { WBAL_SOCCER_SEEDS } from './registry/soccer/wbal';
import { WCAL_SOCCER_SEEDS } from './registry/soccer/wcal';
import { AAA_VOLLEYBALL_SEEDS } from './registry/volleyball/aaa';
import { BVAL_VOLLEYBALL_SEEDS } from './registry/volleyball/bval';
import { CCS_INDEPENDENTS_VOLLEYBALL_SEEDS } from './registry/volleyball/independents';
import { PAL_VOLLEYBALL_SEEDS } from './registry/volleyball/pal';
import { PCAL_VOLLEYBALL_SEEDS } from './registry/volleyball/pcal';
import { PSAL_VOLLEYBALL_SEEDS } from './registry/volleyball/psal';
import { SCCAL_VOLLEYBALL_SEEDS } from './registry/volleyball/sccal';
import { SCVAL_VOLLEYBALL_SEEDS } from './registry/volleyball/scval';
import { WBAL_VOLLEYBALL_SEEDS } from './registry/volleyball/wbal';
import { WCAL_VOLLEYBALL_SEEDS } from './registry/volleyball/wcal';
import { VAL_SOCCER_SEEDS } from './registry/val-soccer/val';
import type { Seed } from './registry/seed';
import { SUNSET_SEEDS } from './registry/field-hockey/sunset';
import { SLUG_PATTERN } from '../../core/schema-primitives';
import { MAXPREPS_WEB, SBLIVE_WEB } from '../sports/current-season';
import { bySport } from '../sports/current';
import type { DivisionId, LeagueId, TeamId } from '../../model/ids';
import type { GameSide } from '../../model/game';
import type { Team } from '../../model/team';

const MP = MAXPREPS_WEB;
const SI = SBLIVE_WEB;
const VNN = 'https://mmboltapi.azurewebsites.net/api/v2/events/calendar';

/** Relative luminance per WCAG 2.x, on a 6-digit hex without '#'. */
function relativeLuminance(hex: string): number {
  const v = hex.replace(/[^0-9a-f]/gi, '').padEnd(6, '0').slice(0, 6);
  const ch = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255);
  const lin = ch.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrast(l1: number, l2: number): number {
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Ink for a monogram filled with `hex`, computed at build (DESIGN §12.4) — never eyeballed.
 * Picks whichever of the two site inks has the greater contrast on the fill.
 */
export function onPrimaryInk(hex: string): '#0e1116' | '#ffffff' {
  const l = relativeLuminance(hex);
  const dark = contrast(l, relativeLuminance('0e1116'));
  const light = contrast(l, relativeLuminance('ffffff'));
  return dark >= light ? '#0e1116' : '#ffffff';
}

function toTeam(s: Seed): Team {
  return {
    id: s.id,
    slug: s.slug,
    name: s.name,
    shortName: s.shortName,
    abbr: s.abbr,
    acronym: s.acronym,
    mascot: s.mascot,
    city: s.city,
    aliases: s.aliases,
    section: s.section,
    league: s.league,
    division: s.division,
    dataCoverage: s.dataCoverage,
    colors: {
      primary: s.colors[0],
      secondary: s.colors[1],
      onPrimary: onPrimaryInk(s.colors[0]),
      source: s.colorSource,
    },
    // The mascot gif is deliberately not read: no hotlinking (DESIGN §12.4).
    mascotUrl: null,
    external: {
      maxprepsTeamId: s.id,
      maxprepsTeamUrl: s.maxprepsPath ? MP + s.maxprepsPath : null,
      maxprepsScheduleUrl: s.maxprepsPath ? `${MP + s.maxprepsPath}schedule/` : null,
      ...(s.sbliveTeamId ? { sbliveTeamId: s.sbliveTeamId } : {}),
      ...(s.sbliveSchoolId ? { sbliveSchoolId: s.sbliveSchoolId } : {}),
      ...(s.sbliveSlug ? { sbliveGamesUrl: `${SI}/teams/${s.sbliveSlug}/games` } : {}),
      ...(s.vnnSiteId
        ? { vnnSiteId: s.vnnSiteId, vnnIcsUrl: `${VNN}/${s.vnnSiteId}/0/calendar.ics` }
        : {}),
    },
  };
}

const SEEDS_BY_LEAGUE = bySport<Readonly<Record<LeagueId, readonly Seed[]>>>({
  'field-hockey': {
    scval: SCVAL_SEEDS,
    bval: BVAL_SEEDS,
    pcal: PCAL_SEEDS,
    mcal: MCAL_SEEDS,
    eal: EAL_SEEDS,
    sunset: SUNSET_SEEDS,
    city: CITY_SEEDS,
    'north-county': NORTH_COUNTY_SEEDS,
    metro: METRO_SEEDS,
    independents: INDEPENDENTS_SEEDS,
  },
  soccer: {
    scval: SCVAL_SOCCER_SEEDS, bval: BVAL_SOCCER_SEEDS, wcal: WCAL_SOCCER_SEEDS, wbal: WBAL_SOCCER_SEEDS,
    pal: PAL_SOCCER_SEEDS, sccal: SCCAL_SOCCER_SEEDS, pcal: PCAL_SOCCER_SEEDS, psal: PSAL_SOCCER_SEEDS,
    aaa: AAA_SOCCER_SEEDS, independents: CCS_INDEPENDENTS_SOCCER_SEEDS,
  },
  basketball: {
    scval: SCVAL_BASKETBALL_SEEDS, bval: BVAL_BASKETBALL_SEEDS, wcal: WCAL_BASKETBALL_SEEDS, wbal: WBAL_BASKETBALL_SEEDS,
    pal: PAL_BASKETBALL_SEEDS, sccal: SCCAL_BASKETBALL_SEEDS, pcal: PCAL_BASKETBALL_SEEDS, psal: PSAL_BASKETBALL_SEEDS,
    aaa: AAA_BASKETBALL_SEEDS, independents: CCS_INDEPENDENTS_BASKETBALL_SEEDS,
  },
  volleyball: {
    scval: SCVAL_VOLLEYBALL_SEEDS, bval: BVAL_VOLLEYBALL_SEEDS, wcal: WCAL_VOLLEYBALL_SEEDS, wbal: WBAL_VOLLEYBALL_SEEDS,
    pal: PAL_VOLLEYBALL_SEEDS, sccal: SCCAL_VOLLEYBALL_SEEDS, pcal: PCAL_VOLLEYBALL_SEEDS, psal: PSAL_VOLLEYBALL_SEEDS,
    aaa: AAA_VOLLEYBALL_SEEDS, independents: CCS_INDEPENDENTS_VOLLEYBALL_SEEDS,
  },
  'val-soccer': { val: VAL_SOCCER_SEEDS },
});

/** The registry (102), in LEAGUES order; within a league, the seed file's order. */
export const TEAMS: readonly Team[] = LEAGUES.flatMap((l) => SEEDS_BY_LEAGUE[l.id] ?? []).map(toTeam);

/** Teams whose games MaxPreps actually publishes — one schedule request each (all 102 today). */
export const FETCHABLE_TEAMS: readonly Team[] = TEAMS.filter(
  (t) => t.dataCoverage !== 'none',
);

// ---------- lookups ----------

/** Case-, punctuation- and "High School"-insensitive key. */
export function normalizeTeamKey(input: string): string {
  const flat = input.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return flat.endsWith('highschool') ? flat.slice(0, -'highschool'.length) : flat;
}

/**
 * One side of a game as the cross-source join key (SPEC §5.7): its registry slug, else `name:` and
 * the name lower-cased with everything but a-z and 0-9 removed. Every source joined to MaxPreps
 * (si.com in src/ingest/crosscheck/sblive-crosscheck.ts and src/ingest/sources/sblive/games.ts, the official schedules in
 * src/ingest/official/match.ts, the school calendars in src/ingest/sources/vnn-ics.ts) keys a side with this, so
 * the two halves of a join agree exactly.
 */
export function sideJoinKey(side: { slug: string | null; name: string }): string {
  return side.slug ?? `name:${side.name.toLowerCase().replace(/[^a-z0-9]+/g, '')}`;
}

/** Two side keys as one order-independent pair key, `a~b` sorted: the pair half of the cross-source join key (SPEC §5.7). */
export function unorderedPairKey(a: string, b: string): string {
  return [a, b].sort().join('~');
}

const BY_ID = new Map<string, Team>(TEAMS.map((t) => [t.id, t]));
const BY_SLUG = new Map<string, Team>(TEAMS.map((t) => [t.slug, t]));

/** Normalized acronyms carried by two or more teams. */
function collidingAcronymKeys(): Set<string> {
  const counts = new Map<string, number>();
  for (const t of TEAMS) {
    const key = normalizeTeamKey(t.acronym);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, n]) => n > 1).map(([key]) => key));
}

const COLLIDING_ACRONYM_KEYS = collidingAcronymKeys();

/** Acronyms shared by ≥ 2 teams. Display only: they are NOT indexed for resolution. Sorted. */
export const ACRONYM_COLLISIONS: readonly string[] = [
  ...new Set(
    TEAMS.filter((t) => COLLIDING_ACRONYM_KEYS.has(normalizeTeamKey(t.acronym))).map((t) => t.acronym),
  ),
].sort();

/**
 * The alias index: [id, slug, name, ...aliases] plus `acronym` ONLY when no other team has the
 * same normalized acronym. Any other collision throws at module load. `shortName` is display only
 * and not a key: it is whole words of `name` or already an alias, and a bare word of a name can be
 * a statewide namesake that is deliberately not an alias ('University': San Francisco's, and
 * Irvine's on si.com), so choosing a short name never adds a matching spelling.
 */
const BY_KEY = new Map<string, Team>();
for (const t of TEAMS) {
  const spellings = [t.id, t.slug, t.name, ...t.aliases];
  if (!COLLIDING_ACRONYM_KEYS.has(normalizeTeamKey(t.acronym))) spellings.push(t.acronym);
  for (const raw of spellings) {
    const key = normalizeTeamKey(raw);
    if (!key) continue;
    const prior = BY_KEY.get(key);
    if (prior && prior.id !== t.id) {
      throw new Error(
        `src/catalog/teams/teams.ts: alias "${raw}" (${key}) maps to both ${prior.slug} and ${t.slug}`,
      );
    }
    BY_KEY.set(key, t);
  }
}

/** True when `part` is `whole`, or a run of whole words of it ('Mitty' of 'Archbishop Mitty'). */
function isWholeWordsOf(part: string, whole: string): boolean {
  return ` ${whole} `.includes(` ${part} `);
}

export function getTeamById(id: TeamId): Team | undefined {
  return BY_ID.get(id);
}

export function getTeamBySlug(slug: string): Team | undefined {
  return BY_SLUG.get(slug);
}

/** The registry team on one side of a game: by MaxPreps GUID first, then by slug. */
export function teamOfSide(side: Pick<GameSide, 'teamId' | 'slug'>): Team | undefined {
  return (side.teamId ? BY_ID.get(side.teamId) : undefined) ?? (side.slug ? BY_SLUG.get(side.slug) : undefined);
}

/**
 * Resolve a MaxPreps GUID, our slug, a name, an alias, or an acronym that is
 * globally unique, to a Team.
 */
export function resolveTeam(nameOrId: string | null | undefined): Team | undefined {
  if (!nameOrId) return undefined;
  return BY_ID.get(nameOrId) ?? BY_KEY.get(normalizeTeamKey(nameOrId));
}

/**
 * League-scoped official-grid token or spelling: the league's `officialCodes` (exact token, then
 * case-insensitive), its `officialNames`, then the global resolver restricted to that league.
 * Grid codes never enter the global resolver.
 */
export function resolveOfficialName(leagueId: LeagueId, token: string): Team | undefined {
  const league = findLeague(leagueId);
  const raw = token.trim();
  if (!league || !raw) return undefined;
  const scoped = (slug: string | undefined): Team | undefined => {
    const t = slug ? BY_SLUG.get(slug) : undefined;
    return t && t.league === league.id ? t : undefined;
  };
  const exact = scoped(league.officialCodes[raw] ?? league.officialNames[raw]);
  if (exact) return exact;
  const upper = raw.toUpperCase();
  for (const [code, slug] of Object.entries(league.officialCodes)) {
    if (code.toUpperCase() === upper) return scoped(slug);
  }
  const key = normalizeTeamKey(raw);
  for (const [name, slug] of Object.entries(league.officialNames)) {
    if (normalizeTeamKey(name) === key) return scoped(slug);
  }
  const t = resolveTeam(raw);
  return t && t.league === league.id ? t : undefined;
}

/** True for a MaxPreps GUID of any registry team (replaces isScvalTeamId). */
export function isRegistryTeamId(id: string | null | undefined): boolean {
  return !!id && BY_ID.has(id);
}

const WITHDRAWN_KEYS: ReadonlyMap<LeagueId, ReadonlySet<string>> = new Map(
  LEAGUES.map((l) => [l.id, new Set(l.withdrawnNames.map(normalizeTeamKey))]),
);

/**
 * Schools a league's official grid still lists that are NOT fielding a varsity team (Wilcox in
 * SCVAL, York in PCAL, Red Bluff in the EAL, which MaxPreps' table still lists), and the rows
 * MaxPreps lists in a San Diego table for a school with no 2026 varsity game (Madison in City
 * Eastern, Santana in its "Grossmont" table: LEAGUES city and metro withdrawnNames). Their grid fixtures are dropped at parse time; they are not in the
 * registry, so they appear nowhere on the site. Reads every league's `withdrawnNames` when
 * `leagueId` is omitted.
 */
export function isWithdrawnSchool(name: string | null | undefined, leagueId?: LeagueId): boolean {
  if (!name) return false;
  const key = normalizeTeamKey(name);
  if (!key) return false;
  if (leagueId !== undefined) return WITHDRAWN_KEYS.get(leagueId)?.has(key) ?? false;
  for (const keys of WITHDRAWN_KEYS.values()) if (keys.has(key)) return true;
  return false;
}

export function teamsInDivision(division: DivisionId): readonly Team[] {
  return TEAMS.filter((t) => t.division === division);
}

export function teamsInLeague(leagueId: LeagueId): readonly Team[] {
  return TEAMS.filter((t) => t.league === leagueId);
}

// ---------- build-time asserts ----------

/**
 * Acronyms (MaxPreps `schoolNameAcronym`, copied verbatim) that two or more of the 102 teams share,
 * so none of them is a resolver key. The Southern California seeds added BVHS, EHS, FHS, MCHS, MHS,
 * MVHS, VCHS and WHS to the 49-team list (BHS CHS GHS HHS LHS PHS SCHS SHS). As a result seven NorCal
 * acronyms that used to resolve no longer do: BVHS (Bella Vista, now shared with Bonita Vista), FHS
 * (Fremont / Fallbrook), MCHS (Marin Catholic / Mt. Carmel), MHS (Monterey / Marina), MVHS (Monta
 * Vista / Mission Vista), VCHS (Valley Christian / Valley Center) and WHS (Westmont / Westview).
 * That is acceptable: an acronym is display only and is indexed only while it names one school; no
 * league document, schedule or feed this site reads keys a team on it (official-grid codes are
 * league-scoped in LeagueConfig.officialCodes), and every one of the seven keeps its name, aliases,
 * slug and MaxPreps GUID as keys. Recomputed by running this module over the 102 seeds.
 */
// The soccer, basketball and volleyball registries' 41 SCVAL and BVAL schools: Mountain View and Monta Vista are both
// MVHS; CHS (Cupertino, Christopher), GHS (Gunn, Gilroy, Gunderson), HHS (Homestead, Andrew Hill), LHS (Los Gatos,
// Leigh, Leland, Lincoln), PHS (Prospect, Pioneer), SCHS (Santa Clara, Silver Creek) and WHS (Wilcox, Westmont). The
// volleyball registry's WCAL and WBAL schools (and the soccer registry's, before the PAL and the SCCAL) add
// Castilleja to CHS, Harker to HHS and Presentation, Pinewood and Priory to PHS, and bring MHS (Milpitas, Mercy
// Burlingame) and NDHS (the two Notre Dames).
// The PAL's and the SCCAL's schools (2026-11-21) bring AHS (Aragon, Aptos), BHS (Branham, Burlingame) and SHS
// (Sequoia, Soquel), and add Carlmont and Capuchino to CHS, Hillsdale and Harbor to HHS, Mills to MHS, Santa
// Cruz to SCHS and Woodside and Westmoor to WHS. The basketball registry has the soccer registry's set less NDHS (it
// holds neither Notre Dame); Mercy Burlingame's place in MHS is taken there by Mills.
const WITH_PAL_SCCAL_COLLISIONS = ['AHS', 'BHS', 'CHS', 'GHS', 'HHS', 'LHS', 'MHS', 'MVHS', 'NDHS', 'PHS', 'SCHS', 'SHS', 'WHS'];
// The PCAL's and the PSAL's schools (2026-11-25) bring OHS (Overfelt, Oceana; basketball also Oakwood), SFHS (Saint
// Francis, St. Francis of Watsonville) and STHS (Santa Teresa, Summit Tahoma), and add Alisal and Anzar to AHS, Carmel to
// CHS, Gonzales and Greenfield to GHS, Hollister to HHS, Monterey, Marina and Thomas More to MHS, Palma to PHS,
// Salinas, Soledad, Stevenson and Seaside to SHS and Watsonville to WHS; in soccer Santa Catalina to SCHS; in basketball
// Chartwell to CHS, Pescadero to PHS, and MPHS (Mt. Pleasant, Mid-Peninsula). The volleyball registry took in the
// same leagues on 2026-12-13.
const WITH_PCAL_PSAL_COLLISIONS = [...WITH_PAL_SCCAL_COLLISIONS, 'OHS', 'SFHS', 'STHS'].sort();
const EXPECTED_ACRONYM_COLLISIONS = bySport<readonly string[]>({
  'field-hockey': ['BHS', 'BVHS', 'CHS', 'EHS', 'FHS', 'GHS', 'HHS', 'LHS', 'MCHS', 'MHS', 'MVHS', 'PHS', 'SCHS', 'SHS', 'VCHS', 'WHS'],
  soccer: WITH_PCAL_PSAL_COLLISIONS,
  basketball: [...WITH_PCAL_PSAL_COLLISIONS.filter((a) => a !== 'NDHS'), 'MPHS'].sort(),
  // Volleyball has the soccer set (both Notre Dames, Mercy Burlingame) and, from the PSAL, Mid-Peninsula's MPHS.
  volleyball: [...WITH_PCAL_PSAL_COLLISIONS, 'MPHS'].sort(),
  // The VAL's Columbia, Crittenden and Cupertino Middle Schools are all CMS.
  'val-soccer': ['CMS'],
});

/**
 * The registry's size: field hockey's 102 teams; volleyball's 160 (SCVAL's 15, BVAL's 26, the WCAL's 6, the WBAL's 13,
 * the PAL's 16, the SCCAL's 7, the PCAL's 31, the PSAL's 24, the AAA's 13 and the CCS independents' 9); soccer's 138
 * (the volleyball registry's first 60, the PAL's 16, the SCCAL's 6, the PCAL's 27, the PSAL's 14, the AAA's 13 and the CCS
 * independents' 2, Oakwood and Luis Valdez, since 2026-12-15); basketball's
 * 158 (SCVAL's 15, BVAL's 26, the WCAL's 8, the WBAL's 8, the PAL's 16, the SCCAL's 6, the PCAL's 31, the PSAL's 23, the
 * AAA's 17 and the CCS independents' 8); the VAL's 11 middle schools.
 */
const EXPECTED_TEAMS = bySport({ 'field-hockey': 102, soccer: 138, basketball: 158, volleyball: 160, 'val-soccer': 11 });

function assertRegistry(): void {
  const fail = (m: string): never => {
    throw new Error(`src/catalog/teams/teams.ts: ${m}`);
  };

  // 1. unique ids, slugs, abbrs; slug shape
  const columns: Array<[string, string[]]> = [
    ['id', TEAMS.map((t) => t.id)],
    ['slug', TEAMS.map((t) => t.slug)],
    ['abbr', TEAMS.map((t) => t.abbr)],
  ];
  for (const [label, values] of columns) {
    const dupes = values.filter((v, i) => values.indexOf(v) !== i);
    if (dupes.length) fail(`duplicate ${label}: ${[...new Set(dupes)].join(', ')}`);
  }
  for (const t of TEAMS) {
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

  // 2. league, division and section agree with the config
  for (const t of TEAMS) {
    const league = findLeague(t.league);
    if (!league) fail(`${t.slug}: unknown league ${t.league}`);
    else {
      if (!league.divisions.some((d) => d.id === t.division)) {
        fail(`${t.slug}: division ${t.division} is not in ${t.league}`);
      }
      if (t.section !== league.sectionId) fail(`${t.slug}: section ${t.section}, league ${t.league} is ${league.sectionId}`);
    }
  }

  // 3. counts
  for (const l of LEAGUES) {
    for (const d of l.divisions) {
      const n = teamsInDivision(d.id).length;
      if (n !== d.expectedTeams) fail(`${d.id} has ${n} teams, expected ${d.expectedTeams}`);
    }
  }
  const expectedTotal = LEAGUES.reduce((n, l) => n + l.divisions.reduce((m, d) => m + d.expectedTeams, 0), 0);
  if (TEAMS.length !== expectedTotal || TEAMS.length !== EXPECTED_TEAMS) {
    fail(`expected ${EXPECTED_TEAMS} teams, got ${TEAMS.length}`);
  }
  if (FETCHABLE_TEAMS.length !== TEAMS.length) {
    fail(`expected ${TEAMS.length} fetchable teams, got ${FETCHABLE_TEAMS.length}`);
  }

  // 4. config values that name slugs (src/catalog/leagues/leagues.ts invariants 5 and 7, checked here to avoid a cycle)
  for (const l of LEAGUES) {
    const slugs = new Set(teamsInLeague(l.id).map((t) => t.slug));
    for (const [field, map] of [['officialCodes', l.officialCodes], ['officialNames', l.officialNames]] as const) {
      for (const [token, slug] of Object.entries(map)) {
        if (!slugs.has(slug)) fail(`${l.id}.${field}["${token}"] = ${slug} is not a ${l.id} slug`);
      }
    }
    const draw = getLeague(l.id).rules.drawNumbers;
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
        if (BY_SLUG.get(slug)?.division !== d.id) fail(`${d.id}.maxprepsMissing: ${slug} is not a member`);
      }
      // A known non-member row is never a member of this division: a school outside the registry (EAL: Red
      // Bluff), or a registry team of another division (Sunset: Bonita and Chaminade, MaxPreps' Sunset rows
      // this site lists with the LA independents, DESIGN §24.10).
      for (const id of Object.keys(d.maxprepsExtraRows)) {
        const team = BY_ID.get(id);
        if (team && team.division === d.id) fail(`${d.id}.maxprepsExtraRows: ${id} is a member (${team.slug})`);
      }
    }
  }

  // 4b. a section's outside tournament names entrants by slug: each is a team of that section in a no-postseason league
  for (const s of SECTIONS) {
    const event = s.outsideTournament;
    if (!event) continue;
    for (const slug of event.entrants) {
      const team = BY_SLUG.get(slug);
      if (!team || team.section !== s.id) fail(`${s.id}.outsideTournament ${event.id}: entrant ${slug} is not a ${s.name} team`);
      else if (getLeague(team.league).postseason.kind !== 'no-postseason') {
        fail(`${s.id}.outsideTournament ${event.id}: entrant ${slug} is in ${team.league}, which has a postseason of its own`);
      }
    }
  }

  // 5. the alias index (built above; collisions already throw) and the acronym rule
  if (ACRONYM_COLLISIONS.join() !== EXPECTED_ACRONYM_COLLISIONS.join()) {
    fail(`ACRONYM_COLLISIONS is [${ACRONYM_COLLISIONS.join(', ')}], expected [${EXPECTED_ACRONYM_COLLISIONS.join(', ')}]`);
  }

}
assertRegistry();
