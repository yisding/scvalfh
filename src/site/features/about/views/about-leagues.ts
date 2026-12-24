/**
 * The leagues and sections /about speaks of, which most of its sections read, and the words a sentence names one with.
 */

import type { LeagueConfig, SectionConfig } from '../../../../catalog/leagues/config/shape';
import { UNBRACKETED_LEAGUE_IDS, isIndependentLeague } from '../../../../catalog/leagues/leagues';
import { type LeagueSummary, getLeagueSummaries, getSections } from '../../../../store/season/leagues';

export interface AboutLeagues {
  /** Every league and group, in config order. */
  leagues: LeagueSummary[];
  /**
   * The leagues proper, and the groups of independents (the LA independents, DESIGN §24.10): a sentence about league
   * rules speaks for the first only; a group's table is this site's count of the independents' games against each other,
   * and its card says so.
   */
  tabled: LeagueSummary[];
  independentGroups: LeagueSummary[];
  /** The leagues whose postseason is an unbracketed tournament (the EAL's Super Regional). */
  unbracketed: LeagueSummary[];
  sections: readonly SectionConfig[];
}

export function readAboutLeagues(): AboutLeagues {
  const leagues = getLeagueSummaries();
  return {
    leagues,
    tabled: leagues.filter((l) => !isIndependentLeague(l.id)),
    independentGroups: leagues.filter((l) => isIndependentLeague(l.id)),
    unbracketed: leagues.filter((l) => UNBRACKETED_LEAGUE_IDS.includes(l.id)),
    sections: getSections(),
  };
}

/** A league and its config: what its rules block (`#rules-<league>`) prints. */
export interface LeagueRulesEntry {
  summary: LeagueSummary;
  config: LeagueConfig;
}

/**
 * How a sentence names a section's rules document: 'the CIF Northern Section’s Field Hockey Guidelines 2026-28' (a
 * document named after its section takes the possessive), 'the CIF-SS Blue Book 2026-27, Article 200 (Field Hockey)',
 * 'the CIF-SDS Green Book 2026-27, Bylaw 2000.1 (Field Hockey)'.
 */
export function rulesDocument(section: Pick<SectionConfig, 'name' | 'rulesSource'>): string {
  const { name } = section.rulesSource;
  return name.startsWith(`${section.name} `)
    ? `the CIF ${section.name}’s ${name.slice(section.name.length + 1)}`
    : `the ${name}`;
}

/**
 * 'the EAL', 'the Sunset' (a one-table league is named like one), 'City' (a conference reads as a name), 'the
 * LA independents' (a group with no table is named in full: its short name is an adjective).
 */
export function leagueRef(summary: Pick<LeagueSummary, 'id' | 'name' | 'shortName' | 'singleDivision'>): string {
  if (isIndependentLeague(summary.id)) return `the ${summary.name}`;
  return summary.singleDivision ? `the ${summary.shortName}` : summary.shortName;
}

/**
 * The league whose by-laws are quoted verbatim (src/site/features/about/LeagueRules.tsx): the one on the legacy matcher
 * (SCVAL, the site's original league, whose quotations predate the generated sections and are golden-gated).
 */
export function isQuotedLeague(league: LeagueConfig): boolean {
  return league.rules.matcher === 'legacy';
}
