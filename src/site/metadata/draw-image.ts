import { Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';

import { ImageResponse } from 'next/og';

interface Size {
  width: number;
  height: number;
}

/**
 * Draws an image with next/og: every OG card and icon of the site goes through here.
 *
 * Drawing them is nearly half of a build's rendering, and most are the last build's, to the byte. So where
 * `SCVAL_IMAGE_CACHE` names a folder, one drawn before is read from it, and one that was not is left there.
 * `.github/workflows/deploy.yml` alone sets it, and starts the folder afresh when a dependency changes, the renderer
 * and its fonts among them; ci draws every image.
 *
 * An image is known by what it is made of, the finished tree of boxes and words with its size, not by its route or the
 * code that made the tree: a change to a card's code, or to the data under it, is a different tree or the same image.
 */
export function drawImage(element: ReactElement, size: Size): Response | Promise<Response> {
  const folder = process.env.SCVAL_IMAGE_CACHE;
  return folder ? drawOnce(folder, element, size) : new ImageResponse(element, { ...size });
}

/** One file an image: a line of JSON, the response's headers, then the body. */
async function drawOnce(folder: string, element: ReactElement, size: Size): Promise<Response> {
  const [fs, path, { createHash }] = await Promise.all([import('node:fs/promises'), import('node:path'), import('node:crypto')]);
  let tree: unknown;
  try {
    tree = drawnTree(element);
  } catch (e) {
    console.warn(`draw-image: drawn without being kept: ${(e as Error).message}`);
    return new ImageResponse(element, { ...size });
  }
  const file = path.join(folder, createHash('sha256').update(JSON.stringify([size, tree])).digest('hex'));

  const kept = await fs.readFile(file).catch(() => null);
  if (kept) {
    // Its time says it is still in use: deploy.yml keeps what a build touched.
    const now = new Date();
    await fs.utimes(file, now, now);
    const end = kept.indexOf(0x0a);
    return new Response(new Uint8Array(kept.subarray(end + 1)), { headers: JSON.parse(kept.toString('utf8', 0, end)) as Record<string, string> });
  }

  const drawn = new ImageResponse(element, { ...size });
  const body = new Uint8Array(await drawn.arrayBuffer());
  const headers = Object.fromEntries(drawn.headers);
  // Under another name first: the build's processes share the folder.
  const partial = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}`;
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(partial, Buffer.concat([Buffer.from(`${JSON.stringify(headers)}\n`), body]));
  await fs.rename(partial, file);
  return new Response(body, { headers });
}

/**
 * What satori draws of an element: its components called, down to the boxes, their props and the words, as JSON can hold
 * them. Throws on anything else (a component of another kind, a function in a prop): an image that two different trees
 * share would be the wrong one for one of them.
 */
export function drawnTree(node: ReactNode): unknown {
  if (node === null || node === undefined || typeof node === 'boolean') return null;
  if (typeof node === 'string' || typeof node === 'number') return node;
  if (Array.isArray(node)) return node.map((child: ReactNode) => drawnTree(child));
  if (!isValidElement<Record<string, unknown>>(node)) throw new Error('draw-image: not an element, a word or a list of them');
  const { children, ...props } = node.props;
  if (node.type === Fragment) return drawnTree(children as ReactNode);
  if (typeof node.type === 'function') return drawnTree((node.type as (props: unknown) => ReactNode)(node.props));
  if (typeof node.type !== 'string') throw new Error('draw-image: a component that is not a function');
  return [node.type, plainProps(props), drawnTree(children as ReactNode)];
}

function plainProps(value: unknown): unknown {
  if (value === null || value === undefined || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.map(plainProps);
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plainProps(v)]));
  }
  throw new Error(`draw-image: a prop that is ${typeof value}, which cannot be told from another`);
}
