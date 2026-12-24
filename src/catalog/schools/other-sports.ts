/**
 * Which of the other sport sites cover a school, so its team page can link to its pages there
 * (src/site/features/teams/TeamOtherSports.tsx). A school is covered by a sport when that sport's registry
 * (src/catalog/teams/registry/) holds a seed with its MaxPreps id: a team id is the school's id in every
 * sport (docs/sports/one-build-per-sport.md, "What is already cross-sport"), and every registry team has a team page in
 * its sport's build. The link uses the other registry's own slug, so it is right even if a school's slug ever differs
 * between sports.
 *
 * It reads every sport's team ids and slugs from src/catalog/schools/other-sport-slugs.ts, generated from the
 * registries (src/catalog/teams/all-sports-seeds.ts) and held to them by tests/scripts/other-sport-slugs.test.ts,
 * rather than from the registries themselves, which would put all five sports' seeds in every sport's Worker.
 */

import { SPORT_ID, SPORT_IDS, type SportId } from '../sports/current';
import { SPORT_SITE_ORIGINS, programTitle } from '../sports/sites';
import type { TeamId, TeamSlug } from '../../model/ids';
import { OTHER_SPORT_SLUGS } from './other-sport-slugs';

const SLUG_BY_SPORT: ReadonlyMap<SportId, ReadonlyMap<TeamId, TeamSlug>> = new Map(
  SPORT_IDS.map((id) => [id, new Map(Object.entries(OTHER_SPORT_SLUGS[id]) as [TeamId, TeamSlug][])]),
);

export interface OtherSportTeam {
  sport: SportId;
  /** The program's title: 'Girls Soccer'. */
  title: string;
  /** The school's team page on that sport's site: 'https://soccer.ncfh.net/teams/lynbrook'. */
  href: string;
}

/** The school's team pages on the other sport sites, in SPORT_IDS order; empty when no other sport covers it. */
export function otherSportTeams(teamId: TeamId): OtherSportTeam[] {
  return SPORT_IDS.flatMap((sport) => {
    const origin = SPORT_SITE_ORIGINS[sport];
    if (sport === SPORT_ID || origin === null) return [];
    const slug = SLUG_BY_SPORT.get(sport)?.get(teamId);
    return slug ? [{ sport, title: programTitle(sport), href: `${origin}/teams/${slug}` }] : [];
  });
}
