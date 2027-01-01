/**
 * The league config's shape: the types every region, section, league and division entry in
 * src/catalog/leagues/config/ satisfies. Types only, but for SHOOTOUT_INFERENCES, the one value a type here is read
 * from (ShootoutInference); assertLeagues() in src/catalog/leagues/assert-leagues.ts checks every section's shootout
 * against it.
 */

import type { CcsAutoQualifiers, CcsKeyDates, TournamentGame } from '../../../model/postseason';
import type {
  CcsDivisionName,
  ContestId,
  DivisionId,
  LeagueId,
  OfficialSourceId,
  RegionId,
  SectionId,
  TeamId,
  TeamSlug,
} from '../../../model/ids';
import type { PlayoffStatus, TiebreakStage } from '../../../model/standings';
import type { SeasonPhase } from '../../../model/season';

/**
 * One half of the site's NorCal/SoCal toggle (DESIGN §24.3). A region is a set of sections;
 * a league's region is its section's, and nothing stores it (the snapshot derives it from config). The
 * ids are reserved route segments (RESERVED_SEGMENTS) and never a section, league or division id, so a
 * `#socal` anchor or a `data-region-scope="socal"` value can never be read as a league.
 */
export interface RegionConfig {
  id: RegionId;
  /** 'Northern California' | 'Southern California': headings and the live-region sentence. */
  name: 'Northern California' | 'Southern California';
  /** 'NorCal' | 'SoCal': the two buttons of the region switcher. */
  shortName: 'NorCal' | 'SoCal';
}

/** One side of a tournament bracket game: a team, or whoever won or lost an earlier game (by its id). */
export type TournamentBracketSide = { team: TeamSlug } | { winnerOf: string } | { loserOf: string };

/** One game of an event's bracket (the 'unbracketed-tournament' kind's `bracket`). */
export interface TournamentBracketGame {
  id: string;
  round: 'first-round' | 'semifinal' | 'final' | 'third-place' | 'fifth-place';
  date: string;
  /** Local start, 'HH:MM'. */
  time: string;
  venue: string;
  home: TournamentBracketSide;
  away: TournamentBracketSide;
}

/**
 * Whether a source confirms that a level final MaxPreps marks W and L was decided by the section's shootout
 * (SectionConfig.shootout.inference): 'verified' prints the shootout, 'unverified' only the credited win.
 */
export const SHOOTOUT_INFERENCES = ['verified', 'unverified'] as const;
export type ShootoutInference = (typeof SHOOTOUT_INFERENCES)[number];

export interface SectionConfig {
  id: SectionId;
  name: string;                         // 'Central Coast Section'
  shortName: 'CCS' | 'SFS' | 'NCS' | 'NS' | 'SS' | 'SDS' | 'None';
  /**
   * The section in a parenthesis after its leagues in short copy (SITE_DESCRIPTION): 'CCS', 'NCS',
   * and 'Northern Section', 'Southern Section' and 'San Diego Section' in full, because no reader knows
   * those three by their initials.
   */
  briefLabel: string;
  /** The NorCal/SoCal half of the site this section's leagues sit in (DESIGN §24.3). */
  region: RegionId;
  /** MaxPreps' id of the section; null for a section MaxPreps does not know ('none', the VAL's place). */
  maxprepsSectionId: string | null;
  /**
   * Whether the section holds a championship in this build's sport (field hockey: the CCS, the Northern and the San
   * Diego Sections do, the North Coast and Southern Sections do not). Stored in the snapshot's `season.sections`. A
   * snapshot written before 2026-12-06 has it as `holdsFieldHockeyChampionship`, and keeps that key until its next
   * refresh rewrites the file; src/domain/snapshot/migrations/championship-flag.ts renames it on load.
   */
  holdsChampionship: boolean;
  officialUrl: string;
  /**
   * The document the section's field hockey rules are in, for copy that names it (/about, the footer):
   * the CCS bylaws, the Northern Section's Guidelines, the Southern Section's Blue Book Article 200, the San
   * Diego Section's Green Book Bylaw 2000.1. `format` is the link's parenthesis ('PDF', 'Google Doc', 'web
   * page'), so no reader writes "(PDF)" after a Google Doc. Replaces the `${section.name} Field Hockey
   * Guidelines` template, which named a document only the Northern Section has.
   */
  rulesSource: { name: string; url: string; format: 'PDF' | 'Google Doc' | 'web page' };
  /**
   * How the section ends a level varsity game when it is not settled in overtime, or null when no section
   * rule does (the game may end level). Set where a level final that MaxPreps marks W and L is a shootout
   * win, decider 'SO' (src/ingest/sources/maxpreps/games.ts): the Northern Section (one 10-minute sudden-victory
   * period, then 1 v 1s: NS Guidelines §VII.E.4) and the San Diego Section (a 10-minute 7 v 7 sudden-victory period,
   * then 1 v 1 shootouts, the winner credited one goal: SDFHOA 2026 Mercy & Overtime Procedures; MaxPreps nonetheless
   * records many such wins as a level score marked W and L, e.g. Mt. Carmel 0-0 Poway, Sep 11). Keyed on the section,
   * not the league, because the San Diego rule covers games between its three conferences too. `words` is the noun
   * phrase copy prints ('won on {words}'), `citation` the source.
   *
   * `inference` says whether a source shows that such a level final WAS a shootout, which decides what copy
   * may print about it. 'verified' (the Northern Section): the 2026-09-28 Chico 1, Davis 1 box score carries an
   * 'SO Win' column (docs/DATA-SOURCES.md §1.1b), so copy says 'won on {words}' and the chip carries 'SO'.
   * 'unverified' (the San Diego Section): no box score or tally confirms one, and the other sources disagree
   * with MaxPreps' level score: si.com and the Section's power rankings both record Mt. Carmel–Poway (Sep 11)
   * as 2-0, where MaxPreps has 0-0 marked W and L. The site keeps MaxPreps' score and counts the flagged win,
   * but copy says only that the team was credited with the win on a level score
   * (src/catalog/leagues/shootout-phrases.ts shootoutPhrases), never that a shootout decided it, and the chip carries
   * no decider tag. `disagreement` is the sentence the game page adds to an 'unverified' section's level-score note:
   * what the other sources record instead (null for a 'verified' section; assertLeagues checks both ways).
   *
   * `coversTournaments` says whether the rule reaches a tournament row (MaxPreps contestType 2 on either side).
   * true (the Northern Section): §VII.E.4 governs a varsity game, with no exception for tournaments. false
   * (the San Diego Section): the SDFHOA procedures have a "Varsity Overtime (regular season)" and a
   * "(Playoffs)" heading and do not cover invitational tournaments, where seven games between two San Diego
   * teams (Aug 21, Aug 22, Sep 12) are recorded 0-0, T and T. src/ingest/sources/maxpreps/games.ts then reads no 'SO'
   * from a tournament row and raises no level-final warning for one, and copy that states the rule says "outside a
   * tournament". assertLeagues: set exactly when every league of the section has `leagueOvertime` 'shootout', and every
   * shootout rule names an inference.
   */
  shootout: {
    words: string;
    citation: string;
    inference: ShootoutInference;
    disagreement: string | null;
    coversTournaments: boolean;
  } | null;
  /** Inclusive local dates the cron expects data in (the fetch season-window guard is their union). */
  seasonWindow: { start: string; end: string };
  /**
   * An NCS-style reader note, shown wherever a reader would otherwise look for a section bracket; null where the
   * section holds the postseason.
   */
  noChampionshipNote: string | null;
  /**
   * A postseason tournament the section does not run but its teams play (the Southern Section's Tournament of
   * Champions); null everywhere else. Its games are tagged 'outside-tournament' (src/domain/games/classify.ts rule 1b),
   * leave every table, and are listed on /playoffs in the tournament's own section, which holds the section's
   * no-postseason leagues' cards (`#toc`: the Sunset's and the LA independents').
   */
  outsideTournament: OutsideTournamentConfig | null;
}

/**
 * A non-CIF postseason tournament (DESIGN §24.13): the Los Angeles Field Hockey Association's Tournament of
 * Champions, eight Southern Section teams, Oct 22–29, 2026. Nothing official publishes it: the organizer's name
 * comes from a school newspaper, the rounds and sites from two schools' own schedules, the games from MaxPreps
 * (only Huntington Beach's rows carry its playoff type). So the site names the event and lists its games, and
 * never a seed or a bracket it has not seen (copy rule: no seed word on a Sunset or LA page).
 */
export interface OutsideTournamentConfig {
  id: string;                           // 'toc'
  name: string;                         // 'Tournament of Champions'
  shortName: string;                    // 'TOC'
  organizer: string;                    // 'Los Angeles Field Hockey Association'
  /**
   * Inclusive local dates: a game between two teams of this section's no-postseason leagues dated inside the
   * window is a tournament game, whatever MaxPreps' type (contestType 4 on two of the 2026 rows, 1 on the rest).
   */
  window: { first: string; last: string };
  /**
   * The rounds, by date, as the schools' schedules name them ('Round 1', 'Semifinals', 'Final and third-place game').
   */
  rounds: readonly { date: string; label: string }[];
  /** The entrants, registry slugs (src/catalog/teams/teams.ts asserts each is a team of this section). */
  entrants: readonly TeamSlug[];
  /** 'Huntington Beach High School' — where the final is played. */
  finalSite: string;
  /** One paragraph for /playoffs, the home card and a team's postseason line. Says it is not a CIF event. */
  note: string;
  sources: readonly { label: string; href: string }[];
  /**
   * The event as a bracket, where its games make one: each round's winners met in the next, so the tree is read
   * off the results (no organizer publishes it, and no seed is printed). `basis` is the sentence under the
   * bracket saying so. null lists the games by day instead.
   */
  bracket: { basis: string; games: readonly TournamentBracketGame[] } | null;
}

export interface DivisionConfig {
  id: DivisionId;
  leagueId: LeagueId;
  /** UI label. Never rendered as a "division" heading when the league has one division. */
  label: string;
  /** Extra spellings for SEARCH only ('Mount Hamilton'); never team aliases. */
  searchAliases: readonly string[];
  /**
   * MaxPreps' league GUID for this division's table. null where MaxPreps has no table for the division
   * (the San Diego Section's Valley, whose six teams all sit in MaxPreps' zero-GUID "no league"): then
   * maxprepsName and maxprepsSlug are null too, maxprepsTeamCount is 0, every member is in
   * maxprepsMissing, nothing is requested for it and the MaxPreps comparison is skipped (asserted).
   */
  maxprepsLeagueId: string | null;
  /**
   * DATA ONLY — never rendered, never written to the snapshot. PCAL's is 'Pacific Coast - Gabilan'; Metro
   * Mesa's is MaxPreps' 'Metro- South Bay' and Metro South Bay's is 'Grossmont' (MaxPreps' table names do
   * not follow the San Diego Section's alignment; each division's knownCause says so).
   */
  maxprepsName: string | null;
  /**
   * For leagueStandingsUrl():
   * `${MAXPREPS_WEB}/ca/field-hockey/${SEASON_YEAR}/league/${maxprepsSlug}/?leagueid=${maxprepsLeagueId}`
   */
  maxprepsSlug: string | null;
  /** Registry count, asserted. */
  expectedTeams: number;
  /**
   * The league games the schedule gives every team: (expectedTeams - 1) * 2 in a double round robin. Drives "games
   * left". null only where the league has no published schedule (the Sunset: its seven league games a team are this site's reading of the schools'
   * own tags, rules.nonLeagueGames), so no reader may print "of N", LEFT or MAX for it; assertLeagues allows
   * null only with classification 'contest-type' or 'membership' (the Sunset's pairs play one league game, the
   * LA independents meet two or three times) and official mode 'none'.
   */
  gamesPerTeam: number | null;
  /**
   * How many times each pair of the division meets in league play: 2, a double round robin (every high school league
   * here but two; the default when left out), or 1 (the VAL's single round robin). `gamesPerTeam` is (expectedTeams - 1)
   * times it. null where some pairs meet twice and the others once (boys basketball's AAA Division 1 and WBAL):
   * `gamesPerTeam` is then the schedule's own count.
   */
  meetings?: 1 | 2 | null;
  /**
   * First and last league date. From the league's official schedule where there is one; otherwise the
   * first league game on MaxPreps' schedules (the Sunset: Sep 15; each San Diego division: its earliest
   * game between two members, in the inventory read Mon Oct 5 Pacific) and the section's last allowed league date.
   */
  leaguePlay: { first: string; last: string };
  /**
   * The league's own schedule document. 'live-pdf' = SCVAL PDFs parsed each run; 'bundled' =
   * data/field-hockey/official/<file>, sha256 revision-checked; 'none' = the league publishes no schedule (EAL), so its
   * games are classified from MaxPreps' league flag and every reader narrows on `mode`.
   */
  official:
    | {
        mode: 'live-pdf' | 'bundled';
        source: OfficialSourceId;
        /** The human link ("Official schedule"). */
        scheduleUrl: string;
        bundledFile: string | null;
        /** Fetched and hashed each run (bundled mode only). */
        revisionCheckUrl: string | null;
        /** sha256 of the upstream document our bundle was transcribed from. */
        bundledSha256: string | null;
        /** The document's own revision marker, for copy ("revised 9/20/26"). */
        revisedOn: string | null;
      }
    | {
        mode: 'none';
        /** One plain paragraph saying where league games come from instead. */
        note: string;
        /**
         * Set where the league DOES publish a schedule that this site does not transcribe (soccer's WCAL, whose
         * composite PDF is replaced through the season, and WBAL, whose schedule pages are edited in place): the
         * page a reader can open. Copy then never says the league "publishes no schedule" or has no documents of
         * its own (src/catalog/leagues/official-documents.ts `publishesNoSchedule`); everything else about mode 'none'
         * holds (no fixtures, league games read from MaxPreps' schedules).
         */
        scheduleUrl?: string;
      };
  /** Rows MaxPreps' own table should hold. */
  maxprepsTeamCount: number;
  /** Registry members MaxPreps' table omits (no alarm in the cross-check). */
  maxprepsMissing: readonly TeamSlug[];
  /**
   * MaxPreps standings rows that are known non-members, keyed by MaxPreps schoolId → why (EAL: Red Bluff's
   * 0-0-0 row). Skipped silently by the reported-table step. maxprepsTeamCount + maxprepsMissing − these
   * === expectedTeams.
   */
  maxprepsExtraRows: Readonly<Record<TeamId, string>>;
  /**
   * 'full' = compare records, goals, place, pct (SCVAL's original comparison); 'records-only' = W-L-T and goals;
   * 'informational' = W-L-T only, labelled.
   */
  reportedTrust: 'full' | 'records-only' | 'informational';
  /** Shown above the MaxPreps comparison for this table; null = none. */
  knownCause: string | null;
  /**
   * The labelled rule in the compact /standings table and on /playoffs: drawn after place `after`. null only
   * for an unbracketed-tournament league whose qualifiers >= expectedTeams (EAL: every team is in the top six).
   */
  ladderLine: { after: number; label: string } | null;
}

export interface LeagueRules {
  points: { win: number; tie: number; loss: number };
  /**
   * What orders the table. 'points' (every field hockey and soccer league): the league's points, 3-1-0.
   * 'win-pct' (SCVAL basketball, Art. VI §1: "A team's league record determines their finish"): the share of
   * league games won, so a 3-0 team is ahead of a 3-1 team; `points` is then { win: 1, tie: 0, loss: 0 }, a
   * team's `pts` is its league wins, and no reader prints a points column (src/domain/standings/order.ts).
   */
  orderBy: 'points' | 'win-pct';
  /**
   * 'table' = the league's document orders the table by points (SCVAL, BVAL, PCAL, MCAL); 'title' = it uses
   * points only to decide the champion and this site extends the same points to the table (EAL); 'site' = no
   * league document orders the table or awards points at all (the Sunset and the three San Diego leagues),
   * so this site orders it by its own 3-1-0 points and every reader says so — never "as {league} rules
   * require" (DESIGN §24.5).
   */
  orderScope: 'table' | 'title' | 'site';
  /**
   * The word in notes: 'division' (SCVAL, BVAL and the multi-division San Diego leagues) | 'league' (PCAL,
   * MCAL, EAL, Sunset).
   */
  gamesWord: 'division' | 'league';
  /**
   * What makes a game a league game. 'contest-type' = MaxPreps' league flag (contestType 0 on either row)
   * between two members (SCVAL, EAL); 'official-fixtures' = a fixture in the league's own schedule
   * (BVAL, PCAL, MCAL); 'membership' = any game between two members of one division dated inside its
   * leaguePlay (or named in leagueGameOverrides), whatever MaxPreps' flag says (the San Diego divisions: on
   * MaxPreps' schedules division-mates meet twice, a double round robin, except Metro Mesa's Bonita Vista and Helix, listed once, while MaxPreps
   * flags as few as 0 of Patrick Henry's 10; the LA independents, five schools in no league whose
   * games against each other are the group's table, DESIGN §24.10). Under all three, excludeContestTypes rows
   * never count; 'membership' needs official mode 'none' (asserted).
   */
  classification: 'contest-type' | 'official-fixtures' | 'membership';
  /**
   * contestTypes that never count (either row); applies to every classification. Always includes 2 (asserted): a
   * tournament game never counts toward a league record, in any league or sport (no 2026 game was counted that way).
   * SCVAL: [2] (no 2026 SCVAL game has a league row and a tournament row, so its tables are unchanged). BVAL, PCAL,
   * MCAL, Sunset, San Diego: [2, 4]. EAL: [2, 4, 5] (5 = MaxPreps' code for the 2025 EAL tournament).
   */
  excludeContestTypes: readonly number[];
  /** Games between two members on/after this local date are postseason (MCAL '2026-10-23', EAL '2026-10-30'). */
  postseasonFrom: string | null;
  /**
   * Contests a person has found to be league games though a rule above says otherwise: dated on or after
   * `postseasonFrom`, or, under 'membership', typed one of `excludeContestTypes` or dated outside the division's
   * `leaguePlay` (a game the schools moved). Each has a comment naming it on the league's schedule, so that a second row
   * of the same game, should MaxPreps add one, is not counted beside it.
   */
  leagueGameOverrides: readonly ContestId[];
  /**
   * 'membership' only: games between two members, inside leaguePlay, that are NOT league games, each with the
   * sentence the game page prints (`provenance.classificationNote`). The Sunset: its eight teams play a single
   * round robin, and seven pairs also met in an earlier non-league game
   * (src/catalog/leagues/config/field-hockey/sunset.ts).
   */
  nonLeagueGames?: Readonly<Record<ContestId, string>>;
  /**
   * 'official-fixtures' only: contests the matcher must never assign to a fixture, each with the reason. For a game
   * between two division-mates that MaxPreps flags non-league and that pass 3 would otherwise take for a league
   * fixture weeks away (the PCAL's soccer King City @ North Salinas preseason game of Dec 12, 2026, 41 days before
   * the Jan 22 fixture). Such a contest is a non-league game; the fixture it would have taken stays listed.
   */
  notFixtures?: Readonly<Record<ContestId, string>>;
  /**
   * How official fixtures are paired with games (src/ingest/official/match.ts): 'legacy' = SCVAL field hockey's, whose
   * result is golden-gated; 'two-phase' = every other league's (DATA-SOURCES §3.1).
   */
  matcher: 'legacy' | 'two-phase';
  tiebreaks: {
    /** Chain after 'points' for every points bucket without a byBucketStart entry. Last stage may be uncomputable. */
    default: readonly TiebreakStage[];
    /**
     * Chains keyed by the place where the ORIGINAL points bucket starts (PCAL: 1 = co-/tri-champions §23.3.1-2,
     * 2 = tie for 2nd §23.3.3). Sub-buckets created while resolving keep their original bucket's chain.
     */
    byBucketStart?: Readonly<Partial<Record<number, readonly TiebreakStage[]>>>;
  };
  multiTeam: 'partition-restart' | 'seed-one-restart';
  /**
   * 'zero' = the original SCVAL head-to-head (a team with no H2H game scores 0); 'skip' = every stage read from the games
   * among the tied teams (their record, goals or sets) is skipped when one of the teams has played none of the others.
   */
  h2hUnmet: 'zero' | 'skip';
  drawNumbers: Readonly<Record<TeamSlug, number>> | null;
  /**
   * How a tied league game ends. 'sudden-victory' (SCVAL Art. IV, BVAL §1a): a 7-minute golden-goal period may decide
   * it. 'none' (PCAL [U] §1.6.4 for double round robin, MCAL: no regular-season overtime; the Sunset: no league or
   * Southern Section rule is published; games between Sunset teams have ended level, and a Sunset league game has been
   * decided in overtime, so each is recorded as reported): ties stand. 'shootout' (EAL, NS Guidelines §VII.E.4; the San
   * Diego leagues, SDFHOA 2026 procedures, which do not cover invitational tournaments): overtime, then a shootout to a
   * winner, so a league game does not end level, and the section's SectionConfig.shootout says how (asserted both
   * ways). Rule 4c of DATA-SOURCES §5.2 (phantom tie) applies only when 'none'. 'until-decided' (basketball, NFHS
   * rules: extra periods are played until one team leads): no game ends level.
   */
  leagueOvertime: 'none' | 'sudden-victory' | 'shootout' | 'until-decided';
  /** Every string the engine prints. SCVAL's are the original BYLAW_CITATIONS, verbatim (golden-gated). */
  citations: {
    points: string;
    /** The points rule's short cite, inside the cross-check's place label ('Art. VI §2' for SCVAL, verbatim). */
    pointsShort: string;
    order: string;
    doubleRoundRobin: string;
    overtime: string;
    coChampions: string;
    stages: Readonly<Partial<Record<TiebreakStage, string>>>;
    /** MCAL only: the incomplete-schedule rule, footnoted, never applied automatically. */
    incomplete?: string;
  };
  /** Shown when ≥2 teams are level on points for 1st AFTER the league's regular phase. */
  coChampionsLabel: string;
  /** Appended after a straddling union label ('— Article VI §7 decides it with a coin flip'). '' = never needed. */
  unresolvedSuffix: string;
}

export interface LadderRung {
  divisions: '*' | readonly DivisionId[];
  /** Inclusive; 99 = "and below". */
  places: readonly [number, number];
  status: PlayoffStatus;
  /** Projection label (was PLAYOFF_STATUS_LABELS). */
  label: string;
  /** Lower-case union tail (was OUTCOME_PHRASES). */
  phrase: string;
  /** Table badge (was STATUS_BADGE). */
  badge: string;
  /** Legend sentence (was statusLabel()); '{date}' → shortDate(first pairing date of the league). */
  legend: string;
}

export interface PairingConfig {
  id: string;
  /** The league's published date (SCVAL's schedule: Fri Oct 30; BVAL's: Sat Oct 31), YYYY-MM-DD. */
  date: string;
  /**
   * The dates, inclusive, a contest for this pairing may actually be played on when schools move it off
   * `date` (SCVAL 2026: MaxPreps lists #1 Mitty v St. Ignatius and #3 Valley Christian v Palo Alto on Thu Oct 29
   * and #2 and #4 on Fri Oct 30). A De Anza–El Camino game dated inside the window is this pairing's kind
   * (src/domain/games/classify.ts rule 1) and seats the pairing (src/domain/standings/pairings.ts leaguePairings).
   * Omitted ⇒ `date` alone. The copy that names the pairings' day ("The SCVAL crossover and the 4th-place play-in are
   * …") reads the whole window (`pairingDatesLabel`); `date` stays the written schedule's day for the key-dates row.
   */
  window?: { readonly first: string; readonly last: string };
  time: string | null;
  seats: readonly [{ division: DivisionId; place: number }, { division: DivisionId; place: number }];
  seatLabels: readonly [string, string];
  host: 0 | 1 | null;
  isPlayIn: boolean;
  label: string;
  /** Postseason tag kind given to a contest that matches this pairing. */
  tag: 'scval-crossover' | 'bval-play-in';
}

export interface TournamentRoundConfig {
  id: TournamentGame['id'];
  round: TournamentGame['round'];
  date: string;
  time: string;
  optional: boolean;
  /** Written pairing rule, rendered verbatim. */
  pairing: string;
}

export type PostseasonConfig =
  | {
      kind: 'ccs-ladder';
      autoBerths: number;
      ladder: readonly LadderRung[];
      pairings: readonly PairingConfig[];
      /** The league's qualification rule sentence (rendered on /playoffs and /about). */
      citation: string;
    }
  | {
      kind: 'league-tournament';
      name: string;                       // 'MCAL tournament'
      qualifiers: number;                 // 6
      byes: readonly number[];            // [1, 2]
      /**
       * How the semifinals are paired: 'reseeded' (MCAL: once both quarterfinals are won, the lowest-ranked remaining
       * seed plays at 1 and the other at 2) or 'fixed' (the VAL: 1 hosts the winner of 4 v 5, 2 the winner of 3 v 6).
       */
      semifinals: 'reseeded' | 'fixed';
      ladder: readonly LadderRung[];
      rounds: readonly TournamentRoundConfig[];
      /**
       * The final's fixed site: the host school's slug and short label (the bracket's "at Tamalpais"), the venue's
       * name, and the league's admission sentence with its source, or null when the league publishes none. The
       * street address (the Directions link on the bracket and on a finalist's Next card) is the site school's own
       * record in src/catalog/schools/table, read through `slug`. MCAL: the play-off sheet and the General Rules
       * admission table.
       */
      finalSite: {
        slug: TeamSlug;
        label: string;
        venue: string;
        admission: string | null;
        admissionSource: string | null;
      } | null;
      /**
       * The last tournament place's rule (MCAL: a play-in unless one team swept the other); null where the league's
       * seeding rules settle every place (the VAL), so no play-in is ever drawn.
       */
      lastSpot: { place: number; rule: 'play-in-unless-h2h-sweep'; host: 'highest-draw-number' } | null;
      /**
       * `lastSpot` is null exactly when the league has no last-place rule; `qualifiersConflict` only where documents
       * disagree.
       */
      citations: { format: string; seeding: string; semifinal: string; lastSpot: string | null; qualifiersConflict: string | null; pennant: string };
      titleNote: string;
      /**
       * Printed on a one-goal tournament result its source does not mark as overtime (`mayHideShootout`), where a
       * shootout may hide in it: MCAL's (MaxPreps records a shootout's tally as goals), the VAL's own.
       */
      shootoutNote: string;
      /**
       * A sourced sentence for one tournament game's result, by contest GUID, printed where the game's
       * result is (the bracket row, the game page) in place of the generic shootout caveat: MaxPreps records
       * a shootout's tally as the score and marks it a regulation result, so a press report is the only
       * source that says a 3-1 was 0-0 after two overtimes (Tamalpais v Marin Catholic, Oct 28, 2026).
       */
      resultNotes: Readonly<Record<ContestId, string>>;
      sourceUrl: string;
    }
  | {
      kind: 'unbracketed-tournament';
      name: string;                       // 'Super Regional'
      /**
       * Places 1..qualifiers qualify by the written rule (not a projection of who will play). With
       * `qualifiersByDivision`, the whole field (the AAA's boys basketball: eight).
       */
      qualifiers: number;                 // 6
      /**
       * Where the divisions send different numbers, each division's (the AAA's boys basketball: Division 1's top six
       * and Division 2's top two, Bylaws Part XII §3(I)); every division of the league is keyed and the counts sum to
       * `qualifiers`. Omitted: every division sends `qualifiers` (the EAL's one division).
       */
      qualifiersByDivision?: Readonly<Partial<Record<DivisionId, number>>>;
      /**
       * A league whose rules publish the field and the format (the AAA's): the field in words, a sentence's subject
       * ('Division 1’s top six and Division 2’s top two'), and the format, a clause ('quarterfinals at the higher seeds
       * Wed Feb 17, …'). Copy states these in place of "the top N schools" and "its format and site are not published
       * yet". Omitted for the EAL, whose Section publishes neither.
       */
      published?: { field: string; format: string };
      /** The source link's words; omitted: '<Section> Field Hockey Guidelines (PDF)' (the EAL's, byte for byte). */
      sourceLabel?: string;
      ladder: readonly LadderRung[];
      /** The event's published dates, inclusive. */
      dates: { first: string; last: string };
      citations: { qualification: string; format: string; seeding: string; eligibility: string; noFurtherPath: string };
      /**
       * Where the games are listed, with the listing that says so (the NFHS Network's CIFNS page, read 2026-10-29:
       * Pleasant Valley High School, Chico, Sat Oct 31); null until a listing names a site. `basis` is printed with
       * the site, because the Section itself publishes none.
       */
      site: { label: string; day: string; basis: string; url: string } | null;
      /** Live streams the listing gives, in order; each label names the part and its start. */
      streams: readonly { label: string; href: string }[];
      /** The admission sentence, from the Guidelines (Game Management §VII: no admission fee), or null. */
      admission: string | null;
      /** One paragraph, rendered wherever a reader would look for a bracket. */
      note: string;
      /**
       * The event's bracket once its game schedule is known, or null (the kind's name is from the years the event
       * published none): every game in playing order, its round, start, field and two sides, the home side first
       * as the schedule lists it. A side is a team, or the winner or loser of an earlier game by id.
       * src/site/shared/brackets/outside-tournament-bracket-view.ts joins the games to it and draws it; no seed is
       * printed.
       */
      bracket: {
        source: { label: string; url: string; retrievedOn: string };
        games: readonly TournamentBracketGame[];
      } | null;
      sourceUrl: string;
    }
  | {
      /**
       * The section holds no playoffs and the league no tournament (the Sunset: CIF-SS Blue Book 2026-27
       * Bylaws 2011.1 and 3500.2). One rung [1, 99] with status 'no-postseason', so every standings row
       * still has a status and a label; readers suppress the ladder band and line by this kind, not by an
       * empty ladder, and a team's postseason line is `note` (never "no results").
       */
      kind: 'no-postseason';
      ladder: readonly LadderRung[];
      /** One paragraph, rendered on /playoffs#<id> and as each team's postseason line. */
      note: string;
      citations: { noPlayoffs: string };
      /** The source link's words ('CIF-SS Blue Book 2026-27'), so no reader templates a document name. */
      sourceLabel: string;
      sourceUrl: string;
    }
  | {
      /**
       * The section's own playoffs, which no league table qualifies a team for except at one point: the San
       * Diego Section (Green Book 2026-27 Bylaw 2000.1: Open 8, Division I 12, Division II 12, placed by the
       * Commissioner from the Section's power rankings; a designated league champion, not co-champions, is
       * guaranteed at least a play-in game). No bracket and no seed projection is drawn.
       */
      kind: 'section-playoffs';
      name: string;                       // 'San Diego Section playoffs'
      /** The playoffs' published dates, inclusive (Master Calendar: Nov 2–12, finals Nov 14). */
      dates: { first: string; last: string };
      /** The one sentence a home lead, a PostseasonCard or a team page prints for the playoffs (never 'top N'). */
      qualificationLine: string;
      /** The playoff divisions and their field sizes, in bracket order. */
      divisions: readonly { name: string; teams: number }[];
      /**
       * Each member's 2026 playoff division, 'I' or 'II' (the Section's 2026 Divisions sheet, dated
       * 2025-12-23). Open Division teams are drawn from Division I at the end of the regular season, so no
       * team is 'Open' here. Keys are exactly the league's slugs: src/catalog/teams/teams.ts cannot be imported here,
       * so assertLeagues checks the count and the values and tests/catalog/teams/teams.test.ts checks the keys.
       */
      playoffDivisionOf: Readonly<Record<TeamSlug, 'I' | 'II'>>;
      ladder: readonly LadderRung[];
      /** `seeding` is paraphrased: no reader may quote Bylaw 2000.1's play-in sentence (SEED_CLAIM). */
      citations: { qualification: string; seeding: string; format: string; roundDates: string };
      /**
       * The Section's round calendar (the officials' association's calendar; the Section's bulletin is unreadable),
       * one row per round and division, in date order: a label a fan reads ('Quarterfinals, Division II'), a league
       * clock time where one is published (the finals) and a site where one is (La Jolla High School). Rendered on
       * /playoffs as the Section's "Round dates" list; a 'final' id marks a final.
       */
      rounds: readonly { id: string; date: string; label: string; time: string | null; site: string | null }[];
      /** The calendar the rounds come from (sdfhoa.weebly.com), linked beside them. */
      calendarUrl: string;
      /** Where the Section posts its brackets (its field hockey page), linked as such. */
      bracketsPageUrl: string;
      /**
       * The Section's published brackets (a Google Sheet, '2026 CIFSDS Field Hockey Championships'), once it is
       * linked from bracketsPageUrl after the seeding meeting; null until the owner pastes it. The page then links
       * it as the official brackets; the site still draws none.
       */
      bracketSheetUrl: string | null;
      /** One paragraph, rendered wherever a reader would look for a bracket. */
      note: string;
      sourceLabel: string;
      sourceUrl: string;
      powerRankingsUrl: string;
    };

/** A league-tournament league's postseason config (MCAL's). */
export type TournamentConfig = Extract<PostseasonConfig, { kind: 'league-tournament' }>;

/** A section-playoffs league's postseason config (the San Diego leagues'). */
export type SectionPlayoffsConfig = Extract<PostseasonConfig, { kind: 'section-playoffs' }>;

/**
 * Ordered phase steps. 'data' = SCVAL's legacy formula; 'league-play' = max(last division leaguePlay.last, last league
 * game of the league).
 */
export interface PhaseStep { phase: SeasonPhase; through: string | 'data' | 'league-play' }

export interface LeagueConfig {
  id: LeagueId;
  sectionId: SectionId;
  name: string;
  shortName: string;
  /**
   * The words for the league where its short name would stand alone: as the thing a control goes to or
   * shows ('Jump to … ↓', 'Show … here') or as a sentence's subject ('… publishes no schedule'). Set only
   * where the short name would read as something else there; read through `standaloneName`. 'Jump to North ↓' reads as
   * a compass direction, so the North County Conference's is 'North County'; 'LA' alone names a place, so the LA
   * independents' is 'the LA independents'. Every other league's is its short name.
   */
  standaloneName?: string;
  /**
   * A group of independents, not a league (the LA independents, DESIGN §24.9, §24.10): schools in
   * no field hockey league, grouped by this site. It has a table (its members' games against each other,
   * classification 'membership') but is never counted as a league: LEAGUES_PROPER leaves it out, copy names it
   * apart ("nine leagues and five independents", never "ten leagues"), and its short name, an adjective, is
   * never a sentence's subject (standaloneName). Read through isIndependentLeague.
   */
  independents?: true;
  /**
   * Plain words for the league card: where its schools are ('Chico, Corning, Susanville, Davis and Fair Oaks'). Not
   * called `region`: in league config that word means RegionId (NorCal/SoCal).
   */
  cities: string;
  /**
   * Where the league's membership and division alignment come from, as the object of "comes from …" in the
   * /teams description, which groups these into one sentence: 'its official schedule' (SCVAL, BVAL, PCAL,
   * MCAL), 'MaxPreps’ table and league flag' (EAL), 'MaxPreps’ 2024-25 and 2025-26 Sunset tables' (Sunset),
   * 'the CIF-SDS 2026-27 League Alignment' (the San Diego leagues).
   */
  alignmentSource: string;
  officialUrl: string;
  links: readonly { label: string; href: string }[];
  sblive: { leagueSlugs: readonly string[]; backfill: boolean };
  /** League-scoped grid tokens → slug (never fed to the global resolver). */
  officialCodes: Readonly<Record<string, TeamSlug>>;
  /** League-scoped grid spellings that are ambiguous statewide → slug. */
  officialNames: Readonly<Record<string, TeamSlug>>;
  /** Grid names that are not varsity teams; their fixtures are dropped silently, logged once. */
  withdrawnNames: readonly string[];
  /**
   * Where the league's membership needs a sentence of its own, rendered under the league's heading wherever
   * its schools are listed: the EAL (Davis and Bella Vista are Sac-Joaquin schools) and the Sunset (a field
   * hockey grouping, not the all-sports Sunset League). null = nothing to say.
   */
  membershipNote: string | null;
  divisions: readonly DivisionConfig[];
  rules: LeagueRules;
  postseason: PostseasonConfig;
  phases: readonly PhaseStep[];
  /** Dated league events for KeyDates. CCS dates stay section-wide (CCS below). */
  keyDates: readonly { id: string; date: string; label: string }[];
  /**
   * A league page that posts approved schedule changes outside the bundled document (MCAL: Schedir.htm). Each run
   * fetches `url`, takes the text of the first `<td>` containing `cellMarker` (tags → spaces, `&nbsp;`/`&amp;`
   * decoded, whitespace collapsed, trimmed) and compares its sha256 with `sha256`. null = no such page.
   */
  officialChanges: { url: string; cellMarker: string; sha256: string } | null;
}

/**
 * The lists about a team, a league or a school. What is recorded of one game is the fixture ledger's
 * (src/domain/corrections/shape.ts).
 */
export interface DataQualityConfig {
  /** Drop every contest with this side. */
  ghostTeamIds: Readonly<Record<TeamId, string>>;
  /** si.com team ids that never resolve and never backfill (JV / withdrawn). */
  sbliveIgnoredTeamIds: Readonly<Record<string, string>>;
  /** Documented and asserted never requested. */
  ignoredMaxprepsLeagueIds: Readonly<Record<string, string>>;
  /**
   * Search "not covered" entries (exact-key matches only). `reason` is printed verbatim as a whole sentence
   * (src/site/shared/search/TeamFinder.tsx), so each is one: never 'inactive', 'withdrew', 'dropped' or
   * 'cancelled' for a school whose only fact is that it has no games.
   */
  notCovered: readonly { name: string; keys: readonly string[]; reason: string }[];
}

/**
 * The CCS section block. The snapshot's `playoffs.keyDates` / `playoffs.format` copies
 * (src/model/postseason.ts CcsPlayoffs) reuse these types, so config and snapshot cannot drift.
 */
export interface CcsConfig {
  autoQualifiers: CcsAutoQualifiers;
  ccsDivisions: readonly { name: CcsDivisionName; seeds: readonly [number, number] }[];
  keyDates: CcsKeyDates;
  /**
   * The last round the higher seed hosts; later rounds are at neutral sites CCS sets. From the CIF-CCS field
   * hockey calendar (playoffs.ccsCalendar): 'CCS Quarterfinals at Home Sites', 'CCS Semfinals at Neutral Sites'
   * [sic], 'CCS Finals at Neutral Site' (read 2026-10-29). In 2025 the semifinals were in fact played at the
   * higher seed's field, so copy quotes the calendar and shows each game's own site once MaxPreps lists it;
   * src/ingest/sources/ccs.ts confirmKeyDates reports a calendar whose site words disagree with this value.
   */
  highSeedHostsThrough: 'quarterfinals' | 'semifinals' | null;
  /** null until MaxPreps makes a tournament page for the season. */
  bracketUrl: string | null;
  /**
   * MaxPreps' tournament GUID and the GUIDs of its Division 1 and Division 2 bracket blocks; `otherBrackets`
   * names the rest where the championship has more (volleyball: the Open Division and Divisions 3-5), as the
   * tournament page lists them. null until MaxPreps makes the tournament.
   */
  tournament: {
    id: string;
    division1BracketId: string;
    division2BracketId: string;
    otherBrackets?: readonly { name: string; id: string }[];
  } | null;
  pollFrom: string;
  citations: { allocation: string; change: string };
  /** /playoffs' at-large paragraph: who decides the at-large berths and whom each league submits. */
  atLargeParagraph: string;
  /**
   * The divisions that play a round later where keyDates has `semifinalsLast` / `finalsLast` ('Divisions 2-5'), and
   * one sentence for /about saying which plays when, from the CCS calendar; null where every division plays a round
   * the same day.
   */
  laterDivisions: string | null;
  roundDaysNote: string | null;
  sources: { bylaws: string; index: string; ical: string };
}
