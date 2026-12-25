import { monthDay } from '../../../../core/dates';
import { listWords, plural } from '../../../../core/words';
import type { ClubRankings, RankingsClub } from '../../../../domain/club-rating/rankings-schema';
import { LABEL } from './map-words';
import { AGES, type RankingAge } from './rankings-view';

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
  return `Where ${clubs} girls’ field hockey clubs stand ${when}, overall and at U-14, U-16 and U-19, on a map of the country. This site’s own estimates from game scores. Unofficial.`;
}

const agesWhere = (test: (age: RankingAge) => boolean) => AGES.filter(test).map((age) => LABEL[age]);

/** What to know before trusting a club's numbers: only what applies, a sentence each. */
export function notes(c: RankingsClub, { championships }: Pick<Season, 'championships'>): string[] {
  const out: string[] = [];
  const none = agesWhere((age) => c.absent[age] === 'no-games');
  if (none.length > 0) out.push(`No ${listWords(none, 'or')} games at the events counted here, this season or last.`);
  if (c.kinds.includes('indoor-so-far')) out.push('All of its games so far this season were indoors.');
  const once = agesWhere((age) => c.views[age]?.events === 1);
  if (once.length > 0) out.push(`One event ${championships ? 'this season' : 'so far'} at ${listWords(once)}.`);
  const small = agesWhere((age) => c.notes.includes(`7v7-${age}`));
  if (small.length > 0) out.push(`Its ${listWords(small)} ${small.length === 1 ? 'rank rests' : 'ranks rest'} mostly on 7v7 games.`);
  if (c.notes.includes('west')) out.push('Few games tie the West to the rest of the country, so its ranks are less sure.');
  return out;
}

/** What the list holds, where a reader looks for a club that is not in it. */
export const listedOnce = ({ minGames }: Pick<Season, 'minGames'>): string =>
  `A club is listed once it has played ${plural(minGames, 'game')} at one age group, this season or last.`;

/** Who is numbered, and the clubs still without a number, while there are any. */
function numberedOnce({ championships, counts, lastCounts, minGames }: Season, waiting: number): string {
  const rule = `A club is ranked once it has played ${plural(minGames, 'game')} at one age group this season.`;
  if (waiting === 0) return rule;
  const them = `${waiting === 1 ? 'The one' : `The ${waiting}`} ranked last season and not yet in this one ${waiting === 1 ? 'is' : 'are'} at the end of the list, without a number.`;
  // Once a season's championships are in and its list is as long as the last one's, their places are out of much the same.
  if (championships && counts.u19 > lastCounts.u19 * 0.9) return `${rule} ${them}`;
  return `${rule} ${them} Last season’s places were among more clubs: ${lastCounts.u19} at U-19, against ${counts.u19} so far.`;
}

/** "How to read it", a paragraph each. */
export function howToRead(season: Season, waiting: number): string[] {
  return [
    'These are this site’s own estimates from game scores and who was played, not USA Field Hockey’s rankings.',
    'A rank is a best guess. The bar under each club runs across the places it could really hold: the truth is inside it about four times in five. Below the first few, neighbors on the list are nearly tied.',
    'Goals is how many goals a game a club is better or worse than an average team of the age group.',
    'Overall counts each age group the same. A club has an overall place once it is ranked at two age groups and has played outdoors this season or last. HS ages counts U-16 and U-19 alone, so a club without U-14 games stands beside the rest.',
    numberedOnce(season, waiting),
    'On the map a dot is a club’s town, or the middle of the area it names. A square is a club whose town is not known, set in the middle of its state. An empty ring is a club without a number: further down the list, with no place in it, or ranked last season and not yet in this one. A joint squad has one in its second town too.',
  ];
}

/** The last of them, about the count beside a state on the map, by one state's own: a third of its clubs stand for "some". */
export function howToCount(code: string, name: string, ranked: number): string {
  const some = Math.max(1, Math.round(ranked / 3));
  return `“${code} ${some}/${ranked}” means the map shows ${some} of ${name}’s ${ranked} ranked clubs solid or numbered.`;
}
