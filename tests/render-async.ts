/**
 * Rendering a server component tree that holds an async component, as the page tests do (`renderToStaticMarkup` cannot:
 * "a component suspended while responding to synchronous input"). The tree is streamed to its end and the comment
 * markers React puts between adjacent text nodes are taken out, so what comes back reads like `renderToStaticMarkup`'s.
 * A team season page is async since the Follow control is imported inside a branch the bundler folds on the build
 * (components/club-season/pages/TeamSeasonPage.tsx).
 */
import type { ReactElement } from 'react';
import { renderToReadableStream } from 'react-dom/server';

export async function renderAsync(element: ReactElement): Promise<string> {
  const stream = await renderToReadableStream(element, {
    onError: (err) => {
      throw err;
    },
  });
  await stream.allReady;
  const html = await new Response(stream).text();
  return html.replace(/<!-- -->/g, '').replace(/<!--\$-->|<!--\/\$-->/g, '');
}
