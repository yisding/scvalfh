import { festivalResultsStamp } from '../../../../domain/tournaments/results-stamp';
import { festivalInfo, getFestival } from '../../../../store/tournaments/live-event-files';
import { liveEditions } from '../../../../store/tournaments/tournaments';

/** The stamp of the scores each live event's pages show, by the event's base: what app/tournaments/stamps.json answers. */
export const liveStamps = (): Record<string, string> =>
  Object.fromEntries(liveEditions().map(({ festivalKey }) => [festivalInfo(festivalKey).base, festivalResultsStamp(getFestival(festivalKey))]));
