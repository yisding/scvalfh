/**
 * The team page's NEXT card: the next contest, else the next fixture only the league's schedule has, else a crossover
 * or play-in the team is seated in, else what its season has left. Everything the card prints is derived here, so
 * TeamNextGame.tsx stays presentational.
 */

import { getLeague } from '../../../catalog/leagues/leagues';
import { divisionHeading } from '../../../catalog/leagues/league-names';
import { shootoutPhrases } from '../../../catalog/leagues/shootout-phrases';
import { SPORT_TIEBREAK_TAG } from '../../../catalog/sports/deciders';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { monthDay, shortDate, timeOfDayPT } from '../../../core/dates';
import { ordinal } from '../../../core/words';
import { recordString } from '../../../domain/games/record-words';
import type { Game, OfficialFixture } from '../../../model/game';
import type { LeagueId } from '../../../model/ids';
import type { Team } from '../../../model/team';
import { getHeadToHead } from '../../../store/season/head-to-head';
import { getStandingFor } from '../../../store/season/standings';
import { gameAddress, offCampusPlace } from '../../../store/season/venue';
import { describeGame } from '../../shared/games/describe-game';
import { tiebreakRuleOf } from '../../shared/games/how-decided';
import { mapsSearchHref } from '../../words/maps-search-href';
import { maxPrepsLabel } from '../../words/maxpreps-label';
import { noMoreGamesSentence } from '../../words/no-more-games';
import type { TeamLeagueCopy } from './league-copy';
import {
  type PendingPairing,
  fixtureOpponent,
  nextOfficialFixture,
  pendingPairingFor,
  playedPairing,
} from './team-schedule';

/** The latest earlier final against the next opponent, worded from this team's side. */
export interface EarlierMeeting {
  contestId: string;
  /** 'Earlier: lost 0–7 at home, Sep 10' */
  text: string;
}

/** One external link pill on the NEXT card. */
export interface NextChip {
  href: string;
  label: string;
}

/** The opponent half of the NEXT card, shared by the contest and the official-fixture branches. */
interface NextOpponent {
  /** 'Today · Fri Oct 2', 'Fri Oct 2' or 'Date TBA'. */
  dateLabel: string;
  versus: 'vs' | 'at';
  /** The registry team when the opponent is one of the site's teams; it draws the 32px monogram. */
  opponent: Team | undefined;
  /** `shortName` for a registry team, the source name for anyone else. */
  opponentName: string;
  /** '3-3-1 · 4th in El Camino' — registry opponents only, null for everyone else. */
  record: string | null;
}

export type NextCard =
  | (NextOpponent & {
      kind: 'game';
      game: Game;
      /** Venue name, where an off-campus game is, 'Neutral site' or '<City>, CA' — or null when we cannot say honestly. */
      place: string | null;
      earlier: EarlierMeeting | null;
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
    })
  | (NextOpponent & { kind: 'official'; fixture: OfficialFixture })
  /** A CCS league's crossover or play-in the team is seated in that MaxPreps has not listed yet (pendingPairingFor). */
  | (NextOpponent & { kind: 'pairing'; pairing: PendingPairing })
  | {
      kind: 'none';
      /** 'No more games on Archbishop Mitty’s published schedule.' (noMoreGamesSentence). */
      heading: string;
      /**
       * The league's end-of-season sentence (the team's own crossover or play-in, once played) and when the next game
       * comes.
       */
      body: string;
    };

/** The empty Next card's sentences (TeamNextGame), from the league copy and the team's own played pairing. */
function noneCard(team: Team, league: TeamLeagueCopy): Extract<NextCard, { kind: 'none' }> {
  let seasonEnd = league.seasonEndSentence;
  const played = league.postseasonKind === 'ccs-ladder' ? playedPairing(team) : null;
  if (played) {
    // 'The SCVAL league season ended Wed Oct 28 and Archbishop Mitty played the SCVAL crossover Thu Oct 29.'
    const cut = seasonEnd.search(/ and the \S+ (crossover|play-in) (is|runs|was) /);
    const ended = cut < 0 ? seasonEnd.replace(/\.$/, '') : seasonEnd.slice(0, cut);
    seasonEnd = `${ended} and ${team.name} played ${played.word} ${shortDate(played.dateKey)}.`;
  }
  return { kind: 'none', heading: noMoreGamesSentence(team.name), body: `${seasonEnd} ${league.bracketSentence}` };
}

/** 'Today · Fri Oct 2' when the day is `today` (getToday(), never the clock), else 'Fri Oct 2'. */
function dateLabelFor(dateKey: string, dateLocal: string, today: string): string {
  return dateKey === today ? `Today \u00b7 ${shortDate(dateLocal)}` : shortDate(dateLocal);
}

/**
 * The opponent's league standing in one line: '3-3-1 · 4th in El Camino', 'tied 7th in El Camino'
 * when the place is shared, 'no league results yet' before they have one (never 0-0-0). Only a
 * registry team has a standing; an opponent outside the registry gets null and the card prints
 * no line at all.
 *
 * The scope is league-aware: an opponent from the page's own league is placed in its division
 * heading (or the league's short name for a one-table league: '2nd in MCAL'); one from another
 * league names that league too ('4th in SCVAL El Camino'), so a cross-league opponent's place is
 * never read as a place in this team's table. A single-division league (PCAL, MCAL, EAL) never
 * gets a division label.
 */
export function opponentRecordLine(opponent: Team | undefined, leagueId: LeagueId): string | null {
  if (!opponent) return null;
  const standing = getStandingFor(opponent.slug);
  if (!standing || !standing.hasReportedResults) return 'no league results yet';
  const place = `${standing.tiebreak.shared ? 'tied ' : ''}${ordinal(standing.computed.place)}`;
  const heading = divisionHeading(opponent.division);
  const short = getLeague(opponent.league).shortName;
  const scope =
    opponent.league === leagueId ? (heading ?? short) : heading ? `${short} ${heading}` : short;
  return `${recordString(standing.computed)} \u00b7 ${place} in ${scope}`;
}

/**
 * The most recent FINAL against `opponent` before `before` (a dateLocal), worded through
 * describeGame so the glyphs obey the never-0-0 rule: 'Earlier: lost 0–7 at home, Sep 10'. A
 * meeting that was played and never scored, or cancelled, has no result to recall, so it is
 * skipped rather than printed as a dash.
 */
export function earlierMeeting(
  team: Team,
  opponent: Team | undefined,
  before: string,
): EarlierMeeting | null {
  if (!opponent) return null;
  const meetings = (getHeadToHead(team.slug, opponent.slug)?.games ?? []).filter(
    (g) => g.status === 'final' && g.dateLocal < before,
  );
  const game = meetings[meetings.length - 1];
  if (!game) return null;
  const display = describeGame(game, team.slug);
  const outcome = display.perspectiveOutcome;
  if (display.kind !== 'final' || !outcome) return null;
  const mineIsHome = game.home.slug === team.slug;
  const mine = mineIsHome ? display.home : display.away;
  const theirs = mineIsHome ? display.away : display.home;
  const verb = outcome === 'W' ? 'won' : outcome === 'L' ? 'lost' : 'tied';
  // A shootout win is worded in the words of the section whose rule decided it ('lost 1–1 on 1 v 1s'
  // for an EAL meeting, as this line has always read). Only a 'verified' section's game carries the
  // 'SO' tag here; a San Diego one is worded below. 'a shootout' is the generic fallback.
  const decider =
    display.deciderTag === 'F'
      ? ' by forfeit'
      : display.deciderTag === SPORT_TIEBREAK_TAG
        ? ` ${shootoutPhrases(tiebreakRuleOf(game).words).onPhrase}`
        : display.deciderTag
          ? ` in ${display.deciderTag}`
          : '';
  const where =
    game.site === 'neutral' ? 'at a neutral site' : mineIsHome ? 'at home' : 'away';
  // A section whose shootout is 'unverified' (San Diego: no tally anywhere, and si.com and the Section's
  // power rankings record Mt. Carmel–Poway, Sep 11, as 2-0 where MaxPreps has 0-0 marked W and L) gets no
  // 'SO' tag from describeGame, and this line never says a shootout decided it: "credited with the win
  // on a level 0–0 score" (shootoutPhrases(words, 'unverified')). So does a level playoff final outside a
  // shootout section, whose winner MaxPreps marks without saying how (tiebreakRuleOf).
  const rule = game.decider === 'SO' ? tiebreakRuleOf(game) : null;
  if (rule?.inference === 'unverified' && outcome !== 'T') {
    const phrases = shootoutPhrases(rule.words, rule.inference);
    const level = `a level ${mine.glyph}\u2013${theirs.glyph} score`;
    const what = outcome === 'W' ? `${phrases.wonOn} on ${level}` : `lost on ${level}`;
    return { contestId: game.contestId, text: `Earlier: ${what} ${where}, ${monthDay(game.dateLocal)}` };
  }
  return {
    contestId: game.contestId,
    text: `Earlier: ${verb} ${mine.glyph}\u2013${theirs.glyph}${decider} ${where}, ${monthDay(game.dateLocal)}`,
  };
}

/**
 * Where the next game is, in words, or nothing. A published venue name wins. Without one we only
 * say what we know: a neutral site is 'Neutral site'; a game its host plays off campus is at the school
 * or the place src/store/season/venue.ts `offCampusPlace` names, home and away alike; any other away game at a
 * registry school is played at that school, so its city ('Santa Clara, CA') is honest. When the official
 * schedule names the other school as host (`hostConflict`) the sources disagree on WHERE, so we print nothing
 * rather than pick one; a home game needs no line, and a host outside the registry has no city here.
 */
function placeLine(game: Game, team: Team): string | null {
  if (game.venue.name) return game.venue.name;
  if (game.provenance.hostConflict) return null;
  if (game.site === 'neutral') return 'Neutral site';
  const elsewhere = offCampusPlace(game);
  if (elsewhere) return elsewhere.school?.name ?? elsewhere.place;
  const mineIsHome = game.home.slug === team.slug;
  if (mineIsHome) return null;
  const host = game.home.slug ? getTeamBySlug(game.home.slug) : undefined;
  return host ? `${host.city}, CA` : null;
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
 * earlier than the game or fixture. `league`
 * is the page's league copy: an opponent's record line is scoped against it (opponentRecordLine).
 */
export function buildNextCard(
  team: Team,
  next: Game | null,
  officialFixtures: readonly OfficialFixture[],
  today: string,
  league: TeamLeagueCopy,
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
      dateLabel: dateLabelFor(pairing.dateKey, pairing.dateKey, today),
      versus: pairing.versus,
      opponent: pairing.opponent,
      opponentName: pairing.opponentName,
      record: opponentRecordLine(pairing.opponent, league.id),
    };
  }
  if (next) {
    const mineIsHome = next.home.slug === team.slug;
    const side = mineIsHome ? next.away : next.home;
    const opponent = side.slug ? getTeamBySlug(side.slug) : undefined;
    let officialBefore: Extract<NextCard, { kind: 'game' }>['officialBefore'] = null;
    if (fixture && !next.isDateTba && fixture.dateKey < next.dateKey) {
      const { versus, opponentName } = fixtureOpponent(fixture, team);
      officialBefore = {
        dateLabel: dateLabelFor(fixture.dateKey, fixture.dateKey, today),
        timeLabel: fixture.time ? timeOfDayPT(`${fixture.dateKey}T${fixture.time}`) : null,
        versus,
        opponentName,
      };
    }
    return {
      kind: 'game',
      game: next,
      dateLabel: next.isDateTba ? 'Date TBA' : dateLabelFor(next.dateKey, next.dateLocal, today),
      versus: describeGame(next, team.slug).versus ?? 'vs',
      opponent,
      opponentName: opponent ? opponent.shortName : side.name,
      record: opponentRecordLine(opponent, league.id),
      place: placeLine(next, team),
      earlier: earlierMeeting(team, opponent, next.dateLocal),
      chips: nextChips(next),
      officialBefore,
    };
  }
  if (fixture) {
    const { versus, opponent, opponentName } = fixtureOpponent(fixture, team);
    return {
      kind: 'official',
      fixture,
      dateLabel: dateLabelFor(fixture.dateKey, fixture.dateKey, today),
      versus,
      opponent,
      opponentName,
      record: opponentRecordLine(opponent, league.id),
    };
  }
  return noneCard(team, league);
}
