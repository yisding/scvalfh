/**
 * The CCS bracket block of /playoffs: which of its three forms the snapshot gives (the brackets MaxPreps publishes
 * whole, the games grouped by round, or nothing seeded yet) and every sentence printed under it. CcsBracket.tsx draws
 * it.
 *
 * `seeded` means there is something to draw: a bracket game or a division in the owner's seed file
 * (src/store/postseason/ccs-bracket.ts). Pure: held by the page before and after seeding in
 * tests/site/features/playoffs/playoffs-page.test.ts.
 */

import { ccsFirstDay, ccsLastDay, requireCcs } from '../../../catalog/leagues/config/sections';
import { SPORT } from '../../../catalog/sports/current';
import { shortDate } from '../../../core/dates';
import { listWords } from '../../../core/words';
import type { CcsSeeds } from '../../../domain/postseason/ccs-bracket-schema';
import type { Game } from '../../../model/game';
import type { CcsPlayoffs } from '../../../model/postseason';
import { buildBrackets, ccsDivisionLabels, pendingRounds, type BracketPath } from '../../shared/brackets/bracket-model';
import {
  tournamentBracketsView,
  uncoveredBracketGames,
  type TournamentBracketsView,
} from '../../shared/brackets/published-brackets-view';
import { ccsRoundRobins, type RoundRobinView } from '../../shared/brackets/round-robin-view';

/** The CCS bracket: what there is to draw of it, and the sentences under it. */
export interface CcsBracketModel {
  /** The championship MaxPreps publishes whole (volleyball): one bracket per division, every team in it. */
  published: TournamentBracketsView;
  /** `published` holds a bracket, so it is drawn in place of the by-round paths. */
  drawsPublished: boolean;
  /**
   * The CCS games no published bracket holds, by round: every game where there are no brackets (field hockey), none
   * once every division was read whole, and a division's games when its page could not be read.
   */
  paths: BracketPath[];
  /** A division played as a round robin (basketball's Open Division): its pool games as tables, not a bracket. */
  roundRobins: RoundRobinView[];
  /**
   * There is something to draw: a bracket, a path or a round robin. Never the page flag `bracketPublished` alone, which
   * says only that the MaxPreps page has a division posted.
   */
  seeded: boolean;
  /** The rounds with no game posted, or null. Said of the by-round paths only: a round robin has none to miss. */
  pendingNote: string | null;
  /** The divisions the MaxPreps page has posted that no game or seed has reached yet. */
  postedUnseen: string[];
  /** How CCS numbers its divisions, or that the data does not say which division a game is in. */
  numberingNote: string;
  /** The official bracket's link, or CCS's page for the sport until there is one. */
  official: { href: string; label: string };
  /** What stands in the bracket's place before the field is seeded. */
  unseeded: { dates: string; sentence: string; officialPosted: boolean };
}

export function ccsBracketModel(playoffs: CcsPlayoffs, seeds: CcsSeeds | null, games: Game[], today: string): CcsBracketModel {
  const { bracketUrl, bracketPublished, format, keyDates } = playoffs;
  const paths = buildBrackets({ ...playoffs, games: uncoveredBracketGames(playoffs) }, seeds);
  const published = tournamentBracketsView(playoffs.brackets, games, today);
  const drawsPublished = published.brackets.length > 0;
  const roundRobins = ccsRoundRobins(playoffs.games, bracketUrl);
  const seeded = paths.length > 0 || drawsPublished || roundRobins.length > 0;
  const pending = paths.length > 0 ? pendingRounds(playoffs, paths) : [];
  // Every path's division is proven (the feed's bracket name or the seed file). A division posted that nothing has
  // reached is named only while no unproven path is drawn, since an unproven path may hold that division's games.
  const divisionsKnown = seeded && paths.every((p) => p.division !== null);
  const postedUnseen =
    divisionsKnown || !seeded
      ? format.ccsDivisions
          .map((d) => d.name)
          .filter((name) => playoffs.divisionsPublished?.[name] === true && !paths.some((p) => p.division === name))
      : [];
  // The division numbered on from the first (field hockey's Division 2 holds the committee's seeds 9-16).
  const overall = format.ccsDivisions.find((d) => d.seeds[0] !== 1);
  const divisions = ccsDivisionLabels(playoffs);
  return {
    published,
    drawsPublished,
    paths,
    roundRobins,
    seeded,
    pendingNote:
      pending.length > 0
        ? `${listWords(pending.map((r) => `${r.name} (${r.dateLabel})`))} ${pending.length === 1 ? 'has' : 'have'} no games posted yet. Pairings appear here as CCS posts them.`
        : null,
    postedUnseen,
    numberingNote:
      divisionsKnown && overall
        ? `CCS numbers each division’s eight teams 1-8; CCS ${overall.name} holds the committee’s overall seeds ${overall.seeds[0]}-${overall.seeds[1]}.`
        : divisions.length === 0
          ? // A championship whose divisions this site does not name (CCS.ccsDivisions empty: soccer's five,
            // basketball's and volleyball's Open Division and Divisions 1-5).
            'CCS plays this championship in several divisions, each with its own bracket. The games above are every division’s, grouped by round and not by division; the official bracket shows each division’s own.'
          : `The CCS field is two eight-team divisions, ${listWords(divisions)}. Our data does not say which division a game belongs to, so the games above are grouped by round and, where the bracket splits into independent paths, by path.`,
    official: bracketUrl
      ? { href: bracketUrl, label: 'Official CCS bracket' }
      : { href: requireCcs().sources.index, label: `CCS ${SPORT.noun} page` },
    unseeded: {
      dates: `${shortDate(ccsFirstDay(requireCcs().keyDates))} to ${shortDate(ccsLastDay(keyDates))}`,
      sentence: `Not seeded yet: CCS seeds ${divisions.length > 0 ? listWords(divisions) : 'the field'} at the ${shortDate(keyDates.seedingMeeting)} meeting; the games appear here as MaxPreps lists them, after the next update.`,
      officialPosted: bracketPublished,
    },
  };
}
