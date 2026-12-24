/**
 * The browser and what is done to a page in it: open it with a theme, a size and a stored preference, run axe-core and
 * the standalone-target probe on it, and count what fails. Every line is printed through a log, so runs side by side
 * can each hold their own (pool.mjs).
 *
 * axe-core and playwright are not dependencies of this repository: the site is checked with them, not built or shipped
 * with them. `loadTools` finds them through NODE_PATH, and exits 2 ("not run") with what to install when they are
 * missing.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { BASE, snapshot } from './build.mjs';
import { STANDALONE_TARGET_PROBE } from './standalone-targets.mjs';

const require = createRequire(import.meta.url);

export function loadTools() {
  try {
    return {
      axeSource: readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'),
      chromium: require('playwright').chromium,
    };
  } catch {
    console.error(
      'scripts/checks/a11y-axe.mjs needs axe-core and playwright. Install them outside this pnpm tree\n' +
        'and point NODE_PATH at them:\n' +
        '  (mkdir -p /tmp/axe && cd /tmp/axe && npm init -y >/dev/null &&\n' +
        '    npm install --no-save axe-core playwright && npx playwright install --with-deps chromium)\n' +
        '  NODE_PATH=/tmp/axe/node_modules node scripts/checks/a11y-axe.mjs',
    );
    process.exit(2);
  }
}

/** Where a check prints: straight to the console, or into a job's buffer (pool.mjs). */
export const direct = { out: (line) => console.log(line), err: (line) => console.error(line) };

/**
 * What the run found so far: page loads checked; serious or critical violations, undersized targets and failed probes.
 */
export const totals = { checked: 0, serious: 0 };

export function failRun(label, why, log = direct) {
  log.err(`FAIL ${label}: ${why}`);
  totals.serious += 1;
}

let tools = null;
let browser = null;

export async function startBrowser(loaded) {
  tools = loaded;
  browser = await tools.chromium.launch({ args: ['--no-sandbox'] });
}

export const closeBrowser = () => browser.close();

/** A context with the theme and the given localStorage entries set before any page script runs. */
export async function newContext({ theme = 'light', width = 390, height = 900, storage = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme });
  // The browser's clock is the snapshot's own instant, so every run sees the build's day as today. Past it, the head
  // script (src/site/features/schedule/day-behind.ts) would send `/` to a later day's page, and the check would depend
  // on when it ran.
  if (snapshot?.fetchedAt && context.clock) await context.clock.setFixedTime(new Date(snapshot.fetchedAt));
  await context.addInitScript((entries) => {
    try {
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
    } catch {
      /* a blocked store is a supported state — the page still renders */
    }
  }, { 'scvalfh.theme': theme, ...storage });
  return context;
}

/** A page of the server in a context, or null, and a failure, when it does not answer 200. */
export async function open(context, route, log = direct) {
  const page = await context.newPage();
  const response = await page.goto(BASE + route, { waitUntil: 'networkidle' });
  if (!response || response.status() !== 200) {
    log.err(`FAIL ${route}: HTTP ${response ? response.status() : '??'}`);
    totals.serious += 1;
    await page.close();
    return null;
  }
  return page;
}

/**
 * Lays out every date group before the page is measured. A `.sx-dategroup` below the fold is `content-visibility: auto`
 * with an estimated height (app/globals.css), which the browser has not laid out; axe measures its rows anyway, and
 * rows of a group taller than its estimate overlap the next group's, which `target-size` reports as a link "partially
 * obscured". A reader never sees that: a group is laid out at its real height when it nears the viewport.
 */
const LAY_OUT_DATE_GROUPS = '.sx-dategroup{content-visibility:visible!important}';

/** axe (serious and critical violations fail) and the standalone-target probe on the page as it is now. */
export async function check(page, label, log = direct) {
  await page.addStyleTag({ content: LAY_OUT_DATE_GROUPS });
  await page.addScriptTag({ content: tools.axeSource });
  await page.addScriptTag({ content: STANDALONE_TARGET_PROBE });
  const violations = await page.evaluate(async () => {
    // `target-size` (WCAG 2.2 SC 2.5.8) is off by default in axe-core. Enabled here rather than through `runOnly`,
    // which would narrow the run to one tag set and drop rules that are on.
    const result = await window.axe.run(document, {
      resultTypes: ['violations'],
      rules: { 'target-size': { enabled: true } },
    });
    return result.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.slice(0, 3).map((n) => ({
        target: n.target.join(' '),
        summary: (n.failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 240),
      })),
    }));
  });
  totals.checked += 1;
  const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  totals.serious += bad.length;
  if (violations.length) {
    log.out(`${label}: ${violations.length} violation(s)`);
    for (const v of violations) {
      log.out(`   [${v.impact}] ${v.id} — ${v.help}`);
      for (const n of v.nodes) log.out(`        ${n.target} :: ${n.summary}`);
    }
  }
  const undersized = await page.evaluate(() => findUndersizedStandaloneTargets());
  totals.serious += undersized.length;
  if (undersized.length) {
    log.out(`${label}: ${undersized.length} standalone target(s) under 24px`);
    for (const t of undersized) log.out(`   ${t.size} ${t.tag} ${JSON.stringify(t.text)} in <${t.block}>`);
  }
}

/**
 * Types `query` into a finder and waits for its live region to announce the result (it is debounced 250 ms,
 * src/site/shared/search/TeamFinder.tsx), so axe sees the filtered list and the announcement, whatever else holds the
 * CPU. False, and a failure, when nothing is announced.
 */
export async function typeIntoFinder(page, input, query, label, log) {
  await input.fill(query);
  const announced = await page
    .waitForFunction(() => document.querySelector('search[data-searching] [role="status"]')?.textContent.trim(), null, { timeout: 5000 })
    .then(() => true, () => false);
  if (!announced) failRun(label, `typed "${query}", the finder's live region announced nothing within 5 s`, log);
  return announced;
}
