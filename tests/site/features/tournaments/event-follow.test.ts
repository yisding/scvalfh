/**
 * Following festival teams (DESIGN §35 §7): the head script (src/site/features/tournaments/event/event-follow-script.ts), run as the
 * browser runs it, in a `node:vm` context with a fake `localStorage` and `<html>`; its size; its agreement with
 * the client's own parser; and the generated stylesheet (src/site/features/tournaments/event/event-follow-css.ts).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { describe, expect, it } from 'vitest';

import { buildEventFollowCss } from '../../../../src/site/features/tournaments/event/event-follow-css';
import {
  FOLLOW_CONFIG,
  eventFollowHeadScript,
} from '../../../../src/site/features/tournaments/event/event-follow-script';
import { FOLLOW_MAX, parseFollowList } from '../../../../src/site/prefs/follow-list';
import { eventNoticeCloses } from '../../../../src/site/features/home/EventNotice';
import { festivalTeamSlugs, getFestival } from '../../../../src/store/tournaments/live-event-files';
import { nitqSeasonSpan } from '../../../../src/domain/tournaments/nitq-season';
import { REPO } from '../../../support/helpers';

class FakeHtml {
  attrs = new Map<string, string>();
  setAttribute(k: string, v: string) {
    this.attrs.set(k, String(v));
  }
  removeAttribute(k: string) {
    this.attrs.delete(k);
  }
}

/**
 * The script the root layout ships (src/site/shell/RootShell.tsx), built the same way: the festival's follow stamp and notice
 * close, then Shooting Star Thanksgiving's (DESIGN §37), the National Indoor Tournament Qualifier season's (DESIGN §49.8)
 * and the NFHCA Winter Escape Showcase's (DESIGN §54), from the committed files.
 */
const CLOSES = eventNoticeCloses(getFestival().tournament);
const STAR_CLOSES = eventNoticeCloses(getFestival('shootingstar').tournament);
const NITQ_CLOSES = eventNoticeCloses(nitqSeasonSpan());
const WES_CLOSES = eventNoticeCloses(getFestival('winterescape').tournament);
const HEAD_SCRIPT = eventFollowHeadScript(CLOSES, [
  { event: 'shootingstar', closesMs: STAR_CLOSES },
  { event: 'nitq', closesMs: NITQ_CLOSES },
  { event: 'winterescape', closesMs: WES_CLOSES },
]);
const STAR = FOLLOW_CONFIG.shootingstar;
const {
  key: FEST_FOLLOW_KEY,
  attr: FEST_FOLLOW_ATTR,
  restamp: FEST_FOLLOW_RESTAMP,
  overAttr: FEST_OVER_ATTR,
  entry,
} = FOLLOW_CONFIG.festival;
const parseFollows = (value: string | null | undefined) => parseFollowList(value, entry);

function run(
  stored: string | null | 'throws',
  script = HEAD_SCRIPT,
  now = Date.parse('2026-11-26T15:00:00Z'),
  extra: Record<string, string> = {},
) {
  const html = new FakeHtml();
  const store: Record<string, string> = { ...(stored !== null && stored !== 'throws' ? { [FEST_FOLLOW_KEY]: stored } : {}), ...extra };
  const listeners: Array<(e: { key: string | null }) => void> = [];
  const localStorage = {
    getItem(k: string) {
      if (stored === 'throws') throw new Error('SecurityError: storage is blocked');
      return k in store ? store[k] : null;
    },
  };
  const context: Record<string, unknown> = {
    document: { documentElement: html },
    localStorage,
    Date: { now: () => now },
  };
  context.window = Object.assign(context, {
    addEventListener: (type: string, fn: (e: { key: string | null }) => void) => {
      if (type === 'storage') listeners.push(fn);
    },
  });
  vm.runInNewContext(script, context);
  return { html, store, listeners, context };
}

describe('the head script', () => {
  // Measured 489 B on 2026-11-26, and 591 B with the notice's close stamp (eventFollowHeadScript). With Shooting
  // Star's list (DESIGN §37) it is one loop over both events' configs, 779 B on 2026-11-28 (two copies would have
  // been 1,190 B); the line is that measure × 1.12 rounded up to 128 B. It runs on every page of the field hockey
  // site, before first paint, so it stays small: no slug list, no known-slug check (the client's). The National Indoor
  // Tournament Qualifier's row (DESIGN §49) adds 83 B: 862 B on 2026-12-18, under the same line. The NFHCA Winter
  // Escape Showcase's row (DESIGN §54) adds 88 B: 950 B on 2026-12-20, over that line, so the line is re-set by the
  // same rule (950 × 1.12, rounded up to 128 B). A row is all an event costs; the loop is shared.
  it('stays within 1,088 B, as the layout ships it', () => {
    expect(Buffer.byteLength(HEAD_SCRIPT, 'utf8')).toBeLessThanOrEqual(1088);
  });

  it('stamps Winter Escape’s follows and its over-stamp on its own attributes', () => {
    const WES = FOLLOW_CONFIG.winterescape;
    const r = run('u16-agh-1', HEAD_SCRIPT, WES_CLOSES - 1, { [WES.key]: 'open-norcal-wolves open-myto' });
    expect(r.html.attrs.get(WES.attr)).toBe('open-norcal-wolves open-myto');
    expect(r.html.attrs.get(FEST_FOLLOW_ATTR)).toBe('u16-agh-1');
    expect(r.html.attrs.has(WES.overAttr)).toBe(false);
    expect(run(null, HEAD_SCRIPT, WES_CLOSES).html.attrs.get(WES.overAttr)).toBe('');
    expect(typeof r.context[WES.restamp]).toBe('function');
  });

  it('stamps Shooting Star’s follows on its own attribute, never the festival’s, and the reverse', () => {
    const star = run(null, HEAD_SCRIPT, Date.parse('2026-11-28T15:00:00Z'), { [STAR.key]: 'u16-relentless-blaze u12-hammers-blue' });
    expect(star.html.attrs.get(STAR.attr)).toBe('u16-relentless-blaze u12-hammers-blue');
    expect(star.html.attrs.has(FEST_FOLLOW_ATTR)).toBe(false);
    const fest = run('u16-agh-1');
    expect(fest.html.attrs.get(FEST_FOLLOW_ATTR)).toBe('u16-agh-1');
    expect(fest.html.attrs.has(STAR.attr)).toBe(false);
    const both = run('u16-agh-1', HEAD_SCRIPT, Date.parse('2026-11-28T15:00:00Z'), { [STAR.key]: 'u19-strikers BAD' });
    expect([both.html.attrs.get(FEST_FOLLOW_ATTR), both.html.attrs.get(STAR.attr)]).toEqual(['u16-agh-1', 'u19-strikers']);
  });

  it('leaves each event a restamp of its own, and restamps only the list a storage event names', () => {
    const r = run('u16-agh-1', HEAD_SCRIPT, Date.parse('2026-11-28T15:00:00Z'), { [STAR.key]: 'u19-strikers' });
    expect(typeof r.context[FEST_FOLLOW_RESTAMP]).toBe('function');
    expect(typeof r.context[STAR.restamp]).toBe('function');
    r.store[STAR.key] = 'u12-viper';
    r.store[FEST_FOLLOW_KEY] = 'u10-weston';
    for (const fn of r.listeners) fn({ key: STAR.key });
    expect(r.html.attrs.get(STAR.attr)).toBe('u12-viper');
    expect(r.html.attrs.get(FEST_FOLLOW_ATTR)).toBe('u16-agh-1');
    (r.context[STAR.restamp] as () => void)();
    for (const fn of r.listeners) fn({ key: null });
    expect(r.html.attrs.get(FEST_FOLLOW_ATTR)).toBe('u10-weston');
  });

  it('stamps data-star-over once the reader’s clock reaches Shooting Star’s notice close, and only then', () => {
    expect(STAR_CLOSES).toBe(Date.parse('2026-12-03T05:00:00Z'));
    expect(run(null, HEAD_SCRIPT, STAR_CLOSES - 1).html.attrs.has(STAR.overAttr)).toBe(false);
    expect(run(null, HEAD_SCRIPT, STAR_CLOSES).html.attrs.get(STAR.overAttr)).toBe('');
    expect(run(null, HEAD_SCRIPT, STAR_CLOSES - 1).html.attrs.get(FEST_OVER_ATTR)).toBe('');
  });

  it('has nothing that could close the <script>', () => {
    expect(HEAD_SCRIPT).not.toContain('<');
    expect(() => eventFollowHeadScript(Number.NaN)).toThrow(/not an instant/);
  });

  // The home page's notice (src/site/features/home/EventNotice.tsx) is static, and field hockey has no scheduled build
  // after the festival, so the reader's clock takes it down: 2026-12-02T05:00Z, the end of Dec 1 at the venue.
  it('stamps data-fest-over once the reader’s clock reaches the notice’s close, and only then', () => {
    expect(CLOSES).toBe(Date.parse('2026-12-02T05:00:00Z'));
    expect(run(null, HEAD_SCRIPT, CLOSES - 1).html.attrs.has(FEST_OVER_ATTR)).toBe(false);
    expect(run(null, HEAD_SCRIPT, CLOSES).html.attrs.get(FEST_OVER_ATTR)).toBe('');
    expect(run('u10-weston', HEAD_SCRIPT, CLOSES + 86_400_000).html.attrs.get(FEST_FOLLOW_ATTR)).toBe('u10-weston');
  });

  it('the stylesheet hides the notice under that stamp, and the layout ships the script to field hockey alone', () => {
    const css = readFileSync(path.join(REPO, 'app', 'globals.css'), 'utf8');
    expect(css).toContain(`html[${FEST_OVER_ATTR}] [data-festival-notice] { display: none; }`);
    const layout = readFileSync(path.join(REPO, 'src', 'site', 'shell', 'RootShell.tsx'), 'utf8');
    // The club league's head script takes the festival's place in the tree (no build has both), so a build with
    // neither renders the same children as before (DESIGN §41.8).
    expect(layout).toContain(
      '{HAS_FESTIVAL ? (\n          <script dangerouslySetInnerHTML={{ __html: FEST_HEAD_SCRIPT }} />\n        ) : HAS_CLUB_LEAGUE ? (\n          <script dangerouslySetInnerHTML={{ __html: CLUB_HEAD_SCRIPT }} />\n        ) : null}',
    );
    expect(layout).toContain('const FEST_HEAD_SCRIPT = HAS_FESTIVAL\n  ? eventFollowHeadScript(eventNoticeCloses(getFestival().tournament), [');
    expect(layout).toContain("{ event: 'shootingstar', closesMs: eventNoticeCloses(getFestival('shootingstar').tournament) },");
    expect(css).toContain('html[data-star-over] [data-star-notice] { display: none; }');
  });

  it('stamps the stored slugs on <html>, cleaned the way the client parses them', () => {
    for (const value of ['u16-agh-1', 'u16-agh-1 u19-wizards', 'a  b a BAD c-1 ../x', '', ' ']) {
      const { html } = run(value);
      const expected = parseFollows(value);
      expect(html.attrs.get(FEST_FOLLOW_ATTR) ?? null).toBe(expected.length ? expected.join(' ') : null);
    }
    expect(parseFollows('a  b a BAD c-1 ../x')).toEqual(['a', 'b', 'c-1']);
  });

  it('keeps at most FEST_FOLLOW_MAX', () => {
    const many = Array.from({ length: FOLLOW_MAX + 5 }, (_, i) => `t-${i}`).join(' ');
    expect(run(many).html.attrs.get(FEST_FOLLOW_ATTR)!.split(' ').length).toBe(FOLLOW_MAX);
    expect(parseFollows(many).length).toBe(FOLLOW_MAX);
  });

  it('stamps nothing when nothing is stored or storage throws', () => {
    expect(run(null).html.attrs.has(FEST_FOLLOW_ATTR)).toBe(false);
    expect(run('throws').html.attrs.has(FEST_FOLLOW_ATTR)).toBe(false);
  });

  it('leaves a restamp behind and restamps on another tab’s change', () => {
    const { html, store, listeners, context } = run('u10-weston');
    expect(typeof context[FEST_FOLLOW_RESTAMP]).toBe('function');
    store[FEST_FOLLOW_KEY] = 'u10-weston u12-weston';
    listeners.forEach((fn) => fn({ key: 'scvalfh.theme' }));
    expect(html.attrs.get(FEST_FOLLOW_ATTR)).toBe('u10-weston');
    listeners.forEach((fn) => fn({ key: FEST_FOLLOW_KEY }));
    expect(html.attrs.get(FEST_FOLLOW_ATTR)).toBe('u10-weston u12-weston');
    delete store[FEST_FOLLOW_KEY];
    (context[FEST_FOLLOW_RESTAMP] as () => void)();
    expect(html.attrs.has(FEST_FOLLOW_ATTR)).toBe(false);
  });
});

describe('the followed-team stylesheet', () => {
  const slugs = festivalTeamSlugs();
  const marks = buildEventFollowCss(slugs, { event: 'festival' });
  const cards = buildEventFollowCss(slugs, { marks: false, cards: true, event: 'festival' });

  it('is one @layer base block (it must beat preflight’s important [hidden] rule in that layer)', () => {
    for (const css of [marks, cards]) {
      expect(css.startsWith('@layer base{')).toBe(true);
      expect(css.endsWith('}}')).toBe(true);
    }
  });

  it('marks every team by one selector keyed on the <html> stamp, and the star reads its property', () => {
    for (const slug of slugs) expect(marks).toContain(`[data-fest-follow~=${slug}] [data-fest-team=${slug}]`);
    expect(marks).toContain('{--sx-fest-pin:inline-block;font-weight:700}');
    expect(marks).toContain('[data-fest-team]{--sx-fest-pin:none}');
    expect(marks).toContain('[data-fest-team]>.sx-pin-note[hidden]{display:var(--sx-fest-pin)!important}');
    expect(marks).not.toContain('data-fest-card');
    // A star and a bold name, never a fill or a bar (DESIGN §33).
    expect(marks).not.toMatch(/background|box-shadow|border/);
  });

  it('the hub’s sheet reveals each team’s card and hides the empty state once anything is followed', () => {
    for (const slug of slugs) expect(cards).toContain(`[data-fest-follow~=${slug}] [data-fest-card=${slug}]`);
    expect(cards).toContain('html[data-fest-follow] [data-fest-empty]{display:none!important}');
    expect(cards).not.toContain('[data-fest-team=');
  });

  it('refuses a slug that is not a CSS identifier', () => {
    expect(() => buildEventFollowCss(['ok', 'u16"]{x}'], { event: 'festival' })).toThrow(/not a CSS identifier/);
    expect(() => buildEventFollowCss(['9-lives'], { event: 'festival' })).toThrow(/not a CSS identifier/);
  });

  // 118 teams: 9,239 B for the marks and 9,173 B for the cards on 2026-11-26 (1,255 and 1,214 B gzip), about 78 B
  // a team. The line is 100 B a team, so a team added mid-event fits and a selector that grew per slug does not.
  it('stays within 100 B a team', () => {
    expect(marks.length).toBeLessThanOrEqual(100 * slugs.length + 200);
    expect(cards.length).toBeLessThanOrEqual(100 * slugs.length + 200);
  });
});
