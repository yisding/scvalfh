/**
 * What a Follow control says when this browser cannot keep the list. Rendered only by client components (the Follow
 * controls of a live event and of the club season), so the words are written once.
 */

/** In place of the control: storage threw. */
export function FollowUnavailable({ className }: { className?: string }) {
  return (
    <span className={['inline-flex min-h-11 items-center text-meta text-ink-2', className].filter(Boolean).join(' ')}>
      This browser is not saving followed teams.
    </span>
  );
}

/** Beside the control, which keeps its state: the browser refused a write (storage that reads but will not save). */
export function FollowNotSaved() {
  return (
    <span role="status" className="text-meta text-ink-2">
      This browser did not save that. Try again, or check that it allows this site to store data.
    </span>
  );
}
