import SectionHeader from '../../../../ui/SectionHeader';
import ExternalLink from '../../../../ui/ExternalLink';
import Bracket from '../../../../shared/brackets/Bracket';
import { playsForTitle, sharesFirst } from '../../../../../domain/tournaments/archive-editions';
import { dateWithYear } from '../../../../../core/dates';
import { plural } from '../../../../../core/words';
import PastPoolTable from '../PastPoolTable';
import ResultLines, { ResultSentence } from '../ResultLines';
import TeamFinishes from '../TeamFinishes';
import TeamName from '../TeamName';
import TeamRun from '../TeamRun';
import type { DivisionView, GameGroupView } from '../division-view';
import { divisionWords, noteWords } from '../division-words';
import { underWay } from '../under-way';
import { teamCount } from '../team-results';

/**
 * What an archived division's page says, in the order a reader asks it (DESIGN §74.2): who won and how, the bracket,
 * where every team finished with its games, the games for the lower places, the pools, each table over its own games, the
 * games between pools, then the published rosters. An edition of one division prints it on the edition's own page.
 *
 * Heading outline: h2 How <champion> won, or Winner where no game is known → h2 Bracket (→ h3 per round) → h2 After the
 * pools (→ h3 per group) → h2 Final places, or Teams → h2 Pools (→ h3 per pool) → h2 Games between pools → h2 Games (→ h3
 * per day) → h2 Rosters (→ h3 per team).
 */
export function DivisionBody({ view }: { view: DivisionView }) {
  const { edition: e, division: d, outcome, bracket, placing, teams, after } = view;
  const champion = outcome?.champion;
  return (
    <>
      {outcome ? (
        <section aria-labelledby="won" id={champion?.anchor} className="sx-section scroll-mt-24">
          <SectionHeader id="won" kicker={!champion ? 'The final' : champion.run.length > 0 ? `How ${champion.team.name} won` : 'Winner'} meta={champion?.record} />
          <p className="m-0 max-w-prose text-lead text-ink">
            {outcome.final ? (
              <>
                <ResultSentence game={outcome.final} /> in the final{outcome.final.how ? ` (${outcome.final.how.toLowerCase()})` : null}.
              </>
            ) : champion ? (
              <>
                <TeamName team={champion.team} strong /> won.
                {outcome.unscoredFinal ? (
                  <>
                    {' '}
                    The source posts no score for the final, against <TeamName team={outcome.unscoredFinal} />.
                  </>
                ) : outcome.noFinal ? (
                  ` ${outcome.noFinal}`
                ) : null}
              </>
            ) : null}{' '}
            {outcome.third ? (
              <span className="block text-body text-ink-2">
                For 3rd place: <ResultSentence game={outcome.third} />
                {outcome.third.how ? ` (${outcome.third.how.toLowerCase()})` : null}.
              </span>
            ) : null}
          </p>
          {view.format.length > 0 ? <p className="mt-2 mb-0 max-w-prose text-body text-ink-2">{view.format.join(' ')}</p> : null}
          {champion ? null : <p className="mt-2 mb-0 max-w-prose text-body text-ink-2">No champion is named: which game was the final is worked out from the results.</p>}
          {champion && champion.run.length > 0 ? (
            <div className="mt-3 max-w-prose">
              <TeamRun games={champion.run} linked />
            </div>
          ) : null}
        </section>
      ) : (
        <NoOutcome view={view} />
      )}
      {view.california.length > 0 && d.teams.length > 1 ? (
        <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">
          California teams:{' '}
          {view.california.map((t, i) => (
            <span key={t.key}>
              {i > 0 ? '; ' : null}
              <a href={t.href}>{t.name}</a>
              {t.finish ? `, ${t.finish}` : null}
            </span>
          ))}
          .
        </p>
      ) : null}
      {d.note ? <p className="mt-2 mb-0 max-w-prose text-cell text-ink-2">{noteWords(d.note)}</p> : null}
      {e.resultsUrl || view.rosters.length > 0 ? (
        <ul className="sx-linkrow">
          {e.resultsUrl ? (
            <li>
              <ExternalLink href={e.resultsUrl} className="sx-action whitespace-normal">
                The results as published
              </ExternalLink>
            </li>
          ) : null}
          {view.rosters.length > 0 ? (
            <li>
              <a href="#rosters" className="sx-action">
                Rosters
              </a>
            </li>
          ) : null}
        </ul>
      ) : null}

      {bracket ? (
        <section aria-labelledby="bracket" className="sx-section">
          <SectionHeader id="bracket" kicker="Bracket" />
          <Bracket rounds={bracket} label={`${divisionWords(d.name)} bracket`} />
          <p className="mt-3 mb-0 max-w-prose text-cell text-ink-2">
            The scores are the source’s; the rounds, and the place each later game was for, are worked out from who played whom.
          </p>
        </section>
      ) : null}

      <GameGroups id="after" heading={view.afterHeading} groups={after} />

      {teams ? (
        <section aria-labelledby="teams" className="sx-section">
          <SectionHeader id="teams" kicker={teams.heading} meta={plural(teamCount(d), 'team')} />
          <TeamFinishes rows={teams.rows} more={teams.more} />
          {teams.note ? <p className="mt-2 mb-0 max-w-prose text-cell text-ink-2">{teams.note}</p> : null}
        </section>
      ) : null}

      {placing ? (
        <section aria-labelledby="placing" className="sx-section">
          <SectionHeader id="placing" kicker={placing.heading} meta={plural(placing.games.length, 'game')} />
          <details className="sx-disclosure">
            <summary>
              <span data-when="closed">Show them all</span>{' '}
              <span data-when="open">Hide them</span>
            </summary>
            <ResultLines games={placing.games} />
          </details>
        </section>
      ) : null}

      {view.pools.length > 0 ? (
        <section aria-labelledby="pools" className="sx-section">
          <SectionHeader id="pools" kicker="Pools" meta={plural(view.pools.length, 'pool')} />
          <p className="mt-0 max-w-prose text-cell text-ink-2">
            {view.pools.some((p) => p.rows.some((r) => r.rank !== null))
              ? 'As the source ranks them; a shared rank (=2) marks teams level on every figure shown.'
              : 'In the source’s order, which ranks nobody.'}
          </p>
          {view.pools.map((p) => (
            <div key={p.name} className="mt-5">
              <h3 className="m-0 mb-1 text-body font-semibold text-ink">{p.name}</h3>
              <PastPoolTable name={p.name} division={divisionWords(d.name)} rows={p.rows} />
              {p.games.length > 0 && p.games.length <= OPEN_GAMES ? (
                <div className="mt-2">
                  <ResultLines games={p.games} />
                </div>
              ) : p.games.length > 0 ? (
                <details className="sx-disclosure">
                  <summary>
                    {plural(p.games.length, 'game')}
                    <span className="sr-only"> of {p.name}</span>
                  </summary>
                  <ResultLines games={p.games} />
                </details>
              ) : null}
              {p.unlisted ? <p className="mt-1 mb-0 max-w-prose text-cell text-ink-2">The table counts a result the source lists no game for.</p> : null}
            </div>
          ))}
        </section>
      ) : null}

      <GameGroups id="between" heading="Games between pools" groups={view.between} />

      {view.days.length > 0 || view.undated.length > 0 ? (
        <section aria-labelledby="games" className="sx-section">
          <SectionHeader id="games" kicker={view.unposted ? 'Games with no score posted' : 'Games'} meta={plural(view.days.reduce((n, x) => n + x.games.length, view.undated.length), 'game')} />
          {view.days.map((day) => (
            <div key={day.id} className="mt-4">
              <h3 id={day.id} className="m-0 mb-1 text-body font-semibold text-ink">
                {day.heading}
              </h3>
              <ResultLines games={day.games} />
            </div>
          ))}
          {view.undated.length > 0 ? (
            <div className="mt-4">
              {view.days.length > 0 ? <h3 className="m-0 mb-1 text-body font-semibold text-ink">Day not given</h3> : null}
              <ResultLines games={view.undated} />
            </div>
          ) : null}
        </section>
      ) : null}

      {view.rosters.length > 0 ? (
        <section aria-labelledby="rosters" className="sx-section">
          <SectionHeader id="rosters" kicker="Rosters" meta={plural(view.rosters.length, 'team')} />
          <p className="mt-0 max-w-prose text-cell text-ink-2">
            As each team’s page, club or a report published them: the players’ names, with a shirt number where one is printed.
          </p>
          {view.rosters.map((r) => (
            <div key={r.key} id={r.anchor} className="mt-4 scroll-mt-24">
              <h3 className="m-0 text-body font-semibold text-ink">
                <TeamName team={r.team} className="inline-flex min-h-6 items-center" />
              </h3>
              <p className="m-0 text-cell text-ink-2">
                {plural(r.players.length, 'player')}
                {' · '}
                <ExternalLink href={r.url}>
                  <span>
                    <span className="sr-only">{r.team.name}: </span>
                    the roster as published
                  </span>
                </ExternalLink>
              </p>
              <ol className="m-0 mt-1 list-none columns-2 gap-x-6 p-0 text-cell text-ink sm:columns-3">
                {r.players.map((p) => (
                  <li key={p.key} className="break-inside-avoid flex gap-2 py-0.5">
                    {r.numbered ? <span className="w-7 shrink-0 text-ink-2 tabular-nums">{p.number ?? ''}</span> : null}
                    {r.numbered ? ' ' : null}
                    <span className="min-w-0">{p.name}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      ) : null}
    </>
  );
}

function GameGroups({ id, heading, groups }: { id: string; heading: string; groups: readonly GameGroupView[] }) {
  if (groups.length === 0) return null;
  return (
    <section aria-labelledby={id} className="sx-section">
      <SectionHeader id={id} kicker={heading} />
      {groups.map((g) => (
        <div key={g.key} className="mt-3">
          {g.heading ? <h3 className="m-0 mb-1 text-body font-semibold text-ink">{g.heading}</h3> : null}
          <ResultLines games={g.games} />
        </div>
      ))}
    </section>
  );
}

/**
 * In place of who won: how the division was played, that its season is under way, or that no champion is named.
 * An event not played for a title says nothing of one (DESIGN §74.2), nor a division whose note says who share 1st place.
 */
function NoOutcome({ view: { edition: e, division: d, format } }: { view: DivisionView }) {
  const words = [
    ...format,
    ...(underWay(e) ? [`The season is under way: the scores posted by ${dateWithYear(e.capturedOn)}.`] : playsForTitle(e) && !sharesFirst(d) ? ['No champion is named.'] : []),
  ];
  return words.length > 0 ? <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">{words.join(' ')}</p> : null;
}

/** A pool's games show under its table up to a pool of four's six; a larger pool's are folded. */
const OPEN_GAMES = 6;

export default DivisionBody;
