/**
 * What a postseason game is called and what it counts for, by the kind of postseason its tag names: a league's
 * tournament, an unbracketed regional, a crossover or play-in, a section's playoffs, or an event no section runs.
 */

import type { LeagueConfig } from '../../../catalog/leagues/config/shape';
import { getSection } from '../../../catalog/leagues/leagues';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { SHOOTOUT_NOTE, mayHideShootout } from '../../../domain/postseason/league-tournament';
import { withLocationRound } from '../../../domain/postseason/round-from-venue';
import type { Game } from '../../../model/game';
import type { TournamentGame } from '../../../model/postseason';
import { getLeagueTournament } from '../../../store/season/postseason';
import { postseasonTagOf, unbracketedEventName } from '../../shared/games/game-kind';
import type { CountsAs } from './counts-as';

/**
 * A league tournament's round as a label word ('MCAL semifinal'); /playoffs' "This week" strip says it the same way.
 */
export const ROUND_WORD: Readonly<Record<TournamentGame['round'], string>> = {
  'play-in': 'play-in',
  quarterfinal: 'quarterfinal',
  semifinal: 'semifinal',
  final: 'final',
};

/** The MCAL bracket slot this contest filled, when `getLeagueTournament` matched it. */
function tournamentSlot(game: Game, league: LeagueConfig): TournamentGame | null {
  if (league.postseason.kind !== 'league-tournament') return null;
  const t = getLeagueTournament(league.id);
  const all = [...(t.playIn ? [t.playIn] : []), ...t.games];
  return all.find((tg) => tg.game?.contestId === game.contestId) ?? null;
}

interface PostseasonView {
  contextLabel: string;
  countsAs: CountsAs;
  notes: string[];
}

export function postseasonView(game: Game, league: LeagueConfig | null): PostseasonView | null {
  const tag = game.postseason;
  if (!tag) return null;
  if (tag.kind === 'mcal-tournament' && league && league.postseason.kind === 'league-tournament') {
    const slot = tournamentSlot(game, league);
    const label = slot ? `${league.shortName} ${ROUND_WORD[slot.round]}` : league.postseason.name;
    const sentence = `${league.postseason.name} game — it does not count in the league table.`;
    const notes = [sentence];
    // A game recorded from a cited correction says so in its score note (scoreNoteFor), once.
    const shootout = game.provenance.resultCorrection ? null : (slot?.note ?? (mayHideShootout(game) ? SHOOTOUT_NOTE : null));
    if (shootout) notes.push(shootout);
    return {
      contextLabel: label,
      countsAs: { label, detail: sentence, classificationNote: null },
      notes,
    };
  }
  if (tag.kind === 'league-postseason' && league && league.postseason.kind === 'unbracketed-tournament') {
    // The EAL Super Regional: a counted-nowhere game with no bracket slot to name. The round, when the row's own
    // location field names one ('Semi Final', 'Championship Final': MaxPreps' 2025 rows,
    // src/domain/postseason/round-from-venue.ts), joins the label, 'EAL Super Regional semifinal', as an MCAL slot's
    // does; with none, the event's name alone.
    const sentence = `${league.postseason.name} game — it does not count in the league table.`;
    const label = withLocationRound(unbracketedEventName(league.shortName, league.postseason.name), game.venue.text);
    return {
      contextLabel: label,
      countsAs: { label, detail: sentence, classificationNote: null },
      notes: [sentence],
    };
  }
  if ((tag.kind === 'scval-crossover' || tag.kind === 'bval-play-in') && league) {
    // 'SCVAL play-in' for the 4th-place play-in, which carries the crossover's tag
    // (src/store/season/postseason-round-label.ts).
    const label = postseasonTagOf(game) ?? `${league.shortName} ${tag.kind === 'scval-crossover' ? 'crossover' : 'play-in'}`;
    const sentence = `${league.shortName} postseason game — it does not count in the league table.`;
    return {
      contextLabel: label,
      countsAs: { label, detail: sentence, classificationNote: null },
      notes: [sentence],
    };
  }
  if (tag.kind === 'section-playoffs') {
    // The San Diego Section's playoffs (Green Book 2026-27 Bylaw 2000.1): one tournament across the City, North County
    // and Metro conferences, so one label whether or not the two sides share a conference (src/domain/games/classify.ts
    // tags it; its leagueId is null across conferences, so the name comes from the sides).
    const name = postseasonTagOf(game);
    if (name) {
      const sentence = `${name} game — it does not count in the league table.`;
      return {
        contextLabel: name,
        countsAs: { label: name, detail: sentence, classificationNote: null },
        notes: [sentence],
      };
    }
  }
  if (tag.kind === 'ccs') {
    const sentence = 'CCS playoff game — it does not count in any league table.';
    return {
      contextLabel: 'CCS',
      countsAs: { label: 'CCS playoff game', detail: sentence, classificationNote: null },
      notes: [sentence],
    };
  }
  if (tag.kind === 'outside-tournament') {
    // The Southern Section's Tournament of Champions (SectionConfig.outsideTournament): the event's own name,
    // its organizer, and that no CIF section runs it (DESIGN §24.13). The sides' section carries the event.
    const event = [game.home, game.away]
      .map((side) => (side.slug ? getTeamBySlug(side.slug) : undefined))
      .map((team) => (team ? getSection(team.section).outsideTournament : null))
      .find((e) => e !== null) ?? null;
    if (event) {
      const label = `${event.name} game`;
      const sentence = `${event.name} game (${event.organizer}, not a CIF event) — it does not count in any league table.`;
      return {
        contextLabel: event.name,
        countsAs: { label, detail: sentence, classificationNote: null },
        notes: [sentence],
      };
    }
  }
  const sentence = 'Postseason game — it does not count in any league table.';
  return {
    contextLabel: 'Postseason',
    countsAs: { label: 'Postseason game', detail: sentence, classificationNote: null },
    notes: [sentence],
  };
}
