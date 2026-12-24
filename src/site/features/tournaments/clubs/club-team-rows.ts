/**
 * A club's teams at one tournament, a line each: name, age group, record and how it did (DESIGN §71.1). A live event's
 * team and an archived one read the same, and each name leads to the team's games: its page at a live event, its row on
 * an archived division's page.
 *
 * A record counts every game with a score, whichever kind of event it is (§71.5); a pool's table keeps its own.
 */
import { compareNames } from '../../../../core/name-order';
import { nationalClubPath, type NationalTeam } from '../../../../domain/club-rating/national-club-teams';
import type { NationalClub } from '../../../../domain/tournaments/national-clubs-schema';
import { gameRecord } from '../event/model/team-card';
import { teamRef, type EventModel } from '../event/model/event-model';
import { eventModel } from '../event/model/build-model';
import { liveOutcome } from '../event/live-outcome';
import { qualifyOf } from '../event/qualify-view';
import { teamHref } from '../archive/archive-links';
import { ageWords, divisionWords } from '../archive/division-words';
import { recordWords, teamFinish, teamRecord } from '../archive/team-results';

export interface ClubTeamRow {
  key: string;
  name: string;
  /** The team's page at a live event, or its row on the archived division's page. */
  href: string;
  /** 'U16', 'U14 7v7', 'U12 Mixed'. */
  age: string;
  /** '3-1-0', once it has a scored game. */
  record: string | null;
  /** 'Champion', '24th place', '1st in Pool A, lost 1st v 1st'; null when nothing says. */
  outcome: string | null;
  /** Whether the outcome is a title. */
  champion: boolean;
  /** At a qualifier, once decided: 'Qualified for the NIT'. */
  status: string | null;
  /** Its second stage where the source keeps one apart: the NIT's tier play ('1st in Stars Tier 1'). */
  then: { href: string; words: string } | null;
  /** The clubs it is a joint squad with, on a member club's page. */
  jointWith: Array<{ name: string; href: string }>;
  /** Its slug at a live event, for the followed-team star. */
  slug: string | null;
}

type Entry = { t: NationalTeam; squad: NationalClub | null };
type Archived = Extract<NationalTeam['team'], { kind: 'archive' }>;
type Own = Omit<ClubTeamRow, 'jointWith'>;

/** A live event's team as a row. */
export function liveTeamRow(m: EventModel, teamId: string): Own {
  const team = teamRef(m, teamId);
  const qualify = m.event.qualifying ? qualifyOf(m, teamId).state : 'open';
  return {
    key: `${m.base}/${team.slug}`,
    name: team.name,
    href: team.href,
    age: team.divisionShort,
    record: gameRecord(m, teamId),
    outcome: liveOutcome(m, teamId),
    champion: false,
    status: qualify === 'qualified' ? 'Qualified for the NIT' : qualify === 'out' ? 'Did not qualify for the NIT' : null,
    then: null,
    slug: team.slug,
  };
}

const TIERS = / Tiers$/;

/** The same team in the edition's tier division ('U-16 Girls Tiers'), which its source lists apart from the pools. */
function tierTeam({ edition, division, teamKey }: Archived): Archived | null {
  const tiers = edition.divisions.find((d) => d.name === `${division.name} Tiers`);
  const name = division.teams.find((t) => t.key === teamKey)!.name;
  const twin = tiers?.teams.find((t) => t.name === name);
  return tiers && twin ? { kind: 'archive', edition, division: tiers, teamKey: twin.key } : null;
}

function archivedRow(t: Archived): Own {
  const { edition, division, teamKey } = t;
  const team = division.teams.find((x) => x.key === teamKey)!;
  const tier = tierTeam(t);
  const pools = teamRecord(division, teamKey);
  const tiers = tier ? teamRecord(tier.division, tier.teamKey) : { w: 0, l: 0, t: 0, games: 0 };
  const finish = teamFinish(edition, division, teamKey);
  const second = tier ? teamFinish(edition, tier.division, tier.teamKey).words : null;
  return {
    key: `${edition.id}/${division.slug}/${teamKey}`,
    name: team.name,
    href: teamHref(edition, division, team),
    age: ageWords(division.name.replace(TIERS, '')),
    record: pools.games + tiers.games > 0 ? recordWords({ w: pools.w + tiers.w, l: pools.l + tiers.l, t: pools.t + tiers.t }) : null,
    outcome: finish.words,
    champion: finish.place === 1 && finish.stated,
    status: null,
    then: tier && second ? { href: teamHref(edition, tier.division, { key: tier.teamKey }), words: second } : null,
    slug: null,
  };
}

/** The edition's divisions in its file's order, the pools before their tiers. */
function order(t: NationalTeam['team']): [division: number, name: string] {
  if (t.kind === 'archive') return [t.edition.divisions.indexOf(t.division), t.division.teams.find((x) => x.key === t.teamKey)!.name];
  const m = eventModel(t.edition.festivalKey);
  const team = m.teamById.get(t.teamId)!;
  return [m.file.divisions.findIndex((d) => d.key === team.divisionKey), team.name];
}

/** `teams`: the club's teams at one edition, a joint squad's with the squad; `club`: whose page it is. */
export function clubTeamRows(teams: readonly Entry[], club: string, nameOf: (slug: string) => string, hasPage: (slug: string) => boolean): ClubTeamRow[] {
  // A team's tier games are on its own line, not a line of their own.
  const joined = new Set(teams.flatMap(({ t }) => (t.team.kind === 'archive' ? [tierTeam(t.team)] : [])).flatMap((x) => (x ? [`${x.division.slug}/${x.teamKey}`] : [])));
  return teams
    .filter(({ t }) => t.team.kind === 'live' || !joined.has(`${t.team.division.slug}/${t.team.teamKey}`))
    .map((e) => ({ ...e, at: order(e.t.team) }))
    .sort((a, b) => a.at[0] - b.at[0] || compareNames(a.at[1], b.at[1]))
    .map(({ t, squad }) => ({
      ...(t.team.kind === 'live' ? liveTeamRow(eventModel(t.team.edition.festivalKey), t.team.teamId) : archivedRow(t.team)),
      jointWith: (squad?.joint?.members ?? []).filter((m) => m !== club).map((m) => ({ name: nameOf(m), href: nationalClubPath(hasPage(m) ? m : squad!.slug) })),
    }));
}

/** A title: a stated first place at an archived tournament. */
export interface ClubTitle {
  /** 'U16', 'U10 Co-Ed'. */
  age: string;
  href: string;
}

/** The titles among an edition's teams, in its divisions' order. */
export function clubTitles(teams: readonly Entry[]): ClubTitle[] {
  return teams
    .flatMap(({ t: { team } }) => {
      if (team.kind !== 'archive' || !team.division.placements.some((p) => p.place === 1 && p.team === team.teamKey)) return [];
      return [{ age: ageWords(divisionWords(team.division.name)), href: teamHref(team.edition, team.division, { key: team.teamKey }), at: order(team)[0] }];
    })
    .sort((a, b) => a.at - b.at)
    .map(({ age, href }) => ({ age, href }));
}
