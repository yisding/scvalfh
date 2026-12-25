/**
 * /rankings as its reader works it (DESIGN §78), by keyboard: an age group, a state, a club and the search. After each
 * step the address, the list, the select, the map's headline and the focus must say the same. The page's rules are held
 * by tests on its modules; only a browser runs its two scripts together.
 */
import { failRun, newContext, open } from './checker.mjs';

const ROUTE = '/rankings';
const SIZES = [
  ['desktop', 1280, 800],
  ['phone', 390, 844],
  // The list is below the screen when the page opens.
  ['phone on its side', 844, 390],
];

/** The page at a size once the map's script has drawn, or null, and a failure. */
async function drawn(ctx, label, address = ROUTE) {
  const page = await open(ctx, address);
  if (!page) return null;
  const ready = await page.waitForSelector('[data-rk="land"][data-map][data-go]', { state: 'attached', timeout: 15000 }).then(() => true, () => false);
  if (ready) return page;
  failRun(label, 'the map was never drawn');
  await page.close();
  return null;
}

/** What each part of the page says now. */
const read = (page) => page.evaluate(() => {
  const part = (name) => document.querySelector(`[data-rk="${name}"]`);
  const shown = [...document.querySelectorAll('li[data-c]')].filter((e) => !e.hidden);
  return {
    address: location.search,
    view: document.querySelector('[data-rk="tabs"] [aria-pressed="true"]')?.dataset.v,
    state: part('state').value,
    rows: shown.length,
    /** The number the select has beside the chosen state. */
    count: Number(/\((\d+)\)$/.exec(part('state').selectedOptions[0].textContent)?.[1] ?? 0),
    open: shown.filter((e) => e.querySelector('details').open).map((e) => e.id.slice(2)),
    name: shown.find((e) => e.querySelector('details').open)?.querySelector('.sx-rk-nm').textContent,
    headline: part('big').textContent,
    none: !part('none').hidden,
    said: part('live').textContent,
    focus: document.activeElement?.closest('[data-rk], summary')?.getAttribute('data-rk') ?? document.activeElement?.tagName,
  };
});

/**
 * How far a town moves, in pixels, when the script takes the drawing over: its place now, and in the frame the
 * stylesheet gave the drawing before it.
 */
const jump = (page) => page.evaluate(() => {
  const land = document.querySelector('[data-rk="land"]');
  const svg = document.querySelector('[data-rk="map"]');
  const geo = document.querySelector('[data-rk="geo"]');
  const at = () => ['WA', 'FL', 'ME'].flatMap((s) => {
    const { left, right, top, bottom } = geo.querySelector(`[data-s="${s}"]`).getBoundingClientRect();
    return [(left + right) / 2, (top + bottom) / 2];
  });
  delete land.dataset.go;
  const now = at();
  delete land.dataset.map;
  svg.setAttribute('viewBox', '8 -24 954 624');
  return Math.max(...at().map((v, i) => Math.abs(v - now[i])));
});

/**
 * How far the clubs' dots leave the land, in pixels, while the map goes to a state and is called back on the way: their
 * towns on the land as it is drawn, against the dots, frame by frame.
 */
const strays = (page) => page.evaluate(async () => {
  const geo = document.querySelector('[data-rk="geo"]');
  const select = document.querySelector('[data-rk="state"]');
  const land = () => new DOMMatrix(getComputedStyle(geo).transform);
  const dots = [...document.querySelectorAll('[data-rk="dots"] > circle')].map((e) => {
    const at = () => { const [x, y = '0'] = getComputedStyle(e).translate.split(' '); return [parseFloat(x), parseFloat(y)]; };
    const [m, [x, y]] = [land(), at()];
    return { at, town: [(x - m.e) / m.a, (y - m.f) / m.a] };
  });
  let worst = 0;
  let frames = 0;
  const until = async (ms) => {
    for (const start = performance.now(); performance.now() - start < ms; ) {
      await new Promise(requestAnimationFrame);
      const m = land();
      frames += 1;
      for (const { at, town } of dots) { const [x, y] = at(); worst = Math.max(worst, Math.hypot(x - town[0] * m.a - m.e, y - town[1] * m.a - m.f)); }
    }
  };
  const choose = (value) => { select.value = value; select.dispatchEvent(new Event('change', { bubbles: true })); };
  // After a scroll, whose own small movements are not over yet.
  scrollBy({ top: 300, behavior: 'instant' });
  await until(60);
  choose('PA');
  await until(300);
  choose('');
  await until(900);
  scrollTo({ top: 0, behavior: 'instant' });
  await until(300);
  return { worst, frames };
});

async function opens([name, width, height]) {
  const label = `rankings: ${name}, ${width}x${height}`;
  const ctx = await newContext({ width, height });
  const page = await drawn(ctx, label);
  if (page) {
    const { headline } = await read(page);
    if (!/ (is in|from|states?|provinces?)\b/.test(headline)) failRun(label, `the map's headline is "${headline}"`);
    const { worst, frames } = await strays(page);
    if (worst > 2) failRun(label, `a club's dot leaves the land by ${worst.toFixed(1)} px on the way to a state and back`);
    const px = await jump(page);
    if (px > 1) failRun(label, `the map moves by ${px.toFixed(1)} px when its script comes`);
    if (worst <= 2 && px <= 1) console.log(`${label}: "${headline}", the map stays where it was drawn, and the dots on the land through ${frames} frames`);
  }
  await ctx.close();
}

async function works() {
  const label = 'rankings: by keyboard';
  const ctx = await newContext({ width: 1280, height: 800 });
  const page = await drawn(ctx, label);
  if (page) {
    let wrong = 0;
    /** Reads the page after a step; `want` has a line for each thing that is not as it should be. */
    const after = async (step, want) => {
      await page.waitForTimeout(100);
      const now = await read(page);
      const why = want(now).filter(Boolean);
      wrong += why.length;
      if (why.length > 0) failRun(`${label}, ${step}`, `${why.join('; ')} (${JSON.stringify(now)})`);
      return now;
    };
    const first = await read(page);

    await page.focus('[data-rk="tabs"] [data-v="u19"]');
    await page.keyboard.press('Enter');
    await after('Enter on U-19', (p) => [
      p.address !== '?age=u19' && 'the address does not say U-19',
      p.view !== 'u19' && 'the U-19 button is not pressed',
      p.focus !== 'tabs' && 'the focus left the buttons',
    ]);

    await page.selectOption('[data-rk="state"]', 'PA');
    await after('Pennsylvania', (p) => [
      p.address !== '?age=u19&state=pa' && 'the address does not say Pennsylvania',
      p.headline !== 'Pennsylvania' && 'nor does the headline',
      p.rows !== p.count && `the select counts ${p.count} clubs`,
    ]);

    const row = '[data-rk="rows"] > li:not([hidden]) > details > summary';
    await page.focus(row);
    await page.keyboard.press('Enter');
    await after('Enter on the first club', (p) => [
      p.open.length !== 1 && `${p.open.length} rows are open`,
      p.address !== `?age=u19&state=pa&club=${p.open[0]}` && 'the address does not name it',
      p.headline !== p.name && 'nor does the headline',
      p.focus !== 'SUMMARY' && 'the focus left its row',
    ]);

    await page.keyboard.press('Escape');
    await after('Escape', (p) => [p.open.length > 0 && 'the row is still open', p.address !== '?age=u19&state=pa' && 'the address is not the state’s']);
    await page.keyboard.press('Escape');
    await after('Escape again', (p) => [p.state !== '' && 'the state is still chosen', p.address !== '?age=u19' && 'the address is not U-19’s']);

    // Every state of the select lists a club in every age group: one may have only a club ranked last season.
    const empty = await page.evaluate(async () => {
      const select = document.querySelector('[data-rk="state"]');
      const out = [];
      for (const b of document.querySelectorAll('[data-rk="tabs"] button')) {
        b.click();
        for (const { value } of select.options) {
          select.value = value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
          if (!document.querySelector('[data-rk="none"]').hidden) out.push(`${value} ${b.dataset.v}`);
          // A browser may refuse a page's hundredth new address in a short time.
          await new Promise((done) => setTimeout(done, 5));
        }
      }
      document.querySelector('[data-rk="tabs"] button').click();
      select.value = '';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return out;
    });
    await after('every state in every view', (p) => [empty.length > 0 && `no club for ${empty.join(', ')}`, p.rows !== first.rows && `${p.rows} rows, ${first.rows} at first`]);

    await page.focus('[data-rk="find"]');
    await page.keyboard.type('zzzz');
    await after('a search that finds nothing', (p) => [p.rows > 0 && 'rows are listed', !p.none && 'the page does not say so', p.said !== '0 found' && 'nor is it announced']);
    await page.keyboard.press('Escape');
    await after('Escape from it', (p) => [p.rows !== first.rows && 'the list is not whole again', p.none && 'it still says that nothing was found', p.address !== '' && 'the address is not the plain page’s']);
    await page.focus('[data-rk="find"]');
    await page.keyboard.type('hawks');
    const found = await after('a search for hawks', (p) => [(p.rows === 0 || p.rows === first.rows) && 'the list is not narrowed']);
    await page.focus('a[href="#how-to-read"]');
    await page.keyboard.press('Enter');
    await after('"How to read it" while searching', (p) => [p.rows !== found.rows && `the search is gone: ${p.rows} rows, ${found.rows} before`]);
    if (wrong === 0) console.log(`${label}: an age group, a state, a club, Escape and the search each change the address, the list and the map alike`);
  }
  await ctx.close();
}

export async function probeRankings() {
  for (const size of SIZES) await opens(size);
  await works();
}
