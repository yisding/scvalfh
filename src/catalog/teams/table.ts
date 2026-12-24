/**
 * The registry of teams: who is in each league. This is the membership, not the feed: every table is built from it and
 * joined to what a source says, so a team no source mentions still has its row.
 *
 * Assembled from the one seed file per league and sport under registry/, league by league in the order of LEAGUES.
 * Internal to this folder, since nothing here is checked: everyone else imports src/catalog/teams/teams.ts, which runs
 * assertRegistry() first (tests/architecture/checked-tables.test.ts holds this).
 */

import { BVAL_SEEDS } from './registry/field-hockey/bval';
import { CITY_SEEDS } from './registry/field-hockey/city';
import { EAL_SEEDS } from './registry/field-hockey/eal';
import { INDEPENDENTS_SEEDS } from './registry/field-hockey/independents';
import { MCAL_SEEDS } from './registry/field-hockey/mcal';
import { METRO_SEEDS } from './registry/field-hockey/metro';
import { NORTH_COUNTY_SEEDS } from './registry/field-hockey/north-county';
import { PCAL_SEEDS } from './registry/field-hockey/pcal';
import { SCVAL_SEEDS } from './registry/field-hockey/scval';
import { SUNSET_SEEDS } from './registry/field-hockey/sunset';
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
import type { LeagueId } from '../../model/ids';
import type { Team } from '../../model/team';
import { LEAGUES } from '../leagues/leagues';
import { bySport } from '../sports/current';
import { MAXPREPS_WEB, SBLIVE_WEB } from '../sports/current-season';
import { onPrimaryInk } from './monogram-ink';

const MP = MAXPREPS_WEB;
const SI = SBLIVE_WEB;
const VNN = 'https://mmboltapi.azurewebsites.net/api/v2/events/calendar';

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

/** Every team of the build, in LEAGUES order; within a league, the seed file's order. */
export const TEAM_TABLE: readonly Team[] = LEAGUES.flatMap((l) => SEEDS_BY_LEAGUE[l.id] ?? []).map(toTeam);
