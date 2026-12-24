'use client';

import { Fragment, useEffect, useRef, useState } from 'react';

import EmptyState from '../../ui/EmptyState';
import { spaced } from '../../ui/spaced';
import { gameWord } from '../../words/form-words';

import {
  DEFAULT_FILTERS,
  isDefaultFilters,
  unfilteredCountLine,
  type FilterState,
  type ScheduleCounts,
} from '../../shared/game-list/filter-data';
import { applyFilters } from './filter-dom';

/**
 * `/schedule/<league>`'s filters: the only client module this route has (DESIGN §7, §7.13;
 * tests/architecture/client-boundary.test.ts lists every client module).
 *
 * The whole list is already in the server's HTML. This component neither owns it nor re-renders it: it toggles `hidden`
 * on what the server wrote (filter-dom.ts), so the page is complete without JavaScript, filtering costs no request, and
 * no search param makes the static page dynamic. The state is not in the URL's hash either: the date anchors
 * (`#2026-09-24`) have it. Active filters echo back as removable chips and the live count is announced, so a filtered
 * list never looks like the whole season.
 *
 * Being a client module it imports nothing that reaches the registry or the league config (tests/architecture/client-boundary.test.ts): the page hands it
 * the league's divisions (`[]`, so no division `<select>`, for a single-division league) and teams as plain data.
 */
export interface ScheduleFiltersProps {
  /** The league's teams, for the native `<select>`. `divisionLabel` is null in a one-table league. */
  teams: ReadonlyArray<{ slug: string; name: string; division: string; divisionLabel: string | null }>;
  /** The league's divisions; `[]` for a single-division league (no division select). */
  divisions: ReadonlyArray<{ id: string; label: string }>;
  counts: ScheduleCounts;
  /** The id of the element that holds the `[data-game]` items. */
  listId: string;
  className?: string;
}

interface Option<T extends string> {
  value: T;
  label: string;
}

const TYPE_OPTIONS: Option<FilterState['type']>[] = [
  { value: 'all', label: 'All' },
  { value: 'league', label: 'League' },
  { value: 'non-league', label: 'Non-league' },
];

const STATE_OPTIONS: Option<FilterState['state']>[] = [
  { value: 'all', label: 'All' },
  { value: 'final', label: 'Final' },
  { value: 'upcoming', label: 'To come' },
  { value: 'pending', label: 'Not reported' },
];

function PillGroup<T extends string>({
  legend,
  value,
  options,
  onPick,
  disabled = false,
}: {
  legend: string;
  value: T;
  options: Option<T>[];
  onPick: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="p-0 text-micro font-medium text-ink-2">{legend}</legend>
      {/* An option row (`.sx-opts`): the pressed option is bold over the 3px bar, the one selected
          look on the site, never colour alone. */}
      <div className="sx-opts">
        {/* The space between the options is for the page's plain text ("All League"); the row is a flex
            box, which draws none. */}
        {options.map((option) => (
          <Fragment key={option.value}>
            {' '}
            <button
              type="button"
              aria-pressed={option.value === value}
              disabled={disabled}
              onClick={() => onPick(option.value)}
              className="sx-opt disabled:cursor-not-allowed"
            >
              {/* The label holds its bold width at either weight (`.sx-weight-hold`, globals.css):
                  a selection never changes an option's width, so its neighbours stay put. */}
              <span className="sx-weight-hold" data-label={option.label}>
                {option.label}
              </span>
            </button>
          </Fragment>
        ))}
      </div>
    </fieldset>
  );
}

interface PanelProps {
  teams: ScheduleFiltersProps['teams'];
  divisions: ScheduleFiltersProps['divisions'];
  filters: FilterState;
  countLine: string;
  moreActive: number;
  /** Absent in the Suspense fallback: the same shell, inert, at the same height. */
  update?: (patch: Partial<FilterState>) => void;
  /** The count line, where focus lands once the last filter chip is removed. */
  countRef?: React.Ref<HTMLParagraphElement>;
  className?: string;
}

function byName<T extends { name: string }>(rows: readonly T[]): T[] {
  return rows.slice().sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The controls themselves: the two native selects, the "More filters" disclosure and the live count,
 * on one wrapping row (the league row's `end` slot). A plain function of its props, so the Suspense
 * fallback renders the identical shell (no CLS).
 */
function FiltersPanel({
  teams,
  divisions,
  filters,
  countLine,
  moreActive,
  update,
  countRef,
  className,
}: PanelProps) {
  const inert = !update;
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const summaryRef = useRef<HTMLElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  // From 1024px the open tray floats over the list, so it dismisses like a popover: Escape closes
  // it (and returns focus to "More filters" when focus was in it), and so does a press anywhere
  // outside the disclosure. Below 1024px it is an in-flow part of the panel and stays a plain
  // `<details>`. Never in the inert fallback.
  useEffect(() => {
    const details = detailsRef.current;
    if (inert || !moreOpen || !details) return;
    const wide = window.matchMedia('(min-width: 1024px)');
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || !wide.matches || !details) return;
      const hadFocus = details.contains(document.activeElement);
      details.open = false;
      if (hadFocus) summaryRef.current?.focus();
    }
    function onPointerDown(event: PointerEvent) {
      if (!wide.matches || !details || details.contains(event.target as Node)) return;
      details.open = false;
    }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [inert, moreOpen]);

  return (
    // Screen-only: on paper the list is what is printed, not the controls that filter it.
    <div className={['sx-print-hide flex flex-1 flex-wrap items-center gap-2', className].filter(Boolean).join(' ')}>
      {/* Native selects, each named by its first option. A disabled select (the static fallback,
          which is all a reader without JavaScript ever sees) LOOKS disabled. */}
      <label className="min-w-0">
        <span className="sr-only">Team</span>
        <select
          value={filters.team}
          disabled={inert}
          onChange={(event) => update?.({ team: event.target.value })}
          className="sx-select disabled:cursor-not-allowed disabled:text-ink-3"
        >
          <option value="all">All teams</option>
          {divisions.length > 0
            ? divisions.map((division) => (
                <optgroup key={division.id} label={`${division.label} Division`}>
                  {byName(teams.filter((team) => team.division === division.id)).map((team) => (
                    <option key={team.slug} value={team.slug}>
                      {team.name}
                    </option>
                  ))}
                </optgroup>
              ))
            : byName(teams).map((team) => (
                <option key={team.slug} value={team.slug}>
                  {team.name}
                </option>
              ))}
        </select>
      </label>
      {/* No division select for a single-division league: one option would be a dead control. */}
      {divisions.length > 0 ? (
        <label className="min-w-0">
          <span className="sr-only">Division</span>
          <select
            value={filters.division}
            disabled={inert}
            onChange={(event) => update?.({ division: event.target.value })}
            className="sx-select disabled:cursor-not-allowed disabled:text-ink-3"
          >
            <option value="all">All divisions</option>
            {divisions.map((division) => (
              <option key={division.id} value={division.id}>
                {division.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {/* A real `<details>`. Open below 1024px, it takes the whole row so its tray is full width,
          and the count drops below it. In the inert fallback it is `sx-js-only`: without
          JavaScript that fallback is all a reader gets, and a tray of dead options that look live
          is worse than none (with JavaScript it is painted as usual, so nothing shifts on hydrate). */}
      <details
        ref={detailsRef}
        onToggle={(event) => setMoreOpen(event.currentTarget.open)}
        className={['sx-disclosure peer pb-0! max-lg:open:basis-full', inert ? 'sx-js-only' : null]
          .filter(Boolean)
          .join(' ')}
      >
        <summary ref={summaryRef} className="sx-btn">
          More filters
          {moreActive > 0 ? (
            <span className="sx-num font-normal text-ink-2">
              {moreActive}
              <span className="sr-only"> active</span>
            </span>
          ) : null}
        </summary>
        {/* Below 1024px: in flow under the row. From 1024px: a panel over the list. */}
        <div className="mt-2 flex flex-col gap-3 rounded-control border border-rule bg-bg p-3 lg:absolute lg:left-0 lg:z-20 lg:w-max">
          <PillGroup
            legend="Game type"
            value={filters.type}
            options={TYPE_OPTIONS}
            onPick={(type) => update?.({ type })}
            disabled={inert}
          />
          <PillGroup
            legend="Status"
            value={filters.state}
            options={STATE_OPTIONS}
            onPick={(state) => update?.({ state })}
            disabled={inert}
          />
        </div>
      </details>
      {/* `tabIndex={-1}`: where focus goes when the last filter chip is removed (ScheduleFilters).
          Each "N word" part is its own element, so a phone wrap never strands a number from its noun. */}
      <p
        ref={countRef}
        tabIndex={-1}
        aria-live="polite"
        className="m-0 flex flex-wrap gap-x-3 text-cell text-ink-2 max-[399px]:basis-full md:ml-auto"
      >
        {/* Spaced for the page's plain text (a search snippet); the flex row draws no space. */}
        {spaced(
          countLine.split(' · ').map((part) => (
            <span key={part} className="whitespace-nowrap">
              {part}
            </span>
          )),
        )}
      </p>
    </div>
  );
}

/** The Suspense fallback for `/schedule`: the same panel, inert, so nothing shifts on hydrate. */
export function ScheduleFiltersFallback({
  teams,
  divisions,
  counts,
  className,
}: Pick<ScheduleFiltersProps, 'teams' | 'divisions' | 'counts' | 'className'>) {
  return (
    <div className={['min-w-0 flex-1', className].filter(Boolean).join(' ')}>
      <FiltersPanel
        teams={teams}
        divisions={divisions}
        filters={DEFAULT_FILTERS}
        countLine={unfilteredCountLine(counts)}
        moreActive={0}
      />
      {/* The prerendered page leaves this boundary pending, so WITHOUT JavaScript this fallback is
          what stays on screen: its controls are disabled, and the note saying why lives here. */}
      <noscript>
        <p className="sx-note">
          Filtering needs JavaScript. The complete season — all {counts.total}{' '}
          {gameWord(counts.total)}, oldest first — is listed below either way.
        </p>
      </noscript>
    </div>
  );
}

export function ScheduleFilters({ teams, divisions, counts, listId, className }: ScheduleFiltersProps) {
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [visible, setVisible] = useState<number>(counts.total);
  // A removed chip's button unmounts under the keyboard, which would drop focus to <body>. The
  // click records which chip went (-1 for "Clear all"); the effect below moves focus once the
  // chips have re-rendered, and only after such a click — never on mount or another filter change.
  const chipsRef = useRef<HTMLParagraphElement>(null);
  const countRef = useRef<HTMLParagraphElement>(null);
  const removedChip = useRef<number | null>(null);

  function update(patch: Partial<FilterState>) {
    const next: FilterState = { ...filters, ...patch };
    setFilters(next);
    setVisible(applyFilters(listId, next));
  }

  const filtered = !isDefaultFilters(filters);
  const teamName = teams.find((t) => t.slug === filters.team)?.name;

  const chips: { key: string; label: string; clear: Partial<FilterState> }[] = [];
  if (filters.team !== 'all' && teamName) {
    chips.push({ key: 'team', label: teamName, clear: { team: 'all' } });
  }
  const divisionLabel = divisions.find((d) => d.id === filters.division)?.label;
  if (filters.division !== 'all' && divisionLabel) {
    chips.push({ key: 'division', label: divisionLabel, clear: { division: 'all' } });
  }
  if (filters.type !== 'all') {
    chips.push({
      key: 'type',
      label: filters.type === 'league' ? 'League only' : 'Non-league only',
      clear: { type: 'all' },
    });
  }
  if (filters.state !== 'all') {
    chips.push({
      key: 'state',
      label: STATE_OPTIONS.find((o) => o.value === filters.state)?.label ?? filters.state,
      clear: { state: 'all' },
    });
  }

  // What the "More" disclosure holds, counted, so its state is visible while it is closed.
  const moreActive =
    (filters.type !== 'all' ? 1 : 0) + (filters.state !== 'all' ? 1 : 0);

  const countLine = filtered
    ? `${visible} of ${counts.total} ${gameWord(counts.total)} shown`
    : unfilteredCountLine(counts);

  // The chip now at the removed one's place (the new last one if it was last); with none left, or
  // after "Clear all", the count line, which announces the result anyway.
  useEffect(() => {
    const index = removedChip.current;
    if (index === null) return;
    removedChip.current = null;
    const buttons = chipsRef.current?.querySelectorAll<HTMLButtonElement>('button[data-chip]') ?? [];
    if (index >= 0 && buttons.length > 0) buttons[Math.min(index, buttons.length - 1)].focus();
    else countRef.current?.focus();
  }, [chips.length]);

  return (
    <div className={['min-w-0 flex-1', className].filter(Boolean).join(' ')}>
      {/* Team and division stay in the row; game type and status sit behind one disclosure.
          Whatever is active echoes back as removable buttons below, so a filtered list can never
          look like the whole season. Nothing here is sticky: the date strip is the sticky bar. */}
      <FiltersPanel
        teams={teams}
        divisions={divisions}
        filters={filters}
        countLine={countLine}
        moreActive={moreActive}
        update={update}
        countRef={countRef}
      />

      <noscript>
        <p className="sx-note">
          Filtering needs JavaScript. The complete season — all {counts.total}{' '}
          {gameWord(counts.total)}, oldest first — is listed below either way.
        </p>
      </noscript>

      {chips.length > 0 ? (
        <p ref={chipsRef} className="mt-2 mb-0 flex flex-wrap items-center gap-x-3 gap-y-2">
          {chips.map((chip, index) => (
            <button
              key={chip.key}
              type="button"
              data-chip
              onClick={() => {
                removedChip.current = index;
                update(chip.clear);
              }}
              className="sx-btn"
            >
              {chip.label}
              <span className="font-normal text-ink-2">
                <span aria-hidden="true">Remove</span>
                <span className="sr-only">— remove this filter</span>
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              removedChip.current = -1;
              update(DEFAULT_FILTERS);
            }}
            className="sx-link min-h-11"
          >
            Clear all
          </button>
        </p>
      ) : null}

      {filtered && visible === 0 ? <EmptyState heading="No games match these filters." className="mt-2" /> : null}
    </div>
  );
}

export default ScheduleFilters;
