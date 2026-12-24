import type { FestivalKey } from '../../../../domain/tournaments/event-keys';
import { shortRefreshWindows } from '../../../../domain/tournaments/event-crons';
import { festivalSlots } from '../../../../domain/tournaments/event-slots';
import { festivalInfo, getFestival } from '../../../../store/tournaments/live-event-files';

/**
 * A tournament's short-refresh windows as EventLiveWindow takes them ('start-end,start-end', ms), or null when no
 * game in the file is in progress: then no page has a live word to show, and none carries the clock.
 */
export function liveWindowsOf(key: FestivalKey): string | null {
  const file = getFestival(key);
  if (!file.games.some((g) => g.status === 'live')) return null;
  return shortRefreshWindows(festivalSlots(file, festivalInfo(key).scheduleGameMinutes))
    .map((w) => `${w.start}-${w.end}`)
    .join(',');
}
