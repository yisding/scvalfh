/**
 * One game, whichever source listed it, and how its result was reached. The status is what makes a score printable: a
 * game with no final score carries null, never 0-0.
 */

import type { ContestId, DivisionId, LeagueId, OfficialSourceId, SourceId, TeamId, TeamSlug } from './ids';

export type GameStatus =
  /** contestState 2 */
  | 'scheduled'
  /**
   * contestState 3: in progress when the refresh read it (docs/DATA-SOURCES.md). A fact about that moment, kept for
   * the cross-checks and the missing-game list. Rendered exactly like 'scheduled' (DESIGN §39): the pages are static
   * and refreshed once or twice a day, so a LIVE label would be stale by the time anyone read it.
   */
  | 'live'
  /** contestState 4 */
  | 'final'
  /** MaxPreps' contestState 5 ScoreNotReported, or a game of any other source whose day has passed with no score. */
  | 'score-pending'
  /** inferred from a /reschedul/i location note — [U], no source says so outright */
  | 'postponed';

// contestState 1 (Deleted) rows are DROPPED, never stored as a canceled game, because such rows can carry real
// scrimmage scores (DATA-SOURCES §4).

export type Outcome = 'W' | 'L' | 'T';

/**
 * 'SO' = a level final that MaxPreps flags W/L between two teams of a SECTION whose `shootout` rule is set
 * (SectionConfig.shootout in src/catalog/leagues/config/sections.ts): the Northern Section's EAL (1 v 1s, NS Guidelines
 * §VII.E.4) and the San Diego Section (a 5-player shootout; the San Diego Field Hockey Officials Association 2026 Mercy
 * & Overtime Procedures credit the winner one goal, but MaxPreps often keeps the level score and marks it W and L).
 * Keyed on the section, not the league, because the San Diego rule covers every varsity game in the Section, across its
 * three conferences. `Game.shootout` may then be null (the tally is not stored). Also a level final MaxPreps flags W/L
 * in a game that must have a winner whatever its section: a postseason game (a CCS semifinal settled by a shootout:
 * Saint Francis 1, Archbishop Mitty 1, Nov 11, 2026), and any game of a sport that cannot end level
 * (src/domain/postseason/tied-final.ts, applied once the postseason tag is known). So 'SO' means "level on the
 * scoreboard, won by the marked side"; what broke the tie is the section's rule or the sport's tiebreak (soccer's
 * penalty kicks), and the view words it (src/site/shared/games/how-decided.ts tiebreakRuleOf). A regular-season CCS,
 * NCS or Southern Section game never produces it. `otPeriods` stays as recorded on an 'SO' game.
 */
export type Decider = 'REG' | 'OT' | '2OT' | 'SO' | 'FORFEIT';

export interface Record3 { w: number; l: number; t: number }

/**
 * How a final ended, as this site records it (src/domain/results/resolve-result.ts `resolveResult`, the one place it is
 * decided):
 *  - 'regulation' / 'overtime': decided, or left level, on goals in play;
 *  - 'shootout': level in play and settled by the sport's tiebreak (field hockey's shootout or 1 v 1s, soccer's
 *    penalty kicks): a tally is stored, an official sheet says so, a second source records the level score with
 *    the one goal a shootout winner is credited, or the section's rule and box scores establish it (the EAL);
 *  - 'forfeit';
 *  - 'unstated': level in play with one side credited the win, and no source says how the tie was broken.
 */
export type ResultEnding = 'regulation' | 'overtime' | 'shootout' | 'forfeit' | 'unstated';

/**
 * How firmly the recorded result stands:
 *  - 'confirmed': an official sheet, a cited correction, or a second source that corroborates it;
 *  - 'reported': one source says so and nothing this site reads contradicts it (nearly every game);
 *  - 'inferred': this site read it from a rule, from arithmetic on two sources' scores, or by taking the score
 *    most sources agree on over MaxPreps', and says which;
 *  - 'disputed': another source records a different outcome (another winner, or a winner where this is a tie),
 *    or MaxPreps' own flags contradict its score.
 */
export type ResultCertainty = 'confirmed' | 'reported' | 'inferred' | 'disputed';

/**
 * The recorded result of a final: stored on the game by the pipeline and re-derived on load, always equal to
 * `resolveResult(game)` (src/domain/snapshot/snapshot-invariants.ts). The score in play is `home.score` / `away.score`,
 * the overtime count `otPeriods` and the tiebreak tally `shootout`; this names the winner, the ending and how
 * sure the record is, in one place, so no view has to work them out from flags and section rules.
 */
export interface GameResult {
  /** The side that won; null for a tie. Always what `sideOutcome` gives. */
  winner: 'home' | 'away' | null;
  ending: ResultEnding;
  certainty: ResultCertainty;
  /** One sentence on what the record rests on; absent for a plain single-source result. */
  basis?: string;
}

/**
 * A game no feed lists, recorded from an official source (the fixture ledger’s listings, src/domain/corrections/): a
 * game an official league or section source has is on the schedule whether or not MaxPreps lists it. Poway's forfeit to
 * Valley Center on Oct 30 is on the San Diego Section's own score listing and on no MaxPreps schedule. `goals` null
 * lists the game without a score.
 */
export interface AddedGame {
  dateKey: string;
  /** Local start 'HH:MM', or null. */
  time: string | null;
  home: TeamSlug;
  away: TeamSlug;
  goals: Readonly<Record<TeamSlug, number>> | null;
  /** The team that forfeited, when the source records a forfeit (its nominal score counts in no goal total). */
  forfeitBy: TeamSlug | null;
  /**
   * Where the listing comes from, as a source id: 'cifss' for the Section's score listing; 'derived' for a report a
   * person passed on.
   */
  from: 'cifss' | 'derived';
  /** true for a game at a neutral site (a tournament day at one school): `home` is then only the listed side. */
  neutral?: true;
  /**
   * true for a game the two schools played outside their league schedule although they share a division (a third
   * meeting): it is not flagged as a league game, so it counts for no table, as a MaxPreps non-league game would.
   */
  nonLeague?: true;
  /**
   * The league fixture this game is (`division:date:away@home`), where the league scheduled it and no feed has its
   * result: the game carries that fixture's stamp, so it counts as the league's own and the fixture is not missing.
   */
  official?: string;
  /** The field the source names ('Pleasant Valley High School'). */
  venue?: string;
  /** The team the source says won a game it gives no score for: marked W and L on the sides, with no score. */
  winner?: TeamSlug;
  /** 'reported' for a single school-entered listing; absent for a press report or an official sheet ('confirmed'). */
  certainty?: 'reported';
  /** What the source says of a game it gives no score for (who won, where), printed as the game's note. */
  note?: string;
  /**
   * The day the source gave a game still to be played (YYYY-MM-DD): the game joins every file stamped on or after
   * it, so it is on the schedule before its day. Absent for a game reported after it was played, which joins the
   * files stamped on or after its own day (an earlier capture never saw it).
   */
  reportedOn?: string;
  /**
   * The JV game the source gives with it (Cupertino's JV plays Santa Teresa's at 5:30 before the 7:00 varsity
   * game): src/domain/levels/jv-added.ts lists it as a JV game until MaxPreps lists the pair's JV game.
   */
  jv?: { dateKey: string; time: string | null };
  otPeriods: number;
  /** The source and what it says, one sentence without a final period. */
  source: string;
  url: string | null;
}

/**
 * One team's box score of a game, as far as it bears on the result; a field is absent when the coach did not track it.
 */
export interface BoxSide {
  /** The goals (points) the team's players total. */
  goals?: number;
  /** The goals the team's goalkeepers conceded. */
  goalsAgainst?: number;
  /** The most overtime minutes any of its goalkeepers played. */
  overtimeMinutes?: number;
}

/**
 * A result recorded from a better source than the feed (the fixture ledger’s result, src/domain/corrections/), by
 * contest: the goals in play and the tiebreak tally per team slug, the overtime periods played, and the citation the
 * game page prints. MaxPreps stores a shootout after overtime as the score (Tamalpais 3-1 Marin Catholic was 0-0); a
 * press report or an official sheet is the only source that says so. It also scores a game MaxPreps lists with no score
 * (status 'score-pending'), which becomes a final.
 *
 * `goals` null with `winner` set records who won a game MaxPreps lists with no score, where the source gives no score:
 * the sides are marked W and L, the game stays score pending, and `provenance.reportedWinner` keeps the citation. The
 * bracket advances the winner and no record counts the game. Once any source scores the game the marks are its, and the
 * correction does nothing.
 */
export interface ResultCorrection {
  goals: Readonly<Record<TeamSlug, number>> | null;
  /** With `goals` null: the team the source says won. */
  winner?: TeamSlug;
  otPeriods: number;
  shootout: Readonly<Record<TeamSlug, number>> | null;
  /** The team that won the tiebreak after a level score, where the source says who won it and gives no tally. */
  shootoutWinner?: TeamSlug;
  /** The team that forfeited, where the source says so: it loses, and `goals` is the nominal score. */
  forfeitBy?: TeamSlug;
  /** The source and what it says, one sentence without a final period. */
  source: string;
  url: string | null;
  /**
   * 'reported' for a single source no better than the feed's own kind (a school's entry on cifsshome.org for a game
   * MaxPreps has not scored); absent for a source that settles the result (an official sheet, a press report, the
   * box on MaxPreps' own game page), which records as 'confirmed'.
   */
  certainty?: 'reported';
  /**
   * true for a score recorded only because MaxPreps has none: it does nothing once the game has a score. Absent for a
   * result that stands over the feed's.
   */
  fillsOnly?: true;
}

/** One side of a contest. `teamId` null ⇒ a school outside the registry, name only (DATA-SOURCES §4). */
export interface GameSide {
  teamId: TeamId | null;
  /** Our slug when this side is a registry member. */
  slug: TeamSlug | null;
  name: string;
  city?: string;
  /** null, never coerced to 0 (DATA-SOURCES §5.1). */
  score: number | null;
  /** MaxPreps `teams[].result`; null before the game. */
  result: Outcome | null;
}

/** A US street address, as the Directions link and the JSON-LD PostalAddress need it. */
export interface StreetAddress {
  street: string;
  city: string;
  /** A state code ('CA'), not a RegionId. */
  region: string;
  postalCode: string;
}

export interface GameVenue {
  /** `contest.location` — a NOTE field, not a venue field ("Senior Night", "Too be rescheduled"). */
  text: string | null;
  /** Only from a game page's ld+json Place. Fetched lazily, never in the sweep. */
  name?: string;
  address?: StreetAddress;
}

/**
 * Why a game is postseason. A postseason game never counts for a table. (SCVAL classifies by contest-type: a
 * crossover or play-in is never same-division, and a same-division game tagged 'ccs' is excluded —
 * src/domain/games/classify.ts.)
 */
export interface PostseasonTag {
  /**
   * 'mcal-tournament' is the tag of any league whose postseason.kind is 'league-tournament' (MCAL today); the
   * literal is kept for snapshot stability (src/domain/snapshot/schema/game.ts PostseasonTagSchema).
   * src/domain/games/classify.ts assigns. 'section-playoffs' is the San Diego Section's playoffs (DATA-SOURCES §3.1):
   * any game between two teams of a section whose leagues' postseason.kind is 'section-playoffs', dated on or after the
   * leagues' `postseasonFrom` (Nov 2) or carrying contestType 4, whether or not the two share a conference; one label
   * for the whole tournament, never 'league-postseason'. 'outside-tournament' is a postseason event no CIF section runs
   * (the Southern Section's Tournament of Champions, SectionConfig.outsideTournament): any game between two teams of
   * that section's no-postseason leagues dated inside the event's window, whatever MaxPreps' type says; the label is
   * the event's name.
   */
  kind: 'scval-crossover' | 'bval-play-in' | 'mcal-tournament' | 'league-postseason' | 'section-playoffs' | 'outside-tournament' | 'ccs' | 'other';
  /**
   * Set for every league-scoped kind. 'ccs', 'other', 'section-playoffs' and 'outside-tournament' may be
   * null: no shared registry league (a San Diego playoff game between two conferences has none; a Tournament
   * of Champions game between a Sunset team and an LA independent has none).
   */
  leagueId: LeagueId | null;
  /**
   * 'section-postseason-window' = dated on or after the section-playoffs leagues' `postseasonFrom` (the
   * section-wide counterpart of 'league-postseason-window'); 'outside-tournament-window' = dated inside a
   * section's outside tournament (src/domain/games/classify.ts rule 1b, ahead of MaxPreps' flag); a contestType-4 row
   * elsewhere stays 'contest-type-4'. 'maxpreps-bracket' = the row's `contest.tournamentId` is the CCS
   * championship's GUID (CCS.tournament.id; `Game.bracket`), the exact test MaxPreps' own feed gives for a
   * bracket game (src/domain/games/classify.ts rule 1c, added 2026-10-29 from the 2025 Los Gatos rows).
   */
  via: 'config-pairing' | 'contest-type-4' | 'league-postseason-window' | 'section-postseason-window' | 'outside-tournament-window' | 'ccs-window' | 'maxpreps-bracket';
}

/**
 * What MaxPreps' schedule-calculated feed says about the tournament bracket a game belongs to, copied from the
 * row's `contest.tournamentId` / `tournamentBracketId` and `calculatedFields.bracketName` / `bracketIsPublished` /
 * `bracketMatchupID` / `tournamentName` / `tournamentCanonicalUrl`. Set by src/ingest/sources/maxpreps/games.ts only
 * when the tournamentId is a real GUID: every 2026 crossover, Tournament of Champions and EAL row, and 2025's Super
 * Regional rows, carry the all-zero GUID with every bracket field null (read 2026-10-29), while the 2025 CCS rows of
 * Los Gatos carry the CCS championship's id, `bracketName 'Division 1'`, `bracketIsPublished true`. `bracketGameIndex`
 * is NOT copied: it was 0 on every 2025 row, so it says nothing (DATA-SOURCES §1.4).
 */
export interface GameBracket {
  /** MaxPreps' tournament GUID (`CCS.tournament.id` for the CCS championship). */
  tournamentId: string;
  /** MaxPreps' bracket GUID within the tournament (one per CCS division), when it is a real GUID. */
  bracketId: string | null;
  /** `tournamentName`: '2025 Central Coast Section Field Hockey Championship'. */
  tournament: string | null;
  /** `bracketName`: MaxPreps' name for the bracket ('Division 1' / 'Division 2' for the CCS). */
  name: string | null;
  /** `bracketIsPublished === true`. */
  published: boolean;
  /** `bracketMatchupID`: the matchup's GUID on the published bracket page. */
  matchupId: string | null;
  /** `tournamentCanonicalUrl`, when it is an http(s) URL. */
  url: string | null;
}

/** Set when a contest matched a fixture in a league's official schedule. */
export interface OfficialStamp {
  /** The official date, YYYY-MM-DD. Differs from dateKey when the game moved. */
  scheduledDate: string;
  /** The FIXTURE's division — the classifier's evidence. */
  division: DivisionId;
  source: OfficialSourceId;
  /** OfficialFixture.id */
  fixtureId: string;
  pass: 'same-date' | 'same-date-swapped' | 'rescheduled';
  /**
   * The fixture's JV game, where the league's schedule gives one (OfficialFixture.jv); src/domain/levels/jv-official.ts
   * reads it.
   */
  jv?: { dateKey: string; time: string | null };
}

/** How the San Diego Section's bracket sheet entered a published game (src/ingest/crosscheck/sds-sheet-results.ts). */
export interface SectionSheetProvenance {
  rule: 'absent-game' | 'score-pending';
  /** The sentence the game page prints after "Score via the CIF San Diego Section's bracket sheet:". */
  note: string;
}

/** How a si.com value entered a published game (DATA-SOURCES §5.2, rules 2-4). */
export interface BackfillProvenance {
  rule: 'absent-fixture' | 'score-pending' | 'contradictory-result' | 'off-schedule-date' | 'phantom-tie';
  sbliveGameId: string;
  /** What MaxPreps said, when it said anything (rules 3-4). */
  maxpreps: { home: number; away: number } | null;
  /** One sentence, safe to render verbatim. */
  note: string;
}

export interface Game {
  contestId: ContestId;
  /**
   * The game's URL segment, `/game/<slug>` (src/domain/games/game-slug.ts: `2026-10-06-santa-catalina-at-greenfield`).
   * Stored: the pipeline assigns it with the previous snapshot beside it (src/domain/games/game-urls.ts), and a file
   * written before slugs existed gets its slugs on load, so every game the site reads has one. Absent only on a game
   * not assembled yet.
   */
  slug?: string;
  /**
   * Every other segment this game was published at: a slug it had before its date, host or opponent's name changed,
   * its legacy id param (`/game/<contest id>` was the URL before slugs), and those of the games it superseded. Each
   * redirects to `slug` (next.config.ts, proxy.ts). Absent when there are none.
   */
  aliases?: string[];
  dateLocal: string;
  dateUtc: string;
  dateKey: string;
  isDateTba: boolean;
  isTimeTba: boolean;
  home: GameSide;
  away: GameSide;
  site: 'home' | 'away' | 'neutral';
  status: GameStatus;
  /** "What MaxPreps says": contestType === 0 on either row. Evidence for SCVAL only; never overwritten. */
  isLeague: boolean;
  /** Membership only: both sides are registry members of the SAME division. Necessary, not sufficient. */
  leagueDivision: DivisionId | null;
  /**
   * Raw MaxPreps contestType per row (0 league, 1 non-league, 2 neutral/tournament, 4 postseason); null when unknown or
   * si.com-only.
   */
  contestTypes: { home: number | null; away: number | null };
  /**
   * THE classification (src/domain/games/classify.ts classifyGame), for ANY status: the division whose table
   * this game belongs to. Standings count it once status === 'final'. Chips, filters and counts read it.
   */
  countsFor: DivisionId | null;
  /** Crossover, play-in, MCAL tournament, EAL Super Regional, San Diego Section playoff and CCS games. */
  postseason: PostseasonTag | null;
  otPeriods: number;
  isOt: boolean;
  isForfeit: boolean;
  forfeitBy: 'home' | 'away' | null;
  decider: Decider | null;
  /**
   * A tally, when one is stored (none today). An EAL 1 v 1 win, and a San Diego Section shootout win that
   * MaxPreps records as a level score marked W and L, have decider 'SO' and shootout null; MCAL tournament
   * shootouts are stored by MaxPreps as goals (see caveat copy).
   */
  shootout: { home: number; away: number } | null;
  /**
   * The recorded result of a final (GameResult); absent on a game that is not final, and in a file written before it
   * existed.
   */
  result?: GameResult;
  /**
   * MaxPreps' bracket fields for a tournament game (GameBracket); absent when the row's tournamentId is null or
   * the all-zero GUID. src/domain/games/classify.ts rule 1c reads it; src/domain/postseason/ccs-bracket-games.ts
   * ccsBracketGames puts a published CCS bracket game into `playoffs.games` before the quarterfinal date.
   */
  bracket?: GameBracket;
  venue: GameVenue;
  timeConfirmed?: boolean;
  /** WIDENED: any league's official schedule. */
  official?: OfficialStamp;
  urls: {
    maxpreps: string | null;
    sblive?: string;
    /** The school athletics page a JV score came from (src/domain/levels/jv-school-sites.ts). */
    school?: string;
    /**
     * The San Diego Section's bracket sheet, when the published score is the Section's
     * (`provenance.scores === 'cifsds-sheet'`).
     */
    cifsds?: string;
    nfhsStream: string | null;
    /**
     * The game's Hudl TV broadcast (its fan.hudl.com watch page: the live stream, then the replay), from
     * data/field-hockey/hudl-streams.json (src/store/season/hudl-streams.ts). Added where the site reads the snapshot,
     * never stored.
     */
    hudl?: string;
    goFan: string | null;
  };
  provenance: {
    /** 'sblive' when a si.com score is published (DATA-SOURCES §5.2). */
    scores: SourceId;
    schedule: SourceId;
    /** Plain disagreement (rule 5 of DATA-SOURCES §5.2) or the overridden MaxPreps value (rule 4). */
    scoreConflict?: { sblive: { home: number; away: number }; note: string };
    /** Set on every game whose published score came from si.com. */
    backfill?: BackfillProvenance;
    /**
     * cifsshome.org's score for the game where it differs from the published one (the cifss cross-check's
     * conflict row, copied onto the game by src/domain/results/result.ts so the result is resolved from the game
     * alone): evidence, never the published score.
     */
    cifssScore?: { home: number; away: number; url: string };
    /**
     * Where a stored `shootout` tally came from when no source states it as one: another source's score is the
     * level score with the tally added (si.com's 4-3 where MaxPreps has 1-1 marked W and L is a 3-2 shootout).
     */
    shootoutSource?: { source: 'sblive' | 'cifss'; score: { home: number; away: number } };
    /**
     * What each team's own box score on MaxPreps says of the game, where it bears on the result (src/domain/results/
     * box-evidence.ts): the goals its scorers total, the goals its goalkeepers conceded and their overtime minutes,
     * as its coach entered them. A separate entry from the score, so it can confirm it or contradict it.
     */
    boxScore?: { home?: BoxSide; away?: BoxSide };
    /** Set when the overtime shown is from a goalkeeper's overtime minutes in a box score and MaxPreps records none. */
    overtimeEvidence?: 'box-score';
    /**
     * Set when the published score is not MaxPreps' but the one the other sources agree on
     * (src/domain/results/adjudicate.ts adjudicateScore): MaxPreps' score and flags, kept so the choice can be made
     * again as evidence changes, and the sources that carried the published one.
     */
    adjudicated?: {
      maxpreps: { home: number; away: number; homeResult: Outcome | null; awayResult: Outcome | null };
      by: string[];
    };
    /**
     * Set when the fixture ledger’s result (src/domain/corrections/) replaced the feed's result: what MaxPreps had, and
     * the citation.
     */
    resultCorrection?: {
      /** What MaxPreps had; null when it listed the game with no score. */
      maxpreps: { home: number; away: number; otPeriods: number } | null;
      certainty?: 'reported';
      source: string;
      url: string | null;
    };
    /**
     * Set on every game whose published score is the San Diego Section's, from its bracket sheet
     * (src/ingest/crosscheck/sds-sheet-results.ts): 'absent-game' when MaxPreps has no contest for the game (a
     * `cifsds:` game), 'score-pending' when MaxPreps has the contest without a score; the note says which.
     */
    sectionSheet?: SectionSheetProvenance;
    /**
     * Set on a game listed with no score whose winner a source names (a ResultCorrection with `goals` null): the
     * citation. The sides carry W and L; the scores stay null.
     */
    reportedWinner?: { certainty?: 'reported'; source: string; url: string | null };
    fetchedAt: string;
    maxprepsModifiedOn?: string;
    /**
     * When the pipeline last saw this game's published content change (ISO UTC, a run's `fetchedAt`):
     * set by src/ingest/pipeline/steps/assemble-step.ts against the previous snapshot's copy of the game, every
     * field compared but the fetch stamps and MaxPreps' own `maxprepsModifiedOn` (src/domain/snapshot/content-dates.ts
     * stampContentChanges). Absent on a game unchanged since the stamp was introduced. Read by the
     * sitemap's `lastmod`, never shown.
     */
    contentChangedAt?: string;
    leagueFlagConflict?: string;
    hostConflict?: string;
    /**
     * Set when the fixture ledger’s host (src/domain/corrections/, src/domain/corrections/host-correction.ts) swapped
     * the sides because the game was played at the school MaxPreps lists as the visitor: MaxPreps' host's slug and the
     * override's citation, which the game page prints. With `neutral`, the ledger cites a neutral site instead: the
     * sides are MaxPreps' own and only `site` changed. With `maxprepsNeutral`, MaxPreps has the game at a neutral site
     * and `maxprepsHome` is the side it lists first, which may be the host itself. On a JV or freshman game it is
     * src/domain/levels/level-hosts.ts', where a school outside the registry is named by its slugged name.
     */
    hostCorrection?: { maxprepsHome: TeamSlug; neutral?: true; maxprepsNeutral?: true; source: string; url: string | null };
    /** The evidence of DATA-SOURCES §5.2, rule 4a: result flags contradict the score, or the two rows disagree. */
    resultConflict?: string;
    /** Why a same-division game does NOT count (e.g. "Not on the official BVAL schedule; not counted"). */
    classificationNote?: string;
    /**
     * Set when the fixture ledger’s date (src/domain/corrections/) moved this contest off MaxPreps' date, or off its
     * start time on the same day: MaxPreps' own `dateLocal` and the override's source sentence, so the game page can
     * say the date or the time was corrected, from what, and on whose word.
     */
    dateCorrection?: { maxprepsDateLocal: string; maxprepsTimeTba: boolean; source: string };
    /**
     * Set when MaxPreps records no overtime but the coach's game note says the game went to it
     * (src/ingest/sources/maxpreps/coach-note.ts overtimeFromNote): the note, so the game page can say where the OT
     * came from.
     */
    overtimeNote?: string;
    /**
     * Set on a JV game whose opponent was another team of the school MaxPreps names, not its JV
     * (src/domain/levels/jv-corrections.ts): the published side is the "Non JV Opponent" placeholder
     * (src/domain/games/cross-level.ts), and this keeps the school MaxPreps names and the citation, for the game page.
     */
    levelCorrection?: { maxprepsName: string; source: string };
  };
}

export interface OfficialFixture {
  /** `${division}:${dateKey}:${awaySlug ?? awayName}@${homeSlug ?? homeName}` — stable key. */
  id: string;
  league: LeagueId;
  division: DivisionId;
  /** The official date, YYYY-MM-DD. */
  dateKey: string;
  /** League-published varsity start 'HH:MM', when the source states one. */
  time: string | null;
  /** Grid spelling, verbatim (SCVAL uppercase; BVAL docx; PCAL code name; MCAL legend name). */
  awayName: string;
  homeName: string;
  awaySlug: TeamSlug | null;
  homeSlug: TeamSlug | null;
  source: OfficialSourceId;
  /**
   * The JV game the league's schedule gives for this fixture: its date (the varsity date, or another day
   * where the document moves the JV round) and its start 'HH:MM'. Absent where the document says nothing of
   * JV. src/domain/levels/jv-official.ts lists it as a JV game until MaxPreps has the game itself.
   */
  jv?: { dateKey: string; time: string | null };
}
