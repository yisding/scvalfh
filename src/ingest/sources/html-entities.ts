/**
 * HTML character-reference decoding in ONE pass, so a decoded `&` is never read again as the start
 * of another entity: `&amp;lt;` is the text `&lt;`, never `<`.
 *
 * Each caller passes its own named-entity table, because what a name should become depends on why
 * the text is read: src/ingest/sources/bval-sheet.ts folds the typographic quotes to a straight apostrophe
 * so a name matches the registry's spelling, while scripts/checks/lib/built-html.ts keeps them typographic to
 * check visible copy. Decimal and hex references are always decoded (up to U+10FFFF); a name the
 * table does not hold is left as written.
 *
 * Not used by src/ingest/sources/http.ts htmlUnescape (si.com's data-react-props, MaxPreps' roster table and
 * cifsshome.org's cells), nor by four readers that decode for themselves. What each gives is stored, so a change to one
 * can change the data:
 *   - src/ingest/official/validate.ts cellText: `&nbsp;` and `&amp;` alone; its text feeds a stored hash.
 *   - src/ingest/sources/maxpreps/tournament.ts decode: decimal, hex and named references in three passes, so a `&`
 *     written as a number is read again (`&#38;lt;` gives `<`); `&nbsp;` is a plain space.
 *   - src/ingest/sources/sportsrecruits-club.ts unescape: one pass, over a table where `&nbsp;` is a plain space.
 *   - src/ingest/sources/usafh-nit-qualified.ts decode: the references its page uses, `&#39;` among them as a
 *     typographic apostrophe, where `decodeEntities` gives a straight one.
 *
 * Pure, with no imports.
 */

/** The escapes React and most pages emit, plus `&nbsp;` (U+00A0, a no-break space). */
export const BASIC_NAMED: ReadonlyMap<string, string> = new Map([
  ['amp', '&'],
  ['quot', '"'],
  ['apos', "'"],
  ['lt', '<'],
  ['gt', '>'],
  ['nbsp', '\u00a0'],
]);

/**
 * `s` with every `&name;`, `&#123;` and `&#x7b;` reference decoded in one pass. A name is looked
 * up in `named` as written, or lower-cased first with `foldCase`.
 */
export function decodeEntities(
  s: string,
  named: ReadonlyMap<string, string>,
  { foldCase = false }: { foldCase?: boolean } = {},
): string {
  return s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (m: string, e: string) => {
    if (e[0] !== '#') return named.get(foldCase ? e.toLowerCase() : e) ?? m;
    const hex = e[1] === 'x' || e[1] === 'X';
    const code = Number.parseInt(e.slice(hex ? 2 : 1), hex ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : m;
  });
}
