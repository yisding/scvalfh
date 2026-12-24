import Link from 'next/link';

import { getSection } from '../../../catalog/leagues/leagues';
import { SPORT } from '../../../catalog/sports/current';
import { tournamentHeadline } from '../../../domain/postseason/league-tournament';
import type { LeagueSummary } from '../../../store/season/leagues';
import { getLeagueTournament } from '../../../store/season/postseason';
import LeagueHealthNote from '../../ui/LeagueHealthNote';
import SectionHeader from '../../ui/SectionHeader';
import LeagueTournament from './LeagueTournament';
import { titleSentence, tournamentLeague, tournamentView } from './tournament-league';

/**
 * One league tournament's section of /playoffs (`#mcal`; the VAL's): the whole tournament under prefixed ids
 * (`mcal-bracket`, `mcal-seeds`, `mcal-qf-1`), the title sentence once it is won, why it is the league's postseason,
 * and the link to its own page, /playoffs/<league>, for the rules.
 */
export default function TournamentLeagueSection({ league }: { league: LeagueSummary }) {
  const found = tournamentLeague(league.id);
  if (!found) return null;
  const { config, ps } = found;
  const projection = getLeagueTournament(league.id);
  const headline = tournamentHeadline(projection, config);
  const playInRound = ps.rounds.find((r) => r.round === 'play-in');
  // A section with no championship of the sport (the NCS in field hockey), or a league in no CIF section at all (the
  // VAL), whose section's note says so itself.
  const note = getSection(league.section.id).noChampionshipNote;
  const why =
    league.section.id === 'none' && note !== null
      ? note
      : `The ${league.section.name} holds no ${SPORT.noun} championship, so the ${ps.name} is the ${league.shortName} postseason.`;
  return (
    <section id={league.id} aria-labelledby={`${league.id}-heading`} className="sx-section sx-target">
      <SectionHeader kicker={league.shortName} id={`${league.id}-heading`} meta={ps.name} />
      <LeagueTournament
        view={tournamentView(league, ps, config)}
        leagueShort={league.shortName}
        standingsHref={`/standings/${league.id}`}
        beforeSeeds={<LeagueHealthNote leagueId={league.id} className="mb-3" />}
        playInRule={playInRound ? `${playInRound.pairing}.` : null}
        idPrefix={`${league.id}-`}
        nested
      />
      {/* Whole sentences as single text nodes, so the built HTML carries them verbatim. */}
      {headline.champion && projection.champion ? <p className="sx-note">{titleSentence(projection, ps)}</p> : null}
      <p className="sx-note">{why}</p>
      <p className="sx-linkrow">
        <Link href={`/playoffs/${league.id}#how-it-works`} prefetch={false} className="sx-action">
          {`How the ${ps.name} works`}
        </Link>
      </p>
    </section>
  );
}
