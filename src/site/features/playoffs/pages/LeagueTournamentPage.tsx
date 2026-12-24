import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import type { LeagueConfig, TournamentConfig } from '../../../../catalog/leagues/config/shape';
import { CCS_LEAGUE_IDS, getLeague } from '../../../../catalog/leagues/leagues';
import { getTeamBySlug } from '../../../../catalog/teams/teams';
import { shortDate } from '../../../../core/dates';
import { tournamentHeadline } from '../../../../domain/postseason/league-tournament';
import { getSections, type LeagueSummary } from '../../../../store/season/leagues';
import { getLeagueTournament } from '../../../../store/season/postseason';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE } from '../../../metadata/site';
import ExternalLink from '../../../ui/ExternalLink';
import LeagueHealthNote from '../../../ui/LeagueHealthNote';
import SectionHeader from '../../../ui/SectionHeader';
import TeamMonogram from '../../../ui/TeamMonogram';
import { spaced } from '../../../ui/spaced';
import LeagueTournament from '../LeagueTournament';
import { titleSentence, tournamentLeague, tournamentView } from '../tournament-league';

/**
 * /playoffs/<league> — a league's own tournament (docs/LEAGUE-RULES.md, "MCAL"; DESIGN §3.8): "MCAL tournament — who do we play?". Only the
 * leagues whose postseason is their own tournament have this page (tournament-league.ts); a CCS league's is /playoffs.
 *
 * In order: the champion once the final has a winner, the bracket and the seeds (seeds first while they are projected),
 * the section's note on why it holds no championship, and how the tournament works, with the league's citations.
 *
 * Inside `<main>` this page carries no CCS concept (DESIGN §15.8): "CCS" appears only in the `CCS playoffs (…)` link. The
 * league, field and round dates are the metadata description's alone, since on the page the bracket says them.
 */

function roundDate(ps: TournamentConfig, round: string): string | null {
  return ps.rounds.find((r) => r.round === round)?.date ?? null;
}

/**
 * The description's first sentence: 'Marin County Athletic League · 6 teams · Quarterfinals Mon Oct 26 · Final Fri Oct 30'
 * while the picture is projected; once the tournament is under way, the next round's matchups ('… · Final Fri Oct 30, 4 PM
 * PT at Tamalpais: 3 Redwood at 1 Tamalpais') and, after the final, the champion (src/domain/postseason/league-tournament.ts
 * tournamentHeadline).
 */
function tournamentLine(summary: LeagueSummary, ps: TournamentConfig, config: LeagueConfig): string {
  const headline = tournamentHeadline(getLeagueTournament(summary.id), config);
  const live = headline.champion ? `Champion: ${headline.champion.replace(/\.$/, '')}` : headline.next;
  const qf = roundDate(ps, 'quarterfinal');
  const final = roundDate(ps, 'final');
  return [
    summary.name,
    `${ps.qualifiers} teams`,
    ...(live ? [live] : [...(qf ? [`Quarterfinals ${shortDate(qf)}`] : []), ...(final ? [`Final ${shortDate(final)}`] : [])]),
  ].join(' · ');
}

export function leagueTournamentMetadata(league: string): Metadata {
  const found = tournamentLeague(league);
  if (!found) return { title: 'Page not found' };
  const { summary, config, ps } = found;
  const title = ps.name;
  const description = `${tournamentLine(summary, ps, config)}. Seeds from the ${summary.shortName} table, the play-in rule and the bracket, computed from published results; unofficial.`;
  return {
    title,
    description,
    alternates: { canonical: `/playoffs/${summary.id}` },
    openGraph: { ...OG_BASE, title, description, url: `/playoffs/${summary.id}` },
  };
}

export function LeagueTournamentPage({ league }: { league: string }) {
  const found = tournamentLeague(league);
  if (!found) notFound();
  const { summary, config, ps } = found;
  const section = getSections().find((s) => s.id === summary.section.id);
  const projection = getLeagueTournament(summary.id);
  const headline = tournamentHeadline(projection, config);
  // The leagues that go to the CCS: none in a build with no CCS block (the VAL).
  const ccsLeagues = CCS_LEAGUE_IDS.map((id) => getLeague(id).shortName);
  const playInRound = ps.rounds.find((r) => r.round === 'play-in');
  const champion = projection.champion ? getTeamBySlug(projection.champion.slug) : undefined;

  return (
    <div className="pb-section-lg">
      <PageHeader title={ps.name} />
      {/* A plain block wrapper, so the first section is a first child and sits close under the title. */}
      <div>

      {/* The result a fan came for, first (DESIGN §24.13): the champion once the final has a winner, as one row
          (logo, name, the label), with the league's title rule under it (the regular-season points leader is
          MCAL Champion; a different tournament winner also receives a pennant). The next round's matchups are
          the bracket's own cells, so nothing stands in for them here. */}
      {headline.champion && champion ? (
        <section id="headline" className="sx-section">
          <p className="m-0 flex items-center gap-3" data-team-slug={champion.slug}>
            <TeamMonogram team={champion} size={32} />{' '}
            <Link href={`/teams/${champion.slug}`} prefetch={false} className="sx-teamlink text-body font-bold text-ink">
              {champion.shortName}
            </Link>{' '}
            <span className="text-cell text-ink-2">Champion</span>
          </p>
          <p className="sx-note">{titleSentence(projection, ps)}</p>
        </section>
      ) : null}

      <LeagueTournament
        view={tournamentView(summary, ps, config)}
        leagueShort={summary.shortName}
        standingsHref={`/standings/${summary.id}`}
        beforeSeeds={<LeagueHealthNote leagueId={summary.id} className="mt-4" />}
        playInRule={playInRound ? `${playInRound.pairing}.` : null}
      />

      {/* Why there is no section bracket, under the league's own. */}
      {section?.noChampionshipNote ? (
        <section id="section" className="sx-section sx-target">
          <SectionHeader kicker="Not a section playoff" />
          <p className="m-0 max-w-prose text-body text-ink-2">{section.noChampionshipNote}</p>
        </section>
      ) : null}

      <section id="how-it-works" className="sx-section sx-target">
        <SectionHeader kicker="How it works" />
        <div className="sx-prose">
          <ul className="list-disc">
            <li>Format: {ps.citations.format}.</li>
            <li>Seeding: {ps.citations.seeding}.</li>
            <li>Semifinals: {ps.citations.semifinal}.</li>
            {ps.citations.lastSpot !== null ? <li>Last place: {ps.citations.lastSpot}.</li> : null}
          </ul>
          {ps.citations.qualifiersConflict !== null ? <p>{ps.citations.qualifiersConflict}</p> : null}
          <p>{`${ps.titleNote} Source: ${ps.citations.pennant}.`}</p>
          {config.rules.citations.incomplete ? (
            <p>
              If the season ends with games unplayed: {config.rules.citations.incomplete}. The seeds above
              follow points until then.
            </p>
          ) : null}
        </div>
        <p className="sx-linkrow">
          {/* Spaced for the page's plain text (a search snippet); the flex row draws no space. */}
          {spaced([
            <ExternalLink key="source" href={ps.sourceUrl} className="sx-action">
              {/\.pdf$/i.test(ps.sourceUrl) ? `${ps.name} play-off sheet (PDF)` : `${ps.name} schedule`}
            </ExternalLink>,
            ...config.links
              .filter((l) => l.href !== ps.sourceUrl)
              .map((l) => (
                <ExternalLink key={l.href} href={l.href} className="sx-action">
                  {l.label}
                </ExternalLink>
              )),
            <Link key="rules" href={`/about#rules-${summary.id}`} prefetch={false} className="sx-action">
              {`How ${summary.shortName} standings are computed`}
            </Link>,
            ccsLeagues.length > 0 ? (
              <Link key="ccs" href="/playoffs" prefetch={false} className="sx-action">
                {`CCS playoffs (${ccsLeagues.join(', ')})`}
              </Link>
            ) : null,
          ])}
        </p>
      </section>
      </div>
    </div>
  );
}
