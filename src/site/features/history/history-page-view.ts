/**
 * The page data for /history/[season] (src/site/features/history/pages/HistoryPage.tsx), read once, at module load,
 * from src/store/history/history.ts (data/<sport>/history-<season>.json and history-brackets-<season>.json) and
 * src/catalog/leagues/leagues.ts: the season, the leagues and brackets in page order, and the sentences the page and
 * its metadata print. The page hands the season to its components (AvailableLeague.tsx and its siblings) as a prop.
 *
 * Kept apart from history-view.ts, which scripts/checks/lib/public-terms.ts imports: this module reads the data the
 * moment it loads.
 */

import { listWords } from '../../../core/words';
import {
  getAvailableHistoryLeagues,
  getHistoryBrackets,
  getHistoryLeagues,
  getHistoryPublishedBrackets,
  getHistorySeason,
  getHistoryTournaments,
  getUnavailableHistoryLeagues,
  historyGroupsSentence,
} from '../../../store/history/history';
import { leagueChips } from '../../prefs/league-chips';
import type { LeagueSwitcherProps } from '../../prefs/LeagueSwitcher';
import { roundRobinView } from '../../shared/brackets/round-robin-view';
import { ccsSchoolIds } from '../../shared/brackets/published-brackets-view';
import { TOC } from '../../../catalog/leagues/config/sections';
import { getLeague, getSection, isIndependentLeague } from '../../../catalog/leagues/leagues';
import type { LeagueId } from '../../../model/ids';

export const SEASON = getHistorySeason();
export const HISTORY_LEAGUES = getHistoryLeagues();
export const BRACKETS = getHistoryBrackets();
export const TOURNAMENTS = getHistoryTournaments();
/**
 * The soccer, basketball and volleyball builds' 2025-26 brackets, read whole from MaxPreps, by event: the CCS's
 * divisions, then every CIF State division with a NorCal regional. Empty in field hockey (BRACKETS instead).
 */
const PUBLISHED = getHistoryPublishedBrackets();
export const PUBLISHED_READ_ON = PUBLISHED?.retrievedOn ?? null;
export const PUBLISHED_EVENTS = (['ccs', 'cif'] as const)
  .map((event) => ({
    event,
    brackets: (PUBLISHED?.brackets ?? []).filter((b) => b.event === event),
    // A division played as a round robin (basketball's Open Division), drawn in its event's block before the brackets.
    roundRobins: (PUBLISHED?.roundRobins ?? []).filter((r) => r.event === event).flatMap((r) => {
      const view = roundRobinView({
        event: r.event,
        name: r.name,
        url: r.url,
        games: r.games.map((g) => ({ ...g, winner: g.home.score > g.away.score ? ('home' as const) : ('away' as const), href: null })),
      });
      return view ? [view] : [];
    }),
  }))
  .filter((e) => e.brackets.length > 0 || e.roundRobins.length > 0);
/** Every school of last season's CCS brackets: how the CIF block tells the NorCal regional from the SoCal one. */
export const PUBLISHED_NORCAL_SCHOOLS: readonly string[] = [...ccsSchoolIds(PUBLISHED?.brackets)];
/**
 * "the CCS and San Diego Section playoff brackets and the Tournament of Champions": the brackets the page
 * shows, the sections' and the tournaments' (field hockey), or the CCS's and the CIF State's read whole (the other
 * builds), or null when it shows none.
 */
export const BRACKET_WORDS: string | null =
  [
    ...(BRACKETS.length > 0 ? [`the ${listWords(BRACKETS.map((b) => getSection(b.id).briefLabel))} playoff brackets`] : []),
    ...TOURNAMENTS.map(() => `the ${TOC.name}`),
    ...PUBLISHED_EVENTS.map((e) => (e.event === 'ccs' ? 'the CCS playoff brackets' : 'the CIF State NorCal brackets')),
  ].join(' and ') || null;
export const AVAILABLE = getAvailableHistoryLeagues();
const UNAVAILABLE = getUnavailableHistoryLeagues();
/** 'SCVAL': a league's short name, as the page's pills and sentences name it. */
export const leagueShortName = (id: LeagueId) => getLeague(id).shortName;
/**
 * The unavailable leagues, and the groups of independents (the LA independents, DESIGN §24.9,
 * §24.10): "we found no official final standings" is said of the first only, since the group is this site's
 * grouping and nobody published a table of it (GROUPS_SENTENCE says so).
 */
const UNAVAILABLE_LEAGUES = UNAVAILABLE.filter((l) => !isIndependentLeague(l.id));
/** "PCAL, MCAL and EAL"; '' when every league has its tables. */
export const UNAVAILABLE_NAMES = listWords(UNAVAILABLE_LEAGUES.map((l) => leagueShortName(l.id)));
/** "PCAL, MCAL and EAL are", "MCAL is", or null when every league has its tables. */
export const UNAVAILABLE_SUBJECT = UNAVAILABLE_LEAGUES.length
  ? `${UNAVAILABLE_NAMES} ${UNAVAILABLE_LEAGUES.length === 1 ? 'is' : 'are'}`
  : null;
/** "The LA independents are this site’s grouping, so no table of them was published.", or null with no such group. */
export const GROUPS_SENTENCE = historyGroupsSentence();

/**
 * The league row: every league of the archive, each tab an anchor to its section; the lists are region-scoped,
 * so a reader sees their region's leagues. A one-league archive draws no row (ScopeBar drops it).
 */
export function historyLeagueRow(): LeagueSwitcherProps {
  const ids = new Set<string>(HISTORY_LEAGUES.map((l) => l.id));
  const chips = leagueChips().filter((chip) => ids.has(chip.id));
  return { mode: 'anchor', label: 'Leagues', leagues: chips, hrefs: Object.fromEntries(chips.map((chip) => [chip.id, `#${chip.id}`])) };
}
