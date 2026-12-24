import Link from 'next/link';

import ExternalLink from './ExternalLink';

/**
 * The house rule (DESIGN §8): say what is true, say when it changes.
 *
 * One plain paragraph (`<p className="sx-empty">`) under the section's own heading (DESIGN §33), with
 * at most one inline link. No illustrations, no icons, no card, no button, and never a greyed-out
 * skeleton — a skeleton reads as real data. It is a `<p>`, not a heading, so it never disturbs the
 * heading order.
 */
export interface EmptyStateProps {
  /** What is true. */
  heading: string;
  /** Why, or when it changes: a second sentence, in the same paragraph. */
  children?: React.ReactNode;
  action?: { href: string; label: string; external?: boolean };
  className?: string;
}

export function EmptyState({ heading, children, action, className }: EmptyStateProps) {
  return (
    <p className={['sx-empty', className].filter(Boolean).join(' ')}>
      {heading}
      {children ? <> {children}</> : null}
      {action ? (
        <>
          {' '}
          {action.external ? (
            <ExternalLink href={action.href} className="sx-link">
              {action.label}
            </ExternalLink>
          ) : (
            // `prefetch={false}`: rendered per league inside a `.map()` (tests/architecture/prefetch-policy.test.ts).
            <Link href={action.href} prefetch={false} className="sx-link">
              {action.label}
            </Link>
          )}
        </>
      ) : null}
    </p>
  );
}

export default EmptyState;
