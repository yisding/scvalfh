import { monthDay } from '../../../../core/dates';
import { listWords, ordinal, plural } from '../../../../core/words';
import type { ClubRankings, RankingsClub, WaitingClub } from '../../../../domain/club-rating/rankings-schema';
import { PROVINCE_NAMES } from '../../../../core/us-states';
import { GOALS } from './listing';
import { LABEL, at, type RankingAge } from './map-words';
import { AGES, type PageClub } from './rankings-view';

/**
 * The words of /rankings that no press changes (DESIGN §78): the line under the title, what an open row says of a club's
 * games, and how to read the page. Pure, and the server's alone. Every number in them is the data file's.
 */

type Season = Pick<ClubRankings, 'asOf' | 'championships' | 'season' | 'counts' | 'lastCounts' | 'minGames'>;

/** The line under the title: what is counted and until when, then what is still missing ('' once nothing is). */
export function metaLine({ asOf, championships }: Season): [counted: string, until: string, provisional: string] {
  return ['Girls’ club field hockey, games through', `${monthDay(asOf)}.`, championships ? '' : 'Provisional: no championship has been played yet.'];
}

/** The page's description, for a search engine and a shared link. */
export function rankingsDescription({ championships, season }: Season, clubs: number): string {
  const when = championships ? `in ${season.replace('-', '–')}` : 'so far this season';
  return `Where ${clubs} girls’ field hockey clubs stand ${when}, overall and at U-14, U-16 and U-19, on a map. This site’s own estimates from game scores. Unofficial.`;
}

const agesWhere = (test: (age: RankingAge) => boolean) => AGES.filter(test).map((age) => LABEL[age]);

/** What to know before trusting a club's numbers: only what applies, a sentence each. */
export function notes(c: Pick<RankingsClub, 'absent' | 'kinds' | 'views' | 'notes'>, { championships }: Pick<Season, 'championships'>): string[] {
  const out: string[] = [];
  const none = agesWhere((age) => c.absent[age] === 'no-games');
  if (none.length > 0) out.push(`No ${listWords(none, 'or')} games at the events counted here, this season or last.`);
  if (c.kinds.includes('indoor-so-far')) out.push('All of its games so far this season were indoors.');
  const once = agesWhere((age) => c.views[age]?.events === 1);
  if (once.length > 0) out.push(`One event ${championships ? 'this season' : 'so far'} at ${listWords(once)}.`);
  const small = agesWhere((age) => c.notes.includes(`7v7-${age}`));
  if (small.length > 0) out.push(`Its ${listWords(small)} ${small.length === 1 ? 'rank rests' : 'ranks rest'} mostly on 7v7 games.`);
  if (c.notes.includes('canada')) out.push('Only its games at US events count here, not those at home in Canada.');
  if (c.notes.includes('west')) out.push('Few games tie the West to the rest of the country, so its ranks are less sure.');
  return out;
}

/** A waiting club's first line in two parts: why it has no place, then last season's at each age group, best first. */
export function waitingStand({ last, games, uncounted }: Pick<WaitingClub, 'last' | 'games' | 'uncounted'>, { lastCounts, minGames }: Pick<Season, 'lastCounts' | 'minGames'>): [stand: string, more: string] {
  const why = uncounted
    ? `only open-division or co-ed games so far, which do not count toward the ${minGames} it needs at one age group`
    : games === 0
      ? 'no games yet at the events counted here'
      : `too few games so far, ${games} of the ${minGames} it needs at one age group`;
  const ages = AGES.filter((age) => last[age]).sort((a, b) => last[a]! - last[b]!);
  return [
    `Not ranked yet this season: ${why}.`,
    `Last season ${listWords(ages.map((age) => `${ordinal(last[age]!)} of ${lastCounts[age]} ${at(age)}`))}.`,
  ];
}

/** What the list holds, where a reader looks for a club that is not in it. */
export const listedOnce = ({ minGames }: Pick<Season, 'minGames'>): string =>
  `A club is listed once it has played ${plural(minGames, 'game')} at one age group, this season or last.`;

/** Who is numbered, and the clubs still without a number, while there are any. */
function numberedOnce({ championships, counts, lastCounts, minGames }: Season, waiting: number, clubs: readonly Placed[]): string {
  const canada = clubs.some((c) => c.state !== null && PROVINCE_NAMES[c.state]) ? ' Canadian clubs are ranked on their games at US events alone.' : '';
  const rule = `A club is ranked once it has played ${plural(minGames, 'game')} at one age group this season.${canada}`;
  if (waiting === 0) return rule;
  const them = `${waiting === 1 ? 'The one' : `The ${waiting}`} ranked last season and not yet in this one ${waiting === 1 ? 'is' : 'are'} at the end of the list, without a number.`;
  // Once a season's championships are in and its list is as long as the last one's, their places are out of much the same.
  if (championships && counts.u19 > lastCounts.u19 * 0.9) return `${rule} ${them}`;
  return `${rule} ${them} Last season’s places were among more clubs: ${lastCounts.u19} at U-19, against ${counts.u19} so far.`;
}

type Placed = Pick<PageClub, 'at' | 'state' | 'also' | 'was'>;

/** What the marks on the map are: each kind only while there is one of it. */
function mapKey(clubs: readonly Placed[]): string {
  const unplaced = clubs.filter((c) => c.at === null);
  const nowhere = unplaced.filter((c) => c.state === null).length;
  return [
    'On the map a dot is a club’s town, or the middle of the area it names.',
    unplaced.length > nowhere && 'A square is a club whose town is not known, set in the middle of its state.',
    `An empty ring is a club without a number: further down the list, ${clubs.some((c) => c.was) ? 'with no place in it, or ranked last season and not yet in this one' : 'or with no place in it'}.`,
    clubs.some((c) => c.also) && 'A joint squad has one in its second town too.',
    nowhere > 0 && `${plural(nowhere, 'club is', 'clubs are')} on the list alone: no page says where ${nowhere === 1 ? 'it is' : 'they are'} from.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** "How to read it", a paragraph each. `clubs` are all of the page's, `waiting` how many of them are not yet ranked this season. */
export function howToRead(season: Season, waiting: number, clubs: readonly Placed[]): string[] {
  return [
    'These are this site’s own estimates from game scores and who was played, not USA Field Hockey’s rankings.',
    'A rank is a best guess. The bar under each club runs across its likely places today. In the last two seasons, judged by later games, a club’s place was inside its bar about four times in five. The bar does not say where a club will finish. Below the first few, neighbors on the list are nearly tied.',
    `${GOALS} is how many goals a game a club is better or worse than an average team of the age group.`,
    'Overall counts each age group the same. A club has an overall place once it is ranked at two age groups and has played outdoors this season or last. HS ages counts U-16 and U-19 alone, so a club without U-14 games can be compared with the rest.',
    numberedOnce(season, waiting, clubs),
    mapKey(clubs),
  ];
}

/** The last of them, about the count beside a state on the map, by one state's own: a third of its entries stand for "some". */
export function howToCount(name: string, ranked: number, one = 'club'): string {
  const some = Math.max(1, Math.round(ranked / 3));
  return `“${some}/${ranked}” beside ${name} means the map shows ${some} of its ${ranked} ranked ${one}s solid or numbered.`;
}
