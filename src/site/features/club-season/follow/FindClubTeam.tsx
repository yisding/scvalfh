'use client';

import Link from 'next/link';
import { useId, useState } from 'react';

import { FollowTeamButton } from './FollowTeamButton';

/**
 * Find a club team by its name, club or age group (DESIGN §46.1), on the page that already holds a card for every team
 * with a page (/club-season/your-teams). It reads the cards from the page (`[data-club-card]`: the name, the address,
 * the facts line and the follow entries), as PruneFollows does, so the page's HTML does not carry the list twice and the
 * finder adds no data to any page. Each result links the team's page and carries the Follow control, so a reader can
 * follow from here; a followed team's card then shows in "Teams you follow" above through the page's stylesheet.
 *
 * No network, no URL writes, no single-key shortcut. Results are ordinary links and buttons in DOM order; a polite
 * live region says how many teams match. The whole finder is `sx-js-only`: without JavaScript the page says to follow
 * a team from its page, as it always did.
 */
export interface FoundTeam {
  /** The team's current follow entry (`<season>/<slug>`). */
  entry: string;
  /** Its earlier entries in that season. */
  former: string[];
  name: string;
  href: string;
  /** '15s · Vision · 2025-26' */
  facts: string;
  /** The name and the facts, normalized: what a query is matched against. */
  text: string;
}

/** Lower case, diacritics stripped, anything but a letter or digit a space. */
export function normalizeTeamText(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * The teams every word of the query is in (a word matches the start of a word of the name or facts, so "15" finds the
 * 15s and not a team numbered 115), in the page's order; [] for an empty query. Pure, so tests/site/features/club-season/club-friendly.test.ts
 * holds it without a DOM.
 */
export function matchTeams(teams: readonly FoundTeam[], query: string): FoundTeam[] {
  const words = normalizeTeamText(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  return teams.filter((t) => {
    const have = t.text.split(' ');
    return words.every((w) => have.some((h) => h.startsWith(w)));
  });
}

/** The cards of the page, read from the DOM. */
function teamsOnPage(): FoundTeam[] {
  return [...document.querySelectorAll<HTMLElement>('[data-club-card]')].flatMap((el) => {
    const link = el.querySelector('a');
    const facts = el.querySelector('[data-club-facts]')?.textContent ?? '';
    const name = link?.textContent ?? '';
    const href = link?.getAttribute('href');
    if (!href || !name) return [];
    return [
      {
        entry: el.getAttribute('data-club-card') ?? '',
        former: (el.getAttribute('data-club-former') ?? '').split(' ').filter(Boolean),
        name,
        href,
        facts,
        text: normalizeTeamText(`${name} ${facts}`),
      },
    ];
  });
}

/** The most results drawn at once: a query that matches more says so and asks for another word. */
export const FIND_LIMIT = 20;

export function FindClubTeam() {
  const id = useId();
  // The cards are read once, at the first keystroke: nothing is read from the page while the field is untouched.
  const [teams, setTeams] = useState<readonly FoundTeam[] | null>(null);
  const [query, setQuery] = useState('');
  const found = matchTeams(teams ?? [], query);
  const shown = found.slice(0, FIND_LIMIT);
  const active = query.trim() !== '';
  const count = !active
    ? ''
    : found.length === 0
      ? 'No team matches.'
      : found.length > FIND_LIMIT
        ? `${found.length} teams match; the first ${FIND_LIMIT} are listed. Add the club or the age to narrow it.`
        : `${found.length} ${found.length === 1 ? 'team matches' : 'teams match'}.`;
  return (
    <search className="sx-js-only block">
      <label htmlFor={id} className="block text-cell text-ink-2">
        Team, club or age group, for example “Vision 15”
      </label>
      <input
        id={id}
        type="search"
        value={query}
        onChange={(e) => {
          if (teams === null) setTeams(teamsOnPage());
          setQuery(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setQuery('');
        }}
        autoComplete="off"
        placeholder="Search club teams"
        className="sx-field mt-1"
      />
      <p role="status" aria-live="polite" className="sx-note mt-2 mb-0 min-h-6">
        {count}
      </p>
      {shown.length > 0 ? (
        <ul className="m-0 mt-1 list-none p-0">
          {shown.map((t) => (
            <li key={t.entry} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 border-t border-hairline py-1">
              <span className="min-w-0">
                <Link href={t.href} prefetch={false} className="sx-link text-body font-semibold">
                  {t.name}
                </Link>{' '}
                <span className="text-cell text-ink-2">{t.facts}</span>
              </span>{' '}
              <FollowTeamButton aliases={[t.entry, ...t.former]} name={t.name} />
            </li>
          ))}
        </ul>
      ) : null}
    </search>
  );
}

export default FindClubTeam;
