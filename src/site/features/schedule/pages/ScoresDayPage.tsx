import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import ScoreDay from '../ScoreDay';
import { dayDescription } from '../day-summary';
import { OG_BASE } from '../../../metadata/site';
import { getGameDates, getGames } from '../../../../store/season/games';
import { longDate, parseLocal, shortDate } from '../../../../core/dates';
import { capitalized } from '../../../words/capitalized';
import { SPORT } from '../../../../catalog/sports/current';

/**
 * `/scores/<date>` — one day's scores (DESIGN §33): the Scores page (../ScoreDay.tsx) for that date. `/schedule` is the
 * same view for today's Pacific date, and so is `/` where home is Scores (src/catalog/sports/home.ts).
 *
 * One page per date that has a contest. Any other date is a 404 and not an empty day: an empty day and a day with no
 * games are different claims and only one of them is true.
 *
 * The meta description counts each region (a NorCal vs SoCal game in both) only when both regions have a game; a
 * one-region day keeps the whole-day form.
 */

export function scoresDayMetadata(date: string): Metadata {
  if (!getGameDates().includes(date)) return { title: 'Day not found' };
  const games = getGames({ date });
  const year = parseLocal(date).year;
  const description = dayDescription(games, `${longDate(date)}, ${year}`);
  // The sport first: "Scores for Thu Sep 24" alone could be any sport's scores page.
  const title = `${capitalized(SPORT.noun)} scores — ${shortDate(date)}, ${year}`;
  return {
    title,
    description,
    alternates: { canonical: `/scores/${date}` },
    openGraph: { ...OG_BASE, title, description, url: `/scores/${date}` },
  };
}

export function ScoresDayPage({ date }: { date: string }) {
  if (!getGameDates().includes(date)) notFound();
  return <ScoreDay date={date} />;
}
