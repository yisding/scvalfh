/**
 * The display helper behind StatusLabel, GameRow, GameLogRow and ScoreBoard: `describeGame()` is the one implementation
 * of DESIGN §5.2's table of eleven rows, and tests/site/shared/games/render-score.test.ts walks every row of it. What
 * kind of game it is (game-kind.ts) and how it was decided (how-decided.ts) are asked beside it.
 *
 * No component prints `game.home.score` or `game.away.score`: every printed score comes from `renderScore()` in
 * src/domain/games/score.ts (directly, or through `describeGame()`), and every glyph from `scoreGlyph()`. The raw reads
 * that remain are null-guarded comparisons and arithmetic that print no score: `resultConflictNoteFor`
 * (src/site/features/game/score-provenance.ts), the headline game's margin (src/site/features/schedule/day-summary.ts)
 * and the /leaders school boards' goal totals (src/site/features/leaders/school-boards.ts).
 *
 * Deviation from DESIGN §5.2: the data model has no `cancelled` status, because MaxPreps contestState 1 (Deleted) rows
 * are dropped rather than stored (docs/data-sources/scores.md, the `contestState` table). The cancelled branch is
 * reachable only if a source adds the status; it is kept so the §5.2 table stays implemented end to end.
 */

import { SPORT_TIEBREAK_TAG } from '../../../catalog/sports/deciders';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { timeOfDay } from '../../../core/dates';
import { EN_DASH, MINUS } from '../../../core/words';
import { isOfficialContestId } from '../../../domain/games/game-id';
import { type ScoreView, renderScore } from '../../../domain/games/score';
import { isOfficialJvContestId } from '../../../domain/levels/jv-official';
import type { Game, Outcome } from '../../../model/game';
import type { TeamSlug } from '../../../model/ids';
import { scoreGlyph, scoreSentence } from '../../words/score-sentence';
import { gameKind, leagueTagOf, postseasonTagOf } from './game-kind';
import { deciderTagFor, overtimeInDoubt, shootoutLabelFor, tiebreakRuleOf } from './how-decided';
import type { SourceMark } from './source-mark';

/** The chip a side or a row carries. `none` = no chip at all (a scheduled game). */
export type ChipKind = Outcome | 'pending' | 'cancelled' | 'postponed' | 'none';

/**
 * Whose side a row reads from: one of our team slugs, or a team outside the registry by its MaxPreps
 * id (`{ teamId }`), for the one list that needs it: Santa Catalina's JV section is York's games
 * (src/domain/levels/jv-teams.ts JV_OUTSIDE_TEAMS), and York has no slug.
 */
export type Perspective = TeamSlug | { teamId: string };

/** Whether the home side is `perspective`'s; null without a perspective. */
export function perspectiveIsHome(game: Game, perspective: Perspective | null | undefined): boolean | null {
  if (!perspective) return null;
  return typeof perspective === 'string' ? game.home.slug === perspective : game.home.teamId === perspective.teamId;
}

export type StatusTone = 'ink' | 'ink-2' | 'ink-3';

export interface SideView {
  name: string;
  /**
   * The registry's short name for one of the teams this site follows ("Mitty", "Sobrato"), and the source
   * name unchanged for everyone else. A dense row — a game list, a bracket — renders this, because
   * the row gives the name roughly 120px once the score and the status label have taken their
   * share and "Archbishop Mitty High School" truncates to "Archbish…". The full name stays on the
   * side view for a page that has room for it, and in `sentence`, which is what a screen reader
   * hears.
   */
  shortName: string;
  slug: TeamSlug | null;
  /** '7', a genuine '0', or an en dash. Never coerced (DESIGN §5.3). */
  glyph: string;
  /** false ⇒ the glyph is the en dash and carries an sr-only "score not reported". */
  hasScore: boolean;
  /** Winner-by-weight is the fourth redundant channel (DESIGN §6.5, R-19). */
  weight: 'winner' | 'loser' | 'level';
  chip: ChipKind;
}

export interface GameDisplay {
  kind: ScoreView['kind'] | 'cancelled';
  /** FINAL · SCORE NOT REPORTED · POSTPONED · CANCELLED · '5:30 PM' · TIME TBA */
  statusLabel: string;
  statusTone: StatusTone;
  /** The body sentence under a row that needs one, e.g. the unreported promise. */
  note: string | null;
  /**
   * Mono superscript tags after the score: 'OT', '2 OT', 'SO', 'F'. 'SO' (`SPORT_TIEBREAK_TAG`: 'PK' in the
   * soccer build) is a shootout win in a section whose shootouts are verified (SectionConfig.shootout.inference
   * 'verified': the EAL's 1 v 1s). A San Diego Section level final MaxPreps marks W and L carries no tag: no
   * source confirms a shootout decided it, so the row shows the level score and the W/L chips, and the sentence
   * says the win is credited. Nor does a level playoff final outside those sections (`tiebreakRuleOf`). Soccer's
   * overtime is never counted ('OT' whatever MaxPreps records); basketball's is, as far as it went ('3 OT').
   */
  deciderTag: string | null;
  /**
   * The words a screen reader hears for an 'SO' `deciderTag`, in the words of the section whose rule
   * decided the game (SectionConfig.shootout.words through `shootoutPhrases(…).decidedOn`): 'decided
   * on 1 v 1s' for an EAL game (the Northern Section's 1 v 1s, the string StatusLabel has always
   * read). Resolved here, on the server, because StatusLabel is client-safe and cannot read the
   * registry. null whenever `deciderTag` is not the tiebreak tag, so null for every San Diego Section
   * game (its inference is 'unverified').
   */
  shootoutLabel: string | null;
  /**
   * '(4–3 SO)', '(4–3 PK)' in the soccer build: a stored tally (only the San Diego Section's bracket sheet gives one).
   */
  shootoutText: string | null;
  /**
   * Non-league carries the word and a 2px rule (DESIGN §5.4): a game that counts for no division
   * table (`countsFor`) and is not a postseason game. A postseason game carries `postseasonTag`
   * instead.
   */
  isNonLeague: boolean;
  /** The league chip (`SCVAL`, `BVAL`, …) of a counted game: the league of `countsFor`. null otherwise. */
  leagueTag: string | null;
  /**
   * `SCVAL crossover` · `BVAL play-in` · `MCAL tournament` · `EAL Super Regional` · `San Diego Section
   * playoffs` · `CCS` when `postseason` is set.
   */
  postseasonTag: string | null;
  /**
   * 'si.com' when the site publishes si.com's score (`provenance.scores === 'sblive'`): the † marker. 'school site' for
   * a JV score from a school's own athletics site (src/domain/levels/jv-school-sites.ts), and 'CIF-SDS' for a San Diego
   * Section playoff score from the Section's bracket sheet (src/ingest/crosscheck/sds-sheet-results.ts), each marked †
   * with its own words (sourceMarkWords).
   */
  sourceMark: SourceMark | null;
  /** A forfeit is excluded from GF/GA/GD; the row prints a dagger. */
  isForfeit: boolean;
  /** true ⇒ render the two score cells. false ⇒ the time/label takes the column. */
  showScores: boolean;
  /** Only the TIME is struck through on a cancelled game; names never are. */
  strikeTime: boolean;
  home: SideView;
  away: SideView;
  /** 'vs' | 'at' from `perspective`'s point of view; null when there is no perspective. */
  versus: 'vs' | 'at' | null;
  /** The result from `perspective`'s side, for a form chip or a game-log row. */
  perspectiveOutcome: Outcome | null;
  /** One screen-reader sentence for the whole score (DESIGN §10.6). */
  sentence: string;
}

/** The feeds that list a game before they score it, so a score still to come is theirs to post. */
const PROMISES: Partial<Record<Game['provenance']['scores'], string>> = {
  'maxpreps-api': 'We will update when MaxPreps posts it.',
  teamsideline: 'We will update when the league posts it.',
};

/**
 * The note on a game whose day has passed with no score, true of the source its score would come from: only a feed that
 * lists the game is promised to score it. One only the league's schedule has (src/domain/results/fixture-games.ts,
 * src/domain/levels/jv-official.ts) is listed nowhere else, and of any other game no feed lists (the fixture ledger's,
 * a school page's, the San Diego Section sheet's) there is only that no score is published.
 */
function unreportedNote(game: Game): string {
  if (isOfficialJvContestId(game.contestId) || (isOfficialContestId(game.contestId) && game.official)) {
    return 'On the league’s schedule for this day; no source has listed the game or a score.';
  }
  return PROMISES[game.provenance.scores] ?? 'No source has published the score.';
}

/** 'Bishop’s won (the owner’s report, Nov 15, 2026); no source has published the score yet.' */
function reportedWinnerNote(game: Game, source: string): string {
  const side = game.home.result === 'W' ? game.home : game.away.result === 'W' ? game.away : null;
  return side ? `${side.name} won (${source}); no source has published the score yet.` : unreportedNote(game);
}

const SOURCE_MARKS: Partial<Record<Game['provenance']['scores'], SourceMark>> = {
  sblive: 'si.com',
  'school-site': 'school site',
  'cifsds-sheet': 'CIF-SDS',
};

function chipsFor(game: Game): Pick<GameDisplay, 'isNonLeague' | 'leagueTag' | 'postseasonTag' | 'sourceMark'> {
  return {
    isNonLeague: gameKind(game) === 'non-league',
    leagueTag: leagueTagOf(game),
    postseasonTag: postseasonTagOf(game),
    // A † names where a SCORE came from: a game the Section's sheet or a school's page lists but nobody has scored
    // yet has none.
    sourceMark:
      game.status === 'final' || (game.provenance.scores !== 'cifsds-sheet' && game.provenance.scores !== 'school-site')
        ? (SOURCE_MARKS[game.provenance.scores] ?? null)
        : null,
  };
}

function sideView(
  name: string,
  slug: TeamSlug | null,
  score: number | null,
  weight: SideView['weight'],
  chip: ChipKind,
): SideView {
  const team = slug ? getTeamBySlug(slug) : undefined;
  return {
    name,
    shortName: team?.shortName ?? name,
    slug,
    glyph: scoreGlyph(score),
    hasScore: score !== null,
    weight,
    chip,
  };
}

/**
 * Everything a game row needs in order to render, derived once. `perspective` is one of our
 * team slugs; it orients "vs / at" and the W/L/T without changing the away-on-top layout.
 */
export function describeGame(game: Game, perspective?: Perspective | null): GameDisplay {
  const view = renderScore(game);
  const isForfeit = game.isForfeit;
  const mineIsHome = perspectiveIsHome(game, perspective);
  const versus: GameDisplay['versus'] =
    mineIsHome === null ? null : game.site === 'neutral' ? 'vs' : mineIsHome ? 'vs' : 'at';

  const base = {
    note: null as string | null,
    deciderTag: null as string | null,
    shootoutLabel: null as string | null,
    shootoutText: null as string | null,
    ...chipsFor(game),
    isForfeit,
    strikeTime: false,
    versus,
    sentence: scoreSentence(game, {
      quietOvertime: overtimeInDoubt(game),
      shootoutWords: tiebreakRuleOf(game).words,
      shootoutInference: tiebreakRuleOf(game).inference,
    }),
  };

  switch (view.kind) {
    case 'final': {
      const deciderTag = deciderTagFor(game);
      const homeWon = view.outcome === 'W';
      const awayWon = view.outcome === 'L';
      const tie = view.outcome === 'T';
      const homeChip: ChipKind = tie ? 'T' : homeWon ? 'W' : 'L';
      const awayChip: ChipKind = tie ? 'T' : awayWon ? 'W' : 'L';
      const perspectiveOutcome: Outcome | null =
        mineIsHome === null
          ? null
          : tie
            ? 'T'
            : mineIsHome === homeWon
              ? 'W'
              : 'L';
      return {
        ...base,
        kind: 'final',
        statusLabel: 'FINAL',
        statusTone: 'ink-3',
        deciderTag,
        shootoutLabel: shootoutLabelFor(game, deciderTag),
        shootoutText: view.shootout
          ? // Winner's count first, as a shootout is always quoted ('(3–2 SO)'), whichever side is home.
            `(${Math.max(view.shootout.home, view.shootout.away)}${EN_DASH}${Math.min(view.shootout.home, view.shootout.away)} ${SPORT_TIEBREAK_TAG})`
          : null,
        showScores: true,
        home: sideView(
          game.home.name,
          game.home.slug,
          view.home,
          tie ? 'level' : homeWon ? 'winner' : 'loser',
          homeChip,
        ),
        away: sideView(
          game.away.name,
          game.away.slug,
          view.away,
          tie ? 'level' : awayWon ? 'winner' : 'loser',
          awayChip,
        ),
        perspectiveOutcome,
      };
    }
    case 'unreported':
      return {
        ...base,
        kind: 'unreported',
        statusLabel: 'SCORE NOT REPORTED',
        statusTone: 'ink-3',
        // A winner a source names with no score (the fixture ledger’s result, src/domain/corrections/, `goals` null): who
        // won, and from where.
        note: game.provenance.reportedWinner ? reportedWinnerNote(game, game.provenance.reportedWinner.source) : unreportedNote(game),
        showScores: true, // two en dashes, never two zeroes
        home: sideView(game.home.name, game.home.slug, null, 'level', 'pending'),
        away: sideView(game.away.name, game.away.slug, null, 'level', 'pending'),
        perspectiveOutcome: null,
      };
    case 'postponed':
      return {
        ...base,
        kind: 'postponed',
        statusLabel: 'POSTPONED',
        statusTone: 'ink-3',
        note: view.newDate ? null : 'A new date has not been posted.',
        showScores: false,
        strikeTime: true,
        home: sideView(game.home.name, game.home.slug, null, 'level', 'postponed'),
        away: sideView(game.away.name, game.away.slug, null, 'level', 'postponed'),
        perspectiveOutcome: null,
      };
    case 'scheduled':
      return {
        ...base,
        kind: 'scheduled',
        statusLabel: view.time ?? 'TIME TBA',
        statusTone: 'ink-2',
        showScores: false,
        home: sideView(game.home.name, game.home.slug, null, 'level', 'none'),
        away: sideView(game.away.name, game.away.slug, null, 'level', 'none'),
        perspectiveOutcome: null,
      };
  }
}

/**
 * The §5.2 "cancelled" row. The status does not exist in the snapshot today (contestState 1 rows
 * are dropped), so this is reached only through an explicit call — it keeps the table complete
 * and gives /about#conventions something true to document.
 */
export function describeCancelled(game: Game, note: string | null = null): GameDisplay {
  return {
    kind: 'cancelled',
    statusLabel: 'CANCELLED',
    statusTone: 'ink-3',
    note,
    deciderTag: null,
    shootoutLabel: null,
    shootoutText: null,
    ...chipsFor(game),
    sourceMark: null,
    isForfeit: false,
    showScores: false,
    strikeTime: true,
    home: sideView(game.home.name, game.home.slug, null, 'level', 'cancelled'),
    away: sideView(game.away.name, game.away.slug, null, 'level', 'cancelled'),
    versus: game.site === 'neutral' ? 'vs' : null,
    perspectiveOutcome: null,
    sentence: `${game.away.name} versus ${game.home.name}: cancelled.`,
  };
}

/**
 * true when a game's status label IS its own clock time ("4:00 PM", "TIME TBA") — every
 * scheduled game. A row, a card, a log line or the scoreboard that already prints the time then
 * has nothing left to say in the status slot but the NL tag; printing the label as well read
 * "3:30 PM … 3:30 PM". One definition, so GameRow, GameLogRow and ScoreBoard cannot
 * drift apart on what counts as "a time".
 */
export function statusLabelIsTime(game: Game, statusLabel: string): boolean {
  return (
    statusLabel === 'TIME TBA' || (!game.isTimeTba && statusLabel === timeOfDay(game.dateLocal))
  );
}

/**
 * The clock a row prints for a game: its time of day ("4:00 PM"), or the row's own word for a time
 * not yet set — `TBA` in the narrow lead and log columns, `Time TBA` on a card. One rule, so the
 * row, the card, the line, the log and the JV day list cannot drift apart on it.
 */
export function clockText(game: Game, tba: 'TBA' | 'Time TBA'): string {
  return game.isTimeTba ? tba : timeOfDay(game.dateLocal);
}

/** '+3' / '−7' / '0' for a per-game margin. */
export function signedMargin(margin: number): string {
  if (margin === 0) return '0';
  return margin > 0 ? `+${margin}` : `${MINUS}${Math.abs(margin)}`;
}
