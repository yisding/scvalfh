/**
 * Rendering a server component tree that holds an async component, as the page tests do (`renderToStaticMarkup` cannot:
 * "a component suspended while responding to synchronous input"). The tree is streamed to its end and the comment
 * markers React puts between adjacent text nodes are taken out, so what comes back reads like `renderToStaticMarkup`'s.
 * A team season page is async since the Follow control is imported inside a branch the bundler folds on the build
 * (src/site/features/club-season/pages/TeamSeasonPage.tsx). `stripTags` is beside it for the tests that read a page's
 * text.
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
  return MARKERS.reduce((text, marker) => text.split(marker).join(''), html);
}

/** The comment markers React streams: between adjacent text nodes, and around a suspense boundary. */
const MARKERS = ['<!-- -->', '<!--$-->', '<!--/$-->'];

/**
 * A rendered page's text for a test to read: every tag left out, in one pass over the characters, so nothing a tag
 * was cut from can join into another (React writes a `<` of the text as `&lt;`, so every `<` here opens a tag).
 */
export function stripTags(html: string): string {
  let text = '';
  let inTag = false;
  for (const ch of html) {
    if (ch === '<') inTag = true;
    else if (inTag) inTag = ch !== '>';
    else text += ch;
  }
  return text;
}
