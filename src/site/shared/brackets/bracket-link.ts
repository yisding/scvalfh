/**
 * Where a postseason game sits on /playoffs: one link per game to its card in the bracket that holds
 * it, so a reader on a game row, a game page, the "This week" strip or a team page can see where things stand.
 * Every surface asks `getBracketLink(game)`; nothing else knows the anchors.
 *
 * The anchors, each drawn once on /playoffs (a card drawn twice, once per breakpoint, cannot be a fragment
 * target: the hidden twin never scrolls, so the CCS links land on the division):
 *   - a CCS game: its division's path, `#ccs-division-1` (src/site/features/playoffs/CcsBracket.tsx; `#bracket-1` while
 *     a path's division is unproven), 'CCS bracket';
 *   - a pool game of a CCS division played as a round robin (basketball's Open Division): its section,
 *     `#ccs-open-division-round-robin` (src/site/shared/brackets/RoundRobin.tsx), 'CCS round robin';
 *   - a game of a championship MaxPreps publishes whole (volleyball's CCS divisions and the CIF State divisions our
 *     teams play in): its own card, `#ccs-division-1-<matchup>` / `#cif-division-iii-<matchup>`
 *     (src/site/shared/brackets/PublishedBrackets.tsx), 'CCS bracket' / 'CIF State bracket';
 *   - a San Diego Section game: its card, `#sds-<division>-<round>-<card>` (src/site/shared/brackets/BracketView.tsx
 *     BracketView `idPrefix`), 'Section bracket';
 *   - a league tournament's game (MCAL): its slot, `#mcal-qf-1` (src/site/features/playoffs/LeagueTournament.tsx),
 *     'MCAL bracket';
 *   - a CCS league's crossover or play-in: its pairing card, `#scval-crossover-1`, `#bval-play-in`
 *     (src/site/features/playoffs/LeaguePairings.tsx), 'SCVAL crossovers' / 'BVAL play-in';
 *   - an unbracketed league's game (the EAL's Super Regional): its day, `#eal-results-2026-10-31`, 'Super Regional
 *     results' (the Section publishes no bracket, so the word is never used for it);
 *   - the outside tournament's game (the Tournament of Champions): its day, `#toc-2026-10-29`, 'Tournament of
 *     Champions games' (no bracket is published for it either).
 * A game the index does not hold yet (a bracket card MaxPreps has not joined) falls back to the bracket's section.
 * No label carries a seed word (SEED_CLAIM) or a CCS word on a non-CCS game (assert-copy forbidCcs): only a 'ccs'
 * game's link says CCS.
 *
 * Reads src/store/season/ once and memoizes the index for the build; it imports nothing from src/site/shared/games or
 * src/site/features/game, so GameRow and the game page may call it without a cycle.
 */

import { getCcsSeeds } from '../../../store/postseason/ccs-bracket';
import { getGames } from '../../../store/season/games';
import { getLeaguePairings, getLeagueTournament, getPlayoffsOrNull } from '../../../store/season/postseason';
import { getToday } from '../../../store/season/snapshot';
import { getTournamentLeagueIds } from '../../../store/season/leagues';
import { CCS_LEAGUE_IDS, getLeague, getSection } from '../../../catalog/leagues/leagues';
import { getSdsBrackets } from '../../../store/season/sds-brackets';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { ContestId } from '../../../model/ids';
import type { Game } from '../../../model/game';
import { buildBrackets } from './bracket-model';
import { ccsRoundRobins } from './round-robin-view';
import { bracketLinkLabel, tournamentBracketsView, uncoveredBracketGames } from './published-brackets-view';

export interface BracketLink {
  /** '/playoffs#ccs-division-2' */
  href: string;
  /** 'CCS bracket', 'Section bracket', 'MCAL bracket', 'SCVAL crossovers', 'Super Regional results'. */
  label: string;
  /** A CCS game's division path, 'CCS Division 2' (or 'Bracket 1' while unproven); absent for any other game. */
  division?: string;
  /** The game's round as its bracket heads it, 'Semifinals', 'Final'; absent when the bracket names none. */
  round?: string;
  /** A CCS game's seeds from the bracket (the owner file); absent for any other game. */
  seeds?: { away: number | null; home: number | null };
}

let index: Map<ContestId, BracketLink> | null = null;

function buildIndex(): Map<ContestId, BracketLink> {
  const out = new Map<ContestId, BracketLink>();
  // A build with no CCS block (the VAL: snapshot.playoffs null) has no CCS path or stored bracket to index; its league
  // tournament's games are indexed below like every league's.
  const playoffs = getPlayoffsOrNull();
  if (playoffs !== null) {
    // The paths /playoffs draws: the CCS games no stored bracket holds (published-brackets-view.ts).
    for (const path of buildBrackets({ ...playoffs, games: uncoveredBracketGames(playoffs) }, getCcsSeeds())) {
      for (const round of path.rounds) {
        for (const card of round.cards) {
          if (card.kind === 'game') {
            out.set(card.game.contestId, {
              href: `/playoffs#${path.id}`,
              label: 'CCS bracket',
              division: path.name,
              round: round.key === 'other' ? undefined : round.name,
              seeds: card.seeds,
            });
          }
        }
      }
    }
    // A division played as a round robin (basketball's Open Division): its section, where its pool tables are.
    for (const view of ccsRoundRobins(playoffs.games, playoffs.bracketUrl)) {
      for (const g of [...view.pools.flatMap((pool) => pool.games), ...(view.final ? [view.final] : [])]) {
        out.set(g.key, { href: `/playoffs#${view.id}`, label: 'CCS round robin', division: view.name });
      }
    }
    // A championship MaxPreps publishes whole (volleyball): the game's own card in its division's bracket, which
    // replaces the by-round path above. A CIF State game ('other': no bracket of the CCS's) is found only here.
    for (const bracket of tournamentBracketsView(playoffs.brackets, getGames(), getToday()).brackets) {
      for (const round of bracket.rounds) {
        for (const tie of round.ties) {
          if (tie.contestId === null) continue;
          out.set(tie.contestId, {
            href: `/playoffs#${tie.id}`,
            label: bracketLinkLabel(bracket.event),
            division: bracket.name,
            round: round.name,
            ...(tie.gameSeeds ? { seeds: tie.gameSeeds } : {}),
          });
        }
      }
    }
  }
  for (const division of getSdsBrackets() ?? []) {
    for (const round of division.rounds) {
      for (const card of round.cards) {
        if (card.game) out.set(card.game.contestId, { href: `/playoffs#sds-${card.id}`, label: 'Section bracket', round: round.name });
      }
    }
  }
  for (const id of getTournamentLeagueIds()) {
    const t = getLeagueTournament(id);
    const short = getLeague(id).shortName;
    for (const tg of [...(t.playIn ? [t.playIn] : []), ...t.games]) {
      if (tg.game) out.set(tg.game.contestId, { href: `/playoffs#${id}-${tg.id}`, label: `${short} bracket` });
    }
  }
  for (const id of CCS_LEAGUE_IDS) {
    const short = getLeague(id).shortName;
    for (const p of getLeaguePairings(id)) {
      if (p.game) out.set(p.game.contestId, { href: `/playoffs#${p.id}`, label: p.isPlayIn ? `${short} play-in` : `${short} crossovers` });
    }
  }
  return out;
}

/**
 * The section's outside tournament a game belongs to, from its registry sides (src/site/shared/games/game-kind.ts reads
 * it alike).
 */
function outsideEvent(game: Pick<Game, 'home' | 'away'>) {
  for (const side of [game.home, game.away]) {
    const team = side.slug ? getTeamBySlug(side.slug) : undefined;
    const event = team ? getSection(team.section).outsideTournament : null;
    if (event) return event;
  }
  return null;
}

/**
 * The game's place on /playoffs, or null for a game that is no postseason game (or an 'other' tag in no bracket the
 * site draws).
 */
export function getBracketLink(game: Pick<Game, 'contestId' | 'postseason' | 'dateKey' | 'home' | 'away'>): BracketLink | null {
  const tag = game.postseason;
  if (!tag) return null;
  index ??= buildIndex();
  const known = index.get(game.contestId);
  if (known) return known;
  switch (tag.kind) {
    case 'other':
      return null;
    case 'ccs':
      return { href: '/playoffs#bracket', label: 'CCS bracket' };
    case 'section-playoffs':
      return getSdsBrackets() ? { href: '/playoffs#sds-bracket', label: 'Section bracket' } : { href: '/playoffs#sds-playoffs', label: 'Section playoffs' };
    case 'mcal-tournament':
      return tag.leagueId ? { href: `/playoffs#${tag.leagueId}-bracket`, label: `${getLeague(tag.leagueId).shortName} bracket` } : null;
    case 'scval-crossover':
    case 'bval-play-in':
      return tag.leagueId ? { href: `/playoffs#${tag.leagueId}-pairings`, label: `${getLeague(tag.leagueId).shortName} pairings` } : null;
    case 'league-postseason': {
      if (!tag.leagueId) return null;
      const ps = getLeague(tag.leagueId).postseason;
      if (ps.kind !== 'unbracketed-tournament') return null;
      // With the day's game schedule in config the event is drawn as a bracket (OutsideTournamentBracket,
      // `#<league>-bracket`).
      if (ps.bracket) return { href: `/playoffs#${tag.leagueId}-bracket`, label: `${ps.name} bracket` };
      return { href: `/playoffs#${tag.leagueId}-results-${game.dateKey}`, label: `${ps.name} results` };
    }
    case 'outside-tournament': {
      const event = outsideEvent(game);
      if (!event) return null;
      // Drawn as a bracket from its results (OutsideTournamentConfig.bracket; `#<event>-bracket`), else by day.
      if (event.bracket) return { href: `/playoffs#${event.id}-bracket`, label: `${event.name} bracket` };
      return { href: `/playoffs#${event.id}-${game.dateKey}`, label: `${event.name} games` };
    }
  }
  return null;
}
