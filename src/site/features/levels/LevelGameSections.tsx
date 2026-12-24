import Link from 'next/link';

import { monthDay } from '../../../core/dates';
import { mapsSearchHref } from '../../words/maps-search-href';
import { gameAddress, offCampusPlace } from '../../../store/season/venue';
import { mistakenNote } from '../../../domain/off-campus/off-campus';
import { addressLine } from '../../../domain/games/address-line';
import { GameLogRowBody, gameLogRowClass } from '../../shared/games/GameLogRow';
import { DATA_CORRECTIONS_URL } from '../../metadata/site';
import ExternalLink from '../../ui/ExternalLink';
import { spaced } from '../../ui/spaced';
import SectionHeader from '../../ui/SectionHeader';
import { teamSectionHref } from './level';
import type { Level } from './level';
import type { LevelGameModel } from './level-game-view';

/**
 * The sections every level's game page has under its scoreboard: the two teams' season series and the Details rail.
 * They are the varsity page's (src/site/features/game/) cut to what a game below varsity has: no bracket and no league
 * form, and every link to a game in the series is a page of the same level.
 */

/** "JV season series": every listed meeting of the two teams at the level, this one marked, the others linked. */
export function LevelSeasonSeries({ level, model, className }: { level: Level; model: LevelGameModel; className?: string }) {
  if (model.series.length < 2) return null;
  const perspective = model.seriesPerspective;
  const id = `${level.key}-game-series-kicker`;
  return (
    <section className={className} aria-labelledby={id}>
      <SectionHeader kicker={`${level.title} season series`} as="h2" id={id} meta={`${model.home.label}’s results`} />
      <ol className="sx-list">
        {model.series.map(({ game, href, isThisGame }) => (
          <li key={game.contestId}>
            {isThisGame ? (
              <span className={gameLogRowClass(game)} aria-current="page">
                <GameLogRowBody game={game} perspective={perspective} showChips={level.hasTables} isThisGame />
              </span>
            ) : (
              <Link href={href} prefetch={false} className={`sx-tap no-underline ${gameLogRowClass(game)}`}>
                <GameLogRowBody game={game} perspective={perspective} showChips={level.hasTables} />
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

const BUTTONS: ReadonlySet<string> = new Set(['Directions', 'NFHS stream', 'Hudl TV']);

/**
 * DETAILS: the address and Directions, what the game counts for, the game's pages, the two teams' sections, Report an
 * error.
 */
export function LevelGameDetails({ level, model, className }: { level: Level; model: LevelGameModel; className?: string }) {
  const { game, countsAs } = model;
  const { hostCorrection, dateCorrection } = game.provenance;
  const address = gameAddress(game)?.address ?? null;
  // What says a game is off its host's campus, or that its note names the wrong school (src/domain/off-campus/).
  const placeSource = offCampusPlace(game)?.source ?? null;
  const mistaken = mistakenNote(game);
  const links = [...(address ? [{ href: mapsSearchHref(address), label: 'Directions' }] : []), ...model.links];
  const buttons = links.filter((l) => BUTTONS.has(l.label));
  const pages = links.filter((l) => !BUTTONS.has(l.label));
  const teamPages = [model.away, model.home].flatMap((side) =>
    side.team ? [{ href: teamSectionHref(level, side.team.slug), label: `${side.team.shortName} ${level.word} games` }] : [],
  );
  const id = `${level.key}-game-details-kicker`;
  return (
    <section className={className} aria-labelledby={id}>
      <SectionHeader kicker="Details" as="h2" id={id} />
      <dl className="m-0 flex flex-col gap-3 text-body text-ink">
        {address || placeSource || hostCorrection ? (
          <div>
            <dt className="sr-only">Address</dt>
            <dd className="m-0">
              {/* A space before each line after the first, for the page's plain text (a search snippet); the lines are blocks. */}
              {address ? <span className="block">{addressLine(address)}</span> : null}{' '}
              {placeSource ? <span className="block text-cell text-ink-2">{placeSource}.</span> : null}{' '}
              {/* The host shown is a better source's, not MaxPreps' (src/domain/levels/level-hosts.ts): say so, on whose
                  word, as a varsity page does. */}
              {hostCorrection ? <span className="block text-cell text-ink-2">{hostCorrection.source}.</span> : null}
            </dd>
          </div>
        ) : null}
        {dateCorrection ? (
          <div>
            <dt className="sr-only">Date</dt>
            <dd className="m-0 text-cell text-ink-2">
              Date corrected from MaxPreps&rsquo; {monthDay(dateCorrection.maxprepsDateLocal)} &mdash; {dateCorrection.source}.
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="sr-only">Counts as</dt>
          <dd className="m-0">
            <span className="block">{countsAs.label}</span>
            {' '}
            <span className="block text-cell text-ink-2">{countsAs.detail}</span>
          </dd>
        </div>
        {game.venue.text ? (
          <div>
            <dt className="sr-only">Note</dt>
            <dd className="m-0">{mistaken ? `${mistaken}.` : game.venue.text}</dd>
          </div>
        ) : null}
      </dl>
      {buttons.length > 0 ? (
        <p className="mt-4 mb-0 flex flex-wrap gap-2">
          {/* Spaced for the page's plain text (a search snippet); the flex row draws no space. */}
          {spaced(
            buttons.map((link) => (
              <ExternalLink key={link.href} href={link.href} className="sx-btn" arrow={false}>
                {link.label}
              </ExternalLink>
            )),
          )}
        </p>
      ) : null}
      {pages.length > 0 ? (
        <ul className="sx-linkrow">
          {pages.map((link) => (
            <li key={link.href}>
              <ExternalLink href={link.href} className="sx-action">
                {link.label}
              </ExternalLink>
            </li>
          ))}
        </ul>
      ) : null}
      <ul className="sx-linkrow">
        {teamPages.map((link) => (
          <li key={link.href}>
            <Link href={link.href} prefetch={false} className="sx-action">
              {link.label}
            </Link>
          </li>
        ))}
        <li>
          <ExternalLink href={DATA_CORRECTIONS_URL} className="sx-action">
            Report an error
          </ExternalLink>
        </li>
        <li>
          <Link href={level.howShown.href} prefetch={false} className="sx-action">
            {level.howShown.label()}
          </Link>
        </li>
      </ul>
    </section>
  );
}
