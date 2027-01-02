/**
 * /rankings as its reader works it (DESIGN §78), by keyboard: an age group, a state, a club and the search. After each
 * step the address, the list, the select, the map's headline and the focus must say the same. Then Back and Forward
 * (DESIGN §78.13): which presses make a history entry, and that each gives the page back as it was left. The page's rules
 * are held by tests on its modules; only a browser runs its two scripts together, with the router's hold on the history.
 *
 * /college-rankings (DESIGN §83) has the same scripts with words of its own, so its probe goes once through what differs: a
 * division, a state, a team, and a search that finds a team of another division.
 */
import { failRun, newContext, open } from './checker.mjs';

const ROUTE = '/rankings';
const COLLEGE_ROUTE = '/college-rankings';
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
    /** The name on the first row. */
    first: shown[0]?.querySelector('.sx-rk-nm').textContent,
    /** The number the select has beside the chosen state. */
    count: Number(/\((\d+)\)$/.exec(part('state').selectedOptions[0].textContent)?.[1] ?? 0),
    open: shown.filter((e) => e.querySelector('details').open).map((e) => e.id.slice(2)),
    name: shown.find((e) => e.querySelector('details').open)?.querySelector('.sx-rk-nm').textContent,
    headline: part('big').textContent,
    none: !part('none').hidden,
    /** What stands in an empty list's place. */
    empty: part('none').hidden ? part('nowhere')?.textContent : part('none').textContent,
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
  // And after a long one, whose last drawings are made without any (§78.14): the land and the dots must both move again.
  for (let n = 0; n < 6; n++) {
    scrollBy({ top: 300, behavior: 'instant' });
    await until(60);
  }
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
    await page.click('[data-rk="tabs"] [data-v="overall"]');
    await after('Overall', (p) => [p.address !== '' && 'the address is not the plain page’s', p.rows !== first.rows && `${p.rows} rows, ${first.rows} at first`]);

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
    await page.keyboard.press('Escape');

    // Every state of the select lists a club in every age group: one may have only a club ranked last season. The last step:
    // a browser refuses a page's new addresses for some seconds after so many, and the list goes on without.
    const empty = await page.evaluate(async () => {
      const select = document.querySelector('[data-rk="state"]');
      const out = [];
      for (const b of document.querySelectorAll('[data-rk="tabs"] button')) {
        b.click();
        for (const { value } of select.options) {
          select.value = value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
          if (!document.querySelector('[data-rk="none"]').hidden) out.push(`${value} ${b.dataset.v}`);
          await new Promise((done) => setTimeout(done, 5));
        }
      }
      document.querySelector('[data-rk="tabs"] button').click();
      select.value = '';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return out;
    });
    await after('every state in every view', (p) => [empty.length > 0 && `no club for ${empty.join(', ')}`, p.rows !== first.rows && `${p.rows} rows, ${first.rows} at first`]);
    if (wrong === 0) console.log(`${label}: an age group, a state, a club, Escape and the search each change the address, the list and the map alike`);
  }
  await ctx.close();
}

/** Presses that make a history entry and presses that do not, then the way back and forward again. */
async function returns([name, width, height]) {
  const label = `rankings: Back, ${name}, ${width}x${height}`;
  const ctx = await newContext({ width, height });
  const page = await drawn(ctx, label);
  if (page) {
    let wrong = 0;
    const fail = (step, why) => {
      wrong += 1;
      failRun(`${label}, ${step}`, why);
    };
    /** What an entry must give back, and which entry this is. */
    const now = async () => {
      const { address, view, state, rows, open: clubs, headline } = await read(page);
      const [entry, y, search] = await page.evaluate(() => [navigation.currentEntry.index, Math.round(scrollY), document.querySelector('[data-rk="find"]').value]);
      return { entry, y, shows: JSON.stringify({ address, view, state, rows, clubs, headline, search }) };
    };
    /** Each entry as it was when a press left it, by its index. */
    const left = new Map();
    const settle = () => page.waitForTimeout(250);
    const press = async (step, entries, act) => {
      const before = await now();
      left.set(before.entry, before);
      await act();
      await settle();
      const after = await now();
      if (after.entry - before.entry !== entries) fail(step, `${after.entry - before.entry} history entries, not ${entries}`);
      return after;
    };
    /** Goes to an entry a press has left. The map follows the scroll a few frames later, or more on a busy machine. */
    const goes = async (step, entry, act) => {
      await act();
      const was = left.get(entry);
      let is;
      for (let tries = 0; tries < 12; tries++) {
        await settle();
        is = await now();
        if (is.entry === entry && is.shows === was.shows && Math.abs(is.y - was.y) <= 2) return;
      }
      fail(step, `the page is not as it was left: entry ${is.entry}, ${is.shows} at ${is.y} px, not entry ${entry}, ${was.shows} at ${was.y}`);
    };
    const back = () => page.evaluate(() => history.back());
    const forward = () => page.evaluate(() => history.forward());
    const choose = (code) => page.evaluate((value) => {
      const select = document.querySelector('[data-rk="state"]');
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }, code);
    const row = (n) => page.evaluate((i) => [...document.querySelectorAll('li[data-c]')].filter((e) => !e.hidden)[i].querySelector('summary').click(), n);

    /** The phone's search is behind a button. */
    const find = async () => {
      if (await page.locator('[data-rk="findbtn"]').isVisible()) await press('Find a club', 0, () => page.click('[data-rk="findbtn"]'));
    };
    const search = () => page.locator('[data-rk="find"]').pressSequentially('hawks');
    /** From somewhere else, to the select, and these keys. */
    const keys = async (...names) => {
      await page.focus('[data-rk="find"]');
      await page.focus('[data-rk="state"]');
      for (const name of names) await page.keyboard.press(name);
    };

    await page.evaluate(() => scrollTo(0, 1500));
    await page.waitForTimeout(1000);
    const start = await now();
    await press('"How to read it"', 1, () => page.evaluate(() => document.querySelector('a[href="#how-to-read"]').click()));
    await find();
    await press('a search typed there', 0, search);
    await goes('Back from that search', start.entry, back);
    const pennsylvania = await press('Pennsylvania', 1, () => choose('PA'));
    left.set(pennsylvania.entry, pennsylvania);
    await goes('out of Pennsylvania by its own button', start.entry, () => page.click('[data-rk="back"]'));
    await find();
    await press('a search, with Pennsylvania ahead', 0, search);
    await goes('Forward to Pennsylvania', pennsylvania.entry, forward);
    await page.click('[data-rk="back"]');
    await settle();
    const whole = await now();
    if (whole.entry !== start.entry || JSON.parse(whole.shows).search || JSON.parse(whole.shows).rows !== JSON.parse(start.shows).rows) {
      fail('out of Pennsylvania, with a search behind', `not the whole list: entry ${whole.entry}, ${whole.shows}`);
    }
    await press('New Jersey', 1, () => choose('NJ'));
    await press('U-16', 1, () => page.click('[data-rk="tabs"] [data-v="u16"]'));
    await press('a row opened', 0, () => row(2));
    await press('another row opened', 0, () => row(4));
    await press('the nearest club, by its link', 1, () => page.evaluate(() => document.querySelector('details[open] [data-near]').click()));
    await find();
    await press('three states gone through with the keys', 1, () => keys('ArrowDown', 'ArrowDown', 'ArrowDown'));
    await press('the next one, after the select was left', 1, () => keys('ArrowDown'));
    const twice = await press('one on, and back to it, by the keys', 1, () => keys('ArrowDown', 'ArrowUp'));
    await goes('Back to the same state', twice.entry - 1, back);
    await press('the next one from there', 1, () => page.keyboard.press('ArrowDown'));
    await press('Virginia', 1, () => choose('VA'));
    await find();
    await press('a search, out of Virginia', 1, search);
    await press('the first club found', 1, () => page.keyboard.press('Enter'));
    const last = await now();
    left.set(last.entry, last);
    for (let i = last.entry - 1; i >= start.entry; i--) await goes(`Back to entry ${i - start.entry + 1}`, i, back);
    for (let i = start.entry + 1; i <= last.entry; i++) await goes(`Forward to entry ${i - start.entry + 1}`, i, forward);
    if (wrong === 0) console.log(`${label}: ${last.entry - start.entry} entries, each as it was left, on the way back and forward`);
  }
  await ctx.close();
}

/** /college-rankings: its switch, its addresses, and a team found from another division's list. */
export async function probeCollegeRankings() {
  const label = 'college rankings: by keyboard';
  const ctx = await newContext({ width: 1280, height: 800 });
  const page = await drawn(ctx, label, COLLEGE_ROUTE);
  if (page) {
    let wrong = 0;
    const after = async (step, want) => {
      await page.waitForTimeout(100);
      const now = await read(page);
      const why = want(now).filter(Boolean);
      wrong += why.length;
      if (why.length > 0) failRun(`${label}, ${step}`, `${why.join('; ')} (${JSON.stringify(now)})`);
      return now;
    };
    const first = await read(page);
    const champion = await page.evaluate(() => document.querySelector('li[data-c] .sx-rk-nm').textContent);

    await page.focus('[data-rk="tabs"] [data-v="d3"]');
    await page.keyboard.press('Enter');
    const d3 = await after('Enter on D-III', (p) => [
      p.address !== '?division=d3' && 'the address does not say D-III',
      p.view !== 'd3' && 'the D-III button is not pressed',
      (p.rows === 0 || p.rows >= first.rows) && `${p.rows} rows, ${first.rows} overall`,
    ]);
    await page.selectOption('[data-rk="state"]', 'PA');
    await after('Pennsylvania', (p) => [
      p.address !== '?division=d3&state=pa' && 'the address does not say Pennsylvania',
      p.rows !== p.count && `the select counts ${p.count} teams`,
    ]);
    await page.focus('[data-rk="rows"] > li:not([hidden]) > details > summary');
    await page.keyboard.press('Enter');
    await after('Enter on the first team', (p) => [
      p.open.length !== 1 && `${p.open.length} rows are open`,
      p.address !== `?division=d3&state=pa&team=${p.open[0]}` && 'the address does not name it',
    ]);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await after('Escape twice', (p) => [p.address !== '?division=d3' && 'the address is not D-III’s', p.rows !== d3.rows && `${p.rows} rows, ${d3.rows} before`]);

    await page.focus('[data-rk="find"]');
    await page.keyboard.type(champion);
    await after('a search for the first team overall', (p) => [p.rows === 0 && 'it is not found from D-III’s list']);
    await page.keyboard.press('Enter');
    await after('Enter on it', (p) => [p.name !== champion && 'its row is not open', p.view !== 'overall' && 'the list is not Overall']);

    // The champion is open, and D-III does not list it.
    await page.focus('[data-rk="tabs"] [data-v="d3"]');
    await page.keyboard.press('Enter');
    await after('D-III while a team of another division is open', (p) => [p.open.length !== 0 && 'it is still open', p.address !== '?division=d3' && 'the address is not D-III’s alone']);
    await page.selectOption('[data-rk="state"]', 'CA');
    await after('a state without a D-III team', (p) => [p.rows !== 0 && `${p.rows} rows`, !/^California has no team in D-III, but \d+ overall\.$/.test(p.empty) && `it says “${p.empty}”`]);
    await page.focus('[data-rk="find"]');
    await page.keyboard.type('Penn');
    await after('the whole name of a team of another division', (p) => [p.first !== 'Penn' && `${p.first} is first`]);
    await page.keyboard.press('Enter');
    await after('Enter on a whole name that others begin with', (p) => [p.name !== 'Penn' && `it opens ${p.name}`]);
    await page.focus('[data-rk="find"]');
    await page.keyboard.type('no such college');
    await after('a search that finds nothing', (p) => [p.rows !== 0 && `${p.rows} rows`, !p.empty.startsWith('No team here matches “no such college”.') && `it says “${p.empty}”`]);
    if (wrong === 0) console.log(`${label}: a division, a state, a team and a search each change the address, the list and the map alike`);
  }
  await ctx.close();
}

export async function probeRankings() {
  for (const size of SIZES) await opens(size);
  await works();
  for (const size of SIZES.slice(0, 2)) await returns(size);
}
