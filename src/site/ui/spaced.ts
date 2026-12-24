import { Children, Fragment, isValidElement, type ReactNode } from 'react';

/**
 * `children` with a space between each item: for a row of separate pieces (a flex or grid row, block lines) whose
 * layout does the visual spacing. The layout draws none of these spaces (a flex or grid container drops a space
 * between its items; a line break swallows one before a block), but the page's plain text needs them: a search
 * engine's snippet, a copied selection and a reader without the stylesheet otherwise run the pieces together
 * ("Dahlia StanfordSophomoreDefense"). `scripts/checks/assert-text-runs.ts` holds the built pages to it.
 *
 * Nulls are dropped first, so no space is doubled; a fragment's items are spread (callers pass several spans in
 * one), and an array (a `.map()`) is flattened.
 */
export function spaced(children: ReactNode): ReactNode[] {
  const items = isValidElement<{ children?: ReactNode }>(children) && children.type === Fragment ? children.props.children : children;
  return Children.toArray(items).flatMap((item, i) => (i === 0 ? [item] : [' ', item]));
}
