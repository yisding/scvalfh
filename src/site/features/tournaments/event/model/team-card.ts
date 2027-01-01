/**
 * A team's card: its record, its place, its last result and next game, and whether more games are ahead that the feed
 * has not put it in yet. The event's own page and the team's print it, and a club's page reads it for Next.
 */
import { recordString } from '../../../../../domain/games/record-words';
import type { QualifyModel } from './qualify-model';
import type { EventModel, TeamRef } from './event-model';
import { teamRef } from './event-model';
import { fedBy } from './placement-path';
import type { PlaceModel } from './pools';
import { placeOf, poolComplete } from './pools';
import { sidePlays, sidesOf } from './sides';
import type { TeamGameModel } from './team-games';
import { teamGames } from './team-games';

export interface TeamCardModel {
  team: TeamRef;
  /** '2-1-0' over every game with a score (gameRecord), once the team has one. */
  record: string | null;
  place: PlaceModel | null;
  last: TeamGameModel | null;
  /** The first game without a final score (live or to come). */
  next: TeamGameModel | null;
  /** A curated note on the team (national-clubs.json, the event's teamNotes). */
  note: string | null;
  /**
   * Its place in its pool feeds a placement game TourneyMachine has not put the team in yet: any place of the pool's
   * while the pool plays, the team's own, or each it is tied for, once the pool is complete.
   */
  placementAhead: boolean;
  /**
   * The number of a placement game of the team's ('B1') whose winner or loser plays on in a game TourneyMachine has
   * not put the team in yet: its schedule is not over, whatever `next` says. Null otherwise.
   */
  fedAhead: string | null;
  /**
   * At a qualifier (the NITQ's), whether the team has gone on to the NIT
   * (src/site/features/tournaments/event/qualify-view.ts `cardOf` fills it); null at any other event.
   */
  qualify?: QualifyModel | null;
}

/**
 * A team's record at the event: every final game, those after its pool and exhibitions among them, a level one a tie
 * (DESIGN §74.5), so it is what the results listed under it add up to. TourneyMachine's own record, which the pool
 * tables print, counts the pool's games alone.
 */
export function gameRecord(m: EventModel, teamId: string): string | null {
  const r = { w: 0, l: 0, t: 0 };
  for (const g of m.gamesOfTeam.get(teamId) ?? []) {
    if (g.status !== 'final' || g.score === null) continue;
    const own = sidesOf(m, g).find((s) => sidePlays(s) && s.team!.id === teamId);
    r[own?.result === 'won' ? 'w' : own?.result === 'lost' ? 'l' : 't'] += 1;
  }
  return r.w + r.l + r.t > 0 ? recordString(r) : null;
}

export function teamCard(m: EventModel, teamId: string): TeamCardModel {
  const team = m.teamById.get(teamId)!;
  const games = teamGames(m, teamId);
  // A placement game the team is in that feeds another, where no fed side names the team yet. Once it is decided
  // only the team's own outcome counts (a loser whose game feeds its winner alone is done); a level one keeps both.
  const feeding = (m.gamesOfTeam.get(teamId) ?? []).find((g) => {
    if (g.kind !== 'placement') return false;
    const fed = fedBy(m, g);
    if (fed.length === 0 || fed.some((f) => f.game.sides[f.side].teamId === teamId)) return false;
    const own = sidesOf(m, g).find((side) => side.team?.id === teamId);
    const outcome = own?.result === 'won' ? 'winner' : own?.result === 'lost' ? 'loser' : null;
    return fed.some((f) => f.game.sides[f.side].teamId === null && (outcome === null || f.game.sides[f.side].from!.outcome === outcome));
  });
  const club = m.clubBySlug.get(m.clubOfTeam.get(teamId)!)!;
  const place = placeOf(m, teamId);
  const open = (p: number) => place === null || !poolComplete(m, team.poolId) || (p >= place.first && p <= place.last);
  return {
    team: teamRef(m, teamId),
    record: gameRecord(m, teamId),
    place,
    last: games.filter((g) => g.status === 'final').at(-1) ?? null,
    next: m.over ? null : (games.find((g) => g.status !== 'final') ?? null),
    note: club.teamNotes[teamId] ?? null,
    placementAhead:
      !m.over &&
      !games.some((g) => g.kind === 'placement') &&
      (m.placementOfDivision.get(team.divisionKey) ?? []).some((g) => g.sides.some((s) => s.source?.poolId === team.poolId && open(s.source.place))),
    fedAhead: m.over ? null : (feeding?.number ?? null),
  };
}
