/**
 * The scope stylesheet (src/site/prefs/league-scope-css.ts, SPEC §8.2): one rule per league id
 * for each per-league family, the fixed rules that hide and show blocks, and nothing that could carry a league
 * hue. What a selected tab looks like is the stylesheet's own business (and globals.css'), not asserted here.
 */
import { describe, expect, it } from 'vitest';

import { buildLeagueScopeCss } from '../../../src/site/prefs/league-scope-css';
import { LEAGUE_IDS } from '../../../src/catalog/leagues/leagues';

const css = buildLeagueScopeCss(LEAGUE_IDS);
const rules = css.split('\n');

const count = (re: RegExp) => rules.filter((r) => re.test(r)).length;

describe('buildLeagueScopeCss', () => {
  it('has the first-visit and none rules', () => {
    expect(rules).toContain(
      'html:not([data-league]) [data-scope]:not([data-scope="none"]):not([data-scope="all"]){display:none}',
    );
    expect(rules).toContain('html[data-league] [data-scope="none"]{display:none}');
  });

  it('has exactly one rule of each per-league family for every league, and no more', () => {
    for (const id of LEAGUE_IDS) {
      expect(
        rules.filter(
          (r) =>
            r ===
            `html[data-league="${id}"] [data-scope]:not([data-scope="${id}"]):not([data-scope="all"]):not([data-scope="none"]){display:none}`,
        ),
        id,
      ).toHaveLength(1);
      expect(rules.filter((r) => r.startsWith(`html[data-league="${id}"] [data-league-option="${id}"]{`)), id).toHaveLength(1);
    }
    const n = LEAGUE_IDS.length;
    expect(count(/^html\[data-league="[a-z0-9-]+"\] \[data-scope\]:not/)).toBe(n);
    expect(count(/^html\[data-league="[a-z0-9-]+"\] \[data-league-option="[a-z0-9-]+"\]\{/)).toBe(n);
  });

  it('has the fixed rules: js-only, and the All tab selected until a league is chosen', () => {
    expect(rules).toContain('html:not([data-js]) .sx-js-only{display:none !important}');
    expect(rules.filter((r) => r.startsWith('html:not([data-league]) [data-league-option="all"]{'))).toHaveLength(1);
  });

  it('has the region rules (DESIGN-socal §2.4)', () => {
    // SoCal blocks hide only once JS has run: without it both regions render, NorCal first.
    expect(rules).toContain('html[data-js]:not([data-region="socal"]) [data-region-scope="socal"]{display:none}');
    expect(rules).toContain('html[data-region="socal"] [data-region-scope="norcal"]{display:none}');
    // The two segments of the switch, and ONLY inside `.sx-seg`: the footer and More-sheet text
    // buttons carry `data-region-option` too and must never be drawn as selected.
    const regionOption = rules.filter((r) => r.includes('[data-region-option='));
    expect(regionOption.map((r) => r.slice(0, r.indexOf('{')))).toEqual([
      'html:not([data-region="socal"]) .sx-seg>[data-region-option="norcal"]',
      'html[data-region="socal"] .sx-seg>[data-region-option="socal"]',
    ]);
    // A deep link opens its region: the block holding the target, and the block that is the target,
    // until the reader picks a region on that page view (/leaders#elo-rating, then SoCal).
    expect(rules).toContain('html:not([data-region-picked]) [data-region-scope]:has(:target){display:block!important}');
    expect(rules).toContain('html:not([data-region-picked]) [data-region-scope]:target{display:block!important}');
    expect(rules.filter((r) => r.includes(':target'))).toHaveLength(2);
    // A client-side navigation never sets :target: the prefs script marks the blocks instead.
    expect(rules).toContain('[data-region-scope][data-region-open]{display:block!important}');
    // The /teams lift, scoped to the /teams root so the home finder lifts nothing.
    expect(rules).toContain('[data-teams-page]:has(search[data-searching]) #team-list [data-region-scope]{display:block}');
    expect(css).not.toMatch(/(?:^|[\s,])\[data-searching\]/m);
  });

  it('puts the /teams lift after both region hide rules (it wins on specificity and order)', () => {
    const lift = rules.indexOf('[data-teams-page]:has(search[data-searching]) #team-list [data-region-scope]{display:block}');
    const hides = rules.flatMap((r, i) => (r.includes('[data-region-scope="') && r.endsWith('{display:none}') ? [i] : []));
    expect(hides).toHaveLength(2);
    for (const i of hides) expect(lift).toBeGreaterThan(i);
  });

  it('uses only the shared tokens: no literal colour anywhere, so no league hue', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(|oklch\(/i);
  });

  it('rejects an id that could break out of a selector', () => {
    expect(() => buildLeagueScopeCss(['bad"id'])).toThrow();
    expect(() => buildLeagueScopeCss(['all'])).toThrow();
  });
});
