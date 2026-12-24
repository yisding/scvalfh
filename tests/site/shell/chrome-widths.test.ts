/**
 * Two things about the chrome's widths that a build does not catch.
 *
 *  - The next/font calls in app/layout.tsx keep their options as inline literals: vinext only self-hosts a call
 *    whose object is all literals, and a spread or a shared constant there silently falls back to the network
 *    font (and a late swap moves every line of text).
 *  - `pinSelfCss` (src/site/features/teams/TeamIdentity.tsx) writes one rule for the pinned team's own hero, and
 *    refuses anything that is not a slug, so nothing can break out of the selector or the <style>.
 *
 * The widths themselves (font fallbacks, the bold-width hold, the page header's grid) were measured in Chromium
 * and are recorded in the comments of app/globals.css and the components; no test pins that source text.
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { pinSelfCss } from '../../../src/site/features/teams/TeamIdentity';

describe('fonts (app/layout.tsx)', () => {
  const layout = readFileSync(new URL('../../../app/layout.tsx', import.meta.url), 'utf8');

  it('the options are inline literals: vinext only self-hosts a call whose object is all literals', () => {
    const calls = [...layout.matchAll(/= ([A-Z]\w*)\(\{([\s\S]*?)\}\);/g)];
    expect(calls.length, 'app/layout.tsx: the next/font calls').toBeGreaterThan(0);
    for (const [, name, body] of calls) {
      expect(body, name).not.toMatch(/\.\.\./);
      for (const line of body.split('\n').map((l) => l.trim()).filter(Boolean)) {
        expect(line, `${name}: ${line}`).toMatch(/^[a-zA-Z]+: ('[^']*'|\[('[^']*'(, )?)+\]|true|false),$/);
      }
    }
  });
});

describe('the pinned team’s own hero (src/site/features/teams/TeamIdentity.tsx pinSelfCss)', () => {
  it('switches the "replaces your pinned team" note off for its own slug only', () => {
    expect(pinSelfCss('cupertino')).toBe('html[data-pin="cupertino"] [data-team-slug="cupertino"]{--sx-pin-other:none}');
    expect(pinSelfCss('saint-francis')).toContain('[data-team-slug="saint-francis"]');
  });

  it('refuses anything that is not a slug, so nothing can break out of the selector or the <style>', () => {
    for (const bad of ['', 'A', 'a"]', 'a</style>', 'a b', 'x{}']) expect(pinSelfCss(bad), JSON.stringify(bad)).toBeNull();
  });
});
