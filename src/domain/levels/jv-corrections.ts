/**
 * Corrections to MaxPreps' JV rows, applied at load (src/store/levels/jv.ts) before the si.com merge: the JV
 * counterpart of the varsity fixture ledger (src/domain/corrections/).
 *
 * data/<sport>/jv.json keeps what each source said; this list says which of MaxPreps' JV rows the site does not take as
 * said, and why. Every entry is a contest id, read and checked by hand, never a rule over names; the games at the wrong
 * school are in ./level-host-fixes.ts. The one rule is the JV slot: a row filed under a school that fields no JV team
 * (Santa Catalina) is the game of the team that plays its slot (York), by the league's own schedule. The freshman file
 * takes the same kinds of entry (`FRESHMAN_CORRECTIONS`).
 *
 * Two kinds of entry apply later than the rest. A game of a school's other team filed as its JV's (`opponentFixes` with
 * no slug) keeps the school's name through the merges, which match by school, so that another source fills its score
 * and does not list it again; `applyNotJvSides` then takes the school off it. `excludedSbliveGameIds` is the merge's.
 *
 * A fix applies only while MaxPreps still has the value the entry names, so a row MaxPreps corrects is left alone and
 * the entry is reported unused.
 *
 * Pure: no I/O.
 */

import { NON_JV_OPPONENT_ID, crossLevelOpponentOf } from '../games/cross-level';
import { byDateThenId } from '../games/game-order';
import { pacificToUtc } from '../../core/dates';
import { jvSlotTeamFor, type JvSlotTeam } from './jv-teams';
import { FRESHMAN_HOST_FIXES, JV_HOST_FIXES } from './level-host-fixes';
import { applyLevelHosts, type LevelHostFixes } from './level-hosts';
import { getTeamBySlug } from '../../catalog/teams/teams';
import type { ContestId, DivisionId, TeamId, TeamSlug } from '../../model/ids';
import type { Game } from '../../model/game';
import { bySport } from '../../catalog/sports/current';

/**
 * A real game whose row names the wrong MaxPreps team for one side: that side becomes the registry school, or, with no
 * slug, MaxPreps' own "Non JV Opponent" (src/domain/games/cross-level.ts): the school is right and the team was not its
 * JV. The other side keeps the game and its score; the school's JV has neither.
 */
export interface JvOpponentFix {
  side: 'home' | 'away';
  /** The MaxPreps team id the row names now; the fix applies only while it does. */
  wrongTeamId: TeamId;
  slug: TeamSlug | null;
  /** One sentence, with no final period: the evidence. The game page prints it where `slug` is null. */
  source: string;
}

/** A game a school's own schedule shows was played on another day: a reschedule MaxPreps never took. */
export interface JvDateMove {
  /** MaxPreps' date the move applies to (YYYY-MM-DD): a row MaxPreps has since moved is left alone. */
  fromDateKey: string;
  dateKey: string;
  /** One sentence, with no final period: the source and what it says. The game page prints it. */
  source: string;
}

/**
 * A start time the host school's own schedule gives otherwise. Once MaxPreps has the school's time itself the two
 * agree: the row keeps its time, still confirmed, and the entry counts as used (Piedmont Hills-Leland, 2026-12-01), so
 * a fix MaxPreps took never fails the tests a refresh runs.
 */
export interface JvTimeFix {
  /** MaxPreps' start time the fix applies to (HH:MM, Pacific): a row MaxPreps has since retimed is left alone. */
  fromTime: string;
  /** The start time shown (HH:MM, Pacific). */
  time: string;
  /** One sentence: the source and what it says. */
  source: string;
}

/** A final whose score is only part of the game's, where no source has the whole: the game reads "score not reported". */
export interface JvScoreWithheld {
  /** MaxPreps' score the entry applies to, [home, away]: a row MaxPreps has since rescored is left alone. */
  maxpreps: readonly [number, number];
  /** One sentence, with no final period: why it is not the final. The game page prints it. */
  source: string;
}

/** A final the school's own athletics site scores otherwise, with si.com agreeing with the school (the †). */
export interface JvScoreFix {
  /** MaxPreps' score the fix applies to, [home, away]: a row MaxPreps has since rescored is left alone. */
  maxpreps: readonly [number, number];
  /** The score shown, [home, away]. */
  score: readonly [number, number];
  /** The school athletics page the score is read from. */
  url: string;
  /** One sentence: the sources and what each says. */
  source: string;
}

export interface JvCorrections {
  /** Rows that are no JV game: scrimmages, games cancelled or never played, a school with no JV team. */
  excludedContestIds: Readonly<Record<ContestId, string>>;
  /**
   * A second row of a game that the file has under another contest id (`of`): entered by the other school's coach against
   * the wrong MaxPreps team, or left over from a reschedule. It is left out only while the row it repeats is listed, so
   * the last row of a game always stays, whatever MaxPreps deletes.
   */
  copies?: Readonly<Record<ContestId, { of: ContestId; reason: string }>>;
  /**
   * si.com rows that are not the JV game they are listed as, by si.com game id: src/domain/levels/jv-merge.ts neither
   * fills a score from one nor lists it.
   */
  excludedSbliveGameIds?: Readonly<Record<string, string>>;
  opponentFixes: Readonly<Record<ContestId, JvOpponentFix>>;
  /**
   * A game at the other school than MaxPreps lists (./level-host-fixes.ts). Its sides are swapped before any other
   * entry is read, so `side` and the [home, away] scores of an entry for the same game are those of the true host.
   */
  hostFixes?: LevelHostFixes;
  /** A game played on another day than MaxPreps' row says; the time of day is kept. */
  dateMoves?: Readonly<Record<ContestId, JvDateMove>>;
  /** A final rescored from the school's own page where si.com agrees with it against MaxPreps. */
  scoreFixes?: Readonly<Record<ContestId, JvScoreFix>>;
  /** A final whose MaxPreps score is not the game's, and no source has the one that is. */
  scoresWithheld?: Readonly<Record<ContestId, JvScoreWithheld>>;
  /** A game the host school's own schedule starts at another time. */
  timeFixes?: Readonly<Record<ContestId, JvTimeFix>>;
  /**
   * A JV league game the varsity-counterpart rule cannot see (src/domain/levels/jv-standings.ts rule 0): the division
   * and one sentence of evidence. For a JV slot team whose varsity partner's game moved and its own did not.
   */
  leagueGames?: Readonly<Record<ContestId, { division: DivisionId; source: string }>>;
}

/** A game Saint Francis' field hockey freshman team played that MaxPreps files as its JV's. */
const notSaintFrancisJv = (side: JvOpponentFix['side']): JvOpponentFix => ({
  side,
  wrongTeamId: 'de6d3780-e8f6-4a2a-93f2-b5d89499f9b0',
  slug: null,
  source: 'Saint Francis’ own JV schedule (14-0) does not list this game: its freshman team played it',
});

const SANTA_CLARA_JV_URL = 'https://www.schsathletics.com/lower/field-hockey-junior-varsity/schedule-results/';

const fieldHockeyJv = (): JvCorrections => ({
  excludedContestIds: {
    // Cancelled: si.com's game pages for these Salinas JV fixtures (read 2026-11-03) say "Cancelled"; MaxPreps
    // still lists each as unscored, so they read as played games with no score. The site stores no cancelled
    // status (MaxPreps' deleted rows are dropped), so they are left out the same way.
    '1e475f88-d3bd-41f0-95eb-67136cd7c7d5': 'Stevenson at Salinas, Sep 11: cancelled (si.com 6499418)',
    'b63a127b-5433-4a2d-bde0-5ad1f3e0444c': 'Salinas at “Stevenson”, Oct 12: cancelled (si.com 6499427); entered against another school called Stevenson (1f032863)',
    'd697d60f-cff0-4dfc-ae19-c05c7a5ebe2b': 'Greenfield at Salinas, Sep 18: cancelled (si.com 6641813)',
    'd2814ab0-cb1b-479a-a0aa-44229149f400': 'Salinas at Greenfield, Oct 16: cancelled (si.com 6543720)',
    '3aa6cb25-c36c-4acb-8802-6260f705bfa3': 'Salinas at Carmel, Oct 21: cancelled (si.com 6545422)',
    '1a63b95b-63df-4165-bdcf-c79abaab75a1': 'Salinas at Hollister, Oct 27: cancelled (si.com 6544900)',
    // The same on Monterey's si.com JV page (read 2026-12-24).
    '1c794d46-1a31-4a3a-b4d3-763e14c42765': 'Carmel at Monterey, Oct 19: cancelled (si.com 6545163)',
    // Left over from a schedule since redrawn.
    '3abba0e0-65ab-4730-9758-f497ad0c8c8b': 'Fallbrook at Poway, Oct 9 with no time, unchanged on MaxPreps since July: a third JV row for the pair, which played its two Palomar meetings on Sep 15 and Oct 13; the varsity row of the same date and shape (c7dbdbcc) is excluded for the same reason',
    // Saratoga fields varsity only: MaxPreps has deleted its other JV rows, and its JV roster is empty.
    '3df97807-354e-4317-b458-c3b05a768eb3': 'Saratoga at Lynbrook, Sep 17 with no score: Saratoga has no JV team',
    '57d5bcfd-5721-43c0-b359-d34126d4a86d': 'Saratoga at Palo Alto, Sep 22 with no score: Saratoga has no JV team',
    // The opponent is outside the registry, so with Saint Francis' JV off it (opponentFixes) no list would have it.
    '4da18e40-eeb0-4527-a780-f1627cfd235b': 'University Prep at Saint Francis, Sep 25 with no score: Saint Francis’ own JV schedule does not list this game, which its freshman team had',
  },
  copies: {
    // Convent & Stuart Hall's JV, entered by the opponent against MaxPreps' boys' Stuart Hall team (4d85fca8).
    // Convent's own row of each game stays.
    '647163f2-9fe6-4239-9d71-76a2b8dc06c7': {
      of: '63e5ee3e-91eb-4af1-87c2-daec3bf7452f',
      reason: 'Marin Academy at “Stuart Hall”, Aug 24: a second copy of Marin Academy at Convent & Stuart Hall that day (63e5ee3e, 1-1), entered against the boys’ Stuart Hall team',
    },
    '1a9b868b-b8f2-4606-9d80-c349934e0f2f': {
      of: '798e3d74-4c64-466a-99b3-3287a43b59c0',
      reason: '“Stuart Hall” at Berkeley, Sep 9: a second copy of Berkeley v Convent & Stuart Hall that day (798e3d74, Convent 3-0), entered against the boys’ Stuart Hall team',
    },
    '551da750-57f9-466b-9b14-9608c3e8a81f': {
      of: '7ee19051-9006-4b4f-a81f-2d4631600c1b',
      reason: '“Stuart Hall” at Archie Williams, Sep 14: a second copy of Convent & Stuart Hall at Archie Williams that day (7ee19051, 0-0), entered against the boys’ Stuart Hall team',
    },
    'dc6206b9-c935-4cdb-af73-54633c34c878': {
      of: 'c29f9119-e6eb-4f66-8495-e72328f87986',
      reason: '“Stuart Hall” at Tamalpais, Sep 23: a second copy of Convent & Stuart Hall at Tamalpais that day (c29f9119, Tamalpais 1-0), entered against the boys’ Stuart Hall team',
    },
    '598822d1-9ba5-4df5-96e0-ef40098d9245': {
      of: '7e8b6b08-a049-4f52-8ea5-82da37d67519',
      reason: '“Stuart Hall” at Marin Academy, Sep 29: a second copy of Convent & Stuart Hall at Marin Academy that day (7e8b6b08, Marin Academy 3-1), entered against the boys’ Stuart Hall team',
    },
    'b2256c36-abb2-4994-8b4d-b4fc2342672f': {
      of: '3b256672-fce2-44bf-9cfc-6edffc55e925',
      reason: '“Stuart Hall” at Berkeley, Oct 1: a second copy of Berkeley v Convent & Stuart Hall that day (3b256672, Convent 3-0), entered against the boys’ Stuart Hall team',
    },
    // Other schools' namesakes picked from MaxPreps' team search.
    'c236b211-4ff4-4782-b68b-71a7c5b7adca': {
      of: 'ebf1cb35-a9a9-49e4-8348-e21920a0216f',
      reason: '“Santa Clara” at Cupertino, Sep 1: a second copy of Santa Clara at Cupertino that day (ebf1cb35, Cupertino 2-0), entered against another school called Santa Clara (ae4e911b)',
    },
    '05823e20-c65d-4641-90b0-3a2ad5b19d11': {
      of: '1e475f88-d3bd-41f0-95eb-67136cd7c7d5',
      reason: '“Stevenson” at Salinas, Sep 11: a second copy of Stevenson at Salinas that day (1e475f88, cancelled), entered against another school called Stevenson (1f032863)',
    },
    'faf9e155-16d8-4504-8719-8a9d1c49b8a1': {
      of: '5ade0829-8bd9-4329-8c3d-284c39129879',
      reason: '“St. Francis” at Cupertino, Oct 7: a second copy of Saint Francis at Cupertino that day (5ade0829), entered against another school called St. Francis (6d65925e)',
    },
    '163945db-f867-417b-b52e-788663c6f503': {
      of: 'cf790ab8-6e33-4d3d-b4f0-e874cd7e503d',
      reason: '“St. Francis” at Palo Alto, Oct 13: a second copy of that day’s game there with Saint Francis’ freshman team (cf790ab8), entered against another school called St. Francis (6d65925e)',
    },
    // Left over from a reschedule.
    'e47e9888-9787-4c2b-b51b-96cd4613ba49': {
      of: '34e1ddf8-ea20-4adc-b6c4-0e9f4a0d998e',
      reason: 'Homestead at Los Altos, Oct 28 with no score: the game was played Oct 26 (34e1ddf8, 0-0, the same pair, host and time; si.com 6877492 has it on Oct 26, 0-0 too)',
    },
    'a963c36c-4627-4d51-bf49-6ca2f61f9ab7': {
      of: '3433225c-8e88-43e5-ac31-b21a3c4f42f8',
      reason: 'Great Oak at Edison, Sep 25 with no score: the game was played Sep 24 at Great Oak (3433225c, Edison 7-0; si.com 6729056), the day the varsities met there',
    },
    '9ffa8a3f-5b75-4898-b836-7e6ff658be6a': {
      of: 'acc68335-c5c9-480a-b5b9-53e017af41d0',
      reason: 'Stevenson at Hollister, Oct 9 with no score: a second MaxPreps row for the pair’s one October JV game (acc68335), which si.com (6499000) has on Oct 7, 1-0',
    },
  },
  excludedSbliveGameIds: {
    '6545431': '“Saratoga” at Mitty, Sep 10, 3-0: St. Ignatius at Mitty at that hour, which St. Ignatius’ own JV schedule has it winning 3-0, entered against Saratoga, which has no JV team',
  },
  opponentFixes: {
    // Saint Francis' JV schedule (sfhsathletics.com, schedule 1182, read 2026-12-24) has the JV at 14-0 without these;
    // Homestead's calls its opponent of Aug 31 "Saint Francis (Freshman)", and on Oct 7 the JV was at Cupertino (16:45)
    // while Lynbrook was at Saint Francis (16:30).
    '103653b1-bf51-405b-97ce-71e12898755e': notSaintFrancisJv('away'),
    '3be6fbd5-4b6e-4c45-8d45-163a6fe1e03a': notSaintFrancisJv('away'),
    '7524443b-beca-4b1a-a6d1-083c6d62a2a4': notSaintFrancisJv('away'),
    '87a5ec61-71af-4abd-8eea-450cdade95ca': notSaintFrancisJv('home'),
    'cf790ab8-6e33-4d3d-b4f0-e874cd7e503d': notSaintFrancisJv('away'),
  },
  leagueGames: {
    // York and Stevenson meet twice (PCAL is a double round robin: CAT/YOR at STE Sep 16, STE at CAT/YOR
    // Oct 16). Santa Catalina's varsity games moved (Stevenson at Santa Catalina Sep 23; Santa Catalina at
    // Stevenson Oct 16), York's JV games did not follow, so no varsity game is within ±3 days of either.
    'sblive:6499421': {
      division: 'pcal',
      source: 'PCAL’s schedule has CAT/YOR at Stevenson on Sep 16, York’s JV game; the Santa Catalina varsity game moved to Sep 23.',
    },
    'sblive:6636296': {
      division: 'pcal',
      source: 'York’s second PCAL meeting with Stevenson: its home game of Oct 16 is cancelled on si.com (6499433) and the two met at Stevenson on Oct 30.',
    },
    'cba18152-0d12-4fae-b03e-35fd1e75144b': {
      division: 'pcal',
      source: 'PCAL’s schedule has the pair on Oct 9; the varsities moved theirs to Oct 13 (433336c7) and this row stayed',
    },
    // Each pair is a JV league game short of its varsities without its row here. MaxPreps' first load of the season ran
    // in date order, so the rows made beside a row show the date it was made for.
    'f6040ce1-856f-4e1d-a916-10f7f46f4efe': {
      division: 'independents',
      source: 'MaxPreps made this row for the Oct 8 league date (varsity baa84e7b); the JV game was later moved',
    },
    '31eecf89-ffd6-42e1-a669-d73f8c77a6dc': {
      division: 'el-camino',
      source: 'MaxPreps made this row for the Oct 15 league date (varsity 98dc1560); the JV game was later moved',
    },
    '97cddf50-0d6b-445f-8a47-01552324d52f': {
      division: 'marin-county',
      source: 'MaxPreps made this row for the Oct 16 league date (varsity 3c9dc7fd) and has it as a league game for both JV teams',
    },
    'b01df572-0a77-4372-ac36-9121e8aea692': {
      division: 'sunset',
      source: 'It replaced the JV row of the pair’s Oct 5 league date (33be1814), deleted the day this one was made (varsity 37865d67)',
    },
  },
  dateMoves: {
    // St. Ignatius' JV schedule (siwildcats.com, read 2026-11-03): "Oct 8 (Thu) 5:15 PM at (SCVAL) Los Altos
    // W, 1-0 Los Altos Forfeit", noted "Rescheduled from 9/9/26"; the varsity game of the pair is Oct 8 too.
    '8e66943e-e4b5-486d-9365-fe309c468e23': {
      fromDateKey: '2026-09-09',
      dateKey: '2026-10-08',
      source: 'St. Ignatius’ JV schedule has this game on Oct 8, “Rescheduled from 9/9/26”; MaxPreps still dates it Sep 9',
    },
    // Homestead's athletic director's weekly update (owner, 2026-11-15): JV "Lost 2 - 1 vs Cupertino (Friday 9/11)",
    // the day of the pair's 5-5 varsity tie (its fixture in the ledger, src/domain/corrections/field-hockey.ts, dates
    // that game Sep 11 too).
    'e8207b3a-c887-40c6-94ec-0976eb224c33': {
      fromDateKey: '2026-09-09',
      dateKey: '2026-09-11',
      source: 'Homestead’s athletic director’s weekly update has this game on Friday Sep 11, a 2-1 loss for Homestead; MaxPreps dates it Sep 9, the league schedule’s day',
    },
  },
  scoreFixes: {
    // Santa Clara's JV schedule & results (schsathletics.com, Home Campus, read 2026-11-16) scores all 13 of its JV
    // games; MaxPreps agrees on 11. On these two si.com's game pages agree with Santa Clara's, so theirs is shown.
    '8cc67424-36f6-44a6-b25f-b47e4e11fc33': {
      maxpreps: [3, 0],
      score: [4, 0],
      url: SANTA_CLARA_JV_URL,
      source: 'Santa Clara’s JV results and si.com (6469093) have Santa Clara at Monta Vista, Sep 10, 4-0; MaxPreps has 3-0.',
    },
    '0d869e72-540d-42a1-a942-0c5b5edce83e': {
      maxpreps: [2, 7],
      score: [0, 12],
      url: SANTA_CLARA_JV_URL,
      source: 'Santa Clara’s JV results and si.com (6469098) have Los Gatos at Santa Clara, Sep 15, 12-0 for Los Gatos; MaxPreps has 7-2.',
    },
  },
});

/** Piedmont Hills' own 2026-27 girls soccer schedule (its team's Instagram post, given by the owner on 2026-11-21). */
const PIEDMONT_HILLS_SCHEDULE = 'Piedmont Hills’ 2026-2027 girls’ soccer schedule (posted by its team, given by the owner on 2026-11-21)';

/** A game Woodside's girls soccer freshman team played that MaxPreps files as its JV's, and as a freshman game too. */
const notWoodsideJv = (side: JvOpponentFix['side']): JvOpponentFix => ({
  side,
  wrongTeamId: 'a35649f4-23d3-4986-bf27-8b517521d021',
  slug: null,
  source: 'MaxPreps’ own venue note says it was Woodside’s freshman team',
});

const WCAL_JV_LEG = {
  division: 'wcal',
  source: 'MaxPreps has it as a league game for both JV teams and it is one of the pair’s two WCAL meetings; MaxPreps has no varsity row for the varsities’ game',
};

const soccerJv = (): JvCorrections => ({
  excludedContestIds: {
    // MaxPreps' Piedmont Hills JV row of Nov 17 is a 0-0 "final" against its "Non JV Opponent" placeholder
    // (src/domain/games/cross-level.ts); Piedmont Hills' schedule has that day as "Milpitas (Scrimmage) 5pm/7pm", and
    // neither school lists a varsity game that day. A scrimmage is not a game.
    '25928dc0-6d17-4dc5-a075-ad3f7a0d9ad0': `Piedmont Hills v “Non JV Opponent”, Nov 17, 0-0: the JV half of Piedmont Hills’ scrimmage with Milpitas (${PIEDMONT_HILLS_SCHEDULE}: “Milpitas (Scrimmage) 5pm/7pm”), not a game`,
    '338d97e1-dc0e-4bfa-a365-be26d84fa197': 'Overfelt at Evergreen Valley, Nov 23, 5-0: a scrimmage (MaxPreps’ own note on the row, “Pre-season scrimmage game”), not a game',
    // Never played.
    '3c048fed-1bbf-481d-8239-92b5c95f9739': 'Pajaro Valley at Watsonville, Dec 11 with no score: Watsonville’s JV played San Lorenzo Valley at that hour (dab383f7), and the pair’s varsities met on Dec 9',
    '2798c442-4bbb-4eb6-9c28-d23551a68c69': 'Scotts Valley at Seaside, Dec 4 with no score: Seaside’s JV was at Santa Catalina at that hour (afa8ebe8)',
  },
  copies: {
    // Entered against another team.
    'b988705d-4b5d-47e4-996e-41724faa08b9': {
      of: '565598af-2e27-48c7-a6e6-fc96630922a8',
      reason: 'Mitty at “Non JV Opponent”, Dec 8 at Saint Francis’ field: a second copy of Mitty at Saint Francis that day (565598af, Mitty 1-0)',
    },
    '2647e719-6a1f-4e0b-896d-b7642ab4810b': {
      of: '0916315a-8e2e-4bff-9c57-f8c5e0d8bf61',
      reason: '“Fremont” at Andrew Hill, Dec 1: a second copy of Fremont at Andrew Hill that day (0916315a, Fremont 5-0), entered against another school called Fremont (03ae181a)',
    },
    'ba4ad504-632d-4d5e-b0b0-c14122699d72': {
      of: '45e54ee0-7a5b-44e2-a6af-a2ebd0aaf10c',
      reason: 'Fremont at Harbor, Dec 19 with no score: a second row for the game Harbor scored (45e54ee0, below)',
    },
    '5157cc5a-3f0c-4557-b098-834732f3ee9d': {
      of: 'dba3e14a-ca11-41e9-a655-939fd7c3c459',
      reason: 'Sacred Heart Prep at Aptos, Dec 12: Sacred Heart Cathedral at Aptos (dba3e14a, 5-0) entered against Sacred Heart Prep, whose JV hosted Scotts Valley at that hour (33b870cf)',
    },
    // Left over from a reschedule.
    '831d9ac3-603c-4838-90dd-5810166a85f4': {
      of: '9e4841e2-8514-4da4-b1ba-8c210c3063dd',
      reason: 'Evergreen Valley at Live Oak, Jan 30: the game is now on Feb 1 at both levels (JV 9e4841e2, varsity 1f2cdb2e)',
    },
    '2007c599-b109-4bf2-b688-92540e8d6091': {
      of: '024961ab-0632-4e78-9721-6f7e601098cc',
      reason: 'Alisal at Soledad, Feb 11: a second row for the Feb 10 game (024961ab), the day the varsities meet there; both rows carry the same ticket and NFHS event',
    },
  },
  excludedSbliveGameIds: {
    '5950857': 'Sacred Heart Prep at Aptos, Dec 12, 5-0: Sacred Heart Cathedral at Aptos (dba3e14a), entered against Sacred Heart Prep as MaxPreps’ row 5157cc5a is',
    '6835805': 'Overfelt at Evergreen Valley, Nov 19, 5-0: the scrimmage MaxPreps dates Nov 23 (338d97e1, above), not a game',
    '6855813': 'Sacred Heart Prep at Menlo-Atherton, Dec 1, 1-1: the two schools’ freshman game (5b648e30)',
    '6856082': 'Carlmont at Mitty, Dec 3: the two schools’ freshman game (81954fe3); Mitty’s JV was at Soquel that day (04820eca)',
    '6860220': 'Mitty at Menlo-Atherton, Dec 8, 3-0: the two schools’ freshman game (594a102d); that day Mitty’s JV was at Saint Francis and Menlo-Atherton’s at Burlingame',
  },
  opponentFixes: {
    '45e54ee0-7a5b-44e2-a6af-a2ebd0aaf10c': {
      side: 'away',
      wrongTeamId: '03ae181a-553a-493f-a01a-0e47f6689373',
      slug: 'fremont',
      source: 'Harbor entered its game with Fremont of Sunnyvale against another school called Fremont; MaxPreps deleted the varsity row entered the same way (bff37f99)',
    },
    // Aragon's side of both was its JV; Woodside's JV hosted Homestead at the first one's hour (a67d2e30).
    '8adfbee4-9c18-49ee-a582-5c15c619c3ad': notWoodsideJv('away'),
    'ce3b6370-32df-41c7-8c78-f021202413db': notWoodsideJv('home'),
  },
  leagueGames: {
    // MaxPreps has no varsity row for these fixtures of the WCAL's composite schedule, so no varsity game is near them.
    'f665a51f-0550-4f66-af60-3c8fc088f4a4': WCAL_JV_LEG,
    '8c1f7ea4-9baa-4cb3-8b2a-33d2305e51e9': WCAL_JV_LEG,
    'cc0af921-a11e-4e46-9215-b7512a2a84d2': WCAL_JV_LEG,
  },
  timeFixes: {
    // Leland at Piedmont Hills, Sat Jan 30: MaxPreps has the JV game at 5:30; the host's schedule has "Leland 5pm/7pm"
    // (JV 5:00, varsity 7:00, the varsity row's 7:00 agreeing).
    'd31f9684-2c9f-497b-b549-dd48663448e9': {
      fromTime: '17:30',
      time: '17:00',
      source: `${PIEDMONT_HILLS_SCHEDULE}: “Sat, Jan 30th · Leland · 5pm/7pm”; MaxPreps has the JV game at 5:30`,
    },
  },
});

const WCAL_BASKETBALL_JV_LEG = {
  division: 'wcal',
  source: 'MaxPreps has it as a league game for both JV teams, and only with it does each JV team have two games against each of the other seven WCAL schools; the varsities play this leg on Feb 16',
};

/** Why a basketball row a school's own schedule calls a scrimmage is no game. */
const scrimmage = (what: string, says: string): string => `${what}: a scrimmage (${says} own schedule says so), not a game`;
/** Why a basketball row from before the CCS calendar's first games (src/catalog/sports/basketball.ts) is no game. */
const beforeFirstGames = (what: string): string => `${what}, with no score: the CCS calendar allows only scrimmages before Nov 19`;

const basketballJv = (): JvCorrections => ({
  excludedContestIds: {
    '2a5ce146-5492-45c9-9f4a-75071c3316a3': beforeFirstGames('Amador Valley at Serra, Nov 17'),
    '94b568a0-d5de-4739-bfb5-4e0f1a641535': beforeFirstGames('Alisal at Gonzales, Nov 17'),
    'e7a1aa27-83b8-4889-8b0f-9ada2c45542f': beforeFirstGames('Kirby at Harbor, Nov 18'),
    '65690d03-fd4c-4c33-b849-31b2003a63ab': beforeFirstGames('Prospect at Silver Creek, Nov 18'),
    '9eccee12-50bf-4c28-b28e-7c72ef9ac868': 'Westmoor at International, Nov 17: a scrimmage (MaxPreps’ own note on the row says so), not a game',
    'ac8bd328-ce6f-4ca5-b380-af96b7b996e9': 'Wallenberg at International, Nov 19: a scrimmage (MaxPreps’ own note on the row says so), not a game',
    '51fe8a94-450b-4857-bbe3-e8bdebe0b458': 'Hillsdale at Sacred Heart Prep, Nov 24, 39-35: a scrimmage (MaxPreps’ own note on the row says so), not a game',
    '17fdcfe4-3747-4392-926e-ef039b40b2ab': scrimmage('Palma at Saint Francis, Nov 21', 'Saint Francis’'),
    'b0181e30-adc6-403a-b2cb-2c9c5eefe8cf': scrimmage('Sacred Heart Cathedral at Sacred Heart Prep, Nov 21', 'Sacred Heart Prep’s'),
    '650840b4-333e-45d9-b141-cadca10ec508': scrimmage('Soledad at Everett Alvarez, Nov 20, 36-48', 'Everett Alvarez’s'),
    '9a391106-394f-425d-87e8-37490d1b6858': scrimmage('Everett Alvarez at North Salinas, Nov 21', 'Everett Alvarez’s'),
    // Never played.
    '06f45a04-03c5-4df4-a709-102e4bb9ec18': 'Christopher at Pioneer, Feb 5: both schools’ JV teams play other league games at that hour (e590daa1, 1fce5a59), and the pair’s two are on Jan 13 and Feb 3',
    '0aed5d8e-71cf-40bb-99af-1f31e8d513f1': 'Gonzales at Soledad, Dec 17 with no score: Soledad’s JV played Alisal that evening (5c80cba5), and the pair met at Gonzales on Dec 18 (489e3e8d)',
  },
  copies: {
    // A game entered twice, or against another school of a like name.
    'b5948603-fbfa-41c1-8742-ed51f3cc81a1': {
      of: '36b3e05e-e1f3-4606-bc5c-01970c7aa6e3',
      reason: 'Serra at Bellarmine, Feb 5: a second copy of the same game at the same start (36b3e05e)',
    },
    'de872f3d-2b18-4bf0-aac8-d0438ec0aae0': {
      of: 'ffb7e654-4689-475d-8f03-b4917193d1e3',
      reason: '“Live Oak” at Westmont, Dec 10 with no score: a second copy of Westmont v Live Oak at that hour (ffb7e654, Westmont 51-45), entered against another school called Live Oak (a983a09b)',
    },
    '559f6660-1bd7-41c3-abbe-22e223a3fd73': {
      of: '76886d58-2d78-4cec-a3da-6cffe61fa451',
      reason: 'North Salinas at Monta Vista, Feb 10: North Salinas’ game at Monte Vista Christian that day (76886d58, on the PCAL’s schedule) entered against Monta Vista of Cupertino, whose JV hosts Cupertino at that hour (fd6e0ca4)',
    },
    // Left over from a reschedule.
    'fe0f7146-4dc9-44df-a7d7-054e28f421bb': {
      of: '434db523-4e78-4497-834b-0b0294d4f593',
      reason: 'St. Francis (Watsonville) at Alisal, Feb 11: a second row for the Feb 10 game (434db523), the PCAL’s day for it; both rows carry the same ticket and NFHS event',
    },
    '78d4edb0-2dfe-4f59-b2e8-11e56d07dca5': {
      of: 'fb413384-3b0a-409e-9680-a91ff2d77194',
      reason: 'Saint Francis at Mitty, Feb 5: the game is now on Feb 2 (fb413384), and both JV teams play other schools on Feb 5 (635e95b6, e6c93f62)',
    },
    '905ee520-9004-4b73-8b6a-603a40842813': {
      of: 'e57ffaba-8234-4cb2-a207-58d29fbe100a',
      reason: 'Sacred Heart Prep at Menlo, Feb 16: the game is now on Feb 12 (e57ffaba)',
    },
  },
  opponentFixes: {
    'd09ac81f-6373-4874-87df-565a560e9e19': {
      side: 'away',
      wrongTeamId: '2bb2a607-2243-4066-90b5-5fdd3239e8f5',
      slug: 'los-altos',
      source: 'Cupertino entered its Jan 2 game against Los Altos of Hacienda Heights; the SCVAL’s schedule has the JV of Los Altos at Cupertino that day, before the varsity game there (b1d6c71b)',
    },
  },
  leagueGames: {
    '7cfb5a08-3417-455d-9bc9-fe362c87ddae': WCAL_BASKETBALL_JV_LEG,
    '5ab134a5-4f69-4658-8cf5-d0094694b493': WCAL_BASKETBALL_JV_LEG,
    '4e81a9bd-3215-48af-aef8-a5e89191a67f': {
      division: 'cypress',
      source: 'PCAL Cypress basketball schedule: Everett Alvarez at King City, Mon Feb 8, JV 5:30; MaxPreps has no varsity game for it',
    },
  },
  timeFixes: {
    '847ee3a2-9e22-4352-b014-0535f15f40e8': {
      fromTime: '23:30',
      time: '17:30',
      source: 'Gunn’s own schedule (gunnathletics.com, read 2026-12-25) has the JV game with Leland on Dec 23 at 5:30; MaxPreps has it at 11:30 PM',
    },
  },
  dateMoves: {
    'f26a107d-548d-4db1-a565-111f5c34c752': {
      fromDateKey: '2027-02-03',
      dateKey: '2027-02-02',
      source: 'the PCAL Mission schedule has North Salinas at Soledad on Tue Feb 2, JV at 5:30, as the game’s NFHS listing does',
    },
  },
  scoresWithheld: {
    'ed4e951d-a9a8-415d-81d5-05b6d27d0bec': {
      maxpreps: [21, 42],
      source: 'MaxPreps has a score for the first two quarters only (20-13, 22-8, then 0-0, 0-0); its own recap says 70-30 and Summit Shasta’s JV box score adds up to 73',
    },
  },
});

/** Matches of one division's schedule that MaxPreps has for the two JV teams alone. */
const pcalJvMatches = (division: DivisionId, label: string, ids: readonly ContestId[]): NonNullable<JvCorrections['leagueGames']> =>
  Object.fromEntries(ids.map((id) => [id, {
    division,
    source: `The PCAL’s ${label} volleyball schedule has the two schools that day; MaxPreps has no varsity match within three days of it`,
  }]));

const volleyballJv = (): JvCorrections => ({
  excludedContestIds: {
    // Scrimmages. The varsity rows of the second and third evenings are rejected in the fixture ledger.
    'ba2868ed-3757-4f6c-925e-98c20b03b07b': 'North Monterey County at Marina, Aug 21, 2-0: a scrimmage (MaxPreps’ own note on the row says so), not a match',
    '2d541c3b-39ed-4688-b75b-07ac2424bc51': 'Rancho San Juan at Everett Alvarez, Aug 25, 2-0: a scrimmage, as MaxPreps’ note on the varsity row of that evening says (2c1b909d), not a match',
    'd51cd1ef-eb89-4b59-b314-edc238ec00d3': 'Alisal at North Salinas, Aug 25: a scrimmage, as MaxPreps’ note on the varsity row of that evening says (22bde033), not a match',
    // Rows of a schedule since redrawn, never changed on MaxPreps and with no score.
    '5ac26a1b-ad1d-4e78-ba24-97b6e69e52a4': 'Willow Glen at Live Oak, Oct 22: both JV teams played other schools at that hour (7f5836cd, c6231554), and the pair’s two league matches were on Sep 22 and Oct 8',
    'b1166c81-2e17-4257-8d73-f559bd1d3660': 'Gunderson at Live Oak, Sep 15: the BVAL’s schedule has the pair on Oct 20 and Oct 26 only (b1e4532e, a3972ad1)',
    'dd6275d7-0f35-4ac2-acf4-a932e08cdfd9': 'Pacific Collegiate at Everett Alvarez, Sep 15: canceled, by Everett Alvarez’s own JV schedule; the varsity match was played',
    '3eee4faf-51bf-45da-b261-d212a2c72c28': 'The King’s Academy at Notre Dame Belmont, Oct 22: The King’s Academy’s JV hosted Menlo that day (ba8234ff) and Notre Dame Belmont’s was at Presentation (e39e3c40)',
  },
  opponentFixes: {},
  leagueGames: {
    ...pcalJvMatches('cypress', 'Cypress', [
      '70c3b4cd-6c1b-4bba-8453-faa786a7988e',
      'b78a6e54-fa96-4b0c-a636-feb43fdc5f4d',
      '02976b0c-66b1-404c-af1d-19549bad34d0',
      '263565c5-5b10-4332-be32-85d1c6731724',
      '612f89eb-4e28-49d6-956e-740b149c8650',
      '1664ac01-7b94-4d22-baf0-50f76017feff',
      '12962514-67bf-4707-86e6-849777295ccd',
      '52dce80a-dccd-4237-9d8d-ee7436f7be85',
      'dfc9fc79-da7c-4ab5-bdc9-40328e3b7906',
      '7b1b2090-2bee-4f5c-96f7-44bb123c0c4c',
      'eed546b1-6443-450e-aefd-7ce39cb97539',
      'be58f024-18f2-4a03-aa68-adc064f63f6f',
      'b7f69d29-40cd-4b50-ab87-de5dcf5f933b',
      '95b4483e-f6c1-44bf-b52e-48c1499e4b65',
      'c0191406-f3ee-470b-85ba-053e672ad6b0',
      'f9de0146-b1cf-4813-a99c-006441f11d51',
      '15b00f55-b50c-4a2e-8d65-423467302d1d',
      '980bf0a2-5a55-4b03-a759-80a0f1ad59ee',
      '456ef971-9a27-47cc-aff8-321a45794b09',
      'dffcdc8d-5e94-480c-b7be-5c69b8bec6c8',
      'd68e9477-f239-4de7-84a9-6757ba0eec49',
      'e619580e-201f-435b-89a9-6aaad4405260',
      '5f2531a7-6c4b-49ee-9675-9ed20cf9041c',
      '5b406198-3b32-4362-817a-eb5528e07118',
      'd2b11046-8874-4fa2-b78f-024da5d06296',
    ]),
    ...pcalJvMatches('gabilan', 'Gabilan', ['8a2f0031-f035-43f4-9841-e2c935aa4882']),
    ...pcalJvMatches('mission', 'Mission', [
      'f41c4a16-16cf-4281-bfcd-36cddaf473fb',
      'be26ed88-f409-4bb5-bcad-7b35dd6fae66',
      'f03ad47a-5bcc-45d0-9ab0-af373d983832',
    ]),
  },
});

/**
 * This build's JV corrections, by sport (each entry names a contest of that sport's JV file). Each sport's are a function,
 * so the bundler drops the others' (scripts/bundler/fold-by-sport.ts).
 */
export const JV_CORRECTIONS: JvCorrections = {
  hostFixes: JV_HOST_FIXES,
  ...bySport<() => JvCorrections>({
    'field-hockey': fieldHockeyJv,
    soccer: soccerJv,
    // A level JV basketball final (0-0, both rows marked T) needs no entry: the score of every such row is withheld by
    // rule (src/domain/levels/tied-scores.ts).
    basketball: basketballJv,
    volleyball: volleyballJv,
    'val-soccer': () => ({ excludedContestIds: {}, opponentFixes: {} }),
  })(),
};

/**
 * This build's freshman corrections: the same kinds of entry, applied to data/<sport>/freshman.json
 * (src/store/levels/freshman.ts).
 */
export const FRESHMAN_CORRECTIONS: JvCorrections = {
  hostFixes: FRESHMAN_HOST_FIXES,
  excludedContestIds: bySport<JvCorrections['excludedContestIds']>({
    'field-hockey': {},
    soccer: {},
    basketball: {
      // Scrimmages: before Nov 19 the CCS calendar (src/catalog/sports/basketball.ts) allows nothing else, and Ann
      // Sobrato's ticket pages call both of its games one.
      '5d582028-c70d-4222-8bbb-75fbb43040b0': 'South San Francisco at Woodside, Nov 17: a scrimmage (MaxPreps’ own note on the row says so), not a game',
      '7a0747cc-b8e7-403f-8dd4-a28e97625ea8': beforeFirstGames('Los Altos at Gunn, Nov 17'),
      '7ee7b28a-90bb-493e-ab63-4c679439c123': beforeFirstGames('Carlmont at Menlo, Nov 16'),
      '43da27c8-56de-4360-b8c3-6f55dfc8f16a': beforeFirstGames('Amador Valley at Serra, Nov 17'),
      '69167529-882c-4f63-9073-ad8d8bdf1f0d': beforeFirstGames('Salinas at Soledad, Nov 17'),
      '0b93f378-59c5-4c71-bf91-ad8f73360d01': 'Watsonville at Ann Sobrato, Nov 17: a scrimmage (Ann Sobrato’s own ticket page says so), not a game',
      '86cf4a02-64e8-4bd9-af4e-2f8278163e28': 'Westmont at Ann Sobrato, Nov 21: a scrimmage (Ann Sobrato’s own ticket page says so), not a game',
      '5fe1bc2f-a22d-4021-a7d0-15caa5af9f73': scrimmage('Palma at Saint Francis, Nov 21', 'Saint Francis’'),
      'cf951c41-b342-4c3d-bcdb-36d7e6a5b201': scrimmage('Los Altos at Saint Francis, Nov 21', 'Saint Francis’'),
      '0e4431f2-0871-47d2-bbf0-06082442046a': scrimmage('Palo Alto at Saint Francis, Nov 23', 'Saint Francis’'),
      'cb2d7262-0251-4160-8123-893a7bb21fbd': scrimmage('Soledad at Everett Alvarez, Nov 20', 'Everett Alvarez’s'),
      '386c43a8-e879-498c-a03c-4d890c2b84c4': scrimmage('Everett Alvarez at North Salinas, Nov 21', 'Everett Alvarez’s'),
    },
    volleyball: {},
    'val-soccer': {},
  }),
  copies: bySport<JvCorrections['copies']>({
    'field-hockey': {},
    soccer: {},
    basketball: {
      '3752a404-1c5f-4b35-8deb-60834baeb7e9': {
        of: '2f3aa4a9-51b9-45c4-bb76-64478d49d32e',
        reason: 'Burlingame at San Mateo, Jan 22: a second copy of the Jan 23 game at Capuchino (2f3aa4a9); both rows carry the same NFHS event, dated 01/23/2027',
      },
      // Left over from a tournament's schedule.
      '98cb5cdd-57c1-4fe7-a711-fe05d2f8e32b': {
        of: '4c2b8662-9307-4bd1-bb47-c275735e86e7',
        reason: 'Milpitas v Leland, Dec 29 with no time: an August row for a day of the tournament where the pair’s game is the Dec 28 row (4c2b8662, Milpitas 39-33); that day Milpitas played Gunn (a77dac8e) and Leland had a game at Santa Clara (0eaecef7)',
      },
      '153f6350-7917-4fd2-a4bd-a1f419801d0d': {
        of: '4c2b8662-9307-4bd1-bb47-c275735e86e7',
        reason: 'Milpitas v Leland, Dec 30 with no time: an August row for a day of the tournament where the pair’s game is the Dec 28 row (4c2b8662, Milpitas 39-33); that day Leland played Westmoor (909da675)',
      },
    },
    volleyball: {},
    'val-soccer': {},
  }),
  opponentFixes: {},
};

/**
 * A row filed under a school that fields no JV team (Santa Catalina) is its slot team's (York's): the side
 * becomes that team, by its MaxPreps id, wherever MaxPreps names the school. Applied to every row, with no
 * contest-id list, because the league's schedule says so of every fixture (src/domain/levels/jv-teams.ts
 * JV_OUTSIDE_TEAMS).
 */
function slotSide(side: Game['home']): { side: Game['home']; team: JvSlotTeam } | null {
  const team = jvSlotTeamFor(side.slug);
  if (!team) return null;
  return { side: { ...side, teamId: team.maxprepsTeamId, slug: null, name: team.name, city: undefined }, team };
}

export interface JvCorrectionResult {
  games: Game[];
  /** Rows left out, with why. */
  excluded: Array<{ game: Game; reason: string }>;
  /** Rows entered as copies whose other row MaxPreps no longer lists: games like any other now, until the entry is seen to. */
  loneCopies: ContestId[];
  /** Games given the host MaxPreps lists as the visitor. */
  hosted: Array<{ game: Game; source: string }>;
  /** Rows whose side was re-pointed to a registry school. */
  fixed: Array<{ game: Game; source: string }>;
  /** Rows moved to the date a better source gives. */
  moved: Array<{ game: Game; source: string }>;
  /** Finals rescored from the school's own page. */
  rescored: Array<{ game: Game; source: string }>;
  /** Games moved to the start time the host school's own schedule gives. */
  retimed: Array<{ game: Game; source: string }>;
  /** Finals whose score is not the game's, now played games with no score: the game as MaxPreps has it. */
  withheld: Array<{ game: Game; source: string }>;
  /** Entries that matched no row (or a row MaxPreps has since fixed). */
  unused: ContestId[];
}

function outcome(mine: number, theirs: number): 'W' | 'L' | 'T' {
  return mine > theirs ? 'W' : mine < theirs ? 'L' : 'T';
}

function rescored(g: Game, fix: JvScoreFix): Game {
  const [home, away] = fix.score;
  return {
    ...g,
    home: { ...g.home, score: home, result: outcome(home, away) },
    away: { ...g.away, score: away, result: outcome(away, home) },
    urls: { ...g.urls, school: fix.url },
    provenance: { ...g.provenance, scores: 'school-site' },
  };
}

/** A final as a played game with no score, which another source may still fill. */
function withoutScore(g: Game): Game {
  return {
    ...g,
    status: 'score-pending',
    home: { ...g.home, score: null, result: null },
    away: { ...g.away, score: null, result: null },
    decider: null,
  };
}

function moved(g: Game, move: JvDateMove): Game {
  const dateLocal = `${move.dateKey}${g.dateLocal.slice(10)}`;
  return {
    ...g,
    dateKey: move.dateKey,
    dateLocal,
    dateUtc: pacificToUtc(dateLocal),
    provenance: {
      ...g.provenance,
      dateCorrection: { maxprepsDateLocal: g.dateLocal, maxprepsTimeTba: g.isTimeTba, source: move.source },
    },
  };
}

export function applyJvCorrections(games: readonly Game[], config: JvCorrections = JV_CORRECTIONS): JvCorrectionResult {
  const excluded: JvCorrectionResult['excluded'] = [];
  const loneCopies: JvCorrectionResult['loneCopies'] = [];
  const fixed: JvCorrectionResult['fixed'] = [];
  const movedRows: JvCorrectionResult['moved'] = [];
  const rescoredRows: JvCorrectionResult['rescored'] = [];
  const retimed: JvCorrectionResult['retimed'] = [];
  const withheld: JvCorrectionResult['withheld'] = [];
  const seen = new Set<ContestId>();
  const out: Game[] = [];
  const inFile = new Set(games.map((g) => g.contestId));
  // Before the rest, since each branch below ends the row: a game can be at the other school and on another day.
  const hosts = applyLevelHosts(games, config.hostFixes ?? {});
  for (const g of hosts.games) {
    const copy = config.copies?.[g.contestId];
    const lone = copy !== undefined && !inFile.has(copy.of);
    if (lone) {
      seen.add(g.contestId);
      loneCopies.push(g.contestId);
    }
    const why = lone ? undefined : (copy?.reason ?? config.excludedContestIds[g.contestId]);
    if (why !== undefined) {
      seen.add(g.contestId);
      excluded.push({ game: g, reason: why });
      continue;
    }
    const fix = config.opponentFixes[g.contestId];
    if (fix && fix.slug !== null && g[fix.side].teamId === fix.wrongTeamId) {
      const team = getTeamBySlug(fix.slug);
      if (!team) throw new Error(`jv-corrections: ${g.contestId} names unknown slug ${fix.slug}`);
      seen.add(g.contestId);
      const other = fix.side === 'home' ? g.away : g.home;
      const corrected: Game = {
        ...g,
        [fix.side]: { ...g[fix.side], teamId: team.id, slug: team.slug, name: team.name, city: undefined },
        leagueDivision: other.slug && getTeamBySlug(other.slug)?.division === team.division ? team.division : null,
      };
      fixed.push({ game: corrected, source: fix.source });
      out.push(corrected);
      continue;
    }
    const home = slotSide(g.home);
    const away = slotSide(g.away);
    if (home || away) {
      const corrected: Game = { ...g, home: home?.side ?? g.home, away: away?.side ?? g.away, leagueDivision: null };
      fixed.push({ game: corrected, source: (home ?? away)!.team.source });
      out.push(corrected);
      continue;
    }
    const move = config.dateMoves?.[g.contestId];
    if (move && g.dateKey === move.fromDateKey) {
      seen.add(g.contestId);
      const m = moved(g, move);
      movedRows.push({ game: m, source: move.source });
      out.push(m);
      continue;
    }
    const timeFix = config.timeFixes?.[g.contestId];
    if (timeFix && !g.isTimeTba && g.dateLocal.slice(11, 16) === timeFix.fromTime) {
      seen.add(g.contestId);
      const dateLocal = `${g.dateKey}T${timeFix.time}:00`;
      const t: Game = {
        ...g,
        dateLocal,
        dateUtc: pacificToUtc(dateLocal),
        // The game page says the start time is confirmed against the school's own schedule (GameDetails).
        timeConfirmed: true,
      };
      retimed.push({ game: t, source: timeFix.source });
      out.push(t);
      continue;
    }
    if (timeFix && !g.isTimeTba && g.dateLocal.slice(11, 16) === timeFix.time) {
      // MaxPreps now has the school's time: nothing to move, and the school's schedule still confirms it.
      seen.add(g.contestId);
      out.push({ ...g, timeConfirmed: true });
      continue;
    }
    const scoreFix = config.scoreFixes?.[g.contestId];
    if (scoreFix && g.status === 'final' && g.home.score === scoreFix.maxpreps[0] && g.away.score === scoreFix.maxpreps[1]) {
      seen.add(g.contestId);
      const r = rescored(g, scoreFix);
      rescoredRows.push({ game: r, source: scoreFix.source });
      out.push(r);
      continue;
    }
    const partial = config.scoresWithheld?.[g.contestId];
    if (partial && g.status === 'final' && g.home.score === partial.maxpreps[0] && g.away.score === partial.maxpreps[1]) {
      seen.add(g.contestId);
      withheld.push({ game: g, source: partial.source });
      out.push(withoutScore(g));
      continue;
    }
    out.push(g);
  }
  const unused = [
    ...Object.keys(config.excludedContestIds),
    ...Object.keys(config.copies ?? {}),
    ...Object.keys(config.opponentFixes).filter((id) => config.opponentFixes[id].slug !== null),
    ...Object.keys(config.dateMoves ?? {}),
    ...Object.keys(config.scoreFixes ?? {}),
    ...Object.keys(config.timeFixes ?? {}),
    ...Object.keys(config.scoresWithheld ?? {}),
  ]
    .filter((id) => !seen.has(id))
    .concat(hosts.unused);
  return { games: out.sort(byDateThenId), excluded, loneCopies, hosted: hosts.hosted, fixed, moved: movedRows, rescored: rescoredRows, retimed, withheld, unused };
}

export interface JvNotJvResult {
  games: Game[];
  /** Games whose side is no longer the school's JV. */
  fixed: Array<{ game: Game; source: string }>;
  /** Entries that matched no game (or a row MaxPreps has since fixed). */
  unused: ContestId[];
}

/**
 * The games with each side an `opponentFixes` entry with no slug names turned into MaxPreps' "Non JV Opponent": the
 * school MaxPreps names played it with another team than its JV. Runs after the si.com and school-site merges and
 * before the league's schedule claims a game for the school (src/store/levels/jv.ts).
 */
export function applyNotJvSides(games: readonly Game[], config: JvCorrections = JV_CORRECTIONS): JvNotJvResult {
  const fixed: JvNotJvResult['fixed'] = [];
  const out = games.map((g) => {
    const fix = config.opponentFixes[g.contestId];
    if (!fix || fix.slug !== null || g[fix.side].teamId !== fix.wrongTeamId) return g;
    const { name: maxprepsName, score, result } = g[fix.side];
    const corrected: Game = {
      ...g,
      [fix.side]: { teamId: NON_JV_OPPONENT_ID, slug: null, name: crossLevelOpponentOf(NON_JV_OPPONENT_ID)!.maxprepsName, score, result },
      leagueDivision: null,
      provenance: { ...g.provenance, levelCorrection: { maxprepsName, source: fix.source } },
    };
    fixed.push({ game: corrected, source: fix.source });
    return corrected;
  });
  const seen = new Set(fixed.map((f) => f.game.contestId));
  const unused = Object.keys(config.opponentFixes).filter((id) => config.opponentFixes[id].slug === null && !seen.has(id));
  return { games: out, fixed, unused };
}
