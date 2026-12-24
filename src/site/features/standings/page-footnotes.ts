/**
 * The footnotes under a league's last table (DESIGN §15.7): its points and tiebreak rules with their citations, and the
 * games-played gap when the teams are not level on games.
 */
import type { LeagueConfig } from '../../../catalog/leagues/config/shape';
import { getLeague } from '../../../catalog/leagues/leagues';
import { ordinal } from '../../../core/words';
import { orderHead, ordersByRecord } from '../../../domain/standings/order';
import type { LeagueId } from '../../../model/ids';
import type { TiebreakStage } from '../../../model/standings';
import { pointsWords } from './rule-words';

const STAGE_WORDS: Readonly<Record<TiebreakStage, string>> = {
  points: 'points',
  'head-to-head': 'head-to-head',
  'division-wins': 'division wins',
  'h2h-goals-against': 'fewest goals given up between the tied teams',
  'h2h-goal-diff': 'head-to-head goal differential',
  'division-goals-against': 'fewest goals allowed in division play',
  'record-vs-higher-placed': 'record against each higher-placed team',
  'record-vs-lower-placed': 'record against each lower-placed team',
  'h2h-win-pct': 'head-to-head winning percentage',
  'record-above-tie': 'record against the teams above the tie',
  'draw-number': 'spring draw numbers',
  'record-vs-placed': 'record against each other team from first place down',
  'coaches-vote': 'a blind coaches’ vote, then a coin flip',
  'h2h-sets-won': 'sets won between the tied teams',
  'h2h-set-ratio': 'sets won and lost between the tied teams',
  'set-points': 'the points scored in the sets between the tied teams',
  'second-meeting': 'the second-round match between the tied teams',
  'ccs-points': 'the CCS-points step, then a coin flip or blind draw',
  'coin-flip': 'a coin flip',
  'no-rule': 'no tiebreak',
  'play-in': 'a play-in',
};

function chainWords(chain: readonly TiebreakStage[]): string {
  return chain.map((stage) => STAGE_WORDS[stage]).join(', then ');
}

/**
 * The stage citations, compacted: the trailing parenthetical dropped and a shared document named
 * once (`Article VI §3, §4, §5, §6, §7`; `MCAL Tie-Breaking Criteria (rev. 3/26) step 1, step 2`).
 */
function chainCitations(league: LeagueConfig, stages: readonly TiebreakStage[]): string {
  const bases: string[] = [];
  for (const stage of stages) {
    const text = league.rules.citations.stages[stage];
    if (!text) continue;
    const base = text.replace(/\s*\((?:[^()]|\([^()]*\))*\)\s*$/, '').trim();
    if (/§|\bstep\b/.test(base) && !bases.includes(base)) bases.push(base);
  }
  const parts = bases.map((b) => b.match(/^(.*?)\s((?:§|step )\S+)$/));
  if (parts.length > 0 && parts.every((p) => p !== null)) {
    const prefixes = new Set(parts.map((p) => p![1]));
    if (prefixes.size === 1) return `${parts[0]![1]} ${parts.map((p) => p![2]).join(', ')}`;
  }
  return bases.join('; ');
}

/**
 * `PTS: <citations.points>. Ties: <chain in words> (<citations>).` — the rules footnote under a
 * league's last table (DESIGN §15.7). A league with chains by points-bucket (PCAL) names each.
 */
export function rulesFootnote(leagueId: LeagueId): string {
  const league = getLeague(leagueId);
  const { tiebreaks, citations } = league.rules;
  const byStart = Object.entries(tiebreaks.byBucketStart ?? {})
    .filter((entry): entry is [string, readonly TiebreakStage[]] => entry[1] !== undefined)
    .sort((a, b) => Number(a[0]) - Number(b[0]));
  let ties: string;
  let stages: TiebreakStage[];
  if (byStart.length === 0) {
    ties = chainWords(tiebreaks.default);
    stages = [...tiebreaks.default];
  } else {
    const last = Number(byStart[byStart.length - 1][0]);
    ties = [
      ...byStart.map(([start, chain]) => `for ${ordinal(Number(start))}, ${chainWords(chain)}`),
      `below ${ordinal(last)}, ${chainWords(tiebreaks.default)}`,
    ].join('; ');
    stages = [...byStart.flatMap(([, chain]) => chain), ...tiebreaks.default];
  }
  const cites = chainCitations(league, stages);
  // 'Ties' is the level teams' tiebreak chain; in a sport where no game ends level the label says so.
  const label = ordersByRecord(league.rules) ? 'Level teams' : 'Ties';
  return `${orderHead(league.rules)}: ${citations.points}. ${label}: ${ties}${cites ? ` (${cites})` : ''}.`;
}

/** The uneven-GP footnote's last sentence: whose order the table is, by `rules.orderScope`. */
function unevenOrderSentence(league: LeagueConfig): string {
  switch (league.rules.orderScope) {
    case 'table':
      return ordersByRecord(league.rules)
        ? `The order is the share of league games won, as ${league.shortName} rules require.`
        : `The order is points, as ${league.shortName} rules require.`;
    case 'title':
      return `The order is points, which ${league.shortName} uses to decide its title.`;
    case 'site':
      // Never "rules require": no Southern California league publishes a points rule (copy-rules).
      return `The order is this site’s ${pointsWords(league)} points; no ${league.shortName} rule orders the table.`;
  }
}

/**
 * The games-played sentence of the uneven-GP footnote (DESIGN §15.7), or null when every team with results
 * has played within one game of the others. With a fixed schedule (`scheduled` = DivisionConfig.gamesPerTeam)
 * it is the sentence the standings page has always printed: 'Teams have played between 9 and 12 of 16
 * league games, so points favour teams that have played more.' A league with no fixed schedule
 * (gamesPerTeam null: the Sunset, whose ten teams meet 0, 1 or 2 times and play only the games MaxPreps
 * marks as league games) has no "of N" to say; its sentence says what the gap is instead
 * (DESIGN §24.5). The rest of the footnote — how the table is ordered — is unevenGpFootnote's
 * below, which reads this.
 */
export function unevenGamesSentence(
  leagueId: LeagueId,
  spread: { min: number; max: number; scheduled: number | null },
): string | null {
  if (spread.max - spread.min < 2) return null;
  const league = getLeague(leagueId);
  if (spread.scheduled !== null) {
    return ordersByRecord(league.rules)
      ? `Teams have played between ${spread.min} and ${spread.max} of ${spread.scheduled} league games, so a record can look better or worse than it will once the others catch up.`
      : `Teams have played between ${spread.min} and ${spread.max} of ${spread.scheduled} league games, so points favour teams that have played more.`;
  }
  // 'membership' with no fixed schedule (the Sunset, the LA independents): every game between two members counts,
  // so the gap is in games played against each other; 'contest-type' with none (no league today): MaxPreps' flag.
  return league.rules.classification === 'membership'
    ? `Teams have played between ${spread.min} and ${spread.max} games against other ${league.shortName} teams, and there is no fixed league schedule, so points favour teams that have played more.`
    : `Teams have played between ${spread.min} and ${spread.max} of the games MaxPreps marks as ${league.shortName} league games, and there is no fixed league schedule, so points favour teams that have played more.`;
}

/**
 * The uneven-GP footnote (DESIGN §15.7), or null when every team has played within one game of the
 * others. MCAL adds its incomplete-schedule rule; a league whose points decide only its title (EAL)
 * does not say its rules require the order, and a 'site' league says the order is the site's. A league
 * with no fixed schedule (`scheduled` null: the Sunset) gets unevenGamesSentence's no-"of N" variant.
 * (The table has no LEFT or MAX column since DESIGN §33, so the footnote explains neither.)
 */
export function unevenGpFootnote(
  leagueId: LeagueId,
  spread: { min: number; max: number; scheduled: number | null },
): string | null {
  const games = unevenGamesSentence(leagueId, spread);
  if (games === null) return null;
  const league = getLeague(leagueId);
  const base = `${games} ${unevenOrderSentence(league)}`;
  const incomplete = league.rules.citations.incomplete;
  return incomplete
    ? `${base} If the season ends with games unplayed, ${incomplete}; we will show that order then.`
    : base;
}
