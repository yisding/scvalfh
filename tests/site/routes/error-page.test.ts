/**
 * app/error.tsx inside the boundary of the deployed build, vinext's: "Try again" clears the error, so the page is drawn
 * again. The boundary is a class and the page a function, each called as React calls it; the page's one effect, which
 * logs the error, is left out.
 */
import { Children, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { ErrorBoundaryInner, type ErrorBoundaryProps } from 'vinext/shims/error-boundary';
import { expect, it, vi } from 'vitest';

vi.mock('react', async (original) => ({ ...(await original<typeof import('react')>()), useEffect: () => {} }));

import ErrorPage from '../../../app/error';

type El = ReactElement<{ children?: ReactNode; onClick?: () => void }>;

function button(node: ReactNode): El | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement(child)) continue;
    const el = child as El;
    const found = el.type === 'button' ? el : button(el.props.children);
    if (found) return found;
  }
  return undefined;
}

it('"Try again" draws the page again', () => {
  const boundary = new ErrorBoundaryInner({ fallback: ErrorPage as ErrorBoundaryProps['fallback'], pathname: '/teams', children: 'the page' });
  boundary.setState = (next) => void Object.assign(boundary.state, next);
  boundary.setState({ error: { thrownValue: new Error('a part of the page failed') } });
  const shown = boundary.render() as ReactElement<ComponentProps<typeof ErrorPage>>;
  const tryAgain = button(ErrorPage(shown.props));
  expect(tryAgain?.props.children).toBe('Try again');
  tryAgain!.props.onClick!();
  expect(boundary.render()).toBe('the page');
});
