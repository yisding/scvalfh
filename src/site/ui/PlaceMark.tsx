import { ordinal } from '../../core/words';

import MissingValue from './MissingValue';

/**
 * A team's place in a table cell: `1`, or `T7` when it is shared (DESIGN §7.3, §5.3). A shared
 * place's `T` mark is aria-hidden and paired with a visually hidden "tied for 7th", so a screen
 * reader never says "T seven"; a team with no reported results gets an em dash and "not ranked"
 * (`ranked={false}`), never a place it has not earned. src/site/words/place-words.ts spells the
 * notation as strings, for the sentences and the stat tile that cannot take markup.
 *
 * A shared mark never breaks into a "T" over a "7" (`whitespace-nowrap`, after `className`). With no
 * class at all the mark is rendered bare, with no wrapper span.
 */
export interface PlaceMarkProps {
  place: number;
  shared: boolean;
  /** false: the team has no reported results, so the dash and "not ranked". Default true. */
  ranked?: boolean;
  className?: string;
}

export function PlaceMark({ place, shared, ranked = true, className }: PlaceMarkProps) {
  const classes = [className, ranked && shared ? 'whitespace-nowrap' : null].filter(Boolean).join(' ');
  const mark = !ranked ? (
    <MissingValue words="not ranked" />
  ) : shared ? (
    <>
      <span aria-hidden="true">T{place}</span>
      <span className="sr-only"> tied for {ordinal(place)}</span>
    </>
  ) : (
    place
  );
  return classes ? <span className={classes}>{mark}</span> : <>{mark}</>;
}

export default PlaceMark;
