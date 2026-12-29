/**
 * What a refresh says about itself: each source's state, each league's health, and every place two sources disagree.
 */

import type { BackfillProvenance, GameStatus } from './game';
import type { ContestId, DivisionId, LeagueId, OfficialSourceId, SectionId, SourceId, TeamSlug } from './ids';

export type SourceKind =
  | 'bootstrap' | 'league-meta' | 'reported-standings' | 'team-schedule'
  | 'official-schedule' | 'official-revision-check' | 'standings-index'
  | 'sblive-scoreboard' | 'sblive-team-games'
  | 'ccs-calendar' | 'ccs-bracket' | 'tournament-bracket' | 'school-calendar' | 'cifss-scores' | 'sds-bracket-sheet'
  /** A league's own schedule page read as the primary source (TeamSideline): its games, scores and table. */
  | 'league-schedule';

export interface SourceStatus {
  id: SourceId;
  /**
   * Always set by the pipeline. Absent only on rows the SCVAL-only (v1) site wrote, which one test fixture still holds.
   */
  kind?: SourceKind;
  /** Which section/league/division/team the row is about. Absent = global. */
  scope?: { section?: SectionId; league?: LeagueId; division?: DivisionId; team?: TeamSlug };
  label: string;
  url: string;
  status: 'ok' | 'stale' | 'error' | 'skipped';
  httpStatus?: number;
  fetchedAt: string;
  /** When a stale row's data was last fresh (copied from the previous snapshot). */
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
    /** Official league games dated before today with no counted result (src/domain/standings/missing.ts). */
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

export interface CrossCheckRow {
  slug: TeamSlug;
  field: string;
  ours: string;
  theirs: string;
  url: string;
  /** The division's known reason this table differs (DivisionConfig.knownCause). */
  knownCause?: string;
}

/** Plain disagreement (DATA-SOURCES §5.2, rule 5): MaxPreps stays. */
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

/** A si.com-only score that was NOT published, and why. */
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

/** One si.com value published in place of a MaxPreps one, or where MaxPreps has none (DATA-SOURCES §5.2). */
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
  /** Every si.com value published (DATA-SOURCES §5.2, rules 2-4), with both values and the rule. */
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
  /**
   * The two sides' src/catalog/teams/team-keys.ts sideJoinKey, `a~b` sorted: how a later run tells whether MaxPreps has
   * the game yet.
   */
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
   * and aliases then (src/domain/games/game-urls.ts). If the contest comes back, every one of them is an alias of it
   * again (src/ingest/pipeline/steps/assemble-step.ts gameUrlsOf), so a link to the page it had still arrives.
   */
  slug?: string;
  aliases?: string[];
}
