import { FEST_LIVE_OFF, FEST_LIVE_ONLY } from './live-window';

/**
 * The words a tournament page has for a game in progress, each shown only while the event's short refreshes are
 * running (src/site/features/tournaments/event/live-window.ts): at any other time, and without JavaScript, the game reads as one
 * still to play. Bare spans, with no class: a utility class's `display` would outrank the rule that hides them.
 */

/** Content for a game in progress alone: "Live", its score so far. Renders nothing visible outside the windows. */
export function LiveOnly({ children }: { children: React.ReactNode }) {
  return <span {...FEST_LIVE_ONLY}>{children}</span>;
}

/** A team's next game's label: "Now" while it is in progress and the refreshes are running, "Next" otherwise. */
export function NowOrNext({ live }: { live: boolean }) {
  if (!live) return <>Next</>;
  return (
    <>
      <span {...FEST_LIVE_ONLY}>Now</span>
      <span {...FEST_LIVE_OFF}>Next</span>
    </>
  );
}
