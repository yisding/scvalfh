/**
 * What a league and a division are called, by where the name stands: a heading, a control's target, a sentence about the
 * sport. A division of a single-division league is never named: `divisionHeading` is the one place that decides so.
 */

import type { DivisionId, LeagueId } from '../../model/ids';
import { PROGRAM_WORDS, SPORT, SPORT_AUDIENCE } from '../sports/current';
import { getDivision, getLeague, isSingleDivision, leagueOfDivision } from './leagues';

/**
 * A league's words where its short name would stand alone as a control's target ('Jump to … ↓',
 * 'Show … here'): `LeagueConfig.standaloneName`, else the short name.
 */
export function standaloneName(id: LeagueId): string {
  const league = getLeague(id);
  return league.standaloneName ?? league.shortName;
}

/**
 * The league's name with the sport, for copy that says what a page covers: 'Santa Clara Valley Athletic
 * League girls varsity field hockey', but 'Sunset field hockey league, girls varsity', whose own name
 * already says the sport (never "… field hockey league girls varsity field hockey").
 */
export function leagueSportWords(id: LeagueId): string {
  const { name } = getLeague(id);
  return name.toLowerCase().includes(SPORT.noun) ? `${name}, ${PROGRAM_WORDS}` : `${name} ${SPORT_AUDIENCE}`;
}

/**
 * A league's heading: 'SCVAL — Santa Clara Valley Athletic League'; a group of independents is headed by its name
 * alone ('LA independents'), since its short name is an adjective.
 */
export function leagueHeading(id: LeagueId): string {
  const l = getLeague(id);
  return l.independents === true ? l.name : `${l.shortName} — ${l.name}`;
}

/** '<SHORT> standings' as a link's or a title's words ('LA standings' for the LA independents). */
export function standingsLabel(id: LeagueId): string {
  return `${getLeague(id).shortName} standings`;
}

/** 'De Anza' | 'Mt. Hamilton' | 'PCAL' | 'MCAL' | 'EAL' */
export function divisionLabel(id: DivisionId): string {
  return getDivision(id).label;
}

/** THE single gate for division labels: null for a single-division league. */
export function divisionHeading(id: DivisionId): string | null {
  const d = getDivision(id);
  return isSingleDivision(d.leagueId) ? null : d.label;
}

/** 'BVAL · Mt. Hamilton' | 'MCAL' | 'SCVAL · De Anza' */
export function divisionDisplay(id: DivisionId): string {
  const league = leagueOfDivision(id);
  const heading = divisionHeading(id);
  return heading === null ? league.shortName : `${league.shortName} · ${heading}`;
}
