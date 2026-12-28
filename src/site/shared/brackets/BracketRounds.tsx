'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * The rounds of one bracket (src/site/shared/brackets/Bracket.tsx draws the cells on the server and hands
 * each round's content here as a node).
 *
 * From 1024px the rounds are columns and every one shows (app/globals.css `.sx-bracket`). Below that
 * only the round with `data-current` does, and the tab row above picks another. The first choice is the
 * round the caller calls current (the first with a game still to finish), which the server's HTML marks,
 * so the page keeps its height as it hydrates and a link to a section under a bracket lands on it. An
 * address that names a cell of another round (a game's "Bracket" link lands on its cell:
 * src/site/shared/brackets/bracket-link.ts) then wins. Without JavaScript, and on paper, every round
 * reads, stacked: the stylesheet hides one only on a screen with `data-js`.
 */
export interface BracketRoundsProps {
  /** One entry per round, in order. */
  rounds: ReadonlyArray<{
    key: string;
    /** The tab's word: 'Quarterfinals'. */
    tab: string;
    /** The ids of the round's cells, for an address that names one. */
    ids: readonly string[];
    /** The round's heading and cells, drawn on the server. */
    content: React.ReactNode;
  }>;
  /** The index of the round to open on. */
  current: number;
  /** Names the tab row for a screen reader: 'CCS Division 1 rounds'. */
  label: string;
}

function subscribeHash(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function BracketRounds({ rounds, current, label }: BracketRoundsProps) {
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash.slice(1),
    () => '',
  );
  // A tab press holds only for the address it was made under: a later "Bracket" link wins again.
  const [picked, setPicked] = useState<{ index: number; hash: string } | null>(null);
  const named = hash ? rounds.findIndex((round) => round.ids.includes(hash)) : -1;
  const shown = picked && picked.hash === hash ? picked.index : named >= 0 ? named : current;

  // The browser cannot scroll to a cell of a hidden round, so once its round shows, bring it into view.
  useEffect(() => {
    if (named >= 0) document.getElementById(hash)?.scrollIntoView({ block: 'center' });
  }, [named, hash]);

  return (
    <>
      {rounds.length > 1 ? (
        <nav className="sx-round-tabs sx-js-only sx-print-hide" aria-label={label}>
          <ul className="sx-tabs">
            {rounds.map((round, index) => (
              <li key={round.key}>
                <button
                  type="button"
                  className="sx-tab"
                  aria-pressed={index === shown}
                  onClick={() => setPicked({ index, hash })}
                >
                  {round.tab}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <div className="sx-bracket mt-3">
        {rounds.map((round, index) => (
          <div key={round.key} className="sx-round" data-current={index === shown ? '' : undefined}>
            {round.content}
          </div>
        ))}
      </div>
    </>
  );
}

export default BracketRounds;
