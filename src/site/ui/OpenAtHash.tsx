'use client';

import { useEffect } from 'react';

/**
 * Opens what the address's fragment names, when it is inside a closed fold: a browser scrolls to a target it cannot
 * show, and `src/site/shell/disclosure-script.ts` handles clicks alone. A target that holds a fold of its own as its
 * detail (`data-open-at-hash`: an archived team's row, whose games are under it) has that opened too. On load, after a
 * navigation inside the site, and on every change of the fragment. Without JavaScript the link lands on the fold.
 */
export function OpenAtHash() {
  useEffect(() => {
    const open = () => {
      const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      if (!target) return;
      if (target.hasAttribute('data-open-at-hash')) target.querySelector('details')?.setAttribute('open', '');
      let folded = false;
      for (let fold = target.closest('details'); fold; fold = fold.parentElement?.closest('details') ?? null) {
        folded ||= !fold.open;
        fold.open = true;
      }
      if (folded) target.scrollIntoView();
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);
  return null;
}

export default OpenAtHash;
