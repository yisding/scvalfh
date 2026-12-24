/**
 * The builder behind data/<sport>/team-rosters.json (src/domain/players/team-rosters-schema.ts): the registry and the lists
 * in, each team's varsity and JV squad out, and its freshman squad where the build covers that level.
 *
 * Pure. It is handed everything already parsed (inputs.ts) and returns the file, so it runs the same on three made-up rows
 * as on the committed data. Each squad has up to two lists, MaxPreps' roster page for the level and the school's own list:
 *
 *   list-rows     both lists' rows in one shape; the rows that are one person are one entry
 *   people        who a row is, by the registry
 *   squad         which list is the list of record, less the players on the squads above
 *   line          what a line shows: line-name, line-values
 *   unplaced      what of the overlay no squad shows
 *
 * Held by tests/ingest/player-registry/team-rosters.
 */

import {
  TEAM_ROSTERS_NOTES,
  TeamRostersFileSchema,
  type PublishedTeam,
  type RosterListSource,
  type SquadLevel,
  type TeamRostersFile,
} from '../../../domain/players/team-rosters-schema';
import { freshmanSchoolList, jvSchoolList, varsitySchoolList, type SchoolList, type SchoolListLevel } from '../school-lists';
import type { CaptureRow, RosterCapture, RosterOverlay, TeamRostersBuildOptions, TeamRostersInput } from './inputs';
import { captureRow, entriesOf, schoolRows, type ListRow } from './list-rows';
import { peopleOf, type TeamPeople } from './people';
import { lessThoseOn, squadOf, type Candidate, type SquadOptions } from './squad';
import { unplacedRecords } from './unplaced-records';

type RosterPage = RosterCapture['teams'][number];

/** Everything one team's squads are read from. */
interface TeamSources {
  varsityPage: RosterPage;
  jvPage?: RosterPage;
  freshmanPage?: RosterPage;
  overlay?: RosterOverlay['teams'][number];
  schoolJv?: SchoolList<'jv'>;
  /** One list for each freshman team the school fields, in the file's order. */
  schoolFreshman: Array<{ squad: string | null; list: SchoolList<'freshman'> }>;
  people: TeamPeople;
  pageRow: SquadOptions['pageRow'];
}

export function buildTeamRosters(input: TeamRostersInput, { onWarning = () => {} }: TeamRostersBuildOptions = {}): TeamRostersFile {
  const { sport, rosters, builtBy } = input;
  const { season } = rosters;
  // A file of another season is left out, as the registry build leaves it out: a rollover moves one file before the others.
  const sameSeason = <T extends { season: string }>(label: string, file: T | null | undefined): T | null => {
    if (file == null || file.season === season) return file ?? null;
    onWarning(`${sport} ${label} is for season ${file.season}, the rosters for ${season}: left out`);
    return null;
  };
  const jvRosters = sameSeason('jv-rosters', input.jvRosters);
  const freshmanRosters = sameSeason('freshman-rosters', input.freshmanRosters);
  const overlay = sameSeason('rosters-enrichment', input.overlay);
  // The build covers the freshman level when it is handed either freshman file: a file of another season still means the
  // level exists, and its squads are then empty.
  const hasFreshman = input.freshmanRosters != null || input.schoolFreshmanLists != null;

  const teamIn = <T extends { slug: string }>(teams: readonly T[] | undefined) => new Map((teams ?? []).map((t) => [t.slug, t]));
  const [jvPages, freshmanPages, overlays] = [teamIn(jvRosters?.teams), teamIn(freshmanRosters?.teams), teamIn(overlay?.teams)];
  const thisSeason = <T extends { season: string }>(lists: readonly T[] | undefined) => (lists ?? []).filter((t) => seasonYear(t.season) === season);
  const schoolJv = new Map(thisSeason(input.schoolJvLists?.teams).map((t) => [t.slug, jvSchoolList(t)]));
  const schoolFreshman = thisSeason(input.schoolFreshmanLists?.teams);
  const people = peopleOf(input.registry, sport, season);
  const pageRow = rowsByAthlete([rosters, jvRosters, freshmanRosters]);

  const teams = rosters.teams.map((varsityPage): PublishedTeam => {
    const { slug } = varsityPage;
    const sources: TeamSources = {
      varsityPage,
      jvPage: jvPages.get(slug),
      freshmanPage: freshmanPages.get(slug),
      overlay: overlays.get(slug),
      schoolJv: schoolJv.get(slug),
      schoolFreshman: schoolFreshman.filter((t) => t.slug === slug).map((t) => ({ squad: t.squad, list: freshmanSchoolList(t) })),
      people: people(slug),
      pageRow: (athleteId) => pageRow.get(`${slug} ${athleteId}`),
    };
    return squadsOf(sources, hasFreshman, onWarning);
  });

  const file: TeamRostersFile = {
    builtBy,
    sport,
    season,
    maxprepsReadAt: rosters.fetchedAt,
    curatedOn: overlay?.capturedAt ?? null,
    notes: TEAM_ROSTERS_NOTES,
    teams,
    unplaced: unplacedRecords(sport, rosters, overlay, input.registry),
  };
  const parsed = TeamRostersFileSchema.safeParse(file);
  if (!parsed.success) {
    throw new Error(
      `team-rosters (${sport}): the build does not hold its own contract:\n${parsed.error.issues.slice(0, 10).map((i) => `  ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n')}`,
    );
  }
  return parsed.data;
}

/** "2026-27" → "26-27", as the roster files write a season; null for anything else. */
function seasonYear(label: string): string | null {
  const m = /^20(\d{2})-(\d{2})$/.exec(label);
  return m ? `${m[1]}-${m[2]}` : null;
}

/** `<team> <athlete id>` → the first MaxPreps row under it. */
function rowsByAthlete(files: ReadonlyArray<RosterCapture | null>): Map<string, CaptureRow> {
  const out = new Map<string, CaptureRow>();
  for (const { slug, players } of files.flatMap((f) => f?.teams ?? [])) {
    for (const p of players) if (p.athleteId !== null && !out.has(`${slug} ${p.athleteId}`)) out.set(`${slug} ${p.athleteId}`, p);
  }
  return out;
}

function squadsOf(sources: TeamSources, hasFreshman: boolean, onWarning: (line: string) => void): PublishedTeam {
  const { varsityPage: { slug }, overlay, pageRow } = sources;
  const options = (level: SquadLevel, curated?: RosterListSource): SquadOptions => ({
    curated,
    pageRow,
    onNobody: (list) => onWarning(`${slug}: listOfRecord names the ${list} list for ${level}, which names nobody: the rule decides`),
  });
  const varsity = squadOf('varsity', varsityLists(sources), options('varsity', overlay?.listOfRecord?.varsity));

  const jvLists = [levelPage('jv', sources.jvPage, sources), ...(sources.schoolJv ? [schoolList(sources.schoolJv, sources.people)] : [])];
  const jv = squadOf('jv', jvLists.map((c) => ({ ...c, ...lessThoseOn([varsity], c.entries) })), options('jv', overlay?.listOfRecord?.jv));
  if (!hasFreshman) return { slug, varsity, jv };

  const freshmanLists = [levelPage('freshman', sources.freshmanPage, sources), ...(sources.schoolFreshman.length > 0 ? [schoolFreshmanList(sources)] : [])];
  const freshman = squadOf('freshman', freshmanLists.map((c) => ({ ...c, ...lessThoseOn([varsity, jv], c.entries) })), options('freshman'));
  return { slug, varsity, jv, freshman };
}

/**
 * MaxPreps' varsity page, less the rows a school source says are JV (such a page carries the whole program), and the
 * school's own varsity list. The registry files a moved row under JV; a row it knows nobody for is moved by the overlay's
 * own word (`level`).
 */
function varsityLists({ varsityPage, overlay, people }: TeamSources): Candidate[] {
  const movedToJv = new Set((overlay?.players ?? []).filter((p) => p.level === 'jv').map((p) => p.athleteId));
  const rows = varsityPage.players.map((row) => captureRow(row, 'varsity', people.byAthlete(row.athleteId)));
  const isJv = ({ placed, maxpreps }: ListRow) => {
    if (placed) return placed.stint.level === 'jv';
    const athleteId = maxpreps?.athleteId ?? null;
    return athleteId !== null && movedToJv.has(athleteId);
  };
  const own = varsitySchoolList(varsityPage.slug, overlay?.otherRosters);
  return [
    {
      info: { source: 'maxpreps', url: varsityPage.rosterUrl },
      readAt: varsityPage.fetchedAt,
      status: varsityPage.status,
      entries: entriesOf(rows.filter((r) => !isJv(r))),
      elsewhere: rows.filter(isJv).length,
    },
    ...(own ? [schoolList(own, people)] : []),
  ];
}

/**
 * MaxPreps' JV or freshman page: a list when it was read (this run, or the one a failed run keeps) and names anyone. A
 * stand-in ("Player Name", "Player #11") that no source names is nobody there: no stat line joins to a row below varsity,
 * so the line would only print MaxPreps' form text.
 */
function levelPage(level: 'jv' | 'freshman', page: RosterPage | undefined, { people }: TeamSources): Candidate {
  const read = page !== undefined && (page.status === 'ok' || page.status === 'carried-forward') && page.rosterUrl !== null && page.fetchedAt !== null;
  const rows = read ? page.players.map((row) => captureRow(row, level, people.byAthlete(row.athleteId))) : [];
  return {
    info: { source: 'maxpreps', url: page?.rosterUrl ?? null },
    readAt: page?.fetchedAt ?? null,
    ...(page ? { status: page.status } : {}),
    entries: entriesOf(rows.filter((r) => !(r.placeholder && r.placed === null))),
    elsewhere: 0,
  };
}

function schoolList(list: SchoolList<SchoolListLevel>, people: TeamPeople): Candidate {
  return {
    info: { source: 'school', url: list.url, ...(list.assembled ? { assembled: true } : {}) },
    readAt: list.checkedOn,
    entries: entriesOf(schoolRows(list, people)),
    elsewhere: 0,
  };
}

/**
 * The school's own freshman lists as one. A school that fields two freshman teams has a list for each, and each row then
 * names its team. The list is read on the latest day any of them was, and its page is the first that has one.
 */
function schoolFreshmanList({ schoolFreshman, people }: TeamSources): Candidate {
  const lists = schoolFreshman.map((s) => s.list);
  const several = schoolFreshman.length > 1;
  return {
    info: { source: 'school', url: lists.find((l) => l.url !== null)?.url ?? null },
    readAt: lists.map((l) => l.checkedOn).reduce<string | null>((a, b) => (b !== null && (a === null || b > a) ? b : a), null),
    entries: entriesOf(schoolFreshman.flatMap(({ squad, list }) => schoolRows(list, people, several ? squad : null))),
    elsewhere: 0,
  };
}
