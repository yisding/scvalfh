/**
 * The data files as the player registry reads them: each file's rows turned into sightings
 * (build/sightings.ts), one per row, saying only what that source says.
 *
 * Not sport-bound. Each file is read through a loose schema that takes the handful of fields the
 * registry uses and checks no slug against a team registry, so one run reads all three sports'
 * files whatever SCVAL_SPORT is; every file is still held to its own full contract by its own
 * loader and tests.
 *
 * What each source becomes:
 *
 *   rosters.json / jv-rosters.json / freshman-rosters.json
 *                                    one sighting per MaxPreps row, by career id, with the row's
 *                                    name, grade, number, positions, height and captaincy. A row a
 *                                    person has said is not its career's player (`rowSplits`) drops
 *                                    the id and is known by its name.
 *   rosters-enrichment.json          joined to its varsity-page row by athleteId: each filled field
 *                                    is an observation naming its source, each recorded conflict a
 *                                    rejected one, `sourceName` another spelling, and `level` moves the
 *                                    row to the squad the school says it is on. A team's otherRosters
 *                                    `listed` (the school's own varsity list) is one sighting per listed
 *                                    name, with no id, whether or not MaxPreps lists the team.
 *   player-stats.json                the stat sheet's number for the career, filed under varsity
 *                                    unless the player's only row that season is a JV one
 *   prior-players.json               a past season's stat sheet: career id, rebuilt name, class,
 *                                    number
 *   jv-rosters-school-sites.json     one sighting per listed name, with no id
 *   freshman-rosters-school-sites.json  the same, at the freshman level
 *   history-<season>.json            one sighting per all-league row, by name, in that season
 *
 * A person's recruiting pages (data/player-accounts.json) are filed under her registry id, not under a row:
 * build/recruiting-pages.ts adds each page's class year to her record once the rows are resolved.
 */

import { z } from 'zod';

import { joinOverlay, overlayPeople, type OverlayJoin, type OverlayPeople, type OverlayScope } from './overlay-join';
import { isPlaceholderName, isPlaceholderRow } from '../../domain/names/placeholder-name';
import { isShortName } from './build/name-rules';
import type { Sighting } from './build/sightings';
import { nameKey } from '../../domain/names/name-compare';
import type { Observation, PlayerIdentity, PlayerLevel } from './registry-schema';
import { FreshmanSchoolListInput, JvSchoolListInput, VarsitySchoolListInput, freshmanSchoolList, jvSchoolList, varsitySchoolList, type SchoolList, type SchoolListLevel } from './school-lists';
import type { ObservationSource } from '../../domain/names/observation-sources';
import type { SportId } from '../../catalog/sports/current';

const text = z.string().min(1);

// ---------------------------------------------------------------- the files, loosely

const RosterRow = z.looseObject({
  athleteId: text.nullable(),
  careerProfileId: text.nullable(),
  careerId: text.nullable(),
  firstName: text.nullable(),
  lastName: text.nullable(),
  fullName: text,
  jersey: text.nullable(),
  grade: z.number().int().min(9).max(12).nullable(),
  positions: z.array(text),
  height: z.string().nullable(),
  isCaptain: z.boolean(),
});

export const RostersInput = z.looseObject({
  season: text,
  teams: z.array(z.looseObject({ slug: text, players: z.array(RosterRow) })),
});

const sourced = { kind: text, source: text };

export const EnrichmentInput = z.looseObject({
  season: text,
  teams: z.array(
    z.looseObject({
      slug: text,
      otherRosters: VarsitySchoolListInput.optional(),
      /** Another page's grade, positions or height for a player of the school's list (src/domain/players/roster-overlay-schema.ts ListedFillSchema). */
      listedFills: z
        .array(
          z.looseObject({
            firstName: text,
            lastName: text,
            grade: z.looseObject({ value: z.number().int().min(9).max(12), derived: z.boolean(), ...sourced }).optional(),
            positions: z.looseObject({ value: z.array(text).min(1), ...sourced }).optional(),
            height: z.looseObject({ value: text, ...sourced }).optional(),
          }).refine((f) => f.grade !== undefined || f.positions !== undefined || f.height !== undefined, 'a listed fill fills nothing'),
        )
        .optional(),
      players: z.array(
        z.looseObject({
          athleteId: text,
          /** The person the record is about, once `pnpm build-players` has stamped it (src/ingest/player-registry/overlay-join.ts). */
          playerId: text.optional(),
          fullName: text,
          sourceName: text.nullable(),
          name: z.looseObject({ value: text, firstName: text, lastName: text, ...sourced }).nullable().optional(),
          level: z.enum(['varsity', 'jv']).nullable(),
          grade: z.looseObject({ value: z.number().int().min(9).max(12), derived: z.boolean(), ...sourced }).nullable(),
          positions: z.looseObject({ value: z.array(text).min(1), ...sourced }).nullable(),
          jersey: z.looseObject({ value: text, ...sourced }).nullable(),
          height: z.looseObject({ value: text, ...sourced }).nullable(),
          conflicts: z.array(
            z.looseObject({
              field: z.enum(['jersey', 'grade', 'position', 'height']),
              kept: text.nullable().optional(),
              other: text,
              rosterBehind: z.literal(true).optional(),
              preferred: z.literal(true).optional(),
              ...sourced,
            }),
          ),
        }),
      ),
    }),
  ),
});

export const PlayerStatsInput = z.looseObject({
  season: text,
  teams: z.array(
    z.looseObject({
      slug: text,
      players: z.array(z.looseObject({ careerId: text.nullable(), fullName: text, shortName: text, jersey: text.nullable(), onRoster: z.boolean() })),
    }),
  ),
});

/** The schools' own JV lists (data/<sport>/jv-rosters-school-sites.json): each entry is a school list (src/ingest/player-registry/school-lists.ts). */
export const JvSchoolSitesInput = z.looseObject({ teams: z.array(JvSchoolListInput) });

/** The schools' own freshman lists (data/<sport>/freshman-rosters-school-sites.json), read as the JV lists are. */
export const FreshmanSchoolSitesInput = z.looseObject({ teams: z.array(FreshmanSchoolListInput) });

const AwardRow = z.looseObject({ player: text, slug: text.nullable().optional(), year: z.number().int().nullable().optional(), position: text.nullable().optional() });
const AwardList = z.looseObject({
  firstTeam: z.array(AwardRow).optional(),
  secondTeam: z.array(AwardRow).optional(),
  honorableMention: z.array(AwardRow).optional(),
  /** Basketball's lists name a third team. */
  thirdTeam: z.array(AwardRow).optional(),
});

export const HistoryInput = z.looseObject({
  /** "2025-26". */
  season: text,
  leagues: z.record(
    z.string(),
    z.looseObject({
      divisions: z
        .array(z.looseObject({ awards: z.looseObject({ varsity: AwardList.nullable().optional(), jv: AwardList.nullable().optional() }).nullable().optional() }))
        .optional(),
    }),
  ),
});

export { PriorPlayersSchema as PriorPlayersInput } from './prior-players-schema';
import type { PriorPlayers } from './prior-players-schema';

/** "2026-27" → "26-27". */
export function seasonYearOf(label: string): string {
  const m = /^20(\d{2})-(\d{2})$/.exec(label);
  if (!m) throw new Error(`registry: cannot read the season label "${label}"`);
  return `${m[1]}-${m[2]}`;
}

const HEIGHT = /^\d'\d{1,2}"$/;

/** The observation a school's own list of each level makes. */
const SCHOOL_LIST_SOURCE: Record<SchoolListLevel, ObservationSource> = { varsity: 'school-roster', jv: 'school-jv-roster', freshman: 'school-freshman-roster' };

// ---------------------------------------------------------------- one season's current files

export interface CurrentSeasonFiles {
  sport: SportId;
  rosters: z.infer<typeof RostersInput>;
  jvRosters: z.infer<typeof RostersInput> | null;
  /** MaxPreps' freshman roster pages; absent where a caller reads none. */
  freshmanRosters?: z.infer<typeof RostersInput> | null;
  enrichment: z.infer<typeof EnrichmentInput> | null;
  playerStats: z.infer<typeof PlayerStatsInput> | null;
  jvSchoolSites: z.infer<typeof JvSchoolSitesInput> | null;
  /** Absent where a caller reads no freshman lists. */
  freshmanSchoolSites?: z.infer<typeof FreshmanSchoolSitesInput> | null;
}

type Row = z.infer<typeof RosterRow>;

function rosterObservation(row: Row, page: PlayerLevel): Observation {
  return {
    src: page === 'freshman' ? 'maxpreps-freshman-roster' : page === 'jv' ? 'maxpreps-jv-roster' : 'maxpreps-roster',
    name: row.fullName,
    ...(row.grade !== null ? { grade: row.grade } : {}),
    ...(row.jersey !== null ? { jersey: row.jersey } : {}),
    ...(row.positions.length ? { positions: row.positions } : {}),
    ...(row.height !== null && HEIGHT.test(row.height) ? { height: row.height } : {}),
    ...(row.isCaptain ? { captain: true as const } : {}),
    ...(row.athleteId !== null ? { athleteId: row.athleteId } : {}),
  };
}

type OverlayRecord = z.infer<typeof EnrichmentInput>['teams'][number]['players'][number];

/** `<team> <page> <careerId> <nameKey>` of every row data/player-identity.json says is not its career's player. */
function splitRows(identity: PlayerIdentity, sport: SportId): Set<string> {
  return new Set(identity.rowSplits.filter((r) => r.sport === sport).map((r) => `${r.team} ${r.page} ${r.careerId} ${nameKey(r.name)}`));
}

type ListedFill = NonNullable<z.infer<typeof EnrichmentInput>['teams'][number]['listedFills']>[number];

/** A listed player's recorded values as the registry holds overlay fills, one per page; none when nobody recorded one. */
function fillsOf(fill: ListedFill | undefined): Observation[] {
  if (fill === undefined) return [];
  const out: Observation[] = [];
  if (fill.grade) out.push({ src: 'enrichment', kind: fill.grade.kind, url: fill.grade.source, grade: fill.grade.value, ...(fill.grade.derived ? { derived: true as const } : {}) });
  if (fill.positions) out.push({ src: 'enrichment', kind: fill.positions.kind, url: fill.positions.source, positions: [...fill.positions.value] });
  if (fill.height && HEIGHT.test(fill.height.value)) out.push({ src: 'enrichment', kind: fill.height.kind, url: fill.height.source, height: fill.height.value });
  return out;
}

/** One team's overlay records joined to the rows of its MaxPreps page (src/ingest/player-registry/overlay-join.ts). */
function joinTeamOverlay(scope: OverlayScope, page: PlayerLevel, rows: readonly Row[], records: readonly OverlayRecord[], people: OverlayPeople, split: ReadonlySet<string>): OverlayJoin<OverlayRecord> {
  return joinOverlay(
    scope,
    rows.map((row) => ({
      athleteId: row.athleteId,
      careerId: row.careerId !== null && split.has(`${scope.team} ${page} ${row.careerId} ${nameKey(row.fullName)}`) ? null : row.careerId,
      fullName: row.fullName,
      placeholder: isPlaceholderRow(row) || isPlaceholderName(row.fullName.replace(/^null\s+/, '')),
    })),
    records,
    people,
  );
}

/**
 * Which row each overlay record of a sport joins when `people` is the registry, as one string. The join reads the
 * registry the build starts from, and the build may change who a row is (a refresh re-entered a roster): two
 * registries with one signature read the overlay alike (registry-file.ts buildSettledRegistry builds again when they do not).
 */
export function overlayJoinSignature(files: Pick<CurrentSeasonFiles, 'sport' | 'rosters' | 'enrichment'>, identity: PlayerIdentity, people: OverlayPeople): string {
  const { sport, rosters, enrichment } = files;
  if (!enrichment || enrichment.season !== rosters.season) return '';
  const split = splitRows(identity, sport);
  const rowsOf = new Map(rosters.teams.map((t) => [t.slug, t.players]));
  return enrichment.teams
    .map((t) => {
      const joined = joinTeamOverlay({ sport, season: rosters.season, team: t.slug }, 'varsity', rowsOf.get(t.slug) ?? [], t.players, people, split);
      return `${t.slug}:${t.players.map((r) => joined.placed.get(r)?.row ?? '-').join(',')}`;
    })
    .join(' ');
}

/**
 * The season the current files are for, and every sighting they hold. The season is the varsity
 * rosters'. A file for another season is left out and named in `skipped`, not refused: in the middle
 * of a rollover one file moves before the others, and a registry that lags is better than a build
 * that stops.
 */
export function currentSeasonSightings(given: CurrentSeasonFiles, identity: PlayerIdentity, people: OverlayPeople = overlayPeople(null)): { season: string; sightings: Sighting[]; skipped: string[] } {
  const { sport } = given;
  const season = given.rosters.season;
  const skipped: string[] = [];
  const same = <T extends { season: string }>(label: string, file: T | null): T | null => {
    if (file !== null && file.season !== season) {
      skipped.push(`${sport} ${label} is for season ${file.season}, the rosters for ${season}: left out`);
      return null;
    }
    return file;
  };
  const files: CurrentSeasonFiles = {
    ...given,
    jvRosters: same('jv-rosters', given.jvRosters),
    freshmanRosters: same('freshman-rosters', given.freshmanRosters ?? null),
    enrichment: same('rosters-enrichment', given.enrichment),
    playerStats: same('player-stats', given.playerStats),
  };

  const split = splitRows(identity, sport);
  const sightings: Sighting[] = [];
  const base = (team: string, level: PlayerLevel) => ({ sport, season, team, level });

  const fromPage = (file: z.infer<typeof RostersInput>, page: PlayerLevel, overlay: Map<string, readonly OverlayRecord[]>) => {
    for (const team of file.teams) {
      // A record joins the row it was written against, under the row's own fullName, or else the row its person
      // is now on (src/ingest/player-registry/overlay-join.ts). One that joins neither (the player was dropped; a "Player #12"
      // that became Xia Lam and may now be about someone else) is roster drift (src/domain/players/roster-drift.ts):
      // none of it is read, and src/ingest/player-registry/team-rosters/build-team-rosters.ts reports it.
      const joined = joinTeamOverlay({ sport, season, team: team.slug }, page, team.players, overlay.get(team.slug) ?? [], people, split).byRow;
      for (const [index, row] of team.players.entries()) {
        const extra = joined.get(index);
        // MaxPreps' "Player #4" (src/domain/names/placeholder-name.ts) is a number, not a player, until a source
        // names it; then it is that player, under that name. A name only ever fills a numbered stand-in: on a row
        // MaxPreps has named since, the overlay's name is roster drift, not a reason to fail the registry build.
        const named = extra?.name && isPlaceholderRow(row) && row.jersey !== null ? extra.name : null;
        if (named === null && (isPlaceholderRow(row) || isPlaceholderName(row.fullName.replace(/^null\s+/, '')))) continue;
        const asRow = named ? { ...row, firstName: named.firstName, lastName: named.lastName, fullName: named.value } : row;
        // MaxPreps' row says the number and nothing of the name; the name is the source's.
        const fromMaxPreps: Observation = { ...rosterObservation(row, page), name: undefined };
        delete fromMaxPreps.name;
        const observations: Observation[] = named
          ? [fromMaxPreps, { src: 'enrichment', kind: named.kind, url: named.source, name: named.value }]
          : [rosterObservation(row, page)];
        const nameKeys = [nameKey(asRow.fullName)];
        if (extra) {
          if (extra.sourceName !== null) {
            observations.push({ src: 'enrichment', name: extra.sourceName });
            nameKeys.push(nameKey(extra.sourceName));
          }
          const cite = (e: { kind: string; source: string }) => ({ src: 'enrichment' as const, kind: e.kind, url: e.source });
          if (extra.grade) observations.push({ ...cite(extra.grade), grade: extra.grade.value, ...(extra.grade.derived ? { derived: true as const } : {}) });
          if (extra.positions) observations.push({ ...cite(extra.positions), positions: extra.positions.value });
          if (extra.jersey) observations.push({ ...cite(extra.jersey), jersey: extra.jersey.value });
          if (extra.height && HEIGHT.test(extra.height.value)) observations.push({ ...cite(extra.height), height: extra.height.value });
          for (const c of extra.conflicts) {
            const said: Partial<Observation> | null =
              c.field === 'grade' ? (/^(9|1[0-2])$/.test(c.other) ? { grade: Number(c.other) } : null)
              : c.field === 'jersey' ? { jersey: c.other }
              : c.field === 'position' ? { positions: c.other.split(',').map((p) => p.trim()).filter(Boolean) }
              : HEIGHT.test(c.other) ? { height: c.other } : null;
            // A statement the registry cannot hold (a grade of "13", a position of ",") is left out.
            if (said && !(said.positions !== undefined && said.positions.length === 0)) {
              // A statement a person marked as the right one stands only while MaxPreps still shows the value it was
              // marked against (`kept`); once the row changes it is an ordinary disagreement again.
              const listShows =
                c.field === 'grade' ? (row.grade === null ? null : String(row.grade))
                : c.field === 'jersey' ? row.jersey
                : c.field === 'position' ? (row.positions.length > 0 ? row.positions.join(', ') : null)
                : row.height;
              const preferred = c.preferred === true && c.kept != null && c.kept === listShows;
              observations.push({
                ...cite(c),
                ...said,
                rejected: true,
                ...(c.rosterBehind && said.grade !== undefined ? { behind: true as const } : {}),
                ...(preferred ? { preferred: true as const } : {}),
              });
            }
          }
        }
        const isSplit = row.careerId !== null && split.has(`${team.slug} ${page} ${row.careerId} ${nameKey(asRow.fullName)}`);
        const careerId = isSplit ? null : row.careerId;
        sightings.push({
          ...base(team.slug, extra?.level ?? page),
          careerIds: careerId ? [careerId] : [],
          ...(careerId && row.careerProfileId ? { careerProfileIds: { [careerId]: row.careerProfileId } } : {}),
          nameKeys: [...new Set(nameKeys)],
          firstName: asRow.firstName,
          lastName: asRow.lastName,
          observations,
        });
      }
    }
  };

  fromPage(files.rosters, 'varsity', new Map((files.enrichment?.teams ?? []).map((t) => [t.slug, t.players] as const)));
  if (files.jvRosters) fromPage(files.jvRosters, 'jv', new Map());
  if (files.freshmanRosters) fromPage(files.freshmanRosters, 'freshman', new Map());

  // A school's own list of a squad (src/ingest/player-registry/school-lists.ts): one sighting per listed name, with no id, whether
  // or not MaxPreps lists the team. Where it does, a listed player and her MaxPreps row are one person by her name,
  // and the list is one more statement about her: which of the two lists says who is on the team is the roster's
  // business (src/ingest/player-registry/team-rosters/build-team-rosters.ts), not the registry's.
  const fromSchoolList = (list: SchoolList<SchoolListLevel>, file: string, fills: readonly ListedFill[] = []) => {
    // By the name exactly as the list writes it, as src/store/players/rosters.ts checks a fill against the list: two rows
    // whose names fold to one key ("Ana Lima", "Ana Li-Ma") are two fills, not one shared.
    const fillOf = new Map<string, ListedFill>(fills.map((f) => [`${f.firstName} ${f.lastName}`, f]));
    // A list put together here (src/ingest/player-registry/school-lists.ts `assembled`) is its own source, and each of its names is
    // read from the page that places that player, not from the page the list links.
    const src: ObservationSource = list.assembled ? 'assembled-roster' : SCHOOL_LIST_SOURCE[list.level];
    for (const row of list.rows) {
      // A name the list gives two players identifies neither, as player-index.json leaves such a name out.
      if (!row.identifies) {
        skipped.push(`${sport} ${file} ${list.team}: "${row.name}" is on the list under two numbers: left out`);
        continue;
      }
      const url = row.url ?? list.url;
      sightings.push({
        ...base(list.team, list.level),
        careerIds: [],
        nameKeys: [nameKey(row.name)],
        ...(row.firstName !== null ? { firstName: row.firstName, lastName: row.lastName } : {}),
        observations: [
          {
            src,
            ...(url !== null ? { url } : {}),
            name: row.name,
            ...(row.jersey !== null ? { jersey: row.jersey } : {}),
            ...(row.grade !== null ? { grade: row.grade } : {}),
            ...(row.position !== null ? { positions: [row.position] } : {}),
            ...(row.height !== null ? { height: row.height } : {}),
            ...(row.captain ? { captain: true as const } : {}),
          },
          // What a person recorded from another page for a listed player (the overlay's `listedFills`), read as the
          // overlay's per-row records are: a fill the list's own value outranks (src/ingest/player-registry/team-rosters/build-team-rosters.ts).
          ...fillsOf(fillOf.get(row.name)),
        ],
      });
    }
  };
  for (const team of files.enrichment?.teams ?? []) {
    const list = varsitySchoolList(team.slug, team.otherRosters);
    if (list) fromSchoolList(list, 'rosters-enrichment', team.listedFills ?? []);
  }

  for (const team of files.playerStats?.teams ?? []) {
    for (const p of team.players) {
      // A line with no career link is an initial and a last name: it identifies nobody.
      if (p.careerId === null) continue;
      // Nor does MaxPreps' "Player #4", though it has a career page: the number may be anyone's.
      if (isPlaceholderName(p.shortName) || isPlaceholderName(p.fullName.replace(/^null\s+/, ''))) continue;
      sightings.push({
        ...base(team.slug, 'varsity'),
        softLevel: true,
        careerIds: [p.careerId],
        nameKeys: [],
        observations: [{ src: 'maxpreps-stats', name: p.onRoster ? p.shortName : p.fullName, ...(p.jersey !== null ? { jersey: p.jersey } : {}) }],
      });
    }
  }

  for (const team of files.jvSchoolSites?.teams ?? []) {
    if (seasonYearOf(team.season) !== season) {
      skipped.push(`${sport} jv-rosters-school-sites ${team.slug} is for ${team.season}, the rosters for ${season}: left out`);
      continue;
    }
    fromSchoolList(jvSchoolList(team), 'jv-rosters-school-sites');
  }

  for (const team of files.freshmanSchoolSites?.teams ?? []) {
    if (seasonYearOf(team.season) !== season) {
      skipped.push(`${sport} freshman-rosters-school-sites ${team.slug} is for ${team.season}, the rosters for ${season}: left out`);
      continue;
    }
    fromSchoolList(freshmanSchoolList(team), 'freshman-rosters-school-sites');
  }

  return { season, sightings: sightings.filter((s) => s.careerIds.length > 0 || s.nameKeys.some((k) => k !== '')), skipped };
}

// ---------------------------------------------------------------- a past season

export interface PastSeasonFiles {
  sport: SportId;
  /** "25-26". */
  season: string;
  priorPlayers: PriorPlayers | null;
  history: z.infer<typeof HistoryInput> | null;
}

const AWARDS = ['firstTeam', 'secondTeam', 'thirdTeam', 'honorableMention'] as const;

export function pastSeasonSightings(files: PastSeasonFiles): Sighting[] {
  const { sport, season } = files;
  const sightings: Sighting[] = [];
  if (files.priorPlayers) {
    if (files.priorPlayers.season !== season || files.priorPlayers.sport !== sport) {
      throw new Error(`registry: prior-players is for ${files.priorPlayers.sport} ${files.priorPlayers.season}, not ${sport} ${season}`);
    }
    for (const team of files.priorPlayers.teams) {
      for (const p of team.players) {
        // No link and only an initial, or the sheet's placeholder for a line with no name: nobody to follow.
        if ((p.careerId === null && p.nameFrom === 'short-name') || isPlaceholderName(p.name)) continue;
        if (p.careerId === null && nameKey(p.name) === '') continue;
        sightings.push({
          sport,
          season,
          team: team.slug,
          level: 'varsity',
          softLevel: true,
          careerIds: p.careerId ? [p.careerId] : [],
          nameKeys: isShortName(p.name) ? [] : [nameKey(p.name)],
          observations: [
            { src: 'maxpreps-stats', name: p.name, ...(p.grade !== null ? { grade: p.grade } : {}), ...(p.jersey !== null ? { jersey: p.jersey } : {}) },
          ],
        });
      }
    }
  }
  if (files.history) {
    if (seasonYearOf(files.history.season) !== season) {
      throw new Error(`registry: the ${sport} history file is for ${files.history.season}, not ${season}`);
    }
    for (const league of Object.values(files.history.leagues)) {
      for (const division of league.divisions ?? []) {
        for (const level of ['varsity', 'jv'] as const) {
          const lists = division.awards?.[level];
          if (!lists) continue;
          for (const award of AWARDS) {
            for (const row of lists[award] ?? []) {
              // A row with no registry team (a school outside the registry) cannot be placed.
              if (!row.slug || nameKey(row.player) === '') continue;
              const grade = row.year !== null && row.year !== undefined && row.year >= 9 && row.year <= 12 ? row.year : null;
              sightings.push({
                sport,
                season,
                team: row.slug,
                level,
                careerIds: [],
                nameKeys: [nameKey(row.player)],
                observations: [
                  { src: 'all-league', name: row.player, award, ...(grade !== null ? { grade } : {}), ...(row.position ? { positions: [row.position] } : {}) },
                ],
              });
            }
          }
        }
      }
    }
  }
  return sightings;
}
