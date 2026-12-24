/**
 * A tournament league's page data, read from the store and config: which leagues have a /playoffs/<league> page, the
 * league with its tournament config, the tournament's view and its title sentence. The page, its OG card and the
 * league's section of /playoffs all take them here, so the card's params and its 404 guard cannot drift from the
 * page's.
 *
 * The view itself is league-tournament-view.ts's, which is pure.
 */

import { getLeagueSummary, getTournamentLeagueIds, type LeagueSummary } from '../../../store/season/leagues';
import { getLeagueTournament, isPlayoffPictureReady } from '../../../store/season/postseason';
import { getStandingContext, getStandings } from '../../../store/season/standings';
import { getTeamById, getTeamBySlug } from '../../../catalog/teams/teams';
import type { LeagueConfig, TournamentConfig } from '../../../catalog/leagues/config/shape';
import { getDivision, getLeague } from '../../../catalog/leagues/leagues';
import { tournamentOutcome, tournamentOutcomeCopy } from '../../../domain/postseason/league-tournament';
import { schoolAddress } from '../../../catalog/schools/schools';
import { outcomesFor, playoffOutcomeLabel } from '../../../domain/standings/ladder';
import { PICTURE_NOT_YET_LABEL, pictureNotYetSentence } from '../../../domain/standings/picture';
import type { LeagueTournamentProjection } from '../../../model/postseason';
import type { Team } from '../../../model/team';

import { buildTournamentView, type TournamentView } from './league-tournament-view';

/** One param per league-tournament league (today `mcal`): the page's and the OG card's `generateStaticParams`. */
export function tournamentStaticParams(): { league: string }[] {
  return getTournamentLeagueIds().map((league) => ({ league }));
}

/**
 * The league and its tournament config, or undefined for any param that is not a tournament league
 * (an unknown id, a CCS league, the unbracketed EAL). Checked BEFORE `getLeagueTournament`, which
 * throws for a league without a tournament.
 */
export function tournamentLeague(
  id: string,
): { summary: LeagueSummary; config: LeagueConfig; ps: TournamentConfig } | undefined {
  if (!getTournamentLeagueIds().includes(id)) return undefined;
  const summary = getLeagueSummary(id);
  if (!summary) return undefined;
  const config = getLeague(summary.id);
  if (config.postseason.kind !== 'league-tournament') return undefined;
  return { summary, config, ps: config.postseason };
}

/**
 * The league's title rule applied to the result (config `titleNote`, MCAL General Rules Pennants 1–3): the
 * regular-season points leader (seed 1) is MCAL Champion; when a different team wins the tournament it also
 * receives a pennant, and the sentence names both.
 */
export function titleSentence(projection: LeagueTournamentProjection, ps: TournamentConfig): string {
  const champion = projection.champion;
  if (!champion) return ps.titleNote;
  const leader = projection.seeds.find((s) => s.seed === 1)?.seat;
  const leaderSlug = leader && leader.length === 1 ? leader[0].slug : null;
  const leaderName = leaderSlug ? (getTeamBySlug(leaderSlug)?.name ?? leaderSlug) : null;
  const championName = getTeamBySlug(champion.slug)?.name ?? champion.slug;
  const title = ps.name.replace(/ tournament$/, '');
  if (leaderName && leaderSlug === champion.slug) {
    return `${championName} is the regular-season ${title} Champion (the points leader) and the tournament champion.`;
  }
  if (leaderName) {
    return `${leaderName} is the regular-season ${title} Champion (the points leader); ${championName} won the tournament and also receives a pennant.`;
  }
  return ps.titleNote;
}

/** The tournament's seeds, play-in and bracket as LeagueTournament.tsx draws them. */
export function tournamentView(summary: LeagueSummary, ps: TournamentConfig, config: LeagueConfig): TournamentView {
  const projection = getLeagueTournament(summary.id);
  // Too early for the table to seed anyone (src/store/season/postseason.ts isPlayoffPictureReady): no rung in the
  // status column, and the seeds section says so in place of its table.
  const early = projection.status === 'projected' && !isPlayoffPictureReady(summary.id);
  const rows = summary.divisions.flatMap((d) => {
    const context = getStandingContext(d.id);
    return getStandings(d.id).flatMap((standing) => {
      const team = getTeamById(standing.teamId);
      if (!team) return [];
      const ctx = context.get(standing.teamId);
      // The status column reads the results once the tournament is under way ('In the MCAL final', 'Lost in the
      // semifinal'); the table's ladder rung ('Semifinal bye') only while the picture is projected (DESIGN §24.13).
      const ladderLabel = early ? PICTURE_NOT_YET_LABEL : playoffOutcomeLabel(d.id, outcomesFor(standing));
      const label = tournamentOutcomeCopy(tournamentOutcome(projection, team.slug), team.slug, config, { label: ladderLabel, sentence: '' }).label;
      return [
        {
          team,
          standing,
          counted: ctx?.counted ?? standing.computed.gp,
          scheduled: ctx?.scheduled ?? getDivision(d.id).gamesPerTeam,
          label,
        },
      ];
    });
  });
  // A league tournament is single-division (MCAL); its one division's ladder line is the tournament line.
  const division = getDivision(summary.divisions[0].id);
  return buildTournamentView({
    projection,
    rows,
    teamOf: (slug): Team | undefined => getTeamBySlug(slug),
    lastPlace: ps.lastSpot?.place ?? ps.qualifiers,
    ladderLine: division.ladderLine,
    pictureNote: early ? pictureNotYetSentence(summary.shortName) : null,
    // The site school's own address (src/catalog/schools/table); src/catalog/teams/teams.ts checks the slug is a
    // member. None where the league has published no site (the VAL).
    ...(ps.finalSite ? { finalSite: { ...ps.finalSite, address: schoolAddress(ps.finalSite.slug) } } : {}),
  });
}

