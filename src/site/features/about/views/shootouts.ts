/**
 * The sections whose level varsity games end in a shootout (SectionConfig.shootout), and how a sentence names their
 * teams.
 */

import type { SectionConfig } from '../../../../catalog/leagues/config/shape';
import type { LeagueSummary } from '../../../../store/season/leagues';
import type { AboutLeagues } from './about-leagues';

/**
 * One such section with its leagues (the Northern Section's 1 v 1s, the San Diego Section's shootouts): one item of
 * /about#conventions and one sentence of /about#backfills each.
 */
export interface ShootoutSection {
  section: SectionConfig;
  leagues: LeagueSummary[];
}

export function shootoutSectionsOf({ leagues, sections }: AboutLeagues): ShootoutSection[] {
  return sections
    .filter((s) => s.shootout !== null)
    .map((section) => ({ section, leagues: leagues.filter((l) => l.section.id === section.id) }))
    .filter((g) => g.leagues.length > 0);
}

/** 'EAL' (a one-league section names its league) | 'San Diego Section' (several name the section). */
export function shootoutTeamsWho(g: ShootoutSection): string {
  return g.leagues.length === 1 ? g.leagues[0].shortName : g.section.name;
}
