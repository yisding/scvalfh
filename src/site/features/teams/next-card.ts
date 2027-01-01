/**
 * The team page's NEXT card: the next contest, else the next fixture only the league's schedule has, else a crossover
 * or play-in the team is seated in, else what its season has left. Everything the card prints is derived here, so
 * TeamNextGame.tsx stays presentational.
 */

import { shortDate, timeOfDayPT } from '../../../core/dates';
import type { Game, OfficialFixture } from '../../../model/game';
import type { Team } from '../../../model/team';
import { gameAddress } from '../../../store/season/venue';
import { mapsSearchHref } from '../../words/maps-search-href';
import { maxPrepsLabel } from '../../words/maxpreps-label';
import { type PendingPairing, fixtureOpponent, nextOfficialFixture, pendingPairingFor } from './team-schedule';

/** One external link pill on the NEXT card. */
export interface NextChip {
  href: string;
  label: string;
}

/** The opponent of a next game that has no game page (an official-only fixture or an unlisted pairing). */
interface NextOpponent {
  versus: 'vs' | 'at';
  /** The registry team when the opponent is one of the site's teams; it draws the 32px monogram. */
  opponent: Team | undefined;
  /** `shortName` for a registry team, the source name for anyone else. */
  opponentName: string;
}

export type NextCard =
  | {
      kind: 'game';
      game: Game;
      /** Directions, NFHS stream, Tickets, MaxPreps game (box score once final): only links that exist. */
      chips: NextChip[];
      /**
       * A fixture from the league's official schedule dated BEFORE this game, which no source has
       * published as a contest. The fixture list marks it Upcoming, so the card names it rather
       * than let the page contradict itself; it does not take Next's place (a contest has a time
       * and a page). `timeLabel` is the league's published start ('4:00 PM PT'), when it gives one.
       */
      officialBefore: {
        dateLabel: string;
        timeLabel: string | null;
        versus: 'vs' | 'at';
        opponentName: string;
      } | null;
    }
  | (NextOpponent & { kind: 'official'; fixture: OfficialFixture })
  /** A CCS league's crossover or play-in the team is seated in that MaxPreps has not listed yet (pendingPairingFor). */
  | (NextOpponent & { kind: 'pairing'; pairing: PendingPairing })
  | { kind: 'none' };

/** 'Today · Fri Oct 2' when the day is `today` (getToday(), never the clock), else 'Fri Oct 2'. */
function dateLabelFor(dateKey: string, today: string): string {
  return dateKey === today ? `Today \u00b7 ${shortDate(dateKey)}` : shortDate(dateKey);
}

/** The NEXT card's external pills (named apart from describe-game's private `chipsFor`). */
function nextChips(game: Game): NextChip[] {
  const chips: NextChip[] = [];
  // src/store/season/venue.ts: the game's own address, else the final's fixed site or the school the game is at.
  const address = gameAddress(game)?.address;
  if (address) chips.push({ href: mapsSearchHref(address), label: 'Directions' });
  // Named for what is behind them: 'Stream' and 'MaxPreps' did not say which stream or which page.
  if (game.urls.nfhsStream) chips.push({ href: game.urls.nfhsStream, label: 'NFHS stream' });
  if (game.urls.hudl) chips.push({ href: game.urls.hudl, label: 'Hudl TV' });
  if (game.urls.goFan) chips.push({ href: game.urls.goFan, label: 'Tickets' });
  if (game.urls.maxpreps) chips.push({ href: game.urls.maxpreps, label: maxPrepsLabel(game.status) });
  return chips;
}

/**
 * The NEXT card: the next contest, else the next official-only fixture, else the crossover or play-in the team is
 * seated in that MaxPreps has not listed yet (pendingPairingFor), else nothing left; the pairing comes first when it is
 * earlier than the game or fixture.
 */
export function buildNextCard(
  team: Team,
  next: Game | null,
  officialFixtures: readonly OfficialFixture[],
  today: string,
): NextCard {
  // An unlisted crossover or play-in comes before a later game or fixture (a non-league game after the play-in).
  const pairing = pendingPairingFor(team, today);
  const fixture = nextOfficialFixture(officialFixtures, today);
  const pairingFirst =
    pairing !== null &&
    (next === null || next.isDateTba || pairing.dateKey < next.dateKey) &&
    (fixture === null || pairing.dateKey <= fixture.dateKey);
  if (pairing && pairingFirst) {
    return {
      kind: 'pairing',
      pairing,
      versus: pairing.versus,
      opponent: pairing.opponent,
      opponentName: pairing.opponentName,
    };
  }
  if (next) {
    let officialBefore: Extract<NextCard, { kind: 'game' }>['officialBefore'] = null;
    if (fixture && !next.isDateTba && fixture.dateKey < next.dateKey) {
      const { versus, opponentName } = fixtureOpponent(fixture, team);
      officialBefore = {
        dateLabel: dateLabelFor(fixture.dateKey, today),
        timeLabel: fixture.time ? timeOfDayPT(`${fixture.dateKey}T${fixture.time}`) : null,
        versus,
        opponentName,
      };
    }
    return { kind: 'game', game: next, chips: nextChips(next), officialBefore };
  }
  if (fixture) {
    const { versus, opponent, opponentName } = fixtureOpponent(fixture, team);
    return { kind: 'official', fixture, versus, opponent, opponentName };
  }
  return { kind: 'none' };
}
