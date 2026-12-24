/**
 * Everything /playoffs decides, read from the store and config: the CCS bracket, whether the seeding meeting is over, each
 * league's block, and the sentences that turn on them. pages/PlayoffsPage.tsx draws it, and its metadata takes its words
 * from the same model, so a description never says "bracket" over a page that has none.
 *
 * "Today" is `getToday()` (`snapshot.fetchedAt` in Pacific), never `Date.now()`.
 */

import { ccsRoundDays, requireCcs } from '../../../catalog/leagues/config/sections';
import type { SectionPlayoffsConfig } from '../../../catalog/leagues/config/shape';
import { SECTION_PLAYOFFS_LEAGUE_IDS, UNBRACKETED_LEAGUE_IDS, getLeague } from '../../../catalog/leagues/leagues';
import { SPORT } from '../../../catalog/sports/current';
import { shortDate } from '../../../core/dates';
import { ordersByRecord } from '../../../domain/standings/order';
import type { RegionId } from '../../../model/ids';
import type { CcsKeyDates, CcsPlayoffs } from '../../../model/postseason';
import { getCcsSeeds } from '../../../store/postseason/ccs-bracket';
import { getGames, getLastLeagueResultDate } from '../../../store/season/games';
import { getLeagueSummaries, getTournamentLeagueIds, type LeagueSummary } from '../../../store/season/leagues';
import { areKeyDatesConfirmed, getCcsField, getPlayoffsOrNull } from '../../../store/season/postseason';
import { getToday } from '../../../store/season/snapshot';
import { ccsBracketModel, type CcsBracketModel } from './ccs-bracket-view';
import { asOfPhrase, leagueBlock, leagueGamesAhead, leagueKeyDate, type LeagueBlock } from './ccs-league-view';
import type { LeagueKeyDate } from './key-dates-view';
import { noPostseasonGroups, type NoPostseasonGroup } from './no-postseason-view';
import { postseasonWords } from './postseason-words';
import { unbracketedLeague, type UnbracketedLeague } from './unbracketed-view';

/** One CCS league's section: its block, its share of the field, and whether its pairings can still move. */
export interface CcsLeagueView extends LeagueBlock {
  /** The league's automatic berths; `of` is the field's size, null where CCS publishes none. */
  berths: { auto: number; of: number | null };
  /** The pairings follow the standings, and no row of them says so already. */
  pairingsMove: boolean;
}

/** The San Diego Section's playoffs: the config every San Diego league shares, its seeding day and its leagues. */
interface SanDiegoPlayoffs {
  ps: SectionPlayoffsConfig;
  seeding: string | null;
  leagues: LeagueSummary[];
}

/** The page of a build whose leagues play for the CCS championships: every build but the VAL's. */
export interface CcsPostseason {
  today: string;
  bracket: CcsBracketModel;
  leagues: CcsLeagueView[];
  /** The seeding meeting is over: there is a bracket to draw and its day has come. */
  met: boolean;
  /** The note under the qualification tables, dated on the snapshot's day against the seeding meeting. */
  ladderNote: string;
  /** The at-large paragraph, only while the tables whose statuses it explains are drawn. */
  atLarge: string | null;
  keyDates: { ccs: CcsKeyDates; leagues: LeagueKeyDate[]; confirmed: boolean | undefined };
  unbracketed: UnbracketedLeague[];
  noPostseason: Record<RegionId, NoPostseasonGroup[]>;
  sanDiego: SanDiegoPlayoffs | null;
}

export interface PlayoffsPageModel {
  description: string;
  /** The league row's targets: every league has a section on this page (DESIGN §32.2), a league tournament's included. */
  hrefs: Record<string, string>;
  /** The leagues whose postseason is their own tournament (MCAL's; the VAL's). */
  tournamentLeagues: LeagueSummary[];
  /** null in a build with no CCS block: its page is its leagues' own tournaments and nothing else. */
  ccs: CcsPostseason | null;
}

function sanDiegoPlayoffs(): SanDiegoPlayoffs | null {
  const leagues = getLeagueSummaries().filter((s) => SECTION_PLAYOFFS_LEAGUE_IDS.includes(s.id));
  const first = leagues[0] ? getLeague(leagues[0].id) : undefined;
  if (!first || first.postseason.kind !== 'section-playoffs') return null;
  return {
    ps: first.postseason,
    seeding: first.keyDates.find((d) => d.id === 'seeding-meeting')?.date ?? null,
    leagues,
  };
}

function ccsPostseason(playoffs: CcsPlayoffs): CcsPostseason {
  const { keyDates } = playoffs;
  const today = getToday();
  const games = getGames();
  const summaries = getLeagueSummaries();
  const bracket = ccsBracketModel(playoffs, getCcsSeeds(), games, today);
  const seedingDay = keyDates.seedingMeeting.slice(0, 10);
  // The seed file alone can draw a bracket on an older snapshot, so the day counts too.
  const met = bracket.seeded && today >= seedingDay;

  const field = getCcsField();
  const ccsSummaries = summaries.filter((s) => field.byLeague.some((l) => l.leagueId === s.id));
  const leagues = ccsSummaries.map((summary): CcsLeagueView => {
    const block = leagueBlock(summary);
    return {
      ...block,
      berths: { auto: field.byLeague.find((l) => l.leagueId === summary.id)?.auto ?? 0, of: field.total },
      // An unsettled row already says it moves with the standings: said once, and only while league play can move it.
      pairingsMove: !met && !block.pairings.some((p) => p.unsettled) && leagueGamesAhead(summary),
    };
  });

  const orderedBy = ccsSummaries.length > 0 && ccsSummaries.every((l) => ordersByRecord(getLeague(l.id).rules)) ? 'record' : 'points';
  const meeting = shortDate(keyDates.seedingMeeting);
  return {
    today,
    bracket,
    leagues,
    met,
    ladderNote:
      today < seedingDay
        ? `Ordered by league ${orderedBy}; nothing here is official until ${meeting}.`
        : `Ordered by league ${orderedBy}. CCS seeded the field on ${meeting}; results update twice a day.`,
    // DESIGN §3.8 item 8: the paragraph is the sport's CCS config's, verbatim.
    atLarge: met || leagues.every((l) => l.pictureNote !== null) ? null : requireCcs().atLargeParagraph,
    keyDates: {
      ccs: keyDates,
      leagues: leagues.map((l) => leagueKeyDate(l.config, l.pairings)).filter((d) => d !== null),
      confirmed: areKeyDatesConfirmed(),
    },
    unbracketed: summaries
      .filter((s) => UNBRACKETED_LEAGUE_IDS.includes(s.id))
      .map((s) => unbracketedLeague(s, games, today))
      .filter((l) => l !== null),
    noPostseason: {
      norcal: noPostseasonGroups('norcal', summaries, games, today),
      socal: noPostseasonGroups('socal', summaries, games, today),
    },
    sanDiego: sanDiegoPlayoffs(),
  };
}

/** The CCS half of the description: the bracket's dates once seeded, else each league's share of the field. */
function ccsDescription(keyDates: CcsKeyDates, seeded: boolean): string {
  const field = getCcsField();
  const shares = field.byLeague.map((l) => `${l.shortName} ${l.auto}`).join(', ');
  // A round some divisions play later (soccer) reads as its first to its last day.
  const semis = ccsRoundDays(keyDates, 'semifinals', shortDate);
  const final = ccsRoundDays(keyDates, 'finals', shortDate);
  // The round that opens the bracket where it is not the quarterfinals (basketball's first round).
  const firstRound = requireCcs().keyDates.firstRound;
  const opening = firstRound ? `first round ${shortDate(firstRound)}, ` : '';
  const fieldWords =
    field.total === null
      ? `The CCS ${SPORT.noun} field’s automatic berths: ${shares}.`
      : `The ${field.total}-team CCS field: ${shares}, ${field.atLarge} at-large.`;
  return seeded
    ? `The CCS ${SPORT.noun} bracket: ${opening}quarterfinals ${shortDate(keyDates.quarterfinals)}, semifinals ${semis}, final ${final}. Unofficial, computed from published results.`
    : `${fieldWords} Seeding meeting ${shortDate(keyDates.seedingMeeting)}; ${opening}quarterfinals ${shortDate(keyDates.quarterfinals)}, final ${final}. Projected from league results ${asOfPhrase(getLastLeagueResultDate())} — unofficial.`;
}

export function playoffsPageModel(): PlayoffsPageModel {
  const summaries = getLeagueSummaries();
  const tournamentIds = getTournamentLeagueIds();
  const playoffs = getPlayoffsOrNull();
  const ccs = playoffs === null ? null : ccsPostseason(playoffs);
  const everyLeague = `Every league’s postseason: ${postseasonWords()}.`;
  return {
    description: ccs === null ? everyLeague : `${ccsDescription(ccs.keyDates.ccs, ccs.bracket.seeded)} ${everyLeague}`,
    hrefs: Object.fromEntries(summaries.map((s) => [s.id, `#${s.id}`])),
    tournamentLeagues: summaries.filter((s) => tournamentIds.includes(s.id)),
    ccs,
  };
}
