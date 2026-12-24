/**
 * The two choices a keyboard must be able to make on today's scores, with nothing stored: a league (WCAG 2.4.3, DESIGN
 * §15.3) and a region. Each probe tabs to the button, presses Enter, and reads what the page then shows and where focus
 * is.
 */
import { SCORE_VIEW } from './build.mjs';
import { failRun, newContext, open } from './checker.mjs';

/**
 * Tabs to `button` once it is enabled, presses Enter and waits for `attribute` of `<html>` to be `value`. False when
 * 300 tabs do not reach it.
 */
async function pressByKeyboard(page, button, attribute, value) {
  await page.waitForFunction((sel) => document.querySelector(sel)?.disabled === false, button, { timeout: 5000 }).catch(() => undefined);
  let reached = false;
  for (let i = 0; i < 300 && !reached; i += 1) {
    await page.keyboard.press('Tab');
    reached = await page.evaluate((sel) => document.activeElement === document.querySelector(sel), button);
  }
  if (!reached) return false;
  await page.keyboard.press('Enter');
  await page
    .waitForFunction(({ attribute, value }) => document.documentElement.getAttribute(attribute) === value, { attribute, value }, { timeout: 3000 })
    .catch(() => undefined);
  return true;
}

async function onScoreView(run) {
  const ctx = await newContext({ width: 390, height: 844 });
  const page = await open(ctx, SCORE_VIEW);
  if (page) {
    await run(page);
    await page.close();
  }
  await ctx.close();
}

/**
 * The BVAL tab of the league row: pressed and stamped, the first-visit block hidden, the league's blocks shown, focus
 * kept.
 */
export const probeLeagueRow = () => onScoreView(async (page) => {
  const label = `keyboard: ${SCORE_VIEW} (no stored league) Tab to the BVAL tab, Enter`;
  const button = '[role="group"][aria-label="Your league"] button[data-league-option="bval"]';
  if (!(await pressByKeyboard(page, button, 'data-league', 'bval'))) {
    failRun(label, 'Tab never reached the BVAL tab');
    return;
  }
  const after = await page.evaluate((sel) => {
    const rendered = (el) => el.getClientRects().length > 0;
    const active = document.activeElement;
    const scoped = [...document.querySelectorAll('[data-scope="bval"]')];
    return {
      league: document.documentElement.getAttribute('data-league'),
      pressed: document.querySelector(sel)?.getAttribute('aria-pressed'),
      focusOk: active === document.querySelector(sel) || active?.closest('[data-scope="bval"]') != null,
      what: active ? `${active.tagName.toLowerCase()}#${active.id}` : 'none',
      scoped: scoped.length,
      scopedShown: scoped.some(rendered),
      firstVisitShown: [...document.querySelectorAll('[data-scope="none"]')].some(rendered),
    };
  }, button);
  const wrong = [
    after.league !== 'bval' && `stamped data-league=${after.league}, expected bval`,
    after.pressed !== 'true' && `aria-pressed=${after.pressed}, expected true`,
    !after.focusOk && `focus is on ${after.what}, not on the tab or inside [data-scope="bval"]`,
    after.scoped > 0 && !after.scopedShown && 'no [data-scope="bval"] block is rendered',
    after.firstVisitShown && 'a [data-scope="none"] block is still rendered',
  ].filter(Boolean);
  for (const why of wrong) failRun(label, why);
  if (wrong.length > 0) return;
  console.log(
    `${label}: data-league=bval, focus on ${after.what}, ${after.scoped} [data-scope="bval"] block(s) ` +
      `${after.scoped > 0 ? 'rendered' : 'on this day'}, the first-visit block hidden`,
  );
});

/**
 * The "SoCal" button of the region switch: pressed and stamped, the SoCal blocks shown and the NorCal ones hidden,
 * focus kept.
 */
export const probeRegionSwitch = () => onScoreView(async (page) => {
  const label = `keyboard: ${SCORE_VIEW} (no stored region) Tab to "SoCal", Enter`;
  const button = '[role="group"][aria-label="Region"] button[data-region-option="socal"]';
  if (!(await pressByKeyboard(page, button, 'data-region', 'socal'))) {
    failRun(label, 'Tab never reached the SoCal button');
    return;
  }
  const after = await page.evaluate((sel) => ({
    region: document.documentElement.getAttribute('data-region'),
    pressed: document.querySelector(sel)?.getAttribute('aria-pressed'),
    focusKept: document.activeElement === document.querySelector(sel),
    rendered: [...document.querySelectorAll('[data-region-scope="socal"]')].some((el) => el.getClientRects().length > 0),
    norcalShown: [...document.querySelectorAll('[data-region-scope="norcal"]')].some((el) => el.getClientRects().length > 0),
  }), button);
  const wrong = [
    after.region !== 'socal' && `stamped data-region=${after.region}, expected socal`,
    after.pressed !== 'true' && `aria-pressed=${after.pressed}, expected true`,
    !after.rendered && 'no [data-region-scope="socal"] element is rendered',
    after.norcalShown && 'a [data-region-scope="norcal"] element is still rendered',
  ].filter(Boolean);
  for (const why of wrong) failRun(label, why);
  if (!after.focusKept) failRun(label, 'focus left the SoCal button');
  if (wrong.length === 0) console.log(`${label}: data-region=socal, the SoCal blocks rendered, the NorCal ones hidden, focus kept`);
});
