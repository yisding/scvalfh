/** A team's own games, each from its side: the opponent, the W, L or T, the score with its own goals first. */
import { EN_DASH } from '../../../../../core/words';
import type { FestivalGame } from '../../../../../domain/tournaments/event-file-schema';
import { placementNouns } from '../../../../../domain/tournaments/live-events';
import { clockET, dayPartsET, whenET } from '../event-time';
import type { EventModel, TeamRef } from './event-model';
import { divisionHref, fieldName, gameAnchor, teamRef } from './event-model';
import { crossoverLabel } from './game-rows';
import { finalLabel } from './placement-bracket';
import type { SideModel } from './sides';
import { SHOOTOUT_WORDS, isShootoutTie, sidePlays, sidesOf } from './sides';

export type ChipLetter = 'W' | 'L' | 'T';

export interface TeamGameModel {
  key: number;
  number: string;
  kind: FestivalGame['kind'];
  status: FestivalGame['status'];
  /** ['Thu', 'Nov 26']. */
  day: readonly [weekday: string, date: string];
  /** '8:00 AM'. */
  time: string;
  /** 'Sat Nov 28, 9:00 AM ET'. */
  when: string;
  field: string;
  /** The team this row reads from. */
  team: TeamRef;
  /** The other side: a team, or a placement slot. */
  opponent: SideModel;
  chip: ChipLetter | null;
  /** '2–1', own goals first, for a live or final game. */
  score: string | null;
  /** 'Shoot-out, result not posted', 'Exhibition', '1st-place final · B3'. Never "Live": the row says that from `status`. */
  note: string | null;
  bracketHref: string | null;
  /** The link's word: 'Finals', or the NITQ's 'Crossovers' (src/domain/tournaments/live-events.ts placementNouns). */
  placementTitle: string;
}

export function teamGame(m: EventModel, game: FestivalGame, teamId: string): TeamGameModel {
  const sides = sidesOf(m, game);
  // The team's side as it resolves, not the raw teamId: an unfilled placement side settled by a final pool table
  // is the team's too, and its score and chip read from it.
  const i = sidePlays(sides[0]) && sides[0].team!.id === teamId ? 0 : 1;
  const own = sides[i];
  const opponent = sides[1 - i];
  let chip: ChipLetter | null = null;
  if (game.status === 'final' && game.score) chip = own.result === 'won' ? 'W' : own.result === 'lost' ? 'L' : 'T';
  const division = m.divisionByKey.get(game.divisionKey)!;
  const note = [
    game.kind === 'placement' ? `${finalLabel(game, m.event.placementWord)} · ${game.number}` : null,
    game.kind === 'crossover' ? `Crossover, ${crossoverLabel(m, game)}: not in the pool table` : null,
    isShootoutTie(m, game) ? SHOOTOUT_WORDS : null,
    game.exhibition ? 'Exhibition' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    key: game.key,
    number: game.number,
    kind: game.kind,
    status: game.status,
    day: dayPartsET(game.startUtc),
    time: clockET(game.startUtc),
    when: whenET(game.startUtc),
    field: fieldName(m, game.fieldId),
    team: teamRef(m, teamId),
    opponent,
    chip,
    score: game.score && game.status !== 'scheduled' ? `${game.score[i]}${EN_DASH}${game.score[1 - i]}` : null,
    note: note || null,
    bracketHref: game.kind === 'placement' ? `${divisionHref(division.slug, m.base)}#${gameAnchor(game.number)}` : null,
    placementTitle: placementNouns(m.event).title,
  };
}

export function teamGames(m: EventModel, teamId: string): TeamGameModel[] {
  return (m.gamesOfTeam.get(teamId) ?? []).map((g) => teamGame(m, g, teamId));
}
