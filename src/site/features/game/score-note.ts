/**
 * The game page's score note: how this site reads a score the feed cannot state plainly. One function a kind of score
 * (a shootout tally from a second source, a level final with the winner marked, a disputed score, an overtime count the
 * rules rule out), each its sentences or none.
 *
 * The rule a note cites is the section's (SectionConfig.shootout, keyed on the section as
 * src/ingest/sources/maxpreps/games.ts keys decider 'SO'): the Northern Section's Guidelines for the EAL (a 10-minute
 * sudden-victory period, then 1 v 1s) and the San Diego Field Hockey Officials Association's procedures for the San
 * Diego Section (a 10-minute 7 v 7 sudden-victory period, then 1 v 1 shootouts), whose rule covers a game between two
 * of its conferences too. Goals come from the view's glyphs, never from the score fields.
 */

import type { SectionConfig } from '../../../catalog/leagues/config/shape';
import { shootoutPhrases } from '../../../catalog/leagues/shootout-phrases';
import { SPORT } from '../../../catalog/sports/current';
import { sideOutcome } from '../../../domain/games/score';
import { otherScores } from '../../../domain/results/other-scores';
import { resolveResult } from '../../../domain/results/resolve-result';
import { shootoutRuleSectionOf } from '../../../domain/results/section-rule';
import type { Game, GameResult } from '../../../model/game';
import { type GameDisplay } from '../../shared/games/describe-game';
import { overtimeDoubtOf, shootoutCitationParts, shootoutGroupName } from '../../shared/games/how-decided';
import { capitalized } from '../../words/capitalized';
import { SCORE_UNITS } from '../../words/score-words';
import type { GameSideModel } from './game-sides';

/** What every note of one game reads: the two goals as the page shows them, and what the record rests on. */
interface Reading {
  game: Game;
  isFinal: boolean;
  /** `2–2`, home first, from the view's glyphs. */
  goals: string;
  /** The side the record gives the win, by name; null when it gives none. */
  winner: string | null;
  /** What the record rests on, where a second source or a correction is part of it (src/domain/results/result.ts). */
  evidence: string | null;
  /** A source records the shootout itself, so the note states it instead of inferring it. */
  established: boolean;
  certainty: GameResult['certainty'] | undefined;
}

function readingOf(game: Game, display: GameDisplay, away: GameSideModel, home: GameSideModel): Reading {
  const result = resolveResult(game);
  const p = game.provenance;
  const isFinal = display.kind === 'final';
  const outcome = isFinal ? sideOutcome(game, 'home') : null;
  return {
    game,
    isFinal,
    goals: `${display.home.glyph}\u2013${display.away.glyph}`,
    winner: outcome === 'W' ? home.name : outcome === 'L' ? away.name : null,
    evidence:
      result?.basis && (otherScores(game).length > 0 || p.shootoutSource || p.resultCorrection || p.adjudicated || (p.boxScore && result.basis.includes('box score')))
        ? `${capitalized(result.basis)}.`
        : null,
    established: result?.ending === 'shootout',
    certainty: result?.certainty,
  };
}

/** A tally this site read from a second source or took from a correction: where each number is from. */
function tallyNotes({ game, isFinal, goals, evidence }: Reading): string[] {
  if (!isFinal || game.decider !== 'SO' || game.shootout === null || !evidence) return [];
  return [`${evidence} This site shows the ${SCORE_UNITS} in play, ${goals}, and the tally apart.`];
}

/**
 * A level final with the winner marked in a game that had to have one (a playoff game anywhere, any basketball game:
 * src/domain/postseason/tied-final.ts), where no section rule reaches the game: MaxPreps marks the winner and not how.
 */
function markedWinnerNotes({ game, isFinal, goals, winner, evidence, established }: Reading): string[] {
  if (!isFinal || game.decider !== 'SO' || game.shootout !== null || winner === null) return [];
  const how = established || evidence ? '' : '; MaxPreps does not say how the tie was broken';
  const note = !SPORT.scoring.allowsTies
    ? `MaxPreps lists a level ${goals} score and marks ${winner} the winner. A ${SPORT.noun} game cannot end level, so one of the two numbers is wrong; this site shows the score as MaxPreps has it and counts the game as ${winner}\u2019s win.`
    : game.postseason
      ? `MaxPreps lists ${goals} with no tally and marks ${winner} the winner. A postseason game has to have a winner, so this site counts it as ${winner}\u2019s win${how}.`
      : `MaxPreps lists ${goals} with no tally and marks ${winner} the winner. A tournament game marked that way was played to a winner, so this site counts it as ${winner}\u2019s win${how}.`;
  return evidence ? [note, evidence] : [note];
}

/**
 * The sources differ on this score: which one is published, and why (src/domain/results/adjudicate.ts adjudicateScore).
 */
function disputeNotes({ game, isFinal, goals, evidence, certainty }: Reading): string[] {
  if (!isFinal || game.decider === 'SO' || !evidence) return [];
  const { adjudicated, resultCorrection } = game.provenance;
  if (adjudicated) return [`${evidence} This site shows ${goals}.`];
  return resultCorrection || certainty === 'disputed' || certainty === 'confirmed' ? [evidence] : [];
}

/** Overtime MaxPreps does not record, read from a goalkeeper's minutes. */
function boxScoreOvertimeNotes({ game, isFinal }: Reading): string[] {
  if (!isFinal || game.provenance.overtimeEvidence !== 'box-score') return [];
  return ['MaxPreps records no overtime for this game; a goalkeeper’s box score has overtime minutes, so it is shown as an overtime game.'];
}

/** The section's shootout rule as the notes cite it. */
interface CitedRule {
  shootout: NonNullable<SectionConfig['shootout']>;
  /** Whose rule it is, as a noun. */
  group: string;
  phrases: ReturnType<typeof shootoutPhrases>;
  source: string;
  procedure: string | null;
}

/** A level final with the winner marked and no tally, in a game the section's shootout rule reaches. */
function shootoutRuleNotes({ game, isFinal, goals, winner, evidence, established }: Reading, rule: CitedRule): string[] {
  if (!isFinal || game.decider !== 'SO' || game.shootout !== null || winner === null) return [];
  const { shootout, group, phrases, source, procedure } = rule;
  if (established) {
    // A score from the Section's own bracket sheet confirms the shootout ("2-2 (SO)"): the verified wording.
    const cited = procedure ? `a level varsity game goes to ${procedure}: ${source}` : source;
    return [
      `Level at ${goals}; MaxPreps marks ${winner} the winner, which under the ${group}\u2019s rules means ${phrases.decidedIt} (${cited}). This site counts it as ${winner}\u2019s win and does not show ${phrases.tally}.${evidence ? ` ${evidence}` : ''}`,
    ];
  }
  // The San Diego Section (SectionConfig.shootout.inference): the rule is cited, the shootout is not asserted. si.com
  // and the Section's power rankings have recorded as 2-0 a game MaxPreps has as 0-0 marked W/L, so this note says what
  // MaxPreps lists and why the win counts, then what the other sources record (`disagreement`). "Outside a tournament":
  // the SDFHOA procedures do not cover invitational tournaments (coversTournaments false), and
  // src/ingest/sources/maxpreps/games.ts reads no 'SO' from a tournament row.
  const scope = shootout.coversTournaments ? '' : ' outside a tournament';
  return [
    `MaxPreps lists ${goals} with no tally and marks ${winner} the winner; a level ${group} varsity game${scope} goes to a sudden-victory period and then ${shootout.words} (${source}), so this site counts it as ${winner}\u2019s win.${
      evidence ? ` ${evidence}` : shootout.disagreement ? ` ${shootout.disagreement}` : ''
    }`,
  ];
}

/**
 * An overtime the section's rules rule out (`overtimeInDoubt`), which leaves out postseason games and, where the rule
 * does not reach them, tournament rows. The San Diego sentence says so ("in a regular-season game outside a
 * tournament": the SDFHOA playoff procedure plays two 10-minute periods).
 */
function doubtNotes({ game, goals }: Reading, { shootout, group, phrases, source }: CitedRule): string[] {
  const doubt = overtimeDoubtOf(game);
  if (!doubt) return [];
  const scope = shootout.coversTournaments ? '' : ' in a regular-season game outside a tournament';
  // 'margin': one period recorded and more than a goal between the sides; a period that ends on the first goal cannot
  // give that, in either section. 'periods': both sections with a shootout rule play one 10-minute overtime period
  // before it (NS Guidelines §VII.E.4; SDFHOA 2026 procedures), so the count is the same words for both.
  return doubt.why === 'margin'
    ? [
        `MaxPreps records overtime for this game and a ${goals} score, but the ${group}\u2019s one overtime period ends on the first goal and is followed by ${shootout.words}${scope} (${source}), so MaxPreps may have recorded ${phrases.win} as goals. The score is shown as MaxPreps has it.`,
      ]
    : [
        `MaxPreps records ${game.otPeriods} overtime periods for this game, but the ${group} plays one 10-minute overtime period and then ${shootout.words}${scope} (${source}), so MaxPreps may have recorded ${phrases.win} as a goal. The score is shown as MaxPreps has it.`,
      ];
}

/** The page's score note, or null for a score that needs none. */
export function scoreNoteFor(game: Game, display: GameDisplay, away: GameSideModel, home: GameSideModel): string | null {
  const reading = readingOf(game, display, away, home);
  // The section whose rule reaches THIS game: a tournament game between two San Diego teams has none.
  const section = shootoutRuleSectionOf(game);
  const rule: CitedRule | null = section?.shootout
    ? {
        shootout: section.shootout,
        group: shootoutGroupName(section),
        phrases: shootoutPhrases(section.shootout.words),
        ...shootoutCitationParts(section.shootout.citation),
      }
    : null;
  const notes = [
    ...tallyNotes(reading),
    ...(rule ? [] : markedWinnerNotes(reading)),
    ...disputeNotes(reading),
    ...boxScoreOvertimeNotes(reading),
    ...(rule ? [...shootoutRuleNotes(reading, rule), ...doubtNotes(reading, rule)] : []),
  ];
  return notes.length > 0 ? notes.join(' ') : null;
}
