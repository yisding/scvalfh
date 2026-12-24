import type { ChipKind } from './describe-game';

/**
 * A square with the LETTER inside (DESIGN §7.5, §6.5; §33 for the face).
 *
 * The letter is channel 1: it survives grayscale, CVD, forced-colors and a screenshot pasted into
 * a group text. W is a solid green square with a white letter; L is a red outline with a red
 * letter; T (and cancelled / postponed) a grey outline; `pending` (a game played with no score
 * published) an empty light outline. The same in both themes. Letters are the figure face, 12px in
 * the 16px chip and never smaller. No `title` attribute: a touch device never sees one.
 */
export interface ResultChipProps {
  kind: ChipKind;
  /** 16 = a standings Last 5 strip (12px letter), 20 = a log row, 24 = the team page's form, 28 = a hero mark. */
  size?: 16 | 20 | 24 | 28;
  className?: string;
}

/**
 * The kind's colours, as a class (`.sx-chip-win` …, app/globals.css). Cancelled and postponed
 * share the tie's hueless outline.
 */
const KIND_CLASS: Record<Exclude<ChipKind, 'none'>, string> = {
  W: 'sx-chip-win',
  L: 'sx-chip-loss',
  T: 'sx-chip-tie',
  pending: 'sx-chip-pending',
  cancelled: 'sx-chip-tie',
  postponed: 'sx-chip-tie',
};

/**
 * The side and letter size per chip size (`.sx-chip-20` …, app/globals.css): 16 → 12px,
 * 20 → 13px, 24 → 14px, 28 → 16px.
 */
const SIZE_CLASS: Record<16 | 20 | 24 | 28, string> = {
  16: 'sx-chip-16',
  20: 'sx-chip-20',
  24: 'sx-chip-24',
  28: 'sx-chip-28',
};

const GLYPH: Record<Exclude<ChipKind, 'none'>, string> = {
  W: 'W',
  L: 'L',
  T: 'T',
  pending: '',
  cancelled: '⊘',
  postponed: '↻',
};

export const CHIP_LABEL: Record<Exclude<ChipKind, 'none'>, string> = {
  W: 'Win',
  L: 'Loss',
  T: 'Tie',
  pending: 'Score not reported',
  cancelled: 'Cancelled',
  postponed: 'Postponed',
};

export function ResultChip({ kind, size = 20, className }: ResultChipProps) {
  if (kind === 'none') {
    return <span className={`sx-chip-slot ${SIZE_CLASS[size]}`} />;
  }
  return (
    <span
      className={['sx-chip', SIZE_CLASS[size], KIND_CLASS[kind], className].filter(Boolean).join(' ')}
      /* The three colours are CUSTOM PROPERTIES set by the kind class and consumed by `.sx-chip`
         in globals.css, never a `background` / `border-color` / `color` in a `style` attribute:
         that would outrank every stylesheet rule, including the `forced-colors` block — the chip
         would then ignore a high-contrast palette entirely while still suppressing the browser's
         own substitution. The size is a class as well: a `style` on every chip was ~140 bytes,
         sent once in the markup and again in the RSC payload. */
      role="img"
      aria-label={CHIP_LABEL[kind]}
    >
      {/* The `⊘` / `↻` glyph is decorative: role="img" + aria-label carry the meaning, and
          the written status label sits beside the chip in the row. The spaces around it are for
          the page's plain text (a search snippet, a copied selection), so a strip of chips reads
          "W L W", not "WLW", and the letter never runs into the words beside the chip; the chip
          is a grid, which drops a space between its items, so nothing is drawn for them. */}{' '}
      <span aria-hidden="true">{GLYPH[kind]}</span>{' '}
    </span>
  );
}

export default ResultChip;
