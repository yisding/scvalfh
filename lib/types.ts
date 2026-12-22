/**
 * The normalized domain model: sections → leagues → divisions → teams, games, standings.
 * League facts (rules, chains, ladders, dates) are NOT here; they are config in lib/league-config/.
 * Everything is exported; nothing here is a class and nothing here has behaviour.
 */

// ---------- identity ----------

/** MaxPreps `schoolId` / `teamId` GUID. THE primary key across all sources. */
export type TeamId = string;

/**
 * MaxPreps `contestId` GUID, or `sblive:<digits>` for a game that only si.com has and that D2 rule 2
 * published (lib/crosscheck/backfill.ts), or `cifsds:<away>-at-<home>` for a San Diego Section playoff game
 * that only the Section's bracket sheet has (lib/postseason/sds-sheet-results.ts). URL params map ':' to '-'
 * (lib/game-id.ts).
 */
export type ContestId = string;

/**
 * The six CIF sections with a covered league: four in Northern California (CCS, the San Francisco Section 'sfs',
 * NCS, NS) and two in Southern California (the Southern Section's 'ss' and the San Diego Section's 'sds'); and 'none', the place of a
 * league in no CIF section (the Valley Athletic League's middle schools, lib/league-config/val-soccer/sections.ts). The snapshot
 * schema's `sectionId` enum is this list (lib/snapshot/snapshot-schema.ts proves the two agree at compile time).
 */
export type SectionId = 'ccs' | 'sfs' | 'ncs' | 'ns' | 'ss' | 'sds' | 'none';

/**
 * The site's two halves, the NorCal/SoCal toggle (DESIGN-socal §2.1.1). A property of a SECTION
 * (SectionConfig.region in lib/league-config/sections.ts), so a league's or a team's region is always derived from its
 * section and never stored in the snapshot. Not the clubs' CLUB_REGIONS (lib/players/clubs-schema.ts) and not a
 * venue's `address.region` (a state code): those are separate concepts that happen to share the word.
 */
export type RegionId = 'norcal' | 'socal';

/**
 * 'scval' | 'bval' | 'pcal' | 'mcal' | 'eal' | 'sunset' | 'city' | 'north-county' | 'metro' as DATA.
 * Validated against LEAGUES at load and at parse.
 */
export type LeagueId = string;

/**
 * One league table. Globally unique: 'de-anza' | 'el-camino' | 'mt-hamilton' | 'santa-teresa' | 'pcal' |
 * 'marin-county' | 'eal' | 'sunset' | 'city-western' | 'city-eastern' | 'avocado' | 'palomar' | 'valley' |
 * 'metro-mesa' | 'metro-south-bay'. A single-division league may reuse its league id ('pcal', 'eal',
 * 'sunset'). Usually one MaxPreps table, but not always: the San Diego Section's Valley division has no
 * MaxPreps table at all (DivisionConfig.maxprepsLeagueId null).
 */
export type DivisionId = string;

/** Our URL slug, validated against the registry. The 15 SCVAL slugs are frozen. */
export type TeamSlug = string;

/** The CCS PLAYOFF division (never a league division). Always "CCS Division 1/2" in copy. */
export type CcsDivisionName = 'Division 1' | 'Division 2';

/** The league documents an official schedule is read from; the snapshot and bundle schemas take z.enum of this list. */
export const OFFICIAL_SOURCE_IDS = ['scval-pdf', 'bval-docx', 'pcal-pdf', 'mcal-pdf'] as const;

export type OfficialSourceId = (typeof OFFICIAL_SOURCE_IDS)[number];

export type SourceId =
  | 'maxpreps-api' | 'maxpreps-html' | 'sblive' | OfficialSourceId
  | 'ccs-pdf' | 'ccs-ical' | 'vnn-ics' | 'cifss' | 'derived'
  /** A JV result transcribed from a school's own athletics site (lib/jv/jv-school-sites.ts); JV only. */
  | 'school-site'
  /** The CIF San Diego Section's bracket sheet: a playoff result MaxPreps lacks (lib/postseason/sds-sheet-results.ts). */
  | 'cifsds-sheet'
  /** A league's own TeamSideline schedule page, the primary source of a build MaxPreps does not carry (the VAL). */
  | 'teamsideline';

// ---------- season ----------

export interface SeasonWindow {
  /** min dateLocal over the games in scope. */
  firstGame: string | null;
  /**
   * Global window: max dateLocal where `isLeague` (the original single-league semantics, unchanged).
   * League window: max dateLocal where `countsFor` is one of the league's divisions (any status).
   */
  lastLeagueGame: string | null;
  /** max dateLocal over the games in scope. */
  lastGame: string | null;
}

export interface SeasonSection {
  id: SectionId;
  name: string;                       // 'Central Coast Section'
  /** null for a section MaxPreps does not know ('none'). */
  maxprepsSectionId: string | null;
  /** In this build's sport (lib/league-config/shape.ts SectionConfig). */
  holdsChampionship: boolean;
}

export interface SeasonDivision {
  id: DivisionId;
  /** Our UI label ('De Anza', 'Mt. Hamilton', 'PCAL', 'MCAL', 'EAL'). MaxPreps' own name is NOT stored. */
  label: string;
  /**
   * MaxPreps' league GUID for this division's table, copied from config. null where MaxPreps publishes no
   * table for the division (the San Diego Section's Valley: its six teams all sit in MaxPreps' zero-GUID
   * "no league", inventory 2026-10-06), so the pipeline requests nothing for it.
   */
  maxprepsLeagueId: string | null;
}

/**
 * Every LeagueConfig['postseason']['kind'] (lib/league-config/shape.ts), as the snapshot stores it. 'no-postseason' is
 * the Sunset (the CIF Southern Section holds no field hockey playoffs: Blue Book 2026-27 Bylaws 2011.1 and
 * 3500.2); 'section-playoffs' is the three San Diego Section leagues (the Section's own Open/I/II
 * playoffs, placed from its power rankings: Green Book 2026-27 Bylaw 2000.1).
 */
export type PostseasonKind =
  | 'ccs-ladder' | 'league-tournament' | 'unbracketed-tournament' | 'no-postseason' | 'section-playoffs';

export interface SeasonLeague {
  id: LeagueId;
  sectionId: SectionId;
  name: string;                       // 'Blossom Valley Athletic League'
  shortName: string;                  // 'BVAL'
  divisions: SeasonDivision[];
  /** NEW. Copied from config (LEAGUES[].postseason.kind) and validated against it (checkAgainstConfig #6). Lets scripts read the tournament leagues from the snapshot. */
  postseasonKind: PostseasonKind;
  /**
   * Over games with at least one registry side in this league AND `postseason === null` (crossover, play-in,
   * MCAL tournament and CCS games never extend it). Drives this league's phase.
   */
  window: SeasonWindow;
}

export interface Season {
  /** "26-27" */
  year: string;
  label: string;
  sportSeasonId: string;
  allSeasonId: string;
  genderSport: 'girls,fieldhockey' | 'girls,soccer' | 'boys,basketball' | 'girls,volleyball';
  /** The level the site is about: 'Varsity', or a middle school league's grade level ('7th/8th Grade'). */
  teamLevel: 'Varsity' | 'JV' | '7th/8th Grade';
  /** Config order: ccs, ncs, ns, ss, sds. */
  sections: SeasonSection[];
  /** Config order: scval, bval, pcal, mcal, eal, sunset, city, north-county, metro. */
  leagues: SeasonLeague[];
  /** Global window over every kept contest — the original single-league semantics, unchanged. */
  window: SeasonWindow;
}

// ---------- team ----------

export interface TeamColors {
  /** hex, no '#' */
  primary: string;
  secondary: string;
  /** Ink that clears AA on `primary`, computed at build (DESIGN §12.4). */
  onPrimary: '#0e1116' | '#ffffff';
  /** 'placeholder' when no upstream row exists. */
  source: 'maxpreps-standings' | 'placeholder';
}

export interface TeamExternalIds {
  maxprepsTeamId: TeamId;
  maxprepsTeamUrl: string | null;
  maxprepsScheduleUrl: string | null;
  /** numeric si.com TEAM id, e.g. "458850". Never guessed. */
  sbliveTeamId?: string;
  /** NEW. numeric si.com SCHOOL id from a logo URL `/uploads/production/school/{id}/`. Never guessed. */
  sbliveSchoolId?: string;
  sbliveGamesUrl?: string;
  vnnSiteId?: string;
  vnnIcsUrl?: string;
}

export interface Team {
  id: TeamId;
  slug: TeamSlug;
  /**
   * The school's one canonical full name, everywhere the site names it in full: the name people
   * use, without "High School" or "College Preparatory" ('St. Ignatius', 'Archbishop Mitty').
   * Source spellings ('ST. IGNATIUS', 'MItty', 'Presentation HS') are aliases, never shown.
   */
  name: string;
  /**
   * The one canonical short name (≤ 16 characters), for rows and tiles too narrow for `name`: the
   * name the school goes by ('Mitty', 'Sobrato', 'Convent', 'SF University'). It is `name` itself,
   * whole words of it, or one of the school's aliases (a spelling a source uses), never a made-up
   * abbreviation; enforced at load (lib/teams.ts). Display only: resolution never keys on it.
   */
  shortName: string;
  /** 2 letters, unique across the whole registry (102 teams). */
  abbr: string;
  /** MaxPreps `schoolNameAcronym`. Display only: NOT unique; indexed for resolution only when unique. */
  acronym: string;
  mascot: string;
  city: string;
  /** Globally unambiguous spellings only. League-grid codes live in LeagueConfig.officialCodes. */
  aliases: string[];
  /**
   * The section of the team's field hockey league (where its field hockey postseason is held), not
   * necessarily the school's CIF membership: Davis and Bella Vista are Sac-Joaquin Section schools in
   * the Northern Section's EAL.
   */
  section: SectionId;
  /** NEW — replaces `isScvalMember: true`. */
  league: LeagueId;
  division: DivisionId;
  /** 'none' = in the league's official alignment, absent from every data source. */
  dataCoverage: 'full' | 'partial' | 'none';
  colors: TeamColors;
  mascotUrl: string | null;
  external: TeamExternalIds;
}

// ---------- game ----------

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
  /** contestState 5 ScoreNotReported */
  | 'score-pending'
  /** inferred from a /reschedul/i location note — [U] (SPEC §4 notes) */
  | 'postponed';
// NOTE: contestState 1 (Deleted) rows are DROPPED, never stored as a canceled game,
// because such rows can carry real scrimmage scores (SPEC §5.5.2).

export type Outcome = 'W' | 'L' | 'T';

/**
 * 'SO' = a level final that MaxPreps flags W/L between two teams of a SECTION whose `shootout` rule is set
 * (SectionConfig.shootout in lib/league-config/sections.ts): the Northern Section's EAL (1 v 1s, NS Guidelines §VII.E.4)
 * and the San Diego Section (a 5-player shootout; the San Diego Field Hockey Officials Association 2026
 * Mercy & Overtime Procedures credit the winner one goal, but MaxPreps often keeps the level score and
 * marks it W and L). Keyed on the section, not the league, because the San Diego rule covers every varsity
 * game in the Section, across its three conferences. `Game.shootout` may then be null (the tally is not
 * stored). Also a level final MaxPreps flags W/L in a game that must have a winner whatever its section: a
 * postseason game (a CCS semifinal settled by a shootout: Saint Francis 1, Archbishop Mitty 1, Nov 11, 2026),
 * and any game of a sport that cannot end level (lib/postseason/level-final.ts, applied once the postseason tag
 * is known). So 'SO' means "level on the scoreboard, won by the marked side"; what broke the tie is the
 * section's rule or the sport's tiebreak (soccer's penalty kicks), and the view words it
 * (components/ui/describe-game.ts tiebreakRuleOf). A regular-season CCS, NCS or Southern Section game never
 * produces it. `otPeriods` stays as recorded on an 'SO' game.
 */
export type Decider = 'REG' | 'OT' | '2OT' | 'SO' | 'FORFEIT';

export interface Record3 { w: number; l: number; t: number }

/**
 * How a final ended, as this site records it (lib/results/result.ts `resolveResult`, the one place it is decided):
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
 * `resolveResult(game)` (lib/snapshot/snapshot-invariants.ts). The score in play is `home.score` / `away.score`,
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
 * A game no feed lists, recorded from an official source (the fixture ledger’s listings, lib/fixtures/; owner decision,
 * 2026-11-14: a game an official league or section source has is on the schedule whether or not MaxPreps lists
 * it). Poway's forfeit to Valley Center on Oct 30 is on the San Diego Section's own score listing and on no
 * MaxPreps schedule. `goals` null lists the game without a score.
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
  /** Where the listing comes from, as a source id: 'cifss' for the Section's score listing; 'derived' for an owner's report. */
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
   * game): lib/jv/jv-added.ts lists it as a JV game until MaxPreps lists the pair's JV game.
   */
  jv?: { dateKey: string; time: string | null };
  otPeriods: number;
  /** The source and what it says, one sentence without a final period. */
  source: string;
  url: string | null;
}

/** One team's box score of a game, as far as it bears on the result; a field is absent when the coach did not track it. */
export interface BoxSide {
  /** The goals (points) the team's players total. */
  goals?: number;
  /** The goals the team's goalkeepers conceded. */
  goalsAgainst?: number;
  /** The most overtime minutes any of its goalkeepers played. */
  overtimeMinutes?: number;
}

/**
 * A result recorded from a better source than the feed (the fixture ledger’s result, lib/fixtures/), by contest: the
 * goals in play and the tiebreak tally per team slug, the overtime periods played, and the citation the game
 * page prints. MaxPreps stores a shootout after overtime as the score (Tamalpais 3-1 Marin Catholic was 0-0);
 * a press report or an official sheet is the only source that says so. It also scores a game MaxPreps lists with
 * no score (status 'score-pending'), which becomes a final.
 *
 * `goals` null with `winner` set records who won a game MaxPreps lists with no score, where the source gives no
 * score (owner, 2026-11-15: Bishop's won the San Diego Open final, a report since withdrawn): the sides are marked W and L, the game stays
 * score pending, and `provenance.reportedWinner` keeps the citation. The bracket advances the winner and no record
 * counts the game. Once any source scores the game the marks are its, and the correction does nothing.
 */
export interface ResultCorrection {
  goals: Readonly<Record<TeamSlug, number>> | null;
  /** With `goals` null: the team the source says won. */
  winner?: TeamSlug;
  otPeriods: number;
  shootout: Readonly<Record<TeamSlug, number>> | null;
  /** The team that won the tiebreak after a level score, where the source says who won it and gives no tally. */
  shootoutWinner?: TeamSlug;
  /** The source and what it says, one sentence without a final period. */
  source: string;
  url: string | null;
  /**
   * 'reported' for a single source no better than the feed's own kind (a school's entry on cifsshome.org for a game
   * MaxPreps has not scored); absent for a source that settles the result (an official sheet, a press report, the
   * box on MaxPreps' own game page), which records as 'confirmed'.
   */
  certainty?: 'reported';
}

/** One side of a contest. `teamId` null ⇒ a non-SCVAL opponent, name only (SPEC §4 notes). */
export interface GameSide {
  teamId: TeamId | null;
  /** Our slug when this side is a registry member. */
  slug: TeamSlug | null;
  name: string;
  city?: string;
  /** null, never coerced to 0 (SPEC §5.5.3). */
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
 * crossover or play-in is never same-division, and a same-division game tagged 'ccs' is excluded — lib/classify.ts.)
 */
export interface PostseasonTag {
  /**
   * 'mcal-tournament' is the tag of any league whose postseason.kind is 'league-tournament' (MCAL today); the
   * literal is kept for snapshot stability (lib/snapshot/snapshot-schema.ts PostseasonTagSchema). lib/classify.ts assigns.
   * 'section-playoffs' is the San Diego Section's playoffs (DESIGN-socal §2.1.7): any game between two
   * teams of a section whose leagues' postseason.kind is 'section-playoffs', dated on or after the
   * leagues' `postseasonFrom` (Nov 2) or carrying contestType 4, whether or not the two share a conference;
   * one label for the whole tournament, never 'league-postseason'.
   * 'outside-tournament' is a postseason event no CIF section runs (the Southern Section's Tournament of
   * Champions, SectionConfig.outsideTournament): any game between two teams of that section's no-postseason
   * leagues dated inside the event's window, whatever MaxPreps' type says; the label is the event's name.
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
   * section's outside tournament (lib/classify.ts rule 1b, ahead of MaxPreps' flag); a contestType-4 row
   * elsewhere stays 'contest-type-4'. 'maxpreps-bracket' = the row's `contest.tournamentId` is the CCS
   * championship's GUID (CCS.tournament.id; `Game.bracket`), the exact test MaxPreps' own feed gives for a
   * bracket game (lib/classify.ts rule 1c, added 2026-10-29 from the 2025 Los Gatos rows).
   */
  via: 'config-pairing' | 'contest-type-4' | 'league-postseason-window' | 'section-postseason-window' | 'outside-tournament-window' | 'ccs-window' | 'maxpreps-bracket';
}

/**
 * What MaxPreps' schedule-calculated feed says about the tournament bracket a game belongs to, copied from the
 * row's `contest.tournamentId` / `tournamentBracketId` and `calculatedFields.bracketName` / `bracketIsPublished` /
 * `bracketMatchupID` / `tournamentName` / `tournamentCanonicalUrl`. Set by lib/pipeline/normalize.ts only when the
 * tournamentId is a real GUID: every 2026 crossover, Tournament of Champions and EAL row, and 2025's Super
 * Regional rows, carry the all-zero GUID with every bracket field null (read 2026-10-29), while the 2025 CCS
 * rows of Los Gatos carry the CCS championship's id, `bracketName 'Division 1'`, `bracketIsPublished true`.
 * `bracketGameIndex` is NOT copied: it was 0 on every 2025 row, so it says nothing (DATA-SOURCES §1.4).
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
  /** The fixture's JV game, where the league's schedule gives one (OfficialFixture.jv); lib/jv/jv-official.ts reads it. */
  jv?: { dateKey: string; time: string | null };
}

/** How the San Diego Section's bracket sheet entered a published game (lib/postseason/sds-sheet-results.ts). */
export interface SectionSheetProvenance {
  rule: 'absent-game' | 'score-pending';
  /** The sentence the game page prints after "Score via the CIF San Diego Section's bracket sheet:". */
  note: string;
}

/** How a si.com value entered a published game (owner decision D2, rules 2-4). */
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
   * The game's URL segment, `/game/<slug>` (lib/game-slug.ts: `2026-10-06-santa-catalina-at-greenfield`). Stored:
   * the pipeline assigns it with the previous snapshot beside it (lib/game-urls.ts), and a file written before slugs
   * existed gets its slugs on load, so every game the site reads has one. Absent only on a game not assembled yet.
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
  /** NEW. Raw MaxPreps contestType per row (0 league, 1 non-league, 2 neutral/tournament, 4 postseason); null when unknown or si.com-only. */
  contestTypes: { home: number | null; away: number | null };
  /**
   * NEW. THE classification (lib/classify.ts classifyGame), for ANY status: the division whose table
   * this game belongs to. Standings count it once status === 'final'. Chips, filters and counts read it.
   */
  countsFor: DivisionId | null;
  /** NEW. Crossover, play-in, MCAL tournament, EAL Super Regional, San Diego Section playoff and CCS games. */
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
  /** The recorded result of a final (GameResult); absent on a game that is not final, and in a file written before it existed. */
  result?: GameResult;
  /**
   * MaxPreps' bracket fields for a tournament game (GameBracket); absent when the row's tournamentId is null or
   * the all-zero GUID. lib/classify.ts rule 1c reads it; lib/postseason/ccs-bracket.ts ccsBracketGames puts a published
   * CCS bracket game into `playoffs.games` before the quarterfinal date.
   */
  bracket?: GameBracket;
  venue: GameVenue;
  timeConfirmed?: boolean;
  /** WIDENED: any league's official schedule. */
  official?: OfficialStamp;
  urls: {
    maxpreps: string | null;
    sblive?: string;
    /** The school athletics page a JV score came from (lib/jv/jv-school-sites.ts). */
    school?: string;
    /** The San Diego Section's bracket sheet, when the published score is the Section's (`provenance.scores === 'cifsds-sheet'`). */
    cifsds?: string;
    nfhsStream: string | null;
    /**
     * The game's Hudl TV broadcast (its fan.hudl.com watch page: the live stream, then the replay), from
     * data/field-hockey/hudl-streams.json (lib/streams/hudl-streams.ts). Added where the site reads the snapshot, never stored.
     */
    hudl?: string;
    goFan: string | null;
  };
  provenance: {
    /** 'sblive' when D2 published a si.com score. */
    scores: SourceId;
    schedule: SourceId;
    /** Plain disagreement (D2 rule 5) or the overridden MaxPreps value (rule 4). */
    scoreConflict?: { sblive: { home: number; away: number }; note: string };
    /** NEW. Set on every game whose published score came from si.com. */
    backfill?: BackfillProvenance;
    /**
     * cifsshome.org's score for the game where it differs from the published one (the cifss cross-check's
     * conflict row, copied onto the game by lib/results/result.ts so the result is resolved from the game
     * alone): evidence, never the published score.
     */
    cifssScore?: { home: number; away: number; url: string };
    /**
     * Where a stored `shootout` tally came from when no source states it as one: another source's score is the
     * level score with the tally added (si.com's 4-3 where MaxPreps has 1-1 marked W and L is a 3-2 shootout).
     */
    shootoutSource?: { source: 'sblive' | 'cifss'; score: { home: number; away: number } };
    /**
     * What each team's own box score on MaxPreps says of the game, where it bears on the result (lib/results/
     * box-evidence.ts): the goals its scorers total, the goals its goalkeepers conceded and their overtime minutes,
     * as its coach entered them. A separate entry from the score, so it can confirm it or contradict it.
     */
    boxScore?: { home?: BoxSide; away?: BoxSide };
    /** Set when the overtime shown is from a goalkeeper's overtime minutes in a box score and MaxPreps records none. */
    overtimeEvidence?: 'box-score';
    /**
     * Set when the published score is not MaxPreps' but the one the other sources agree on (lib/results/result.ts
     * adjudicateScore): MaxPreps' score and flags, kept so the choice can be made again as evidence changes, and
     * the sources that carried the published one.
     */
    adjudicated?: {
      maxpreps: { home: number; away: number; homeResult: Outcome | null; awayResult: Outcome | null };
      by: string[];
    };
    /** Set when the fixture ledger’s result (lib/fixtures/) replaced the feed's result: what MaxPreps had, and the citation. */
    resultCorrection?: {
      /** What MaxPreps had; null when it listed the game with no score. */
      maxpreps: { home: number; away: number; otPeriods: number } | null;
      certainty?: 'reported';
      source: string;
      url: string | null;
    };
    /**
     * Set on every game whose published score is the San Diego Section's, from its bracket sheet
     * (lib/postseason/sds-sheet-results.ts): 'absent-game' when MaxPreps has no contest for the game (a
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
     * set by lib/pipeline/steps/assemble.ts against the previous snapshot's copy of the game, every
     * field compared but the fetch stamps and MaxPreps' own `maxprepsModifiedOn` (lib/snapshot/content-dates.ts
     * stampContentChanges). Absent on a game unchanged since the stamp was introduced. Read by the
     * sitemap's `lastmod`, never shown.
     */
    contentChangedAt?: string;
    leagueFlagConflict?: string;
    hostConflict?: string;
    /**
     * Set when the fixture ledger’s host (lib/fixtures/, lib/results/host-correction.ts) swapped the sides because the game was
     * played at the school MaxPreps lists as the visitor: MaxPreps' host's slug and the override's citation, which the
     * game page prints. With `neutral`, the ledger cites a neutral site instead: the sides are MaxPreps' own and only
     * `site` changed.
     */
    hostCorrection?: { maxprepsHome: TeamSlug; neutral?: true; source: string; url: string | null };
    /** NEW. D2 rule 4a evidence: result flags contradict the score, or the two rows disagree. */
    resultConflict?: string;
    /** NEW. Why a same-division game does NOT count (e.g. "Not on the official BVAL schedule; not counted"). */
    classificationNote?: string;
    /**
     * NEW. Set when the fixture ledger’s date (lib/fixtures/) moved this contest off MaxPreps' date:
     * MaxPreps' own `dateLocal` and the override's source sentence, so the game page can say the date was
     * corrected, from what, and on whose word.
     */
    dateCorrection?: { maxprepsDateLocal: string; maxprepsTimeTba: boolean; source: string };
    /**
     * NEW. Set when MaxPreps records no overtime but the coach's game note says the game went to it
     * (lib/pipeline/normalize.ts overtimeFromNote): the note, so the game page can say where the OT came from.
     */
    overtimeNote?: string;
  };
}

// ---------- standings ----------

/** Each member is code in lib/standings/engine.ts. The ORDER of a chain is config (lib/league-config/). */
export type TiebreakStage =
  | 'points'                   // placed on points alone
  | 'head-to-head'             // SCVAL §3, BVAL §6b, PCAL §23.3 — SCVAL's original stage
  | 'division-wins'            // SCVAL §4, BVAL §6c
  | 'h2h-goals-against'        // SCVAL §5
  | 'h2h-goal-diff'            // SCVAL §6, BVAL §6d
  | 'division-goals-against'   // BVAL §6e — fewest goals allowed in ALL division games
  | 'record-vs-higher-placed'  // PCAL §23.3.3
  | 'record-vs-lower-placed'   // PCAL §23.3.1(b), §23.3.3(c)
  | 'h2h-win-pct'              // MCAL criterion 1
  | 'record-above-tie'         // MCAL criterion 2
  | 'draw-number'              // MCAL criterion 3 — lowest spring draw number wins; always resolves
  | 'record-vs-placed'         // SCVAL basketball Art. VI §1.1 — record vs. each other team from 1st place down
  | 'coaches-vote'             // SCVAL basketball Art. VI §1.1 — a blind coaches' vote, then a coin flip; uncomputable terminal
  | 'h2h-sets-won'             // BVAL volleyball §7.3.2 — sets won in the matches between the tied teams
  | 'h2h-set-ratio'            // SCVAL volleyball Art. V §5.1.1b, §5.2.1.2 — share of the sets between the tied teams won
  | 'set-points'               // SCVAL volleyball Art. V §5.1.1c — points in the sets between the tied teams; uncomputable terminal
  | 'second-meeting'           // BVAL volleyball §7.3.4 — the second-round match between the tied teams; uncomputable terminal
  | 'ccs-points'               // PCAL — uncomputable terminal; teams stay level
  | 'coin-flip'                // SCVAL §7, BVAL §6f — uncomputable terminal; teams stay level
  | 'no-rule'                  // PCAL ties whose points bucket starts at 3rd or lower — no tiebreak; teams stay level
  | 'play-in';                 // MCAL last tournament place — a play-in decides it unless one team swept 2-0; teams stay level

/** Union over every league's ladder. Labels are per league (config), never global. */
export type PlayoffStatus =
  | 'aq'           // automatic CCS berth by place
  | 'play-in'      // SCVAL 4th (Oct 30); BVAL Mt. Hamilton 4th and Santa Teresa 1st (Oct 31)
  | 'at-large'     // SCVAL 5th: submitted to CCS for at-large consideration
  | 'out'          // SCVAL 6th+: "No automatic berth" (the original SCVAL wording)
  | 'no-aq-route'  // BVAL/PCAL off the ladder: "No automatic berth" — never "eliminated"
  | 'bye'          // MCAL seeds 1-2
  | 'tournament'   // MCAL seeds 3-6; EAL places 1-6 (Super Regional); San Diego 1st (a designated league
                   //   champion is guaranteed at least a play-in, Green Book 2000.1)
  | 'below-line'   // MCAL 7th+
  | 'selection'    // San Diego 2nd+: no league route; the Section places teams from its power rankings
  | 'no-postseason'; // the Sunset, every place: the CIF Southern Section holds no field hockey playoffs

export interface ComputedRecord {
  gp: number;
  w: number;
  l: number;
  t: number;
  /** (w + t/2) / gp — CIF convention, asserted against MaxPreps (SPEC §5.6). 0 when gp === 0. */
  winPct: number;
  /** 3*w + 1*t — By-Laws Article VI §2. THE ordering key. */
  pts: number;
  gf: number;
  ga: number;
  gd: number;
  streak: { count: number; result: Outcome } | null;
  /** Oldest → newest, at most 5 (DESIGN §5.5). */
  last5: Outcome[];
  homeRecord: Record3;
  awayRecord: Record3;
  neutralRecord: Record3;
  /** 1-based. Teams sharing a place after §7 share the number. */
  place: number;
}

/** MaxPreps' own row, verbatim, for the published cross-check (DESIGN §9). */
export interface ReportedRecord {
  conferenceWins: number;
  conferenceLosses: number;
  conferenceTies: number;
  overallWins: number;
  overallLosses: number;
  overallTies: number;
  conferencePoints: number;
  conferencePointsAgainst: number;
  points: number;
  pointsAgainst: number;
  conferenceContestsPlayed: number;
  overallContestsPlayed: number;
  conferenceStandingPlacement: number | null;
  conferenceWinningPercentage: number;
  winningPercentage: number;
  streak: number;
  streakResult: Outcome | null;
  homeWins: number; homeLosses: number; homeTies: number;
  awayWins: number; awayLosses: number; awayTies: number;
  neutralWins: number; neutralLosses: number; neutralTies: number;
  modifiedOn: string;
}

export interface TiebreakInfo {
  /** The Article VI step that placed this team. */
  resolvedBy: TiebreakStage;
  /** One sentence, citing the by-law, safe to render verbatim. */
  note: string;
  /** Other teams that share this exact place (empty unless `shared`). */
  tiedWith: TeamId[];
  /** true ⇒ Article VI §7 coin flip; render as tied, footnote it (ADDENDUM §7). */
  shared: boolean;
}

/** SHAPE UNCHANGED — only field types widen. Derived per-row facts live in lib/data.ts StandingContext. */
export interface Standing {
  teamId: TeamId;
  slug: TeamSlug;
  division: DivisionId;
  computed: ComputedRecord;
  overall: ComputedRecord;
  reported: ReportedRecord | null;
  mismatch: boolean;
  mismatchDetail?: string;
  tiebreak: TiebreakInfo;
  playoffStatus: PlayoffStatus;
  hasReportedResults: boolean;
}

// ---------- CCS playoffs (the snapshot key stays `playoffs`) ----------

export interface CcsKeyDates {
  entriesDue: string;          // '2026-11-02T12:00:00'
  seedingMeeting: string;      // '2026-11-02T13:00:00'
  /**
   * The first playoff day where the bracket opens before the quarterfinals (basketball: Divisions 1-5 play a
   * first round Fri Feb 19 and a second Sat Feb 20, and the Open Division its first game Feb 19). Absent where
   * the quarterfinals open it; read through `ccsFirstDay` (lib/league-config/sections.ts).
   */
  firstRound?: string;
  /** The second round's day, where the bracket has one before the quarterfinals (basketball: Sat Feb 20). */
  secondRound?: string;
  quarterfinals: string;       // '2026-11-07'
  semifinals: string;          // '2026-11-11'
  finals: string;              // '2026-11-14'
  /**
   * The last day of a round some divisions play later (soccer: Division 1's semifinal Tue Feb 23 and final Fri
   * Feb 26, Divisions 2-5's Wed Feb 24 and Sat Feb 27). `semifinals` and `finals` stay each round's first day.
   * Absent where every division plays a round the same day (field hockey).
   */
  semifinalsLast?: string;
  finalsLast?: string;
  evaluationMeeting: string;   // '2026-11-19T16:00:00'
  /** NEW: CCS end of league season. `crossover` MOVED to LEAGUES.scval (pairings + phases). */
  endOfLeagueSeason: string;   // '2026-10-31'
}

/** Numbers only. Keys = every league whose postseason.kind is 'ccs-ladder', plus atLarge and total. */
export interface CcsAutoQualifiers {
  [leagueId: string]: number | null;
  /** null where only the CCS's own bylaws give the number (soccer). */
  atLarge: number | null;
  total: number | null;
}

/** One VEVENT from `cifccs.org/calendar/Field_Hockey?print=ical` (SPEC §1.4). */
export type CcsEventKind =
  | 'entries-due'
  | 'seeding'
  | 'first-round'
  | 'second-round'
  | 'quarterfinals'
  | 'semifinals'
  | 'finals'
  | 'evaluation'
  | 'other';

export interface CcsCalendarEvent {
  /** YYYY-MM-DD — these are all-day VEVENTs. */
  date: string;
  /** SUMMARY with the feed's "(Field Hockey) " prefix stripped. */
  summary: string;
  kind: CcsEventKind;
  uid: string | null;
  /** DESCRIPTION, which carries the clock time ("12:00 noon", "4:00 pm"). */
  detail: string | null;
}

/**
 * One side of a matchup on a MaxPreps tournament page (lib/sources/maxpreps-tournament.ts). `teamId` is MaxPreps'
 * school id, which is the registry's team id for a team of ours; null while the side is still to be decided.
 */
export interface TournamentBracketSide {
  teamId: string | null;
  /** MaxPreps' name for the school ('St. Ignatius College Preparatory'); null while undecided. */
  name: string | null;
  seed: number | null;
  /** What the page prints as the side's result (sets won, goals, points); null before a result. */
  score: number | null;
  /** The matchup whose winner fills this side; null in the bracket's opening round. */
  from: string | null;
}

export interface TournamentBracketMatchup {
  id: string;
  /** The page's own round name ('1st round', 'Quarter Finals', 'Regional Finals'). */
  round: string;
  /** The round's day as its header gives it, YYYY-MM-DD. */
  roundDate: string;
  /** The matchup its winner goes to; null for the last game. */
  next: string | null;
  /** MaxPreps' contest id once the page links the game; null for a bye and before it is listed. */
  contestId: ContestId | null;
  /** The game's own start, 'YYYY-MM-DDTHH:MM:SS' Pacific, where the page prints one (an unplayed game); else null. */
  dateLocal: string | null;
  /** A bye: one side, no game. */
  bye: boolean;
  /** The side the page marks as the winner (0 = first listed); null before a result and on a bye. */
  winner: 0 | 1 | null;
  /** Where the page says it is played ('Santiago Canyon College'), without its leading '@'; else null. */
  site: string | null;
  sides: [TournamentBracketSide, TournamentBracketSide];
}

/**
 * One published bracket of a MaxPreps tournament page, whole: every matchup in page order, joined into a tree by
 * `next` and each side's `from`. `event` says whose it is: 'ccs' = a division of the CCS championship
 * (CCS.bracketUrl), 'cif' = a division of the CIF State championships (found from the `bracket.url` of our games,
 * and the championship's division list those pages link).
 */
export interface TournamentBracket {
  event: 'ccs' | 'cif';
  /** '2026 CIF State Girls Volleyball Championships' (the page's heading); '' when the page names none. */
  tournament: string;
  bracketId: string;
  /** 'Open Division', 'Division 1', 'Division III'. */
  name: string;
  /** The page it was read from. */
  url: string;
  matchups: TournamentBracketMatchup[];
}

export interface CcsPlayoffs {
  keyDates: CcsKeyDates;
  ccsCalendar?: CcsCalendarEvent[];
  keyDatesConfirmed?: boolean;
  format: {
    elimination: 'single';
    /** RENAMED from `divisions`. */
    ccsDivisions: Array<{ name: CcsDivisionName; seeds: [number, number] }>;
    autoQualifiers: CcsAutoQualifiers;
    /** The last round the higher seed hosts (CCS config; 'semifinals' in files written before 2026-10-29). */
    highSeedHostsThrough: 'quarterfinals' | 'semifinals' | null;
  };
  /**
   * Some CCS division's bracket is published on the MaxPreps tournament page (lib/sources/ccs.ts
   * readTournamentPage: a division is published when its `<li id="bracket_<GUID>">` block carries no
   * `not-published` marker). Carried from the previous snapshot when the page was not read or not recognised.
   */
  bracketPublished: boolean;
  /**
   * The per-division answer behind `bracketPublished`, by CCS division name (added 2026-10-29; absent in files
   * written before and in a run that never read a recognised page with no previous value to carry).
   */
  divisionsPublished?: Record<CcsDivisionName, boolean>;
  /** null until MaxPreps makes a tournament page for the season (soccer, 2026-11-06). */
  bracketUrl: string | null;
  /**
   * The published brackets read whole from MaxPreps' tournament pages (lib/pipeline/steps/secondary.ts), for a
   * championship whose divisions this site does not name itself (CCS.ccsDivisions empty: volleyball's Open Division
   * and Divisions 1-5): the CCS divisions in page order, then every CIF State division but a SoCal-only one.
   * Carried from the previous snapshot, bracket by bracket, when a page was not read. Absent when none was ever read.
   */
  brackets?: TournamentBracket[];
  /**
   * The CCS bracket games: lib/postseason/ccs-bracket.ts ccsBracketGames over `games` — every game tagged 'ccs' that is
   * dated on or after the quarterfinals or that MaxPreps' feed marks published (`Game.bracket.published`), the
   * same objects as in `games`. Empty until the bracket is published (the committed file of 2026-10-29).
   */
  games: Game[];
}

// ---------- league postseason projections (derived in lib/data.ts, never stored) ----------

/** Who can take one seat. Empty = TBD; 2+ = a level place spans the seat (all are named). */
export type CrossoverSeat = Array<{ teamId: TeamId; slug: TeamSlug }>;

/** SCVAL crossover (×4) and BVAL play-in (×1): one generic, config-driven shape. */
export interface LeaguePairing {
  id: string;                          // 'scval-crossover-1' … 'scval-crossover-4', 'bval-play-in'
  leagueId: LeagueId;
  date: string;                        // YYYY-MM-DD
  time: string | null;                 // '11:00' (BVAL); null (SCVAL)
  seats: [CrossoverSeat, CrossoverSeat];
  seatLabels: [string, string];        // ['De Anza #4', 'El Camino #4'] | ['Santa Teresa #1', 'Mt. Hamilton #4']
  /** Index of the hosting seat; null = not stated (SCVAL crossover). BVAL: 0. */
  host: 0 | 1 | null;
  isPlayIn: boolean;
  label: string;
  /** The contest once MaxPreps has it (postseason tag + seat teams on the pairing date). */
  game: Game | null;
}

export interface LadderRow {
  teamId: TeamId;
  slug: TeamSlug;
  place: number;
  /** statuses[0] */
  status: PlayoffStatus;
  /** Every status still open, best first; >1 only when a level place straddles a rung boundary. */
  statuses: PlayoffStatus[];
  /** Written words from the league's ladder; 'No results reported' for a team without results. */
  label: string;
  shared: boolean;
}

/** Per CCS league. */
export interface PlayoffProjection {
  asOf: string;
  leagueId: LeagueId;
  /** { auto: autoQualifiers[league], total: 16 } */
  /** `total` is null where the CCS field size is unread (soccer). */
  berths: { auto: number; total: number | null };
  byDivision: Record<DivisionId, LadderRow[]>;
  /** SCVAL: 4 crossover pairings; BVAL: the play-in; PCAL: []. */
  pairings: LeaguePairing[];
}

export type TournamentSlot =
  | { kind: 'seed'; seed: number; seat: CrossoverSeat }
  | { kind: 'winner-of'; gameId: TournamentGame['id']; label: string }
  | { kind: 'rule'; text: string };    // e.g. 'Lowest-ranked remaining seed'

export interface TournamentGame {
  id: 'play-in' | 'qf-1' | 'qf-2' | 'sf-1' | 'sf-2' | 'final';
  round: 'play-in' | 'quarterfinal' | 'semifinal' | 'final';
  date: string;
  time: string;                        // '16:00'
  home: TournamentSlot;
  away: TournamentSlot;
  /** 'Tamalpais' for the final (fixed site); null = the home seat's field. */
  site: string | null;
  /** The matched MCAL postseason contest, once it exists. */
  game: Game | null;
  /** e.g. the shootout caveat on a one-goal tournament result. */
  note: string | null;
}

export interface LeagueTournamentProjection {
  leagueId: LeagueId;
  asOf: string;
  status: 'projected' | 'seeded' | 'in-progress' | 'complete';
  /** Seeds 1..6; a seat with >1 contender = an unresolved 6th-place play-in or an undefined tie. */
  seeds: Array<{ seed: number; seat: CrossoverSeat }>;
  playInNeeded: 'no' | 'yes' | 'possible';
  playIn: TournamentGame | null;
  games: TournamentGame[];             // qf-1, qf-2, sf-1, sf-2, final (play-in is separate)
  notes: string[];
  /** The final's winner once it has a result (status 'complete'); null before. */
  champion: { slug: TeamSlug; teamId: TeamId; seed: number } | null;
}

// ---------- fixtures ----------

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
   * JV. lib/jv/jv-official.ts lists it as a JV game until MaxPreps has the game itself.
   */
  jv?: { dateKey: string; time: string | null };
}

// ---------- pipeline health ----------

export type SourceKind =
  | 'bootstrap' | 'league-meta' | 'reported-standings' | 'team-schedule'
  | 'official-schedule' | 'official-revision-check' | 'standings-index'
  | 'sblive-scoreboard' | 'sblive-team-games'
  | 'ccs-calendar' | 'ccs-bracket' | 'tournament-bracket' | 'school-calendar' | 'cifss-scores' | 'sds-bracket-sheet'
  /** A league's own schedule page read as the primary source (TeamSideline): its games, scores and table. */
  | 'league-schedule';

export interface SourceStatus {
  id: SourceId;
  /** Always set by the pipeline. Absent only on rows the SCVAL-only (v1) site wrote, which one test fixture still holds. */
  kind?: SourceKind;
  /** NEW. Which section/league/division/team the row is about. Absent = global. */
  scope?: { section?: SectionId; league?: LeagueId; division?: DivisionId; team?: TeamSlug };
  label: string;
  url: string;
  status: 'ok' | 'stale' | 'error' | 'skipped';
  httpStatus?: number;
  fetchedAt: string;
  /** NEW. When a stale row's data was last fresh (copied from the previous snapshot). */
  carriedFrom?: string;
  upstreamModifiedOn?: string;
  error?: string;
  rowCount?: number;
}

export type LeagueRunState = 'fresh' | 'partial' | 'frozen' | 'degraded';

export interface DivisionHealth {
  divisionId: DivisionId;
  meta: 'ok' | 'error' | 'mismatch' | 'skipped';
  reportedTable: 'ok' | 'carried' | 'missing' | 'skipped';
  reportedRows: number | null;
  /**
   * The division's LeagueRules.classification ('membership' = Sunset, the San Diego divisions and the LA
   * independents: both sides members, whatever MaxPreps' league flag says), or 'fallback-contest-type' when an
   * official-fixtures division fell back to MaxPreps' flag this run.
   */
  classification: 'contest-type' | 'official-fixtures' | 'membership' | 'fallback-contest-type';
  official: {
    source: OfficialSourceId;
    total: number;
    matched: number;
    /** Official fixtures dated before today with no counted result. */
    missingPast: number;
    carried: boolean;
    /** The upstream document's sha256 differs from our bundled copy's. */
    revisedUpstream: boolean;
  } | null;
  countedFinals: number;
  previousCountedFinals: number | null;
  backfilled: number;
  /**
   * Only on a division whose official.mode is 'none' (EAL, Sunset, the San Diego divisions): league games
   * (MaxPreps-flagged, or for 'membership' every game between two members), dated before today, with no
   * counted result. Fixture-backed divisions carry this count in `official.missingPast`.
   */
  missingLeaguePast?: number;
}

export interface LeagueHealth {
  leagueId: LeagueId;
  state: LeagueRunState;
  /** fetchedAt of the last run in which this league was 'fresh' or 'partial'. */
  lastFreshAt: string | null;
  /** Plain sentences, safe to render verbatim (league banner, /about health card). */
  reasons: string[];
  divisions: DivisionHealth[];
  teamFeeds: { total: number; ok: number; carried: number; failed: number };
}

/** A contest the pipeline removed on purpose, published so nothing disappears silently. */
export interface DroppedContest {
  contestId: ContestId;
  reason: 'ghost-team' | 'excluded-by-config' | 'tba-opponent' | 'phantom-duplicate';
  note: string;
  dateKey: string | null;
  teams: string[];
}

// ---------- cross-checks ----------

export interface CrossCheckRow {
  slug: TeamSlug;
  field: string;
  ours: string;
  theirs: string;
  url: string;
  /** NEW. The division's known reason this table differs (DivisionConfig.knownCause). */
  knownCause?: string;
}

/** Plain disagreement (D2 rule 5): MaxPreps stays. */
export interface ScoreConflictRow {
  contestId: ContestId;
  dateKey: string;
  /** "Away at Home", using our display names. */
  label: string;
  /** What MaxPreps lists: the published score, unless the fixture ledger records the result from another source. */
  maxpreps: { home: number; away: number };
  sblive: { home: number; away: number };
  /** false ⇒ the two SBLive names could not be matched to our home/away slots. */
  aligned: boolean;
  maxprepsUrl: string | null;
  sbliveUrl: string | null;
  note: string;
}
/** A si.com-only score that D2 did NOT publish, and why. */
export interface SbliveOnlyRow {
  contestId: ContestId;
  dateKey: string;
  label: string;
  sblive: { home: number; away: number };
  aligned: boolean;
  sbliveUrl: string | null;
  maxprepsUrl: string | null;
  status: GameStatus;
  note: string;
}

/** NEW. One si.com value D2 published or used to override MaxPreps. */
export interface BackfillRow {
  contestId: ContestId;
  dateKey: string;
  /** "Away at Home", our display names. */
  label: string;
  rule: BackfillProvenance['rule'];
  sblive: { home: number; away: number };
  maxpreps: { home: number; away: number } | null;
  sbliveUrl: string;
  maxprepsUrl: string | null;
  note: string;
}

export interface SbliveCrossCheck {
  sbliveFetchedAt: string;
  compared: number;
  agreements: number;
  conflicts: ScoreConflictRow[];
  sbliveOnlyScored: SbliveOnlyRow[];
  /** NEW. Every si.com value D2 published (rules 2-4), with both values and the rule. */
  backfilled: BackfillRow[];
}

/** A game cifsshome.org and MaxPreps both score, with different numbers. MaxPreps' score stands. */
export interface CifssConflictRow {
  contestId: ContestId;
  dateKey: string;
  /** "Away at Home", our display names. */
  label: string;
  maxpreps: { home: number; away: number };
  /** Aligned to MaxPreps' home and away teams. */
  cifss: { home: number; away: number };
  /** The widget's date for the game (MaxPreps' `dateKey` can be up to three days away). */
  cifssDateKey: string;
  maxprepsUrl: string | null;
  /** The widget listing of that Section on that date. */
  cifssUrl: string;
  note: string;
}

/**
 * A cifsshome.org score MaxPreps does not have: either MaxPreps lists the game with no score
 * (`contestId` is its contest), or MaxPreps has no contest for the pair within three days of the date
 * (`contestId` is `cifss:<row id>`). Never published as a result.
 */
export interface CifssOnlyRow {
  contestId: string;
  dateKey: string;
  label: string;
  /** Aligned to MaxPreps' home and away when MaxPreps lists the game; the widget's own otherwise. */
  cifss: { home: number; away: number };
  /** The two sides' lib/teams.ts sideJoinKey, `a~b` sorted: how a later run tells whether MaxPreps has the game yet. */
  pairKey: string;
  /** The widget's date for the game. */
  cifssDateKey: string;
  maxprepsUrl: string | null;
  cifssUrl: string;
  note: string;
}

/**
 * The cifsshome.org score cross-check: every scored widget row with one of our teams, season to
 * date, joined to MaxPreps on (date, unordered pair), or the pair's nearest game within three days.
 */
export interface CifssCrossCheck {
  /** The run that read the widget (season start through that run's local date). */
  cifssFetchedAt: string;
  /** Games both sources score: `agreements + conflicts.length`. */
  compared: number;
  agreements: number;
  conflicts: CifssConflictRow[];
  /** Games MaxPreps lists with no score yet. */
  cifssOnlyScored: CifssOnlyRow[];
  /** Games MaxPreps has no contest for (nor a deleted or dropped one). */
  notOnMaxPreps: CifssOnlyRow[];
}

export type SeasonPhase =
  | 'preseason'
  | 'regular'
  | 'crossover'     // SCVAL only
  | 'play-in'       // BVAL only (Oct 31)
  | 'tournament'    // MCAL (Oct 23-30), EAL (Oct 29-31), San Diego Section playoffs (Nov 2-14)
  | 'playoffs'      // CCS bracket window (CCS leagues only)
  | 'complete';

// ---------- snapshot ----------

/** One contest leaving one date (Snapshot.contentRemovals). */
export interface ContentRemoval {
  contestId: ContestId;
  /** The date it left (YYYY-MM-DD, Pacific). */
  dateKey: string;
  /** Its registry sides, whose team and game pages showed it. */
  slugs: TeamSlug[];
  /** The run that saw it gone (that run's `fetchedAt`). */
  removedAt: string;
  /**
   * Where its page was, when the contest left the snapshot altogether (not when it only changed its date): its slug
   * and aliases then (lib/game-urls.ts). If the contest comes back, every one of them is an alias of it again
   * (lib/pipeline/steps/assemble.ts gameUrlsOf), so a link to the page it had still arrives.
   */
  slug?: string;
  aliases?: string[];
}

export interface Snapshot {
  /** The one version there is. A file without it (the SCVAL-only site's) is refused: its migration was removed 2026-12-06. */
  schemaVersion: 2;
  /** ISO UTC, when the run started. 'today' everywhere is derived from this. */
  fetchedAt: string;
  season: Season;
  /** EXACTLY the registry (102), in registry order, left-joined against the feeds. */
  teams: Team[];
  /** Deduped on contestId. */
  games: Game[];
  /** One row per registry team, in LEAGUES order then division order then place. */
  standings: Standing[];
  /** The CCS section block. */
  /** The CCS block; null in a build none of whose leagues is in the CCS (the VAL: lib/league-config/sections.ts CCS). */
  playoffs: CcsPlayoffs | null;
  /** One row per request; deterministic order (§7.12). */
  sources: SourceStatus[];
  /** NEW. One row per configured league, config order. */
  leagueHealth: LeagueHealth[];
  /** NEW. Contests removed on purpose this run. */
  dropped: DroppedContest[];
  crossCheck: CrossCheckRow[];
  sbliveCrossCheck?: SbliveCrossCheck;
  /** NEW. The cifsshome.org score cross-check (never changes a published score). */
  cifssCrossCheck?: CifssCrossCheck;
  /** Official fixtures, ALL leagues, that matched no published game. */
  officialFixtures?: OfficialFixture[];
  /**
   * NEW. Games an earlier build published that a MaxPreps contest has since superseded (D2 rule 10: an si.com
   * `sblive:` fill, a San Diego bracket-sheet `cifsds:` game, an added or league-schedule `official:` game), mapped
   * to that contest. Carried forward for the season. The pipeline reads it when it assigns URLs: the contest
   * takes over the superseded game's slug and aliases, its old id URL among them (lib/game-urls.ts), so every
   * URL it was published at still arrives. Empty object when none.
   */
  supersededGames: Record<ContestId, ContestId>;
  /**
   * Contests that left a date: deleted, superseded, or moved to another day (lib/snapshot/content-dates.ts
   * contentRemovalsOf). The pages that showed one still changed when it went, though no game left on
   * them did, so the sitemap's `lastmod` counts these too. Carried for the season; never shown.
   */
  contentRemovals?: ContentRemoval[];
  /** SCVAL-only (scval.com standings PDF poll). */
  officialStandingsPdfUrl?: string | null;
  counts: {
    teams: number;
    games: number;
    finals: number;
    pending: number;
    /** games with countsFor !== null, any status (was: isLeague). */
    leagueGames: number;
    mismatches: number;
    /** NEW */
    byLeague: Record<LeagueId, { teams: number; games: number; finals: number; leagueGames: number; backfilled: number }>;
  };
}

// ---------- render support (DESIGN §5.2) ----------

export type ScoreView =
  | {
      kind: 'final';
      home: number;
      away: number;
      /** Outcome relative to the HOME side. */
      outcome: Outcome;
      decider: Decider;
      shootout: { home: number; away: number } | null;
    }
  | { kind: 'scheduled'; time: string | null }
  | { kind: 'unreported' }
  | { kind: 'postponed'; newDate: string | null };
