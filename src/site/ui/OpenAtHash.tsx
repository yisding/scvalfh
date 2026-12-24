'use client';

import { useEffect } from 'react';

/** The address's fragment, or '' where it is no valid encoding ('#%'). */
function fragment(): string {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return '';
  }
}

/**
 * Opens what the address's fragment names, when it is inside a closed fold, and puts it in view: a browser scrolls to a
 * target it cannot show, and `src/site/shell/disclosure-script.ts` handles clicks alone. A target that holds a fold of its
 * own as its detail (`data-open-at-hash`: an archived team's row, whose games are under it) has that opened too. It scrolls
 * again a frame later, at once: a phone's bracket folds its earlier rounds as the page starts, which moves everything
 * under it while the browser is still scrolling. On load, after a navigation inside the site, and on every change of the
 * fragment. Without JavaScript the link lands on the fold.
 */
export function OpenAtHash() {
  useEffect(() => {
    const open = () => {
      const target = document.getElementById(fragment());
      if (!target) return;
      if (target.hasAttribute('data-open-at-hash')) target.querySelector('details')?.setAttribute('open', '');
      for (let fold = target.closest('details'); fold; fold = fold.parentElement?.closest('details') ?? null) fold.open = true;
      requestAnimationFrame(() => target.scrollIntoView({ behavior: 'instant' }));
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);
  return null;
}

export default OpenAtHash;
