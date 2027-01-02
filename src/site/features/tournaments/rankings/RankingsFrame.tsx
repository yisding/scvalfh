import { Fragment, type ReactNode } from 'react';

import { compareNames } from '../../../../core/name-order';
import RankingsMap from './RankingsMap';
import { stateOption, type Entry, type Page, type RankingsKind } from './listing';

/**
 * What a page of rankings is laid out as (DESIGN §78), for whichever kind of list (listing.ts): the band with the title, the
 * switch of views and the map, and beside it the list with its search, its state select and the words below. The server
 * writes the first view whole; the browser's code then works the same rows, by the `data-rk` names here (rankings-list.ts,
 * rankings-map.ts).
 *
 * Heading outline: h1 → h2 those without a place → h2 those ranked last season alone → h2 How to read it.
 */

/** This site's own state, which is first in the select. */
const HOME = 'CA';

type Listed<V extends string, E extends Entry<V>, P extends Page<V, E>> = { page: P; kind: RankingsKind<V, E, P> };

/** The states with an entry of the page, and how many its first view lists of each: California, the others A to Z, then the provinces. */
function StateOptions<V extends string, E extends Entry<V>, P extends Page<V, E>>({ page, kind }: Listed<V, E, P>) {
  const { clubs, states } = page;
  const there = new Set(clubs.flatMap(({ state }) => (state ? [state] : [])));
  const option = (code: string) => (
    <option key={code} value={code}>
      {stateOption(page, kind.views[0], code)}
    </option>
  );
  const others = [...there].filter((code) => code !== HOME).sort((a, b) => compareNames(states[a]!.name, states[b]!.name));
  const provinces = others.filter((code) => states[code]!.country);
  return (
    <>
      <option value="">{kind.everywhere}</option>
      {option(HOME)}
      <hr />
      {others.filter((code) => !provinces.includes(code)).map(option)}
      {provinces.length > 0 ? <hr /> : null}
      {provinces.map(option)}
    </>
  );
}

interface HeadWords {
  /** On the search, and on the phone's button for it: 'Find a club'. */
  findLabel: string;
  /** Over the names: 'Club'. */
  nameHead: string;
  /** The state select's name: 'State or province'. */
  stateLabel: string;
}

function ListHead<V extends string, E extends Entry<V>, P extends Page<V, E>>({ page, kind, findLabel, nameHead, stateLabel }: Listed<V, E, P> & HeadWords) {
  return (
    <div className="sx-rk-head" data-rk="head">
      <div className="sx-rk-tools sx-js-only" data-rk="tools">
        <label>
          <span className="sr-only">{findLabel}</span>
          <input
            type="search"
            data-rk="find"
            placeholder={findLabel}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="sx-field"
          />
        </label>{' '}
        <label>
          <span className="sr-only">{stateLabel}</span>
          <select data-rk="state" className="sx-select">
            <StateOptions page={page} kind={kind} />
          </select>
        </label>
      </div>
      <div className="sx-rk-cols">
        <span className="sx-rk-no" aria-hidden="true">
          Rank
        </span>{' '}
        <span className="sx-rk-club" aria-hidden="true">
          {nameHead}
        </span>{' '}
        <button type="button" className="sx-rk-findbtn sx-js-only" data-rk="findbtn" aria-expanded="false">
          {findLabel}
          <svg width="10" height="7" viewBox="0 0 10 7" aria-hidden="true">
            <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>{' '}
        <span className="sx-rk-co" data-rk="cols" aria-hidden="true">
          {kind.columns(kind.views[0]).flatMap((head, i) => [i > 0 ? ' ' : null, <span key={head}>{head}</span>])}
        </span>
      </div>
    </div>
  );
}

export interface RankingsFrameProps<V extends string, E extends Entry<V>, P extends Page<V, E>> extends Listed<V, E, P>, HeadWords {
  title: string;
  /** The line under the title. */
  meta: ReactNode;
  /** A view's name on its button, and, where that is short for something, in full for a screen reader. */
  label: Readonly<Record<V, string>>;
  spelledOut?: { readonly [K in V]?: string };
  /** An entry's row, by its index. */
  row: (index: number) => ReactNode;
  /** The heading over those ranked last season alone. */
  waitingHeading: string;
  /** What is said after "No club here matches ...". */
  notFound: ReactNode;
  /** "How to read it", and the links under it. */
  children: ReactNode;
  /** The client component that works the page. */
  controls: ReactNode;
}

export function RankingsFrame<V extends string, E extends Entry<V>, P extends Page<V, E>>({
  page,
  kind,
  title,
  meta,
  label,
  spelledOut = {},
  findLabel,
  nameHead,
  stateLabel,
  row,
  waitingHeading,
  notFound,
  children,
  controls,
}: RankingsFrameProps<V, E, P>) {
  const [first] = kind.views;
  const { ranked, rest, waiting } = kind.order(page, first);
  return (
    // `scroll-behavior: auto` on <html> while this page is mounted: Back puts the page where the reader left it, and a
    // smooth scroll would run through the whole list to get there.
    <div className="sx-rk [html:has(&)]:[scroll-behavior:auto]" data-rk="root" data-view={first} data-kind={kind.one}>
      <p className="sr-only" role="status" data-rk="live" />
      <div className="sx-rk-land" data-rk="land">
        <div className="sx-rk-title">
          <h1>{title}</h1>{' '}
          <a href="#how-to-read" className="sx-print-hide">
            How to read it
          </a>
          <p>{meta}</p>
        </div>
        <div className="sx-rk-stick">
          <div className="sx-rk-tabs sx-js-only" data-rk="tabs" role="group" aria-label="Rank by">
            {kind.views.map((view, i) => (
              <Fragment key={view}>
                {i > 0 ? ' ' : null}
                <button type="button" data-v={view} aria-pressed={view === first} aria-label={spelledOut[view]}>
                  <span className="sx-weight-hold" data-label={label[view]}>
                    {label[view]}
                  </span>
                </button>
              </Fragment>
            ))}
          </div>
          <RankingsMap page={page} kind={kind} />
        </div>
      </div>
      <section className="sx-rk-list" data-rk="list" aria-label="Rankings">
        <ListHead page={page} kind={kind} findLabel={findLabel} nameHead={nameHead} stateLabel={stateLabel} />
        <ol data-rk="rows">{ranked.map(row)}</ol>
        <h2 className="sx-rk-resthead" data-rk="resthead" hidden={rest.length === 0}>
          {kind.restHeading(first, rest.length)}
        </h2>
        <ul data-rk="rest">{rest.map(row)}</ul>
        <h2 className="sx-rk-resthead" data-rk="waithead" hidden={waiting.length === 0}>
          {waitingHeading}
        </h2>
        <ul data-rk="waiting">{waiting.map(row)}</ul>
        <p className="sx-rk-note" data-rk="none" hidden>
          No {kind.one} here matches “<span data-rk="noneq" />”. {notFound}
        </p>
        <p className="sx-rk-note empty:hidden" data-rk="nowhere" />
        <section className="sx-rk-about" aria-labelledby="how-to-read">
          <h2 id="how-to-read">How to read it</h2>
          {children}
        </section>
      </section>
      {controls}
    </div>
  );
}

export default RankingsFrame;
