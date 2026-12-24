/**
 * scripts/checks/lib/text-runs.ts: where two words of a built page touch in its plain text (scripts/checks/assert-text-runs.ts holds
 * every page to none), and src/site/ui/spaced.ts, the space a flex or grid row needs between its items.
 */

import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { spaced } from '../../src/site/ui/spaced';
import { textRuns } from '../../scripts/checks/lib/text-runs';

const page = (body: string) => `<!DOCTYPE html><html><head><title>A‖B</title></head><body>${body}</body></html>`;
const joins = (body: string) => textRuns(page(body)).map((r) => r.context);

describe('textRuns', () => {
  it('finds the /recruiting row Google printed as "Dahlia StanfordSophomoreDefense"', () => {
    const row =
      '<li><span class="block">Dahlia Stanford</span><span class="flex"><span>Sophomore</span><span>Defense</span></span>' +
      '<span class="flex"><a href="#"><span><span class="sr-only">Dahlia Stanford’s </span>Hudl profile</span></a></span></li>';
    expect(joins(`<ul>${row}</ul>`)).toEqual(['Dahlia Stanford‖Sophomore', 'Sophomore‖Defense', 'Defense‖Dahlia Stanford’s ']);
  });

  it('names the inline tags between the two runs, with their classes only', () => {
    const [run] = textRuns(page('<span>W</span><span class="sx-chip" role="img" aria-label="Win">L</span>'));
    expect(run.tags).toBe('</span><span class="sx-chip">');
  });

  it('lets a space, a no-break space or a space inside either element separate them', () => {
    expect(joins('<span>Junior</span> <span>Midfield</span>')).toEqual([]);
    expect(joins('<span>Junior</span>&nbsp;<span>Midfield</span>')).toEqual([]);
    expect(joins('<span>Junior </span><span>Midfield</span>')).toEqual([]);
    expect(joins('<span>GP</span><span class="sr-only"> Games played</span>')).toEqual([]);
  });

  it('lets a block tag separate them: every reader of the plain text breaks a line there', () => {
    expect(joins('<li>Junior</li><li>Midfield</li>')).toEqual([]);
    expect(joins('<p>Junior</p><div>Midfield</div>')).toEqual([]);
    expect(joins('Junior<br>Midfield')).toEqual([]);
    expect(joins('<td>12</td><td>3</td>')).toEqual([]);
  });

  it('reads past an image, which is inline: its alt text is not a space', () => {
    expect(joins('<span>0-2</span><img alt="" src="x.webp"><span>Westmoor</span>')).toEqual(['0-2‖Westmoor']);
  });

  it('leaves punctuation that belongs to the word before it alone', () => {
    expect(joins('<a href="#">MaxPreps</a>, then <a href="#">si.com</a>.')).toEqual([]);
    expect(joins('(<a href="#">list</a>)')).toEqual([]);
    expect(joins('<span>Stevenson</span><span>–</span>')).toEqual([]);
  });

  it('reads the body only, without scripts, styles, templates or comments', () => {
    expect(joins('<script>a</script><span>b</span>')).toEqual([]);
    expect(joins('<span>a</span><!-- -->b')).toEqual(['a‖b']);
    expect(joins('<span>Oct</span><style>.x{}</style><template>Nov</template>')).toEqual([]);
    expect(textRuns('<html><head><title>A</title></head><body><span>a</span>b</body></html>')).toHaveLength(1);
  });
});

describe('spaced', () => {
  const html = (node: React.ReactNode) => renderToStaticMarkup(createElement('p', null, node));

  it('puts a space between the items and drops the empty ones', () => {
    const items = [createElement('span', { key: 'a' }, 'Junior'), null, createElement('span', { key: 'b' }, 'Midfield')];
    expect(html(spaced(items))).toBe('<p><span>Junior</span> <span>Midfield</span></p>');
  });

  it("spreads a fragment's items, so a caller can pass several spans in one", () => {
    const meta = createElement(Fragment, null, createElement('span', null, 'Northern California'), createElement('span', null, 'As listed Nov 29'));
    expect(html(spaced(meta))).toBe('<p><span>Northern California</span> <span>As listed Nov 29</span></p>');
    expect(textRuns(page(html(spaced(meta))))).toEqual([]);
  });

  it('leaves a single item as it is', () => {
    expect(html(spaced(createElement('span', null, 'Only')))).toBe('<p><span>Only</span></p>');
    expect(html(spaced(null))).toBe('<p></p>');
  });
});
