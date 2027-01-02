/**
 * What /about (pages/AboutPage.tsx) says, one slice per consumer: each section under sections/ takes its own slice, or
 * the shared one it prints (the shootout sections, the no-document sentences). A slice's shape, its reads and its
 * wording are one module under views/, so the view imports no component. A read that sits inside a sentence
 * (`getClubs()`, `getFetchedAt()`, a team's name) stays in the section that prints it.
 */

import { ordersByRecord } from '../../../domain/standings/order';
import { HAS_CLUB_RANKINGS, HAS_COLLEGE_RANKINGS, HAS_RECRUITING } from '../../../catalog/sports/features';
import { getDropped } from '../../../store/season/source-report';
import { getCounts } from '../../../store/season/snapshot';
import type { LeagueSummary } from '../../../store/season/leagues';
import { listWords, numberWord } from '../../../core/words';
import { READS_SBLIVE, getLeague, isIndependentLeague } from '../../../catalog/leagues/leagues';
import type { DroppedContest } from '../../../model/run-report';
import { readAboutLeagues } from './views/about-leagues';
import type { AboutLeagues } from './views/about-leagues';
import { buildCrossCheck } from './views/cross-check';
import type { AboutCrossCheck } from './views/cross-check';
import { buildHealth } from './views/health';
import type { LeagueHealthEntry } from './views/health';
import { buildJv } from './views/jv';
import type { AboutJv } from './views/jv';
import { buildBackfills, buildFreshness } from './views/last-run';
import type { AboutFreshness, BackfillRowView } from './views/last-run';
import { buildNoDocument } from './views/no-document';
import type { AboutNoDocument } from './views/no-document';
import { buildPostseason } from './views/postseason';
import type { AboutPostseason } from './views/postseason';
import { shootoutSectionsOf } from './views/shootouts';
import type { ShootoutSection } from './views/shootouts';
import { buildSources } from './views/sources';
import type { AboutSources } from './views/sources';
import { buildStandings } from './views/standings';
import type { AboutStandings } from './views/standings';

/** The page header's lede. */
export interface AboutLede {
  /** Every team on the site. */
  teams: number;
  /** 'SCVAL, BVAL, …, Metro and the Southern Section’s five independents': the leagues, then each group by name. */
  leagueWords: string;
}

/** One entry of the jump list (AboutJumpList.tsx); a league's rules entry carries its region. */
export interface JumpListItem {
  id: string;
  label: string;
  region?: LeagueSummary['region'];
}

export interface AboutView {
  lede: AboutLede;
  jumpList: JumpListItem[];
  sources: AboutSources;
  standings: AboutStandings;
  health: LeagueHealthEntry[];
  /** Shared by /about#conventions and /about#backfills. */
  shootoutSections: ShootoutSection[];
  crossCheck: AboutCrossCheck;
  backfilled: BackfillRowView[];
  jv: AboutJv;
  /** Every contest the last update left out on purpose (/about#dropped). */
  dropped: readonly DroppedContest[];
  freshness: AboutFreshness;
  postseason: AboutPostseason;
  /** Shared by /about#contact and /about#not-affiliated. */
  noDocument: AboutNoDocument;
  /** /about#not-affiliated: every league and section, by name. */
  disclaimer: AboutDisclaimer;
}

export type AboutDisclaimer = Pick<AboutLeagues, 'tabled' | 'sections'>;

function ledeOf({ tabled, independentGroups }: AboutLeagues): AboutLede {
  return {
    teams: getCounts().teams,
    leagueWords: listWords([
      ...tabled.map((l) => l.shortName),
      ...independentGroups.map((g) => `the ${g.section.name}’s ${numberWord(g.teamCount)} independents`),
    ]),
  };
}

/** The jump list; a league's rules entry carries its region, so the reader's region's entries show. */
function jumpListOf(leagues: readonly LeagueSummary[]): JumpListItem[] {
  return [
    { id: 'sources', label: 'Data sources' },
    {
      id: 'standings',
      label: leagues.length > 0 && leagues.every((l) => ordersByRecord(getLeague(l.id).rules))
        ? 'Standings & tiebreaks'
        : 'Standings, points & tiebreaks',
    },
    // A group with no table (the LA independents) has no rules of its own: its entry is its name.
    ...leagues.map((l) => ({
      id: `rules-${l.id}`,
      label: isIndependentLeague(l.id) ? l.name : `${l.shortName} rules`,
      region: l.region,
    })),
    { id: 'ratings', label: 'Ratings' },
    ...(HAS_CLUB_RANKINGS ? [{ id: 'club-rankings', label: 'Club rankings' }] : []),
    ...(HAS_COLLEGE_RANKINGS ? [{ id: 'college-rankings', label: 'College rankings' }] : []),
    { id: 'health', label: 'Data health, by league' },
    { id: 'conventions', label: 'How a score is shown' },
    { id: 'cross-check', label: 'Cross-check log' },
    ...(READS_SBLIVE ? [{ id: 'backfills', label: 'Scores taken from si.com' }] : []),
    { id: 'jv', label: 'JV games' },
    { id: 'dropped', label: 'Dropped contests' },
    { id: 'freshness', label: 'How often this updates' },
    { id: 'playoffs', label: 'Postseason' },
    // The hand-researched pages are field hockey's alone (src/catalog/sports/features.ts).
    ...(HAS_RECRUITING ? [{ id: 'recruiting', label: 'Clubs, commitments and recruiting' }] : []),
    { id: 'privacy', label: 'Privacy & accessibility' },
    { id: 'contact', label: 'Corrections & contact' },
    { id: 'not-affiliated', label: 'Not affiliated' },
  ];
}

export function buildAboutView(): AboutView {
  const about = readAboutLeagues();
  return {
    lede: ledeOf(about),
    jumpList: jumpListOf(about.leagues),
    sources: buildSources(about),
    standings: buildStandings(about),
    health: buildHealth(about),
    shootoutSections: shootoutSectionsOf(about),
    crossCheck: buildCrossCheck(about),
    backfilled: buildBackfills(),
    jv: buildJv(about),
    dropped: getDropped(),
    freshness: buildFreshness(),
    postseason: buildPostseason(about),
    noDocument: buildNoDocument(about),
    disclaimer: { tabled: about.tabled, sections: about.sections },
  };
}
