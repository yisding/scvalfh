/**
 * The pure display helper behind StatusLabel, GameRow, GameCard, GameLogRow and ScoreBoard.
 *
 * DESIGN §5.2 is a table of eleven rows; this module is the single place that table is
 * implemented, and tests/site/shared/games/render-score.test.ts walks every row of it. Nothing in
 * components/ PRINTS `game.home.score` / `game.away.score`: every printed score comes from
 * `renderScore()` in src/domain/games/score.ts (directly, or through `describeGame()`), and every glyph from
 * `scoreGlyph()`. The raw reads that remain are null-guarded comparisons and arithmetic that
 * print no score: the level check in game-view's `resultConflictNoteFor` and its
 * `isOneGoalFinal`, day-summary's headline-game margin and the /leaders school boards' goal
 * totals (src/site/features/leaders/school-boards.ts).
 *
 * Deviation from DESIGN §5.2 worth knowing: the data model has no `cancelled` status, because
 * MaxPreps contestState 1 (Deleted) rows are dropped rather than stored (SPEC §5.5.2). The
 * cancelled branch below is therefore reachable only if a future source adds the status; it is
 * kept so the §5.2 table stays implemented end to end.
 */

import { EN_DASH, MINUS } from '../../../core/words';
import {
  SPORT_COUNTS_OVERTIMES,
  SPORT_HAS_NO_TIES,
  SPORT_OVERTIME_IS_SUDDEN_VICTORY,
  SPORT_TIEBREAK_TAG,
  SPORT_TIEBREAK_WORDS,
} from '../../../catalog/sports/deciders';
import { renderScore } from '../../../domain/games/score';
import { scoreGlyph, scoreSentence } from '../../words/score-sentence';
import { shootoutPhrases } from '../../../catalog/leagues/shootout-phrases';
import { timeOfDay } from '../../../core/dates';
import type { SectionConfig, ShootoutInference } from '../../../catalog/leagues/config/shape';
import {
  LEAGUES,
  findDivision,
  findLeague,
  getSection,
  leagueOfDivision,
} from '../../../catalog/leagues/leagues';
import { divisionHeading } from '../../../catalog/leagues/league-names';
import { isOfficialContestId } from '../../../domain/games/game-id';
import { pairingRoundOf } from '../../../store/season/postseason-round-label';
import { resolveResult } from '../../../domain/results/resolve-result';
import { shootoutRuleSectionOf, shootoutSectionOf } from '../../../domain/results/section-rule';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { Game, Outcome, PostseasonTag } from '../../../model/game';
import type { LeagueId, TeamSlug } from '../../../model/ids';
import type { ScoreView } from '../../../domain/games/score';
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
   * registry; the home My-team card carries it through its slim marks. null whenever `deciderTag` is not
   * the tiebreak tag, so null for every San Diego Section game (its inference is 'unverified').
   */
  shootoutLabel: string | null;
  /** '(4–3 SO)', '(4–3 PK)' in the soccer build: a stored tally (today only from the San Diego Section's bracket sheet). */
  shootoutText: string | null;
  /**
   * Non-league carries the word, a 2px rule and (in MarginStrip) an outline column. From
   * `countsFor` (SPEC §10.4): a game that counts for no division table and is not a postseason
   * game. A postseason game carries `postseasonTag` instead.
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
   * 'si.com' when D2 published si.com's score (`provenance.scores === 'sblive'`): the † marker. 'school site'
   * for a JV score from a school's own athletics site (src/domain/levels/jv-school-sites.ts), and 'CIF-SDS' for a San Diego
   * Section playoff score from the Section's bracket sheet (src/ingest/crosscheck/sds-sheet-results.ts), each marked †
   * with its own words (sourceMarkWords).
   */
  sourceMark: SourceMark | null;
  /** A forfeit is excluded from GF/GA/GD and from MarginStrip; the row prints a dagger. */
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

const UNREPORTED_NOTE = 'We will update when MaxPreps posts it.';
const OFFICIAL_ONLY_NOTE = 'On the league’s schedule for this day; no source has listed the game or a score.';

/** 'Bishop’s won (the owner’s report, Nov 15, 2026); no source has published the score yet.' */
function reportedWinnerNote(game: Game, source: string): string {
  const side = game.home.result === 'W' ? game.home : game.away.result === 'W' ? game.away : null;
  return side ? `${side.name} won (${source}); no source has published the score yet.` : UNREPORTED_NOTE;
}

/** The word after the league's short name in a postseason chip; `ccs` is the section's own chip. */
const POSTSEASON_WORD: Readonly<Record<PostseasonTag['kind'], string | null>> = {
  'scval-crossover': 'crossover',
  'bval-play-in': 'play-in',
  'mcal-tournament': 'tournament',
  // The fallback word; an unbracketed league's tag names its event instead (postseasonTagOf).
  'league-postseason': 'postseason',
  // Never prefixed by a league: the San Diego Section's playoffs are one tournament across its three
  // conferences, so the chip is the event's own name ('San Diego Section playoffs', postseasonTagOf).
  'section-playoffs': 'playoffs',
  // Never prefixed by a league either: the event has its own name (SectionConfig.outsideTournament.name,
  // 'Tournament of Champions'), found from the sides' section (postseasonTagOf).
  'outside-tournament': null,
  ccs: null,
  other: null,
};

/** The outside tournament of a registry side's section ('Tournament of Champions'), or null. */
function outsideTournamentName(game: Partial<Pick<Game, 'home' | 'away'>>): string | null {
  for (const side of [game.home, game.away]) {
    const team = side?.slug ? getTeamBySlug(side.slug) : undefined;
    const event = team ? getSection(team.section).outsideTournament : null;
    if (event) return event.name;
  }
  return null;
}

/**
 * ` · SCVAL` after a side from a league other than the list's own (`scopeLeague`); '' otherwise,
 * and '' for a side outside the registry or a list with no league of its own. The one rule behind
 * GameRow's and LatestScores' cross-league names.
 */
export function otherLeagueSuffix(slug: TeamSlug | null, scopeLeague: LeagueId | null | undefined): string {
  if (!scopeLeague || !slug) return '';
  const team = getTeamBySlug(slug);
  if (!team || team.league === scopeLeague) return '';
  const league = findLeague(team.league);
  return league ? ` · ${league.shortName}` : '';
}

/** The league chip of a counted game (`countsFor` → its league's short name). */
function leagueTagOf(game: Pick<Game, 'countsFor'>): string | null {
  if (game.countsFor === null) return null;
  const division = findDivision(game.countsFor);
  return division ? (findLeague(division.leagueId)?.shortName ?? null) : null;
}

/**
 * The section-playoffs league of a tag or, when the tag names no league (a San Diego playoff game between two
 * conferences: src/domain/games/classify.ts sets leagueId null), of a registry side; null when neither has one.
 */
function sectionPlayoffsName(
  tag: PostseasonTag,
  game: Partial<Pick<Game, 'home' | 'away'>>,
): string | null {
  const leagueIds = [
    tag.leagueId,
    ...[game.home, game.away].map((side) => (side?.slug ? (getTeamBySlug(side.slug)?.league ?? null) : null)),
  ];
  for (const id of leagueIds) {
    const league = id ? findLeague(id) : undefined;
    if (league?.postseason.kind === 'section-playoffs') return league.postseason.name;
  }
  return null;
}

/**
 * `SCVAL crossover` (`SCVAL play-in` for the game the pairings call the play-in), `BVAL play-in`, `MCAL tournament`, `EAL Super Regional`, `San Diego Section
 * playoffs`, `CCS`; null for no or an unnamed postseason. Pass the sides too (a whole Game does): a San
 * Diego playoff game between two conferences carries no league on its tag, and its sides name the event.
 */
export function postseasonTagOf(
  game: Pick<Game, 'postseason'> & Partial<Pick<Game, 'home' | 'away' | 'contestId' | 'bracket'>>,
): string | null {
  const tag = game.postseason;
  if (!tag) return null;
  if (tag.kind === 'ccs') return 'CCS';
  if (tag.kind === 'section-playoffs') return sectionPlayoffsName(tag, game);
  if (tag.kind === 'outside-tournament') return outsideTournamentName(game);
  // A bracket game of the state championships (src/domain/games/classify.ts rule 1d): MaxPreps' tournament name says so.
  if (tag.kind === 'other' && /\bCIF State\b/i.test(game.bracket?.tournament ?? '')) return 'CIF State';
  // A CCS league's crossover-day game is a crossover or the play-in; the pairings say which ('SCVAL play-in').
  if (game.contestId !== undefined) {
    const pairing = pairingRoundOf({ contestId: game.contestId, postseason: tag });
    if (pairing) return pairing.label;
  }
  const word = POSTSEASON_WORD[tag.kind];
  if (!word) return null;
  // Every league kind carries its league (src/domain/games/classify.ts postseasonTag); only 'ccs', 'other' and
  // 'section-playoffs' may not.
  if (tag.leagueId === null) return null;
  const league = findLeague(tag.leagueId);
  if (!league) return null;
  // An unbracketed league's postseason has a name of its own ('EAL Super Regional').
  if (tag.kind === 'league-postseason' && league.postseason.kind === 'unbracketed-tournament') {
    return `${league.shortName} ${league.postseason.name}`;
  }
  return `${league.shortName} ${word}`;
}

/** The three kinds of game the site tells apart (SPEC §10.4). */
export type GameKind = 'league' | 'postseason' | 'non-league';

/**
 * What kind of game this is (SPEC §10.4): `league` when it counts for a division table
 * (`countsFor`), else `postseason` when it carries a postseason tag, else `non-league`. The one
 * definition of the split; `isNonLeague` below and every count of league, postseason and
 * non-league games read it.
 */
export function gameKind(game: Pick<Game, 'countsFor' | 'postseason'>): GameKind {
  if (game.countsFor !== null) return 'league';
  return game.postseason !== null ? 'postseason' : 'non-league';
}

const GAME_KIND_LABEL: Readonly<Record<GameKind, 'League' | 'Postseason' | 'Non-league'>> = {
  league: 'League',
  postseason: 'Postseason',
  'non-league': 'Non-league',
};

/**
 * The one word for what kind of game this is, as the team page's Last and Next headers print it
 * (SPEC §10.4): `League` for a counted game, `Postseason` for a tagged one, `Non-league` otherwise.
 */
export function gameKindLabel(game: Pick<Game, 'countsFor' | 'postseason'>): 'League' | 'Postseason' | 'Non-league' {
  return GAME_KIND_LABEL[gameKind(game)];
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

/**
 * What shootout copy calls the teams a section's rule covers: the section's one covered league when it
 * has just one ('EAL': every EAL string has always said "the EAL’s rules", "two EAL teams"), else the
 * section ('San Diego Section': its rule covers the City, North County and Metro conferences alike, and
 * a game between two of them). src/ingest/crosscheck/backfill.ts words its D24 note by the same rule.
 */
export function shootoutGroupName(section: Pick<SectionConfig, 'id' | 'name'>): string {
  const leagues = LEAGUES.filter((l) => l.sectionId === section.id);
  return leagues.length === 1 ? leagues[0].shortName : section.name;
}

/**
 * A section shootout citation split into its source and its procedure: 'Northern Section Field Hockey
 * Guidelines §VII.E.4 (one 10-minute sudden-victory period, then 1 v 1s)' → source 'Northern Section
 * Field Hockey Guidelines §VII.E.4', procedure 'a 10-minute sudden-victory period, then 1 v 1s'. The
 * procedure follows "a level varsity game goes to", so a leading count word 'one' reads as 'a' (the
 * EAL's game-page sentence, pinned by tests, has always said "goes to a 10-minute …"). A citation
 * without a parenthesis is all source, with no procedure.
 */
export function shootoutCitationParts(citation: string): { source: string; procedure: string | null } {
  const m = /^(.*?) \((.*)\)$/.exec(citation);
  if (!m) return { source: citation, procedure: null };
  return { source: m[1], procedure: m[2].replace(/^one /, 'a ') };
}

/**
 * Why MaxPreps' overtime record cannot be right for a regular-season game between two teams of a section that
 * plays one sudden-victory overtime period and then a shootout (`shootoutRuleSectionOf`: the EAL's 1 v 1s; the
 * San Diego Section's shootout, outside a tournament), or null when nothing rules it out. MaxPreps may have
 * stored the shootout win as goals, so the view shows the score as MaxPreps has it with no overtime tag and no
 * "after overtime", and the game page says why (src/site/features/game/game-view.ts scoreNoteFor).
 *
 *  - `periods`: more than one overtime period recorded. Pleasant Valley 1, Chico 0 (Sep 2) has 3.
 *  - `margin`: one period recorded, but the game ended more than a goal apart, which a period that ends on the
 *    first goal cannot give (field hockey only: `SPORT_OVERTIME_IS_SUDDEN_VICTORY`). Corning 2, Bella Vista 0
 *    (Oct 5, EAL) has one overtime period recorded.
 *
 * Keyed on the section, as src/ingest/sources/maxpreps/games.ts keys 'SO', not on the table the game counts in: Mission Hills
 * 1, Del Norte 2 (Sep 14, 59b0f6a5, Valley v Palomar, countsFor null) has 2 overtime periods recorded and
 * read '(2 OT)', which the San Diego rule of one period then a shootout cannot give. A postseason-tagged
 * game is left alone: the SDFHOA playoff procedure is one full 10-minute period, then a 10-minute
 * sudden-victory period, so a San Diego playoff game can show '2 OT' and end two goals apart. So is a game
 * outside those sections: MaxPreps' count stands there, whatever the league's own overtime rule.
 */
export interface OvertimeDoubt {
  why: 'periods' | 'margin';
  section: SectionConfig;
}

export function overtimeDoubtOf(game: Game): OvertimeDoubt | null {
  if (game.otPeriods < 1 || (game.postseason !== null && game.postseason !== undefined)) return null;
  const apart =
    SPORT_OVERTIME_IS_SUDDEN_VICTORY && game.home.score !== null && game.away.score !== null
      ? Math.abs(game.home.score - game.away.score)
      : 0;
  const why = game.otPeriods > 1 ? 'periods' : apart > 1 ? 'margin' : null;
  if (why === null) return null;
  const section = shootoutRuleSectionOf(game);
  return section ? { why, section } : null;
}

/** true when MaxPreps' overtime record cannot be right for the game (`overtimeDoubtOf`). */
export function overtimeInDoubt(game: Game): boolean {
  return overtimeDoubtOf(game) !== null;
}

/**
 * The rule an 'SO' game's copy is worded by: what broke the tie, in words, and whether a source confirms it.
 *
 *  - Two teams of a section whose rule ends a level varsity game with a shootout (`shootoutSectionOf`): the
 *    section's words and its inference ('verified' for the EAL's 1 v 1s, 'unverified' for the San Diego Section).
 *  - Any other 'SO' game is a level final in a game that had to have a winner (a playoff game outside those
 *    sections: src/domain/postseason/tied-final.ts): the sport's own tiebreak (`SPORT_TIEBREAK_WORDS`: 'a shootout',
 *    soccer's 'penalty kicks'), 'unverified', because the feed marks the winner and says nothing of how.
 *
 * Whether the tiebreak is established is the recorded result's call (src/domain/results/resolve-result.ts `resolveResult`, ending
 * 'shootout'): a stored tally, the San Diego Section's own bracket sheet ("1-1 (2-1 SO)"), a second source that
 * records the level score with the one goal a shootout winner is credited (Escondido 0, El Capitan 0: si.com and
 * cifsshome.org both have 1-0), or a section whose box scores show it (the EAL). Anything else is 'unverified'.
 */
export function tiebreakRuleOf(game: Game): { words: string; inference: ShootoutInference; section: SectionConfig | null } {
  const section = shootoutSectionOf(game);
  return {
    words: section?.shootout?.words ?? SPORT_TIEBREAK_WORDS,
    // The recorded result is the one judge of whether the tiebreak is established (src/domain/results/result.ts).
    inference: resolveResult(game)?.ending === 'shootout' ? 'verified' : 'unverified',
    section,
  };
}

/** The accessible words of a tiebreak decider tag (GameDisplay.shootoutLabel): 'decided on 1 v 1s'. */
function shootoutLabelFor(game: Game, deciderTag: string | null): string | null {
  if (deciderTag !== SPORT_TIEBREAK_TAG) return null;
  return shootoutPhrases(tiebreakRuleOf(game).words).decidedOn;
}

function deciderTagFor(game: Game): string | null {
  if (game.isForfeit || game.decider === 'FORFEIT') return 'F';
  // A shootout win with no stored tally (an EAL 1 v 1 win); a game with a tally prints it as
  // `shootoutText` instead. A San Diego level W/L final, or a level playoff final elsewhere, gets no tag: the
  // tiebreak is not verified.
  if (game.decider === 'SO') {
    // With a stored tally too: the tag says how the game ended, and `shootoutText` adds the tally where there is room.
    return tiebreakRuleOf(game).inference === 'unverified' ? null : SPORT_TIEBREAK_TAG;
  }
  if (overtimeInDoubt(game)) return null;
  // Soccer's overtime is one stage of two halves, whatever count MaxPreps holds for it.
  if (!SPORT_COUNTS_OVERTIMES) return game.decider === 'OT' || game.decider === '2OT' ? 'OT' : null;
  // Basketball plays overtime periods until one team leads, so a third or fourth is named ('3 OT'); the
  // stored decider stops at '2OT', which is as far as a sudden-victory sport goes.
  if (game.decider === '2OT') return SPORT_HAS_NO_TIES && game.otPeriods > 2 ? `${game.otPeriods} OT` : '2 OT';
  if (game.decider === 'OT') return 'OT';
  return null;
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
        // A game only the league's schedule has (src/domain/results/fixture-games.ts): no source has listed it at all.
        // or one recorded from another official source with no score (the fixture ledger’s listings, src/domain/corrections/), whose own note says what is known.
        // A winner a source names with no score (the fixture ledger’s result, src/domain/corrections/, `goals` null): who won, and from where.
        note: game.provenance.reportedWinner
          ? reportedWinnerNote(game, game.provenance.reportedWinner.source)
          : !isOfficialContestId(game.contestId) ? UNREPORTED_NOTE : game.official ? OFFICIAL_ONLY_NOTE : 'No source has published the score.',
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
 * "3:30 PM … 3:30 PM". One definition, so GameRow, GameCard, GameLogRow and ScoreBoard cannot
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

/**
 * What the game was, as the noun of the result sentence: `De Anza Division league game`, `MCAL
 * league game`, `CCS playoff game`, `MCAL tournament game`, `non-league game`. `postseasonLabel` is
 * the postseason's own name (`postseasonTagOf` by default; the game page passes its round label,
 * `MCAL semifinal`). A postseason game is named as one even when it also counts for a table.
 */
export function gameContextNoun(game: Game, postseasonLabel: string | null = postseasonTagOf(game)): string {
  if (game.postseason) {
    const label = postseasonLabel ?? 'postseason';
    return label === 'CCS' ? 'CCS playoff game' : `${label} game`;
  }
  if (game.countsFor !== null) {
    const heading = divisionHeading(game.countsFor);
    const league = leagueOfDivision(game.countsFor);
    if (heading === null) return `${league.shortName} league game`;
    // The San Diego conferences' divisions are named as they are ('City Western'), never '… Division'.
    return league.postseason.kind === 'section-playoffs' ? `${heading} league game` : `${heading} Division league game`;
  }
  return 'non-league game';
}

/**
 * The site's own one-sentence account of a final, winner first, written from the score, the venue
 * and the site's own classification (never MaxPreps' recap, which the site no longer stores):
 *
 *   'Point Loma won their home non-league game against Helix 7–1.'
 *   'Chico won their away MCAL league game against Davis 2–1 in overtime.'
 *   'Bonita tied their home non-league game against Marina 1–1.'   (a tie leads with the home team)
 *   'Del Norte won their home North County Valley league game against Valley Center by forfeit.'
 *
 * A neutral-site game is 'their neutral-site …'. A shootout win with no stored tally says it in the
 * section's words (`shootoutPhrases`); where the tiebreak is unverified (the San Diego Section; a level playoff
 * final outside a shootout section: `tiebreakRuleOf`) it says only that MaxPreps credits the win. Overtime is left out when MaxPreps' count cannot be right for the league
 * (`overtimeInDoubt`), as the score sentence does. null for anything but a final with both scores.
 */
export function resultSentence(game: Game, noun: string = gameContextNoun(game)): string | null {
  const view = renderScore(game);
  if (view.kind !== 'final') return null;
  const neutral = game.site === 'neutral';
  if (view.outcome === 'T') {
    return `${game.home.name} tied their ${neutral ? 'neutral-site' : 'home'} ${noun} against ${game.away.name} ${view.home}${EN_DASH}${view.away}.`;
  }
  const homeWon = view.outcome === 'W';
  const [winner, loser] = homeWon ? [game.home, game.away] : [game.away, game.home];
  const where = neutral ? 'neutral-site' : homeWon ? 'home' : 'away';
  const against = `their ${where} ${noun} against ${loser.name}`;
  if (game.isForfeit || view.decider === 'FORFEIT') return `${winner.name} won ${against} by forfeit.`;
  const [w, l] = homeWon ? [view.home, view.away] : [view.away, view.home];
  const score = `${w}${EN_DASH}${l}`;
  if (view.decider === 'SO' || view.shootout) {
    const rule = tiebreakRuleOf(game);
    if (rule.inference === 'unverified') {
      return `MaxPreps credits ${winner.name} with the win in ${against}, level at ${score}.`;
    }
    const { onPhrase } = shootoutPhrases(rule.words);
    const tally = view.shootout
      ? ` (${Math.max(view.shootout.home, view.shootout.away)}${EN_DASH}${Math.min(view.shootout.home, view.shootout.away)})`
      : '';
    return `${winner.name} won ${against} ${onPhrase}${tally} after a ${score} tie.`;
  }
  const overtime =
    overtimeInDoubt(game) || (view.decider !== 'OT' && view.decider !== '2OT')
      ? ''
      : view.decider === '2OT' && SPORT_COUNTS_OVERTIMES
        ? SPORT_HAS_NO_TIES && game.otPeriods > 2
          ? game.otPeriods === 3
            ? ' in triple overtime'
            : ` after ${game.otPeriods} overtime periods`
          : ' in double overtime'
        : ' in overtime';
  return `${winner.name} won ${against} ${score}${overtime}.`;
}
