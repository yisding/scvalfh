/**
 * The archive page, /history/<season>: what history-page.ts holds each league to; never that the archive is SCVAL's
 * alone; and every section bracket and the Tournament of Champions', each in a section of its own with every game in
 * words.
 */
import { ARCHIVE_SEASON } from '../../../../src/catalog/sports/current-season';
import type { HistoryBracketDivision } from '../../../../src/domain/history/history-brackets-schema';
import { gameSentence } from '../../../../src/site/features/history/bracket-view';
import { getHistoryBrackets, getHistoryLeagues, getHistoryTournaments } from '../../../../src/store/history/history';
import { sectionById, visibleText } from '../built-html';
import { historyPageProblems } from './history-page';
import { SEED_CLAIM } from './league-claims';
import { readPage, type CopyReport } from './report';

const FILE = `history/${ARCHIVE_SEASON}.html`;

interface BracketBlock {
  id: string;
  divisions: readonly HistoryBracketDivision[];
  /** The anchor of a division: `#ccs-division-1`, or `#toc-bracket` for an event with one bracket, as on /playoffs. */
  anchor: (division: HistoryBracketDivision) => string;
}

const blocks = (): BracketBlock[] => [
  ...getHistoryBrackets().map(({ id, bracket }) => ({ id, divisions: bracket.divisions, anchor: (d: HistoryBracketDivision) => `${id}-${d.id}` })),
  ...getHistoryTournaments().map(({ id, bracket }) => ({ id, divisions: bracket.divisions, anchor: () => `${id}-bracket` })),
];

function checkBracket(report: CopyReport, main: string, { id, divisions, anchor }: BracketBlock): void {
  const section = sectionById(main, id);
  if (!section) {
    report.fail(FILE, `no <section id="${id}"> for the ${id} bracket`);
    return;
  }
  const text = visibleText(section);
  for (const d of divisions) {
    if (!section.includes(`id="${anchor(d)}"`)) report.fail(FILE, `${id}: no id="${anchor(d)}" division anchor`);
    for (const round of d.rounds) {
      for (const game of round.games) {
        const sentence = gameSentence(game);
        if (!text.includes(sentence)) report.fail(FILE, `${id}/${d.id}: “${sentence}” is not on the page`);
      }
    }
    const third = 'thirdPlace' in d && d.thirdPlace ? gameSentence(d.thirdPlace.game) : null;
    if (third && !text.includes(third)) report.fail(FILE, `${id}/${d.id}: the third-place game “${third}” is not on the page`);
  }
}

export function checkHistoryPage(report: CopyReport): void {
  const html = readPage(FILE);
  if (html === null) {
    report.fail(FILE, 'not prerendered');
    return;
  }
  const main = report.mainOf(FILE, html);
  report.forbid(FILE, main, /SCVAL[- ]only/i, 'says the archive is SCVAL-only');
  report.forbid(FILE, main, /Only SCVAL/i, 'says only SCVAL has an archive');
  for (const msg of historyPageProblems(main, getHistoryLeagues())) report.fail(FILE, msg);
  for (const block of blocks()) checkBracket(report, main, block);
  // The Tournament of Champions publishes no seeds.
  for (const { id } of getHistoryTournaments()) {
    const section = sectionById(main, id);
    if (section) report.forbid(FILE, visibleText(section), SEED_CLAIM, `the ${id} bracket prints a seed word`);
  }
}
