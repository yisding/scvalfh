/**
 * One day's slate, reduced to the few strings `/scores/[date]`'s `<title>`, description and OG card
 * need. Shared by the page and the image so a link preview can never disagree with the page. How the page
 * groups the day is day-groups.ts.
 *
 * Every score here comes from `describeGame()` — the one implementation of DESIGN §5.2 — so a
 * missing score is an en dash in the OG card exactly as it is in the HTML. There is no second
 * code path that could render `0-0` for a game that was never played.
 */

import { matchupJoiner } from '../../../domain/games/score';
import { plural } from '../../../core/words';
import type { Game } from '../../../model/game';
import { describeGame } from '../../shared/games/describe-game';
import { gameWord } from '../../words/form-words';
import { shortNameOf } from '../../words/team-short-name';
import { countGames } from '../../shared/game-list/filter-data';
import type { ScheduleCounts } from '../../shared/game-list/filter-data';
import { capitalized } from '../../words/capitalized';
import { SPORT_AUDIENCE } from '../../../catalog/sports/current';
import { dayRegions, leaguesInvolved } from './day-groups';

export interface DayLine {
  contestId: string;
  awayName: string;
  homeName: string;
  /** '7', a genuine '0', or an en dash — never coerced. */
  awayGlyph: string;
  homeGlyph: string;
  awayWinner: boolean;
  homeWinner: boolean;
  /** FINAL · SCORE NOT REPORTED · 4:00 PM · TIME TBA */
  statusLabel: string;
  showScores: boolean;
  isNonLeague: boolean;
  /** 'at' normally, 'vs' for the one neutral-site game, where home/away is only an ordering. */
  versus: 'at' | 'vs';
}

export function dayLines(games: readonly Game[]): DayLine[] {
  return games.map((game) => {
    const display = describeGame(game);
    return {
      contestId: game.contestId,
      awayName: shortNameOf(game.away.slug, game.away.name),
      homeName: shortNameOf(game.home.slug, game.home.name),
      awayGlyph: display.away.glyph,
      homeGlyph: display.home.glyph,
      awayWinner: display.away.weight === 'winner',
      homeWinner: display.home.weight === 'winner',
      statusLabel: display.statusLabel,
      showScores: display.showScores,
      isNonLeague: display.isNonLeague,
      versus: matchupJoiner(game),
    };
  });
}

/** Finals first, then everything else — what a link preview should lead with. */
export function orderedForPreview(games: readonly Game[]): Game[] {
  return [...games].sort((a, b) => {
    const rank = (g: Game) => (g.status === 'final' ? 0 : 1);
    return rank(a) - rank(b) || a.dateLocal.localeCompare(b.dateLocal);
  });
}

export interface DaySummary extends ScheduleCounts {
  /** 'Saint Francis 7 Homestead 0 · Los Gatos 4 Saratoga 1' — at most three, finals only. */
  headline: string;
  /** One honest sentence for a `<meta name="description">`. */
  sentence: string;
}

export function daySummary(games: readonly Game[], longDateText: string): DaySummary {
  const counts = countGames(games);
  const finals = orderedForPreview(games).filter((game) => game.status === 'final');
  const headline = dayLines(finals.slice(0, 3))
    .map((line) => `${line.awayName} ${line.awayGlyph}, ${line.homeName} ${line.homeGlyph}`)
    .join(' · ');

  const parts: string[] = [
    `${counts.total} ${SPORT_AUDIENCE} ${gameWord(counts.total)} on ${longDateText}.`,
  ];
  if (headline) parts.push(`${headline}.`);
  parts.push(...stateSentences(counts));
  return { ...counts, headline, sentence: parts.join(' ') };
}

/** The sentences after the counts: the scores still missing, or the promise when nothing has started. */
function stateSentences(counts: ScheduleCounts): string[] {
  const out: string[] = [];
  if (counts.pending > 0) {
    out.push(`${counts.pending} ${counts.pending === 1 ? 'game has' : 'games have'} no reported score yet.`);
  }
  if (counts.upcoming > 0 && counts.final === 0 && counts.pending === 0) {
    out.push('Scores appear here once MaxPreps posts them.');
  }
  return out;
}

/**
 * The day page's `<meta name="description">` (and og:description). A day with games in one region only
 * keeps daySummary's sentence word for word, so a NorCal-only day reads as it always has. A day with
 * games in both regions says each region's count and its finals, NorCal first (REGIONS order), as the
 * page's header badges do: "Girls varsity field hockey on Wednesday, September 30, 2026. NorCal: 6
 * games; Los Gatos 4, Saratoga 1 · …. SoCal: 9 games; …." A region's count is every game with a side
 * in it (DayRegion.withSide), so a NorCal vs SoCal game counts in both, as on /schedule's every-day rows;
 * the trailing state sentences count the day's games once each.
 */
export function dayDescription(games: readonly Game[], longDateText: string): string {
  const present = dayRegions(games).regions.filter((r) => r.withSide.length > 0);
  if (present.length < 2) return daySummary(games, longDateText).sentence;
  const parts = [`${capitalized(SPORT_AUDIENCE)} on ${longDateText}.`];
  for (const region of present) {
    const { headline } = daySummary(region.withSide, longDateText);
    parts.push(`${region.shortName}: ${plural(region.withSide.length, 'game')}${headline ? `; ${headline}` : ''}.`);
  }
  parts.push(...stateSentences(countGames(games)));
  return parts.join(' ');
}

/** `Thu Sep 24 · 23 games in 4 leagues` — the per-date OG card's title line (SPEC §8.4). */
export function dayCardTitle(shortDateText: string, games: readonly Game[]): string {
  const k = leaguesInvolved(games).length;
  return `${shortDateText} · ${plural(games.length, 'game')} in ${plural(k, 'league')}`;
}

/** The day's headline result: the final with the largest margin (ties: the earliest). */
export function headlineGame(games: readonly Game[]): Game | null {
  let best: Game | null = null;
  let bestMargin = -1;
  for (const game of orderedForPreview(games)) {
    if (game.status !== 'final' || game.home.score === null || game.away.score === null) continue;
    const margin = Math.abs(game.home.score - game.away.score);
    if (margin > bestMargin) {
      best = game;
      bestMargin = margin;
    }
  }
  return best;
}
