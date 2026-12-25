/**
 * A club's teams at one tournament, a line each: name, age group, record and how it did (DESIGN §74.1). A live event's
 * team and an archived one read the same, and each name leads to the team's games: its page at a live event, its row on
 * an archived division's page.
 *
 * A record counts every game with a score, whichever kind of event it is (§74.5); a pool's table keeps its own. The row
 * and a live event's are ../event/team-row.ts, which that event's own pages print too.
 */
import { compareNames } from '../../../../core/name-order';
import type { NationalTeam } from '../../../../domain/club-rating/national-club-teams';
import type { NationalClub } from '../../../../domain/tournaments/national-clubs-schema';
import { clubPagePath } from '../../../../store/tournaments/national-club-directory';
import { eventModel } from '../event/model/build-model';
import { ageBeside, liveTeamRow, type ClubTeamRow, type OwnRow } from '../event/team-row';
import { teamHref } from '../archive/archive-links';
import { ageWords, divisionWords } from '../archive/division-words';
import { recordWords, teamFinish, teamRecord } from '../archive/team-results';

type Entry = { t: NationalTeam; squad: NationalClub | null };
type Archived = Extract<NationalTeam['team'], { kind: 'archive' }>;

const TIERS = / Tiers$/;

/**
 * The same team where its source lists it again: in the edition's tier division ('U-16 Girls Tiers'), apart from the pools,
 * or, at an event a team enters by the day (Limelight), lower in its own division.
 */
function listedAgain({ edition, division, teamKey }: Archived): Archived | null {
  const tiers = edition.divisions.find((d) => d.name === `${division.name} Tiers`);
  const first = division.teams.findIndex((t) => t.key === teamKey);
  const { name } = division.teams[first]!;
  const twin = tiers ? tiers.teams.find((t) => t.name === name) : division.teams.find((t, i) => i > first && t.name === name);
  return twin ? { kind: 'archive', edition, division: tiers ?? division, teamKey: twin.key } : null;
}

function archivedRow(t: Archived): OwnRow {
  const { edition, division, teamKey } = t;
  const team = division.teams.find((x) => x.key === teamKey)!;
  const again = listedAgain(t);
  const here = teamRecord(division, teamKey);
  const there = again ? teamRecord(again.division, again.teamKey) : { w: 0, l: 0, t: 0, games: 0 };
  const finish = teamFinish(edition, division, teamKey);
  const second = again ? teamFinish(edition, again.division, again.teamKey).words : null;
  return {
    key: `${edition.id}/${division.slug}/${teamKey}`,
    name: team.name,
    href: teamHref(edition, division, team),
    age: ageBeside(team.name, ageWords(division.name.replace(TIERS, ''))),
    record: here.games + there.games > 0 ? recordWords({ w: here.w + there.w, l: here.l + there.l, t: here.t + there.t }) : null,
    outcome: finish.words,
    champion: finish.place === 1 && finish.stated,
    status: null,
    then: again && second ? { href: teamHref(edition, again.division, { key: again.teamKey }), words: second } : null,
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
  // A team's games where it is listed again are on its own line, not a line of their own.
  const joined = new Set(teams.flatMap(({ t }) => (t.team.kind === 'archive' ? [listedAgain(t.team)] : [])).flatMap((x) => (x ? [`${x.division.slug}/${x.teamKey}`] : [])));
  return teams
    .filter(({ t }) => t.team.kind === 'live' || !joined.has(`${t.team.division.slug}/${t.team.teamKey}`))
    .map((e) => ({ ...e, at: order(e.t.team) }))
    .sort((a, b) => a.at[0] - b.at[0] || compareNames(a.at[1], b.at[1]))
    .map(({ t, squad }) => ({
      ...(t.team.kind === 'live' ? liveTeamRow(eventModel(t.team.edition.festivalKey), t.team.teamId) : archivedRow(t.team)),
      jointWith: (squad?.joint?.members ?? []).filter((m) => m !== club).map((m) => ({ name: nameOf(m), href: clubPagePath(hasPage(m) ? m : squad!.slug) })),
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
