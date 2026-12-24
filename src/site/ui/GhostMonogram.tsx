import { LETTER_SIZE, type TeamMonogramProps } from './TeamMonogram';

/**
 * The square for a school this site does not track (DESIGN §8; §33): the same sizes as TeamMonogram
 * and the same corner (a quarter of its side), a `--sx-surface-3` square with one or two upright 600 letters
 * (`.sx-monogram:not(img)`, app/globals.css), because nothing may pretend to be a school's logo
 * that the registry never recorded.
 *
 * Server-only by intent: no consumer of it is a client component, and TeamMonogram (which IS in
 * the pinned-team card's client bundle) does not import it back, so it costs the client nothing.
 *
 * Decorative and aria-hidden: the school's name always sits beside it. `title` (optional) is the
 * hover note callers attach to say why the tile is plain (GameRow and ScoreBoard pass
 * NON_MEMBER_NOTE); it is a tooltip only, so the tile stays aria-hidden.
 */
export interface GhostMonogramProps {
  /** The source name, as the snapshot spells it. */
  name: string;
  size?: NonNullable<TeamMonogramProps['size']>;
  className?: string;
  /** Hover note for a sighted pointer user, e.g. NON_MEMBER_NOTE. */
  title?: string;
}

/** Words that never start a school's name in the sense a reader means it. */
const FILLER = /^(high|school|hs|the|of)$/i;

/**
 * Two letters, MIXED case, from the first significant word: "Tamalpais" → "Ta", "Westmont" →
 * "We", "Sierra Canyon" → "Si", "Scripps Ranch" → "Sc".
 *
 * Not two capitals. A two-capital ghost beside a result chip read as a second chip — a row
 * "W [W] Westmont" or "L [T] Tamalpais" — and initials from two words ("SC") look like one of
 * the registry's own abbreviations, which are ours and never derived by munging. A capital and a
 * lowercase letter reads as the start of the name printed next to it, which is all it is.
 */
function ghostInitials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .split(/[\s-]+/)
    .filter((w) => w && !FILLER.test(w));
  const first = words[0] ?? name.trim();
  if (!first) return '';
  // By code point, not UTF-16 unit: a name starting with an astral letter would otherwise split
  // its surrogate pair into two broken glyphs.
  const [a = '', b = ''] = Array.from(first);
  return `${a.toUpperCase()}${b.toLowerCase()}`;
}

export function GhostMonogram({ name, size = 24, className, title }: GhostMonogramProps) {
  return (
    <span
      className={['sx-monogram', className].filter(Boolean).join(' ')}
      style={{
        width: size,
        height: size,
        fontSize: LETTER_SIZE[size],
      }}
      title={title}
      aria-hidden="true"
    >
      {/* The spaces keep the letters off the words beside the tile in the page's plain text (a search
          snippet): "We Westmoor", not "WeWestmoor". A line's edge drops them, so none is drawn. */}
      {` ${ghostInitials(name)} `}
    </span>
  );
}

export default GhostMonogram;
