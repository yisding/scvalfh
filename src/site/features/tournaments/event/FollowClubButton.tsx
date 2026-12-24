'use client';

import { useState } from 'react';

import { plural } from '../../../../core/words';
import { FOLLOW_MAX } from '../../../prefs/follow-list';
import { FollowNotSaved, FollowUnavailable } from '../../../prefs/FollowNotes';
import type { FollowEventId } from './event-follow-script';
import { useEventFollows } from './use-event-follows';

/**
 * Follow every team of one of the event's clubs at once (DESIGN §35), in FollowButton's conventions: the state in words
 * ("Following all 7 teams") and the action as a separate text button. A club whose teams would take the list past
 * FOLLOW_MAX says so instead of following some of them.
 */
export interface FollowClubButtonProps {
  slugs: readonly string[];
  /** 'Windy City'. */
  name: string;
  /** Which event's list: each event keeps its own (event-follow-script.ts). */
  event: FollowEventId;
  className?: string;
}

export function FollowClubButton({ slugs, name, event, className }: FollowClubButtonProps) {
  const { follows, ready, available, set } = useEventFollows(event);
  const [failed, setFailed] = useState(false);
  const save = (on: boolean) => setFailed(!set(slugs, on));
  if (ready && !available) {
    return <FollowUnavailable className={className} />;
  }
  const all = ready && slugs.every((s) => follows.includes(s));
  const missing = slugs.filter((s) => !follows.includes(s)).length;
  const tooMany = ready && !all && follows.length + missing > FOLLOW_MAX;
  const teams = slugs.length === 1 ? 'its team' : `all ${plural(slugs.length, 'team')}`;
  return (
    <span className={['sx-js-only inline-flex flex-wrap items-center gap-x-3', className].filter(Boolean).join(' ')}>
      {' '}
      {all ? (
        <span className="sx-pinstate">
          <span className="sx-pin-note" aria-hidden="true" />
          Following {teams}{' '}
          <button type="button" onClick={() => save(false)} className="sx-link min-h-11">
            Unfollow all
            <span className="sr-only"> &mdash; {name}</span>
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => save(true)}
          disabled={tooMany}
          className={ready ? 'sx-btn min-h-11' : 'sx-btn invisible min-h-11'}
        >
          Follow {teams}
          <span className="sr-only"> &mdash; {name}, saved in this browser only</span>
        </button>
      )}{' '}
      {failed ? <FollowNotSaved /> : null}{' '}
      {tooMany ? (
        <span className="text-meta text-ink-2">That would pass {FOLLOW_MAX} teams, the most this browser keeps.</span>
      ) : null}
      {/* Spaces at both ends, for the page's plain text (a search snippet): the button's sr-only words would
          otherwise run into whatever the host prints next. The box is inline-flex, which draws neither. */}{' '}
    </span>
  );
}

export default FollowClubButton;
