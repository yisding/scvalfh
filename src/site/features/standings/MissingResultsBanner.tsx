/**
 * The one line above a division's table (SPEC §10.3): `1 official league result missing — listed
 * below the table.`, a link to the rows in the division's notes (`#missing-<division>`). A league
 * with no schedule document (EAL) reads `1 league result missing — …`: nothing there is official.
 *
 * Rendered only when the division has at least one row of kind `'missing'`; a postponed fixture
 * is never counted as missing. The view's text starts with a flag character; it is dropped here:
 * the words say it (DESIGN §33: no decorative marks).
 */
export interface MissingResultsBannerProps {
  /** `missingBannerText(n, { official })` from division/missing-results.ts, or null for nothing. */
  text: string | null;
  /** `missing-<division>` */
  targetId: string;
  className?: string;
}

export function MissingResultsBanner({ text, targetId, className }: MissingResultsBannerProps) {
  if (!text) return null;
  const words = text.replace(/^⚑\s*/, '');
  return (
    <p className={['sx-note', className].filter(Boolean).join(' ')}>
      {/* The link is the line's only content, so it is a standalone target: 24px tall at least (WCAG 2.2 SC 2.5.8),
          as `scripts/checks/a11y-axe.mjs`'s probe asks (the VAL's /standings/val on 2026-12-18). */}
      <a href={`#${targetId}`} className="sx-link inline-block min-h-6">
        {words}
      </a>
    </p>
  );
}

export default MissingResultsBanner;
