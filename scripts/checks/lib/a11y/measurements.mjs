/**
 * Today's scores as a phone shows them, measured and PRINTED, never failed: where the first score and game row start
 * against the fold (`fold:` lines; DESIGN §33 asks for the first within 300px of the top), and where the region switch,
 * the league tabs and "Find your team" sit on a first visit (`layout:` lines). Positions are page coordinates (scroll
 * 0). The fold is the top of the fixed bottom tab bar, or the viewport's bottom where there is none.
 */
import { FIELD_HOCKEY, HAS_BVAL, PIN, SCORE_VIEW } from './build.mjs';
import { newContext, open } from './checker.mjs';

async function measureFold(storage, height) {
  const ctx = await newContext({ width: 390, height, storage });
  const page = await open(ctx, SCORE_VIEW);
  let out = null;
  if (page) {
    out = await page.evaluate(() => {
      const rendered = (el) => el.getClientRects().length > 0;
      const bar = document.querySelector('nav.sx-chrome-bottom');
      const barTop = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().top : window.innerHeight;
      const top = (el) => (el ? Math.round(el.getBoundingClientRect().top) : null);
      const rows = [...document.querySelectorAll('#main .sx-game')].filter(rendered);
      const score = [...document.querySelectorAll('#main .sx-game-score')].find(rendered);
      const pin = document.documentElement.getAttribute('data-pin');
      // The pinned team's first row: its game in the list, else its one-line team row.
      const mine = pin
        ? [...document.querySelectorAll(`#main [data-team-slug="${pin}"], #main .sx-myline`)].find(rendered)
        : null;
      return {
        fold: Math.round(barTop),
        firstRow: top(rows[0]),
        firstScore: top(score),
        rowsAbove: rows.filter((el) => el.getBoundingClientRect().bottom <= barTop).length,
        rows: rows.length,
        mine: top(mine),
      };
    });
    await page.close();
  }
  await ctx.close();
  return out;
}

const within = (y, limit) => y != null && y <= limit;
const foldRuns = [
  ...(FIELD_HOCKEY
    ? [
        { label: `pinned (${PIN})`, storage: { 'scvalfh.pinnedTeam': PIN }, height: 664, target: (m) => within(m.mine, m.fold), goal: 'the pinned team’s row starts above the fold' },
        { label: `pinned (${PIN})`, storage: { 'scvalfh.pinnedTeam': PIN }, height: 844, target: (m) => within(m.firstRow, 300), goal: 'first game row within 300px of the top' },
      ]
    : []),
  ...(HAS_BVAL
    ? [{ label: 'no pin, league=bval', storage: { 'scvalfh.league': 'bval' }, height: 664, target: (m) => within(m.firstRow, 300), goal: 'first game row within 300px of the top' }]
    : []),
  { label: 'first visit', storage: {}, height: 844, target: (m) => within(m.firstRow, 300 + 120), goal: 'first game row within 420px of the top (under "Find your team")' },
];

export async function printFolds() {
  for (const run of foldRuns) {
    const m = await measureFold(run.storage, run.height);
    if (!m) continue;
    console.log(
      `fold: ${run.label} at 390×${run.height}: fold ${m.fold}px; first game row at ${m.firstRow ?? '—'}px, first score at ${m.firstScore ?? '—'}px; ` +
        `${m.rowsAbove} of ${m.rows} game rows end above the fold; pinned team’s row at ${m.mine ?? '—'}px; ` +
        `target "${run.goal}": ${run.target(m) ? 'met' : 'MISSED'}`,
    );
  }
}

/** The first visit (no stored league, no pin) at one width and height. */
async function measureLayout(width, height) {
  const ctx = await newContext({ width, height });
  const page = await open(ctx, SCORE_VIEW);
  let out = null;
  if (page) {
    await page.waitForFunction(() => document.querySelector('[role="group"][aria-label="Your league"] button:not([disabled])') != null, null, { timeout: 5000 })
      .catch(() => undefined);
    out = await page.evaluate(() => {
      const bar = document.querySelector('nav.sx-chrome-bottom');
      const fold = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().top : window.innerHeight;
      const group = document.querySelector('[role="group"][aria-label="Your league"]');
      // Rendered tabs only: the other region's lists are display:none.
      const chips = group
        ? [...group.querySelectorAll('button[data-league-option]')].filter((b) => b.getClientRects().length > 0).map((b) => b.getBoundingClientRect())
        : [];
      const groupRect = group?.getBoundingClientRect() ?? null;
      const region = document.querySelector('[role="group"][aria-label="Region"]');
      const regionRect = region && region.getClientRects().length > 0 ? region.getBoundingClientRect() : null;
      const span = (el) => {
        if (!el || el.getClientRects().length === 0) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width) };
      };
      const block = document.querySelector('section[data-scope="none"][aria-labelledby="find-your-team"]');
      const field = span(block?.querySelector('input[type="search"]'));
      return {
        fold: Math.round(fold),
        chips: chips.length,
        chipRows: new Set(chips.map((r) => Math.round(r.top))).size,
        switcherBottom: groupRect ? Math.round(groupRect.bottom) : null,
        region: span(regionRect ? region : null),
        block: span(block),
        field,
        fieldAbove: field != null && field.bottom <= fold,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    await page.close();
  }
  await ctx.close();
  return out;
}

const spanWords = (s) => (s ? `${s.top}–${s.bottom} w${s.width}` : '—');

export async function printLayouts() {
  for (const width of [320, 360, 390]) {
    for (const height of [664, 844]) {
      const m = await measureLayout(width, height);
      if (!m) continue;
      console.log(
        `layout: ${SCORE_VIEW} (first visit) at ${width}×${height}: fold ${m.fold}px; region switch ${spanWords(m.region)}; ` +
          `${m.chips} league tabs in ${m.chipRows} row(s), bottom ${m.switcherBottom ?? '—'}px; ` +
          `"Find your team" ${spanWords(m.block)}, its search field ${spanWords(m.field)} ` +
          `(${m.fieldAbove ? 'above' : 'not above'} the fold); sideways overflow ${m.overflow}px`,
      );
    }
  }
}
