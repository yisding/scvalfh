/**
 * A team as one line: name, age group, record and how it did (DESIGN §74.1), the same for a live event's team and an
 * archived one (../clubs/club-team-rows.ts). ./ClubTeamRows.tsx prints it.
 */
import { gameRecord } from './model/team-card';
import { teamRef, type EventModel } from './model/event-model';
import { liveOutcome } from './live-outcome';
import { qualifyOf } from './qualify-view';

export interface ClubTeamRow {
  key: string;
  name: string;
  /** The team's page at a live event, or its row on the archived division's page. */
  href: string;
  /** 'U16', 'U14 7v7', 'U12 Mixed'; null where the team's own name says it. */
  age: string | null;
  /** '3-1-0', once it has a scored game. */
  record: string | null;
  /** 'Champion', '24th place', '1st in Pool A, lost the 1st v 1st crossover'; null when nothing says. */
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

/** A row but for the clubs its club page names it with. */
export type OwnRow = Omit<ClubTeamRow, 'jointWith'>;

/** A division's short name beside a team's, or null where the name has it: 'SF Hawks U16' in U16. */
export function ageBeside(name: string, division: string): string | null {
  const years = /^U(\d+)$/.exec(division)?.[1];
  return years !== undefined && new RegExp(`\\b(U-?${years}|${years}-?U)\\b`, 'i').test(name) ? null : division;
}

/** 'WC Eagles (U16)'; 'SF Hawks U16', whose name says it. */
export function withAge(name: string, division: string): string {
  const age = ageBeside(name, division);
  return age === null ? name : `${name} (${age})`;
}

/** A live event's team as a row. */
export function liveTeamRow(m: EventModel, teamId: string): OwnRow {
  const team = teamRef(m, teamId);
  const qualify = m.event.qualifying ? qualifyOf(m, teamId).state : 'open';
  return {
    key: `${m.base}/${team.slug}`,
    name: team.name,
    href: team.href,
    age: ageBeside(team.name, team.divisionShort),
    record: gameRecord(m, teamId),
    outcome: liveOutcome(m, teamId),
    champion: false,
    status: qualify === 'qualified' ? 'Qualified for the NIT' : qualify === 'out' ? 'Did not qualify for the NIT' : null,
    then: null,
    slug: team.slug,
  };
}
