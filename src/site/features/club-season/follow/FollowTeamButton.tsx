'use client';

import Link from 'next/link';
import { useState } from 'react';

import { FOLLOW_MAX } from '../../../prefs/follow-list';
import { FollowNotSaved, FollowUnavailable } from '../../../prefs/FollowNotes';
import { isFollowing } from './follow-script';
import { CLUB_YOUR_TEAMS_PATH } from '../../../shared/clubs/club-season-paths';
import { useClubFollows } from './use-club-follows';

/**
 * Follow one club team in one season (DESIGN §41.8), in PinControl's conventions (DESIGN §7.12) as the festival's
 * FollowButton is: the control says the STATE and offers the ACTION as two different things, so it never reads as a
 * pressed or a disabled button, and it has no `aria-pressed`:
 *  - not followed: one bordered button, "Follow" (its name goes on: "— <team>, saved in this browser only");
 *  - followed: the star, the word "Following", then a text button "Unfollow" (the same button element: it changes its
 *    words and its look and keeps keyboard focus).
 * Every target is at least 44px tall. Invisible until the stored list has been read, so it never shows the wrong
 * state; without JS the whole control is `sx-js-only`. With storage unavailable it is one sentence saying so. With the
 * list full the button is disabled and a sentence links the "Your teams" page, which lists every followed team and is
 * the one page that drops the entries of teams the site no longer has (PruneFollows). A team followed under a slug it
 * has since left counts as followed, and following it again writes its current entry.
 * Plain props only (tests/architecture/client-boundary.test.ts).
 */
export interface FollowTeamButtonProps {
  /**
   * The team's follow entries (`<season>/<slug>`), the current one first, then those of its `formerSlugs` in that
   * season.
   */
  aliases: readonly string[];
  /** 'Live Wire 16', the team: the button's accessible name ends with it. */
  name: string;
}

/**
 * What the control shows for a state of the stored list: no hook, so
 * tests/site/features/club-season/club-follow.test.ts renders every state.
 */
export interface FollowTeamViewProps extends FollowTeamButtonProps {
  follows: readonly string[];
  ready: boolean;
  available: boolean;
  full: boolean;
  /** Whether the browser refused the last write. */
  failed: boolean;
  onToggle: (on: boolean) => void;
}

export function FollowTeamView({ aliases, name, follows, ready, available, full, failed, onToggle }: FollowTeamViewProps) {
  if (ready && !available) {
    return <FollowUnavailable />;
  }
  const on = ready && isFollowing(follows, aliases);
  return (
    <span className="sx-js-only inline-flex flex-wrap items-center gap-x-3">
      {' '}
      {on ? (
        <span className="sx-pinstate">
          <span className="sx-pin-note" aria-hidden="true" />
          Following
        </span>
      ) : null}
      {/* One button for both states, so a keyboard user's focus stays on it when it changes sides. */}
      <button
        type="button"
        onClick={() => onToggle(!on)}
        disabled={!on && ready && full}
        className={on ? 'sx-link min-h-11' : ready ? 'sx-btn min-h-11' : 'sx-btn invisible min-h-11'}
      >
        {on ? 'Unfollow' : 'Follow'}
        <span className="sr-only"> &mdash; {name}{on ? '' : ', saved in this browser only'}</span>
      </button>{' '}
      {failed ? <FollowNotSaved /> : null}{' '}
      {ready && full && !on ? (
        <span className="text-meta text-ink-2">
          You follow {FOLLOW_MAX} teams, the most this browser keeps. To follow this one, unfollow another from its
          page;{' '}
          <Link href={CLUB_YOUR_TEAMS_PATH} prefetch={false} className="sx-link">
            Your teams
          </Link>{' '}
          lists them.
        </span>
      ) : null}{' '}
    </span>
  );
}

export function FollowTeamButton({ aliases, name }: FollowTeamButtonProps) {
  const { follows, ready, available, full, set } = useClubFollows();
  const [failed, setFailed] = useState(false);
  return (
    <FollowTeamView
      aliases={aliases}
      name={name}
      follows={follows}
      ready={ready}
      available={available}
      full={full}
      failed={failed}
      onToggle={(on) => setFailed(!set(aliases, on))}
    />
  );
}

export default FollowTeamButton;
