/**
 * A league's own tournament (MCAL's; the VAL's) as seeds, a play-in and rounds (docs/LEAGUE-RULES.md, "MCAL"): `buildTournamentView` turns the
 * engine's `LeagueTournamentProjection` into what LeagueTournament.tsx and the OG card draw. A slot nobody holds yet reads
 * `TBD` or the written rule, never blank. tournament-league.ts feeds it from the store. Pure: held by
 * tests/site/features/playoffs/league-tournament-view.test.ts.
 */

import { getLeague } from '../../../catalog/leagues/leagues';
import { leagueClockPT, shortDate } from '../../../core/dates';
import { EM_DASH, listWords, ordinal } from '../../../core/words';
import { fixedSiteHost, tournamentGameWinner } from '../../../domain/postseason/league-tournament';
import { orderNoun, orderValueShort } from '../../../domain/standings/order';
import type { Game, StreetAddress } from '../../../model/game';
import type { TeamSlug } from '../../../model/ids';
import type {
  CrossoverSeat,
  LeagueTournamentProjection,
  TournamentGame,
  TournamentSlot,
} from '../../../model/postseason';
import type { Standing } from '../../../model/standings';
import type { Team } from '../../../model/team';
import { mapsSearchHref } from '../../words/maps-search-href';
import { ladderLineAfter, ladderRow } from '../standings/ladder-line';
import { sharedGroupNotes } from './tie-notes';

export interface TournamentSlotView {
  /** The seed number shown before the name, or null (a rule or a winner-of slot). */
  seed: number | null;
  /** 'Marin Catholic', 'Redwood or Tamalpais', 'TBD', 'Lowest-ranked remaining seed', 'Play-in winner'. */
  text: string;
  /** Teams named by the slot (one when settled; several when level; none for TBD or a rule). */
  teams: Team[];
  /** Nothing is known about this slot yet (renders `TBD`). */
  tbd: boolean;
}

export interface TournamentGameView {
  id: TournamentGame['id'];
  round: TournamentGame['round'];
  dateKey: string;
  dateLabel: string;
  timeLabel: string;
  /**
   * The host side: the higher seed's field, or at a fixed site the slot whose team IS the site team (the 2026 final:
   * 1 Tamalpais, at Tamalpais). At a fixed site neither team calls home, the better seed.
   */
  home: TournamentSlotView;
  away: TournamentSlotView;
  /**
   * 'at' (the higher seed's field, or a fixed site that is one finalist's own: src/domain/postseason/league-tournament.ts fixedSiteHost) or
   * 'vs' (a fixed site neither finalist calls home). The final reads '3 Redwood at 1 Tamalpais', the game page's words.
   */
  connector: 'at' | 'vs';
  /** '5 Convent at 4 Marin Catholic' — what the page prints. */
  line: string;
  /**
   * The side that won the matched game (src/domain/postseason/league-tournament.ts tournamentGameWinner: the higher score, else the side MaxPreps marks
   * W), as this view's `home`/`away`; null with no result or a level game with no W flag. The bracket marks it with
   * the site's winner rule (600 weight and the 2px left rule, DESIGN §8 accessibility).
   */
  winner: 'home' | 'away' | null;
  /**
   * The result for the game's sr-only sentence: 'Redwood won and advances to the final.' / 'Tamalpais wins the MCAL
   * tournament.'; null with no winner.
   */
  outcome: string | null;
  /** 'Tamalpais' for a fixed site; null = the home seed's field. */
  site: string | null;
  note: string | null;
  game: Game | null;
}

export interface TournamentRoundView {
  round: Exclude<TournamentGame['round'], 'play-in'>;
  /** 'Quarterfinals' | 'Semifinals' | 'Final' */
  title: string;
  dateKey: string;
  /** 'Mon Oct 26 · 4 PM PT' / 'Fri Oct 30 · 4 PM PT · at Tamalpais' */
  meta: string;
  /** The round's start time from config ('4 PM PT'), every game of a round sharing it. */
  time: string;
  /**
   * The fixed site's where and how much (the final at Tamalpais): the venue, one address line, the Directions
   * link and the league's admission sentence with its source; null for a round at the higher seed's field.
   */
  venue: { name: string; addressLine: string; directionsHref: string; admission: string | null; admissionSource: string | null } | null;
  games: TournamentGameView[];
}

export interface SeedRowView {
  team: Team;
  standing: Standing;
  /** A shared place renders level: `T6`, with "tied for 6th" spoken. */
  shared: boolean;
  /** '4/16 GP' — counted of scheduled league games. */
  gpText: string;
  /** '12 pts', or an em dash for a team with nothing reported. */
  ptsText: string;
  /** The ladder label (written words), or 'No results reported'. */
  label: string;
}

export interface TournamentView {
  status: LeagueTournamentProjection['status'];
  /** 'If the season ended today' while projected; null once seeded. */
  seedsMeta: string | null;
  seedRows: SeedRowView[];
  /** 1-based row index after which the labelled tournament line sits; 0 ⇒ none. */
  lineAfter: number;
  lineLabel: string | null;
  /** The play-in spelled out, or null when none is needed. */
  playInSentence: string | null;
  playIn: TournamentGameView | null;
  rounds: TournamentRoundView[];
  /** Tie footnotes plus the engine's notes (a 2-0 sweep that settles the last place). */
  notes: string[];
  /**
   * While too few league games are in for the table to seed anyone (src/store/season/postseason.ts isPlayoffPictureReady), the sentence
   * the seeds section prints in place of its table; null once it may.
   */
  pictureNote: string | null;
}

export interface TournamentInput {
  projection: LeagueTournamentProjection;
  /** The league's table in place order, with each row's team, counted/scheduled games and written status. */
  /**
   * `scheduled` is the division's gamesPerTeam: null only for a league with no fixed schedule (the
   * Sunset), which has no tournament, so a seed row then reads the bare count.
   */
  rows: ReadonlyArray<{ team: Team; standing: Standing; counted: number; scheduled: number | null; label: string }>;
  /** Slug → team, for bracket slots. */
  teamOf: (slug: TeamSlug) => Team | undefined;
  /** The league's last tournament place (MCAL 6). */
  lastPlace: number;
  /**
   * `ladderLine` of the league's (single) division. A league tournament always has one (assertLeagues);
   * the type is config's, where null means "no line" (only an unbracketed league, which has no bracket).
   */
  ladderLine: { after: number; label: string } | null;
  /**
   * The final's fixed site from config (the host school's slug, venue, admission) with the site school's address
   * from src/catalog/schools/table; omitted ⇒ the round
   * shows no venue block and the final reads 'vs' (no host known). The slug makes the final 'at' when the site team
   * is a finalist (src/domain/postseason/league-tournament.ts fixedSiteHost).
   */
  finalSite?: { slug?: TeamSlug; venue: string; address: StreetAddress; admission: string | null; admissionSource: string | null };
  /** TournamentView.pictureNote: the too-early sentence, or null (the default) once the table may seed. */
  pictureNote?: string | null;
}

/** A bracket round's title, for the page's round headers and the OG card's round line alike. */
export const ROUND_TITLES: Readonly<Record<TournamentRoundView['round'], string>> = {
  quarterfinal: 'Quarterfinals',
  semifinal: 'Semifinals',
  final: 'Final',
};

function seatTeams(seat: CrossoverSeat, teamOf: TournamentInput['teamOf']): Team[] {
  return seat.flatMap((s) => {
    const t = teamOf(s.slug);
    return t ? [t] : [];
  });
}

/** One bracket slot in words. A seat nobody holds yet reads `TBD`, never blank. */
export function slotView(
  slot: TournamentSlot,
  teamOf: TournamentInput['teamOf'],
  seeds: LeagueTournamentProjection['seeds'] = [],
): TournamentSlotView {
  if (slot.kind === 'rule') return { seed: null, text: slot.text, teams: [], tbd: false };
  if (slot.kind === 'winner-of') {
    // The play-in winner takes the contested seat: name the seed and both contenders.
    if (slot.gameId === 'play-in') {
      const contested = seeds.find((s) => s.seat.length > 1);
      const teams = contested ? seatTeams(contested.seat, teamOf) : [];
      return {
        seed: contested?.seed ?? null,
        text: teams.length > 1 ? `${slot.label} (${listWords(teams.map((t) => t.shortName), 'or')})` : slot.label,
        teams,
        tbd: false,
      };
    }
    return { seed: null, text: slot.label, teams: [], tbd: false };
  }
  const teams = seatTeams(slot.seat, teamOf);
  if (teams.length === 0) return { seed: slot.seed, text: 'TBD', teams: [], tbd: true };
  return { seed: slot.seed, text: listWords(teams.map((t) => t.shortName), 'or'), teams, tbd: false };
}

function slotLabel(v: TournamentSlotView): string {
  return v.seed !== null ? `${v.seed} ${v.text}` : v.text;
}

/** The round a game's winner goes on to; null after the final. */
const NEXT_ROUND: Readonly<Record<TournamentGame['round'], TournamentRoundView['round'] | null>> = {
  'play-in': 'quarterfinal',
  quarterfinal: 'semifinal',
  semifinal: 'final',
  final: null,
};

/**
 * One bracket game in words. `siteSlug` is the fixed site's own team (config `finalSite.slug`): when that team is in
 * the game the line is visitor at host, as at any other round and on the game page ('3 Redwood at 1 Tamalpais');
 * a fixed site neither finalist calls home lists the better seed first with 'vs'. `tournamentName` ('MCAL
 * tournament') names what the final's winner wins in the sr-only sentence.
 */
export function tournamentGameView(
  tg: TournamentGame,
  teamOf: TournamentInput['teamOf'],
  seeds: LeagueTournamentProjection['seeds'] = [],
  siteSlug: TeamSlug | null = null,
  tournamentName: string | null = null,
): TournamentGameView {
  const host = fixedSiteHost(tg, siteSlug);
  // The view's `home` is the host: at a fixed site the site team's slot, whichever seed it holds.
  const [homeSlot, awaySlot] = host === 'away' ? [tg.away, tg.home] : [tg.home, tg.away];
  const home = slotView(homeSlot, teamOf, seeds);
  const away = slotView(awaySlot, teamOf, seeds);
  const connector = tg.site !== null && host === null ? 'vs' : 'at';
  const winnerSlug = tournamentGameWinner(tg);
  const holds = (v: TournamentSlotView) => winnerSlug !== null && v.teams.length === 1 && v.teams[0].slug === winnerSlug;
  const winner = holds(home) ? 'home' : holds(away) ? 'away' : null;
  let outcome: string | null = null;
  if (winner !== null) {
    const name = (winner === 'home' ? home : away).teams[0].shortName;
    const next = NEXT_ROUND[tg.round];
    if (next !== null) outcome = `${name} won and advances to the ${ROUND_TITLES[next].toLowerCase()}.`;
    else if (tournamentName) outcome = `${name} wins the ${tournamentName}.`;
  }
  return {
    id: tg.id,
    round: tg.round,
    dateKey: tg.date,
    dateLabel: shortDate(tg.date),
    timeLabel: leagueClockPT(tg.time),
    home,
    away,
    connector,
    // A neutral fixed site lists the better seed first ('1 Archie Williams vs 2 Redwood'); otherwise visitor at host.
    line: connector === 'vs' ? `${slotLabel(home)} vs ${slotLabel(away)}` : `${slotLabel(away)} at ${slotLabel(home)}`,
    winner,
    outcome,
    site: tg.site,
    note: tg.note,
    game: tg.game,
  };
}

/**
 * The /playoffs/<league> view: seeds 1..N from the table with the labelled tournament line, the
 * play-in spelled out, and the bracket as vertical rounds (quarterfinals, semifinals, final).
 */
export function buildTournamentView(input: TournamentInput): TournamentView {
  const { projection: p, rows, teamOf, lastPlace, ladderLine, finalSite } = input;
  const seedRows: SeedRowView[] = rows.map(({ team, standing, counted, scheduled, label }) => ({
    team,
    standing,
    shared: standing.tiebreak.shared,
    gpText: scheduled === null ? `${counted} GP` : `${counted}/${scheduled} GP`,
    ptsText: standing.hasReportedResults ? orderValueShort(getLeague(p.leagueId).rules, standing.computed) : EM_DASH,
    label: standing.hasReportedResults ? label : 'No results reported',
  }));

  // The standings tables' own rule (ladderLineAfter): no line when every seed sits above it,
  // which LeagueTournament never drew anyway.
  const pictureNote = input.pictureNote ?? null;
  const lineAfter = pictureNote ? 0 : (ladderLineAfter(seedRows.map(ladderRow), ladderLine?.after) ?? 0);

  const name = (slug: TeamSlug) => teamOf(slug)?.name ?? slug;
  const place = ordinal(lastPlace);
  const contenders = p.playIn
    ? [p.playIn.home, p.playIn.away].flatMap((s) => (s.kind === 'seed' ? s.seat.map((x) => x.slug) : []))
    : [];
  let playInSentence: string | null = null;
  if (p.playInNeeded === 'possible' && contenders.length === 2) {
    playInSentence =
      `A play-in for ${place} is possible: ${name(contenders[0])} and ${name(contenders[1])} are level ` +
      `on ${orderNoun(getLeague(p.leagueId).rules)} and have split or not finished their meetings.`;
  } else if (p.playInNeeded === 'yes' && contenders.length === 2) {
    // playIn.home is the host (the higher draw number, or the earlier meeting's winner).
    playInSentence =
      `A play-in for ${place} is needed: ${name(contenders[0])} and ${name(contenders[1])} are level on ` +
      `${orderNoun(getLeague(p.leagueId).rules)} and neither won both meetings. ${name(contenders[0])} hosts.`;
  }

  const siteSlug = finalSite?.slug ?? null;
  const ps = getLeague(p.leagueId).postseason;
  const tournamentName = ps.kind === 'league-tournament' ? ps.name : null;
  const games = p.games.map((tg) => tournamentGameView(tg, teamOf, p.seeds, siteSlug, tournamentName));
  const rounds: TournamentRoundView[] = [];
  for (const g of games) {
    if (g.round === 'play-in') continue;
    let round = rounds.find((r) => r.round === g.round);
    if (!round) {
      // A fixed site (the final) gets its venue block; the time is the round's, from config, printed once here
      // rather than on each row (every game of a round starts together).
      const venue = g.site && finalSite
        ? {
            name: finalSite.venue,
            addressLine: `${finalSite.address.street}, ${finalSite.address.city}, ${finalSite.address.region} ${finalSite.address.postalCode}`,
            directionsHref: mapsSearchHref(finalSite.address),
            admission: finalSite.admission,
            admissionSource: finalSite.admissionSource,
          }
        : null;
      round = {
        round: g.round,
        title: ROUND_TITLES[g.round],
        dateKey: g.dateKey,
        meta: g.site ? `${g.dateLabel} · ${g.timeLabel} · at ${g.site}` : `${g.dateLabel} · ${g.timeLabel}`,
        time: g.timeLabel,
        venue,
        games: [],
      };
      rounds.push(round);
    }
    round.games.push(g);
  }

  const notes = [
    ...sharedGroupNotes(seedRows.filter((r) => r.shared)),
    ...p.notes,
  ];

  return {
    status: p.status,
    seedsMeta: p.status === 'projected' && !pictureNote ? 'If the season ended today' : null,
    seedRows,
    lineAfter,
    lineLabel: lineAfter > 0 && ladderLine ? ladderLine.label : null,
    playInSentence,
    playIn: p.playIn ? tournamentGameView(p.playIn, teamOf, p.seeds, siteSlug, tournamentName) : null,
    rounds,
    notes,
    pictureNote,
  };
}
