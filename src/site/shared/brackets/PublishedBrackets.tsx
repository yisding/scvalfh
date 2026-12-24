import { shortDate } from '../../../core/dates';
import ExternalLink from '../../ui/ExternalLink';
import MissingValue from '../../ui/MissingValue';
import SectionHeader from '../../ui/SectionHeader';
import { spaced } from '../../ui/spaced';

import Bracket, { type BracketRoundModel, type TieLineModel, type TieModel } from './Bracket';
import type { TournamentBracketView, TournamentBracketsView, TournamentTie, TournamentTieLine } from './published-brackets-view';

/**
 * The published brackets on /playoffs, one section per division (`#cif-division-iii`, `#ccs-open-division`,
 * `#ccs-division-1`, the anchors a game's "Bracket" link lands in: src/site/shared/brackets/bracket-link.ts), for a
 * championship MaxPreps publishes whole (volleyball: the CCS's Open Division and Divisions 1-5, and the NorCal
 * regional and state final of every CIF State division). src/site/shared/brackets/published-brackets-view.ts decides
 * what is drawn and every word; this file only hands it to the site's one drawer (Bracket.tsx).
 *
 * Above the first bracket, a jump to each (a dozen brackets are many screens). Under the last, where the brackets
 * come from. A server component.
 */
export interface PublishedBracketsProps {
  view: TournamentBracketsView;
  /** The wrapper's id: `bracket` on /playoffs; the archive draws two (`ccs-brackets`, `cif-brackets`). */
  id?: string;
  /** The jump row's accessible name: 'Brackets' on /playoffs, 'CCS brackets' on the archive. */
  navLabel?: string;
  /** The snapshot's day (YYYY-MM-DD): "as MaxPreps had them on …". */
  readOn: string;
  /**
   * CCS games no bracket holds, drawn by round under the brackets (src/site/features/playoffs/CcsBracket.tsx); usually
   * nothing.
   */
  extra?: React.ReactNode;
  /** The link row under the brackets (the official bracket, Scores). */
  children?: React.ReactNode;
}

function line(l: TournamentTieLine): TieLineModel {
  return {
    slug: l.slug,
    name: l.name,
    seed: l.seed,
    score: l.score === undefined ? undefined : l.score === null ? <MissingValue words="score not posted" /> : l.score,
    result: l.result,
    open: l.open,
  };
}

function tie(t: TournamentTie): TieModel {
  return {
    key: t.key,
    id: t.id,
    state: t.state,
    lines: [line(t.lines[0]), line(t.lines[1])],
    time: t.time,
    note: t.note,
    links:
      t.links.length > 0
        ? t.links.map((l) => (
            <ExternalLink key={l.href} href={l.href} className="sx-link inline-flex min-h-6 items-center">
              {l.label}
            </ExternalLink>
          ))
        : undefined,
    href: t.href,
    sentence: [t.sentence],
  };
}

/** One bracket as the shared drawer's rounds. */
export function tournamentRounds(bracket: TournamentBracketView): BracketRoundModel[] {
  return bracket.rounds.map((round) => ({
    key: round.key,
    name: round.name,
    dateLabel: round.dateLabel,
    ties: round.ties.map(tie),
    byes: round.byes,
  }));
}

export function PublishedBrackets({ view, id = 'bracket', navLabel = 'Brackets', readOn, extra, children }: PublishedBracketsProps) {
  const { brackets } = view;
  if (brackets.length === 0) return null;
  // One source link per event: its first bracket's page.
  const sources = brackets.filter((b, i) => brackets.findIndex((x) => x.event === b.event) === i);
  return (
    <div id={id} className="sx-target">
      {brackets.length > 1 ? (
        <nav aria-label={navLabel} className="sx-linkrow sx-print-hide">
          {/* Spaced for the page's plain text (a search snippet); the flex row draws no space. */}
          {spaced(
            brackets.map((b) => (
              <a key={b.id} href={`#${b.id}`} className="sx-action">
                {b.nav}
              </a>
            )),
          )}
        </nav>
      ) : null}
      {brackets.map((b, index) => (
        <section
          key={b.id}
          id={b.id}
          aria-labelledby={`${b.id}-heading`}
          data-first={index === 0 ? '' : undefined}
          className="sx-section sx-target min-w-0"
        >
          <SectionHeader id={`${b.id}-heading`} kicker={b.name} meta={b.meta || undefined} />
          <Bracket rounds={tournamentRounds(b)} label={`${b.name} bracket`} />
        </section>
      ))}
      {extra}
      <p className="sx-note">
        {`Brackets, seeds and results as MaxPreps had them on ${shortDate(readOn)}.`}{' '}
        {sources.map((b, i) => (
          <span key={b.event}>
            {i > 0 ? ' · ' : null}
            <ExternalLink href={b.url}>{b.event === 'cif' ? 'CIF State brackets on MaxPreps' : 'CCS brackets on MaxPreps'}</ExternalLink>
          </span>
        ))}
      </p>
      {children ? <p className="sx-linkrow">{spaced(children)}</p> : null}
    </div>
  );
}

export default PublishedBrackets;
