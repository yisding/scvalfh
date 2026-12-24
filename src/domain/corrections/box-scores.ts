/**
 * Box scores a coach entered under the wrong game on MaxPreps, by sport, kept by hand: a second copy of another game's,
 * or another game's added on top of this one's own. MaxPreps' season totals add up every box score, so each counts a
 * game twice. The game itself was played, and its result is not in question here; what is wrong is one team's stats
 * for it. src/domain/players/box-score-fixes.ts applies the entries, to the season's stats and to the game's page.
 *
 * An entry holds only while the stored box score has its `rowKey`, the digest of the game's row in the team's
 * per-game table (src/domain/players/player-stats-schema.ts): once the coach corrects the game the entry ends by itself.
 *
 * To add one: compare the two box scores cell by cell in data/<sport>/player-stats.json, and find what shows which of
 * the two games they are of (sets, serves against points won, goals against the score). Held by
 * tests/domain/corrections/box-scores.test.ts.
 */

import { bySport } from '../../catalog/sports/current';
import type { ContestId, TeamSlug } from '../../model/ids';

interface Entry {
  team: TeamSlug;
  /** A JV team's box score (data/<sport>/jv.json), which no season totals are kept for. Varsity unless given. */
  level?: 'jv';
  /** The game whose box score is wrong. */
  contestId: ContestId;
  /** The stored box score's `rowKey` the entry was written for. */
  rowKey: string;
  /** What shows it, one sentence without a final period. */
  why: string;
}

/** The box score is `copyOf`'s, whole, or in `stats` alone where the rest was entered for this game. */
export interface CopiedBox extends Entry {
  copyOf: ContestId;
  stats?: readonly string[];
}

/** The box score holds `includes`' box scores added to this game's own, or, where nothing is left, nothing else. */
export interface AddedUpBox extends Entry {
  includes: readonly ContestId[];
}

export type BoxScoreFix = CopiedBox | AddedUpBox;

const FIELD_HOCKEY: readonly BoxScoreFix[] = [
  {
    team: 'westview',
    contestId: 'c84271e1-da5f-4256-b93d-c82aff046ee2',
    rowKey: 'fc99c2af',
    copyOf: 'c49f8b06-b640-47b8-8c14-e862a4038383',
    why: 'It credits a goal and its assist in the 0-0 game with Poway of Aug 22, and is line for line the box score of the 1-0 win of Sep 12',
  },
];

const BASKETBALL: readonly BoxScoreFix[] = [
  {
    team: 'priory',
    contestId: '6d0cb56d-7651-41dd-98c8-6a4f1aa96d9a',
    rowKey: 'bc81dc0f',
    copyOf: '30325264-9bf4-4ae6-a2fb-3b0fe679b639',
    stats: ['threePointAttempts', 'offensiveRebounds', 'defensiveRebounds', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers', 'personalFouls'],
    why: 'Only the points, the makes and two players\' field goal and free throw attempts were changed for this game; every other count of every player, the three-point attempts among them, is the box score of Dec 10',
  },
];

/**
 * A team serves about once for each point it wins, and passes about once for each serve its opponent lands, so a box
 * score's serves and receptions against the set scores on MaxPreps say which of two matches it is of. So do its attack
 * errors, each a point for the opponent and seldom more than a third of the opponent's.
 */
const VOLLEYBALL: readonly BoxScoreFix[] = [
  {
    team: 'saratoga',
    contestId: 'c1228508-3a8f-40eb-99b0-efa9aac08da0',
    rowKey: '9193c8ef',
    copyOf: 'f9b84b07-c5f5-4724-b319-91e4353f6641',
    why: 'It is cell for cell the box score of Sep 16 against the same school, whose 30 receptions fit the 38 points Santa Clara scored that day, not the 54 of Oct 8',
  },
  {
    team: 'menlo',
    contestId: 'cdc2a504-281a-4c47-9c95-2d6cb8a454ca',
    rowKey: 'f92c6950',
    copyOf: '3c8227bf-6439-4df7-bb60-44421eedc5c9',
    why: 'It is cell for cell the box score of Sep 15 against the same school, with four sets and 84 serves where the match of Oct 3 had two sets',
  },
  {
    team: 'priory',
    contestId: 'bbca6e65-89d3-4fd5-8445-75a0deb8ad6e',
    rowKey: 'b6c0690c',
    copyOf: '9273dcbe-adcb-44e1-b71a-d8d5efe898ac',
    why: 'It is cell for cell the box score of the 3-0 win over Thomas More, with three sets where the match at Terra Nova had four',
  },
  {
    team: 'priory',
    contestId: '771ba181-e4fd-44e4-b4f5-653c4e3d8381',
    rowKey: 'e72c0d07',
    copyOf: '7b0815c4-3ab8-46ed-9a48-46489ebd9534',
    why: 'It is cell for cell the box score of Oct 13 against the same school, whose 47 serves received are more than the 39 points Eastside College Prep scored on Sep 22',
  },
  {
    team: 'seaside',
    contestId: 'e01c9f15-beba-429b-b2ed-fb906ea509f3',
    rowKey: '9f595e6a',
    copyOf: '79dc51e1-9475-479a-8920-0970809b91bd',
    why: 'It is cell for cell the box score of Sep 10 against Watsonville, whose 73 serves fit the 75 points Seaside scored that day, not the 48 against Monterey',
  },
  {
    team: 'design-tech',
    contestId: 'd6a69a8b-8492-4ef5-8b98-46d7918e0780',
    rowKey: 'ba731afb',
    copyOf: '64673112-c6fa-43c9-85db-7af77ebd1465',
    why: 'It is cell for cell the box score against Stratford Prep the same day, whose 48 serves fit the 50 points Design Tech scored there, not the 31 against Presentation',
  },
  {
    team: 'design-tech',
    contestId: '7ba6e6f9-5fdf-46a5-8060-c8185105f542',
    rowKey: '1a4cf613',
    copyOf: '64673112-c6fa-43c9-85db-7af77ebd1465',
    why: 'It is cell for cell the box score against Stratford Prep the same day, which MaxPreps received first of the three Design Tech entered alike',
  },
  {
    team: 'pioneer',
    contestId: 'a612b9dd-bfa6-405b-a1f6-bcb19bf1d0d9',
    rowKey: 'a45b676d',
    copyOf: '4162f854-5745-4301-a49f-97ac33f9bb54',
    why: 'All but a few cells are the box score of Oct 8 against the same school, whose 73 serves fit the 75 points Pioneer scored that day, not the 59 of Oct 10',
  },
  {
    team: 'nueva',
    contestId: 'e9b260fc-f5f4-468f-b125-642ed4493677',
    rowKey: '2198e708',
    copyOf: 'a0fbe326-6246-45f6-8a8c-bed8984d0d49',
    why: 'All but a few cells are the box score of Sep 15 against Pacific Bay Christian, and with the errors in Castilleja\'s own box score they would make 82 points for a side that scored 75',
  },
  {
    team: 'mountain-view',
    contestId: '5f99af2b-1571-4a79-a752-b438f60cf76f',
    rowKey: '4393bd2d',
    copyOf: '6d6ea30b-2800-41cb-98b2-c340042b1dae',
    why: 'All but a few cells are the box score of Oct 15 against Santa Clara, whose 73 serves fit the 75 points Mountain View scored that day, not the 56 against Saratoga',
  },
  {
    team: 'stratford',
    contestId: 'f5dd7222-afca-44ef-aad3-31d77bc7891c',
    rowKey: '8acec966',
    copyOf: '69908c5e-7c71-4461-977d-68152b663e0c',
    why: 'All but a few cells are the box score of Sep 22 against the same school, whose 12 receptions fit the 17 points KIPP Navigate scored that day, not the 57 of Oct 8',
  },
  {
    team: 'notre-dame-san-jose',
    contestId: '635ac3e2-51c0-4605-8088-148e85692e78',
    rowKey: '3a1f4372',
    copyOf: '8f31b8a7-a4b9-45e5-9b1e-791a1b3367ff',
    why: 'All but the sets is the box score of the next match of the day, against Kennedy, whose 57 points fit its 16 attack errors, where Alisal scored 26; and 80 attacks are more than the 76 rallies against Alisal',
  },
  {
    team: 'jefferson',
    contestId: '208ddbd1-35e8-4e7b-9dd8-2d93f54d85fd',
    rowKey: '74d66cf7',
    includes: ['1ea2581f-fbd7-42ba-82d1-1639f331ac32'],
    why: 'It gives players up to six sets in a match of three and holds the whole box score of Aug 27 at Balboa, without which 36 serves are left for the 35 points Jefferson scored',
  },
  {
    team: 'sacred-heart-prep',
    contestId: '950d2f10-84b2-4c23-834e-5d8745e511b9',
    rowKey: '2971a9fa',
    includes: ['464e0f9a-ff2a-443f-ab3d-18c1d65dea74'],
    why: 'It gives players four sets in a match of two and holds the whole box score of the same day against Moreau Catholic, without which 37 serves are left for the 37 points Sacred Heart Prep scored',
  },
  {
    team: 'saratoga',
    contestId: '5a5d1060-b480-4414-a9a4-d3a9fcac43de',
    rowKey: '3622ff87',
    includes: ['e2086e14-edbe-433d-9196-acef8c6dd925'],
    why: 'It gives players ten sets in a match of five and holds the whole box score of Sep 8 against Leland, without which 99 serves are left for the 102 points Saratoga scored',
  },
  {
    team: 'branham',
    level: 'jv',
    contestId: 'a698c7ce-141f-4ac3-b63b-c68fe377693c',
    rowKey: '3a33bf5f',
    includes: [
      '457c5ad4-38bb-4833-b584-a35679cf887f',
      'a58a75e0-57f9-4a36-aee5-2e4c64c3d149',
    ],
    why: 'Every count of every player is the box scores of Oct 6 and Sep 12 added up',
  },
];

/**
 * Rows the ledger rejects (./shape.ts `rejected`) for a game that was played all the same, only not as MaxPreps lists it.
 * A rejected row's box score comes off the season's stats (src/domain/players/duplicate-games.ts); one of these is a
 * game of the team's, so its stats stay in. With why.
 */
const PLAYED_IN_VOLLEYBALL: Readonly<Record<ContestId, string>> = {
  'c6bdaaa6-6275-4cb5-a9eb-6cbfb5984484':
    'Mercy Burlingame played and won this match of Sep 12, but against another school than the Monta Vista MaxPreps names',
};

/** This build's sport's entries (src/catalog/sports/current.ts). */
export const BOX_SCORE_FIXES: readonly BoxScoreFix[] = bySport<readonly BoxScoreFix[]>({
  'field-hockey': FIELD_HOCKEY,
  soccer: [],
  basketball: BASKETBALL,
  volleyball: VOLLEYBALL,
  'val-soccer': [],
});

/** This build's sport's rejected rows whose stats count (above). */
export const REJECTED_BUT_PLAYED: Readonly<Record<ContestId, string>> = bySport<Readonly<Record<ContestId, string>>>({
  'field-hockey': {},
  soccer: {},
  basketball: {},
  volleyball: PLAYED_IN_VOLLEYBALL,
  'val-soccer': {},
});
