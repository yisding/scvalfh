import type { HistoryBracketDivision } from '../../lib/history/history';
import { BracketView } from '../playoffs/BracketView';

import { historyBracketView } from './bracket-view';

/**
 * One division of a 2025 section bracket on /history/2025-26: the archive's division as the shared
 * `BracketDivisionView` (bracket-view.ts historyBracketView), drawn by the shared drawer
 * (components/playoffs/BracketView.tsx) exactly as /playoffs draws a live bracket.
 *
 * The archive has no game pages: every card is final, and a registry team's name is a pointer-only
 * link to its team page. Under the bracket, one line names the teams that skipped a round ("Byes: …").
 */
export interface HistoryBracketProps {
  division: HistoryBracketDivision;
  /** Names the bracket for a screen reader: "CCS Division 1 bracket, 2025". */
  label: string;
}

/** A 2025 archive division (/history/2025-26), through the shared model. */
export function HistoryBracket({ division, label }: HistoryBracketProps) {
  return <BracketView division={historyBracketView(division)} label={label} />;
}

export default HistoryBracket;
