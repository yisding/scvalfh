/**
 * Where a game's published score comes from, for its page: the result links, the source line under a score that is not
 * MaxPreps' own, and the two disagreement notes (another source's score, MaxPreps' own result flags).
 */

import { sideOutcome } from '../../../domain/games/score';
import { resolveResult } from '../../../domain/results/resolve-result';
import type { Game } from '../../../model/game';
import type { ScoreConflictRow } from '../../../model/run-report';
import { getSbliveCrossCheck } from '../../../store/season/source-report';

/** An off-site link for this contest. */
export interface GameLink {
  href: string;
  label: string;
}

export interface GameConflict {
  /** The ready-to-render sentence written by the pipeline (both numbers are in it). */
  note: string;
  /** What si.com published. */
  sblive: { home: number; away: number };
  sbliveUrl: string | null;
  maxprepsUrl: string | null;
}

/**
 * The source line: shown whenever the published score is not MaxPreps' own, si.com's (DATA-SOURCES §5.2) or the
 * San Diego Section's, from its bracket sheet (src/ingest/crosscheck/sds-sheet-results.ts).
 */
export interface GameSourceLine {
  /**
   * `Score via High School on SI (si.com): <rule note>.` ·
   * `Score via the CIF San Diego Section's bracket sheet: <note>.`
   */
  text: string;
  sbliveUrl: string | null;
  maxprepsUrl: string | null;
  /** The Section's bracket sheet, for a score or a game from it. */
  sheetUrl: string | null;
  /** The line explains a † on the score (a final); a game the sheet lists with no score yet has no †. */
  marked: boolean;
}

/**
 * A final's result links (`GameModel.resultLinks`). The first is the source the score came
 * from: si.com's game page when the published score is si.com's, the Section's bracket sheet when it is
 * the San Diego Section's, else the MaxPreps box score.
 */
export function resultLinksFor(game: Game): GameLink[] {
  if (game.status !== 'final') return [];
  const links: GameLink[] = [];
  const sbliveScored = game.provenance.scores === 'sblive';
  const sheetScored = game.provenance.scores === 'cifsds-sheet';
  if (sbliveScored && game.urls.sblive) {
    links.push({ href: game.urls.sblive, label: 'si.com game' });
  }
  if (sheetScored && game.urls.cifsds) {
    links.push({ href: game.urls.cifsds, label: 'CIF-SDS bracket' });
  }
  if (game.urls.maxpreps) {
    // Beside a si.com or Section score, MaxPreps' contest page carries no score (or a wrong one): it is the
    // contest page, not "the box score".
    links.push({
      href: game.urls.maxpreps,
      label: sbliveScored || sheetScored ? 'MaxPreps game' : 'MaxPreps box score',
    });
  }
  if (game.urls.nfhsStream) links.push({ href: game.urls.nfhsStream, label: 'NFHS stream' });
  // The Hudl TV broadcast's page carries the replay once the game is over (src/store/season/hudl-streams.ts).
  if (game.urls.hudl) links.push({ href: game.urls.hudl, label: 'Hudl TV' });
  return links;
}

/** A final whose published score MaxPreps' own result flags contradict, with no si.com score over it. */
export function hasResultConflict(g: Game): boolean {
  return !!g.provenance.resultConflict && !g.provenance.backfill;
}

/**
 * The game page's sentence for `provenance.resultConflict`: the pipeline's note, then what this
 * site publishes — a level score counts as a tie (DESIGN §5.2: the score is the record).
 */
export function resultConflictNoteFor(game: Game): string | null {
  if (!hasResultConflict(game)) return null;
  // The stored note (src/ingest/crosscheck/sblive-crosscheck.ts, src/ingest/crosscheck/cifss-crosscheck.ts) spells
  // "MaxPreps' " with a straight apostrophe; the page's copy is curly, notes already in the snapshot included.
  const note = (game.provenance.resultConflict as string)
    .trim()
    .replace(/[.\s]+$/, '')
    .replaceAll("MaxPreps' ", 'MaxPreps’ ');
  // A shootout win is level on goals and a win here: `scoreNote` says so, so no tie sentence.
  if (game.decider === 'SO') return `${note}.`;
  const level = game.home.score !== null && game.home.score === game.away.score;
  // A forfeit entered with no score and the winner marked is that side's win (src/domain/games/score.ts sideOutcome).
  const forfeitOutcome = game.decider === 'FORFEIT' && level ? sideOutcome(game, 'home') : null;
  if (forfeitOutcome === 'W' || forfeitOutcome === 'L') {
    const winner = forfeitOutcome === 'W' ? game.home.name : game.away.name;
    return `${note}. MaxPreps records a forfeit, so this site counts it as ${winner}\u2019s win.`;
  }
  return level
    ? `${note}. The score is level, so this site counts it as a tie.`
    : `${note}. This site goes by the published score.`;
}

export function conflictFor(game: Game): GameConflict | null {
  const onGame = game.provenance.scoreConflict;
  if (!onGame) return null;
  const row: ScoreConflictRow | undefined = getSbliveCrossCheck()?.conflicts.find(
    (c) => c.contestId === game.contestId,
  );
  // The stored note is rule 5's ("MaxPreps' score stands"). Where the recorded result reads the two scores
  // together instead (the other score published, or its extra goals read as the shootout:
  // src/domain/results/resolve-result.ts), or the fixture ledger records the result from another source, that sentence
  // would contradict the page, so this one states the two scores and points at the reading.
  // What MaxPreps lists: the score an adjudication or a correction replaced, else the published one.
  const current = game.home.score !== null && game.away.score !== null ? { home: game.home.score, away: game.away.score } : null;
  const mp = game.provenance.adjudicated?.maxpreps ?? (game.provenance.resultCorrection ? game.provenance.resultCorrection.maxpreps : current);
  const readTogether = !game.provenance.backfill && mp !== null && (game.provenance.adjudicated !== undefined || game.provenance.resultCorrection !== undefined || (game.decider === 'SO' && resolveResult(game)?.ending === 'shootout'));
  const note = readTogether
    ? `si.com reports ${onGame.sblive.away}-${onGame.sblive.home} (${game.away.name}\u2013${game.home.name}) where MaxPreps lists ${mp.away}-${mp.home}; the note above says how this site reads the two.`
    : onGame.note;
  return {
    note,
    sblive: row?.sblive ?? onGame.sblive,
    sbliveUrl: row?.sbliveUrl ?? game.urls.sblive ?? null,
    maxprepsUrl: row?.maxprepsUrl ?? game.urls.maxpreps,
  };
}

/**
 * `Score via High School on SI (si.com): <rule note>.` when the published score is si.com's;
 * `Score via the CIF San Diego Section’s bracket sheet: <note>.` when it is the Section's.
 */
export function sourceFor(game: Game): GameSourceLine | null {
  if (game.provenance.scores === 'cifsds-sheet') {
    const note = game.provenance.sectionSheet?.note?.trim().replace(/[.\s]+$/, '');
    // A game the sheet lists that nobody has scored yet: the sheet is where the game itself comes from.
    const head = game.status === 'final' ? 'Score via the CIF San Diego Section’s bracket sheet' : 'Listed on the CIF San Diego Section’s bracket sheet';
    return {
      text: note ? `${head}: ${note}.` : `${head}.`,
      sbliveUrl: null,
      maxprepsUrl: game.urls.maxpreps,
      sheetUrl: game.urls.cifsds ?? null,
      marked: game.status === 'final',
    };
  }
  if (game.provenance.scores !== 'sblive') return null;
  const note = game.provenance.backfill?.note?.trim().replace(/[.\s]+$/, '');
  return {
    text: note
      ? `Score via High School on SI (si.com): ${note}.`
      : 'Score via High School on SI (si.com).',
    sbliveUrl: game.urls.sblive ?? null,
    maxprepsUrl: game.urls.maxpreps,
    sheetUrl: null,
    marked: true,
  };
}
