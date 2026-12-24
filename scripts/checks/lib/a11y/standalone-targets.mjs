/**
 * The half of WCAG 2.5.8 axe does not report: a STANDALONE action link that is less than 24px tall. axe exempts a small
 * target whenever a 24px circle on it clears its neighbours, which a lone link in its own paragraph always does. The
 * standard exempts a target "in a sentence or ... constrained by the line-height of non-target text", which a link that
 * is the only thing in its block is not. app/globals.css states the rule; `.sx-action` is how a link meets it.
 *
 * "Standalone" is read off the rendered page: the nearest block ancestor is cloned, the interactive elements and the
 * visually hidden text removed, and nothing readable is left. Decorative text stays, so names joined by `aria-hidden`
 * middots (the band under a standings table) are not standalone. A target in a `<table>` or a `<dl>` is left alone: the
 * row is what is aimed at, and rows are far enough apart that the 24px circles never meet.
 */
export const STANDALONE_TARGET_PROBE = `window.findUndersizedStandaloneTargets = () => {
  const out = [];
  for (const el of document.querySelectorAll('a[href], button, summary')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0 || rect.height >= 24) continue;
    if (el.closest('.sr-only')) continue;
    if (el.closest('table, dl')) continue;
    let block = el.parentElement;
    while (block && getComputedStyle(block).display.startsWith('inline')) block = block.parentElement;
    if (!block) continue;
    const clone = block.cloneNode(true);
    for (const drop of clone.querySelectorAll('a, button, summary, .sr-only')) drop.remove();
    if ((clone.textContent || '').trim().length > 0) continue;
    out.push({
      tag: el.tagName.toLowerCase(),
      text: (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 40),
      size: Math.round(rect.width) + 'x' + Math.round(rect.height),
      block: block.tagName.toLowerCase(),
    });
  }
  return out;
};`;
