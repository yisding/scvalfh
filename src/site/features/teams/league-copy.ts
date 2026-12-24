/**
 * The league facts and the end-of-season sentences a team page writes into its copy, all from config, the day and (for a
 * league tournament) how far it has got.
 */

import { ccsLastDay, requireCcs } from '../../../catalog/leagues/config/sections';
import type { LeagueRules, PostseasonConfig } from '../../../catalog/leagues/config/shape';
import { getLeague, sectionOf } from '../../../catalog/leagues/leagues';
import { leaguePlayEnds, pairingWindow } from '../../../catalog/leagues/league-rules';
import { SPORT } from '../../../catalog/sports/current';
import { dateSpan, shortDate } from '../../../core/dates';
import { pairingDatesLabel } from '../../../domain/standings/ladder';
import type { LeagueId, SectionId } from '../../../model/ids';
import type { LeagueTournamentProjection } from '../../../model/postseason';
import { SDS_BRACKETS_FILE } from '../../../store/postseason/sds-brackets-file';

/** The league facts a team page writes into its copy, all from config (src/catalog/leagues/leagues.ts). */
export interface TeamLeagueCopy {
  id: LeagueId;
  /** 'SCVAL' */
  shortName: string;
  /** 'Santa Clara Valley Athletic League' */
  name: string;
  section: SectionId;
  postseasonKind: PostseasonConfig['kind'];
  /**
   * The name of the league's own postseason event ('MCAL tournament' is `${short} tournament`;
   * 'Super Regional' for an unbracketed league; 'San Diego Section playoffs'); null for a CCS ladder,
   * whose event is CCS's, and for a league with no postseason (the Sunset).
   */
  postseasonName: string | null;
  /** 'division' (SCVAL, BVAL) | 'league' (PCAL, MCAL, EAL): the noun for a game in this team's table. */
  gamesWord: 'division' | 'league';
  /**
   * How a game becomes a league game here (`rules.classification`): the official schedule, MaxPreps' league
   * flag ('contest-type': the EAL, the Sunset), or every game between two division members ('membership':
   * the San Diego leagues), so an empty league log says the right thing.
   */
  classification: LeagueRules['classification'];
  /** 'Article VI §1 (double round robin; …)' */
  doubleRoundRobin: string;
  /** The last official league date ('2026-10-28'). */
  leaguePlayEnds: string;
  /**
   * `The SCVAL league season ends Wed Oct 28 and the SCVAL crossover is Fri Oct 30.` — the end-of-season
   * sentence of TeamNextGame (SPEC §10.5).
   */
  seasonEndSentence: string;
  /**
   * `CCS seeds the field on Mon Nov 2; we list each CCS game as MaxPreps posts it.` | `We will list a playoff game as soon as MCAL posts the
   * bracket.` | `We will not guess a bracket: the Super Regional’s format and site are not published yet.`
   */
  bracketSentence: string;
}

/**
 * The league copy for a team page, from config, the day and (for a league tournament) how far it has got.
 *
 * `today` (getToday(), never Date.now()) sets the tense: "The MCAL league season ended Thu Oct 22" once the last
 * league date has passed, "ends" until then, and "the MCAL tournament started Mon Oct 26" from its first round's
 * day. `tournamentStatus` (src/store/season/postseason.ts getLeagueTournament(...).status) turns
 * the MCAL promise "We will list a playoff game as soon as MCAL posts the bracket." into a pointer once the bracket
 * is seeded or under way. Both are optional: without them the sentences are the timeless ones (present tense, the
 * promise), which is what a caller with no day in hand gets.
 */
export function leagueCopy(
  leagueId: LeagueId,
  today?: string,
  tournamentStatus?: LeagueTournamentProjection['status'],
): TeamLeagueCopy {
  const league = getLeague(leagueId);
  const ps = league.postseason;
  const ends = leaguePlayEnds(league.id);
  const past = today !== undefined && today > ends;
  const base = {
    id: league.id,
    shortName: league.shortName,
    name: league.name,
    section: league.sectionId,
    gamesWord: league.rules.gamesWord,
    classification: league.rules.classification,
    doubleRoundRobin: league.rules.citations.doubleRoundRobin,
    leaguePlayEnds: ends,
  };
  const ended = `The ${league.shortName} league season ${past ? 'ended' : 'ends'} ${shortDate(ends)}`;
  switch (ps.kind) {
    case 'ccs-ladder': {
      const first = ps.pairings[0];
      // The crossover / play-in's tense follows the day like the league season's: 'was' once its last day has passed
      // (the pairings' window: two 2026 SCVAL crossovers moved a day ahead of the schedule).
      const pairingsOver =
        today !== undefined && ps.pairings.length > 0 && ps.pairings.every((p) => today > pairingWindow(p).last);
      // Under way (its first day has passed, its last not): 'runs', so a day already played is not told as to come.
      const started = today !== undefined && ps.pairings.some((p) => today > pairingWindow(p).first);
      const be = pairingsOver ? 'was' : started ? 'runs' : 'is';
      let after = '';
      // 'is Thu Oct 29 and Fri Oct 30' when a crossover moved off the schedule's day (the pairings' window).
      if (first?.tag === 'scval-crossover') after = ` and the ${league.shortName} crossover ${be} ${pairingDatesLabel(ps.pairings)}`;
      else if (first?.tag === 'bval-play-in') after = ` and the ${league.shortName} play-in ${be} ${shortDate(first.date)}`;
      // When the next game comes: the CCS seeding meeting's date, in the day's tense (never "as soon as CCS publishes
      // the bracket", which named no day).
      const seeding = requireCcs().keyDates.seedingMeeting.slice(0, 10);
      const seeded = today !== undefined && today >= seeding;
      // Once the last finals day has passed there is no CCS game left to list: the sentence points to the bracket.
      const finals = ccsLastDay(requireCcs().keyDates);
      const over = today !== undefined && today > finals;
      return {
        ...base,
        postseasonKind: ps.kind,
        postseasonName: null,
        seasonEndSentence: `${ended}${after}.`,
        bracketSentence: over
          ? `CCS played its finals ${shortDate(finals)}; the bracket and every result are on the playoffs page.`
          : `CCS ${seeded ? 'seeded' : 'seeds'} the field on ${shortDate(seeding)}; we list each CCS game as MaxPreps posts it.`,
      };
    }
    case 'league-tournament': {
      // The tournament starts with its first round that is always played: MCAL's 6th-place play-in (Fri Oct 23) is
      // `optional` (only when two teams are level and neither swept the other), so the start is the quarterfinals,
      // Mon Oct 26 (2026 play-off sheet). In 2026 no play-in was needed.
      const firstRound = [...ps.rounds].filter((r) => !r.optional).sort((a, b) => a.date.localeCompare(b.date))[0];
      // Its tense follows the day like the league season's: "started" from the first round's day.
      const started = firstRound !== undefined && today !== undefined && today >= firstRound.date;
      const after = firstRound ? ` and the ${ps.name} ${started ? 'started' : 'starts'} ${shortDate(firstRound.date)}` : '';
      // Once the seeds are set the bracket is drawn on the tournament page with every result (DESIGN §24.13).
      const drawn = tournamentStatus === 'seeded' || tournamentStatus === 'in-progress' || tournamentStatus === 'complete';
      return {
        ...base,
        postseasonKind: ps.kind,
        postseasonName: ps.name,
        seasonEndSentence: `${ended}${after}.`,
        bracketSentence: drawn
          ? `The bracket and results are on the ${ps.name} page.`
          : `We will list a playoff game as soon as ${league.shortName} posts the bracket.`,
      };
    }
    case 'unbracketed-tournament': {
      // No bracket will be drawn: the sentences state the published dates and say the rest is not known. Past tense
      // once the event's last day has passed (2026-11-03: Pleasant Valley's page still said it "follows").
      const over = today !== undefined && today > ps.dates.last;
      return {
        ...base,
        postseasonKind: ps.kind,
        postseasonName: ps.name,
        seasonEndSentence: `${ended}; the ${ps.name} ${over ? 'followed' : 'follows'}, ${dateSpan(ps.dates.first, ps.dates.last)}.`,
        bracketSentence: over
          ? `Its games and results, as MaxPreps posts them, are on the playoffs page.`
          : ps.published
            ? `${ps.published.field} play it: ${ps.published.format}. We list each ${ps.name} game as MaxPreps posts it.`
            : ps.site
              ? `No pairings are published; we list each ${ps.name} game as MaxPreps posts it.`
              : `We will not guess a bracket: the ${ps.name}\u2019s format and site are not published yet.`,
      };
    }
    case 'no-postseason': {
      // The Sunset and the LA independents: their postseason is the Tournament of Champions (CIF-SS holds
      // none, Blue Book 2011.1, 3500.2), and the note says so. Both end with the Section's last allowable contest (leaguePlay.last).
      return {
        ...base,
        postseasonKind: ps.kind,
        postseasonName: null,
        // The LA independents' last day is the Southern Section's last allowable contest (their leaguePlay.last), the
        // CCS independents' the CCS's end of league play (theirs).
        seasonEndSentence: league.independents
          ? league.sectionId === 'ss'
            ? `The independents’ season ${past ? 'ended' : 'ends'} ${shortDate(ends)}, the Southern Section’s last allowable contest.`
            : `The independents’ regular season ${past ? 'ended' : 'ends'} ${shortDate(ends)}, the end of the ${sectionOf(league.id).shortName}’s league season.`
          : `The ${league.shortName} season ${past ? 'ended' : 'ends'} ${shortDate(ends)}.`,
        bracketSentence: ps.note,
      };
    }
    case 'section-playoffs': {
      // The San Diego Section draws its brackets after its seeding meeting (config keyDates), and this site
      // projects no seed (DESIGN-socal §2.4), so the sentence says when the brackets come, nothing more.
      const seeding = league.keyDates.find((d) => d.id === 'seeding-meeting');
      const when = seeding ? ` after its ${shortDate(seeding.date)} seeding meeting` : '';
      // Past tense once the last finals day has passed; once the brackets are transcribed (data/field-hockey/sds-brackets-2026.json)
      // they are on the playoffs page, so the sentence points there rather than promising them.
      const over = today !== undefined && today > ps.dates.last;
      const drawn = SDS_BRACKETS_FILE.divisions.length > 0 && today !== undefined && (!seeding || today >= seeding.date);
      return {
        ...base,
        postseasonKind: ps.kind,
        postseasonName: ps.name,
        seasonEndSentence: `${ended}; the ${ps.name} ${over ? 'followed' : 'follow'}, ${dateSpan(ps.dates.first, ps.dates.last)}.`,
        bracketSentence: over && drawn
          ? `The Section’s brackets and every result are on the playoffs page.`
          : drawn
            ? `The Section’s brackets are on the playoffs page; we list each playoff game as MaxPreps posts it.`
            : `We will list a playoff game as soon as it is on the schedule; the Section posts its brackets on its ${SPORT.noun} page${when}.`,
      };
    }
  }
}
