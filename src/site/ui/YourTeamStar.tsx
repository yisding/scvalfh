/**
 * The star beside the pinned team's name in a list: `.sx-pin-note` (app/globals.css) draws the shape and clips the
 * words, which stay in the DOM for a screen reader. It is hidden on every row until the pinned-team script marks one
 * (PinNote.tsx says how, and holds the words a row's link says instead).
 *
 * `silent` where the row's link already leads its accessible name with "Your team.", so the words are not read twice.
 */
export default function YourTeamStar({ silent = false }: { silent?: boolean }) {
  return silent ? (
    <span className="sx-pin-note" aria-hidden="true" hidden>
      {' Your team '}
    </span>
  ) : (
    <span className="sx-pin-note" hidden>
      {' Your team '}
    </span>
  );
}
