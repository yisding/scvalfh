/**
 * How MaxPreps is asked: the address of every endpoint and page read here, and the client that reads them. The API at
 * production.api.maxpreps.com needs no key and its robots.txt allows every path; the client still keeps far below what
 * was seen to work: at most 3 requests at once, 500 ms between starts, 15 s a request, and a retry for 429 and 5xx
 * only.
 *
 * What the answers hold is ./payload.ts (the league and schedule feeds), ./bootstrap.ts (the league page),
 * ./roster-payload.ts and ./player-stats-payload.ts. A failure is a MaxPrepsError (./error.ts). Held by
 * tests/ingest/sources/maxpreps/requests.test.ts.
 */

import { z } from 'zod';

import { BOOTSTRAP_URL, MAXPREPS_API, maxprepsJvTeamUrl, maxprepsLevelTeamUrl, SPORT_SEASON_ID } from '../../../catalog/sports/current-season';
import type { Team } from '../../../model/team';
import { backoffDelayMs, POLITE_USER_AGENT, RateGate, retryAfterMs, sleepReal, type RawResponse } from '../http';
import { parseBootstrap, type Bootstrap } from './bootstrap';
import { MaxPrepsError } from './error';
import {
  assertFeedHasTeam,
  envelope,
  LeagueMetaSchema,
  ScheduleResponseSchema,
  TeamContextSchema,
  type LeagueMeta,
  type ScheduleRow,
  type TeamContext,
} from './payload';

/** GET /leagues/{leagueId}/v1. Free functions, so a URL needs no client (src/ingest/pipeline/resources.ts, scripts/refresh/fetch-jv.ts). */
export function maxprepsLeagueMetaUrl(leagueId: string): string {
  return `${MAXPREPS_API}/leagues/${leagueId}/v1`;
}

export function maxprepsStandingsUrl(leagueId: string, sportSeasonId = SPORT_SEASON_ID): string {
  // Lowercase `sportseasonid` is the spelling the bundle uses and the one that is verified.
  return `${MAXPREPS_API}/leagues/${leagueId}/standings/v1?sportseasonid=${sportSeasonId}`;
}

export function maxprepsScheduleUrl(teamId: string, sportSeasonId = SPORT_SEASON_ID): string {
  return `${MAXPREPS_API}/gatewayweb/react/schedule-calculated/v1?teamId=${teamId}&sportSeasonId=${sportSeasonId}`;
}

export function maxprepsTeamContextUrl(teamId: string, sportSeasonId = SPORT_SEASON_ID): string {
  return `${MAXPREPS_API}/gatewayweb/react/team-context/v1?teamId=${teamId}&sportSeasonId=${sportSeasonId}`;
}

/**
 * Re-exported, not re-declared: two literals of the same string is how the `+` contact URL came to
 * be a placeholder in both places at once. `src/ingest/sources/http.ts` owns it and explains the format;
 * this client still keeps its own attempt loop (see that file's header for why).
 */
export { POLITE_USER_AGENT as DEFAULT_USER_AGENT };

export interface ClientOptions {
  /** Injected in tests; defaults to global fetch. */
  fetchImpl?: typeof fetch;
  userAgent?: string;
  /** Per-request timeout. DATA-SOURCES §5.1: 15 s. */
  timeoutMs?: number;
  /** Total attempts for a retryable failure. DATA-SOURCES §5.1: 3. */
  attempts?: number;
  /** DATA-SOURCES §5.0: <= 3. */
  concurrency?: number;
  /** DATA-SOURCES §5.0: ~500 ms between request starts. */
  spacingMs?: number;
  /** Test seam so retry backoff does not really sleep. */
  sleep?: (ms: number) => Promise<void>;
  onLog?: (line: string) => void;
}

export interface RequestMeta {
  url: string;
  httpStatus: number;
  attempts: number;
}

export interface Fetched<T> {
  data: T;
  meta: RequestMeta;
}

export class MaxPrepsClient {
  private readonly fetchImpl: typeof fetch;
  private readonly userAgent: string;
  private readonly timeoutMs: number;
  private readonly attempts: number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly gate: RateGate;
  private readonly onLog: (line: string) => void;

  constructor(opts: ClientOptions = {}) {
    this.fetchImpl = opts.fetchImpl ?? globalThis.fetch;
    this.userAgent = opts.userAgent ?? POLITE_USER_AGENT;
    this.timeoutMs = opts.timeoutMs ?? 15_000;
    this.attempts = Math.max(1, opts.attempts ?? 3);
    this.sleep = opts.sleep ?? sleepReal;
    this.onLog = opts.onLog ?? (() => {});
    this.gate = new RateGate(
      Math.min(3, Math.max(1, opts.concurrency ?? 3)),
      Math.max(0, opts.spacingMs ?? 500),
      this.sleep,
    );
  }

  /**
   * The raw body and HTTP status of one MaxPreps resource, through the same gate (<= 3 concurrent,
   * >= 500 ms between request starts), retries/backoff and User-Agent as every other read
   * (docs/ARCHITECTURE.md, "The pipeline's steps"; DATA-SOURCES §5.5: LiveTransport's MaxPreps rows). Nothing is parsed or validated here: the
   * pipeline step that owns the resource does that. A non-2xx answer still throws `MaxPrepsError`
   * (with `httpStatus`) after the retry policy, so a 4xx/5xx is never returned silently.
   */
  async raw(url: string): Promise<RawResponse> {
    const accept = url.startsWith(MAXPREPS_API) ? 'application/json' : 'text/html';
    const res = await this.gate.run(() => this.attempt(url, accept));
    return { url: res.meta.url, httpStatus: res.meta.httpStatus, body: res.data };
  }

  /** Raw text with retry/backoff. Used for the HTML bootstrap read. */
  async text(url: string, accept = 'text/html'): Promise<Fetched<string>> {
    return this.gate.run(() => this.attempt(url, accept));
  }

  /** Raw JSON (unvalidated) with retry/backoff. */
  async json<T>(url: string, schema: z.ZodType<T>): Promise<Fetched<T>> {
    const res = await this.gate.run(() => this.attempt(url, 'application/json'));
    let raw: unknown;
    try {
      raw = JSON.parse(res.data) as unknown;
    } catch (err) {
      throw new MaxPrepsError(`invalid JSON: ${(err as Error).message}`, {
        url,
        httpStatus: res.meta.httpStatus,
      });
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      // Schema drift must fail loudly rather than silently writing garbage (DATA-SOURCES §5.2).
      const issues = parsed.error.issues
        .slice(0, 5)
        .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
        .join('; ');
      throw new MaxPrepsError(`schema drift: ${issues}`, {
        url,
        httpStatus: res.meta.httpStatus,
      });
    }
    return { data: parsed.data, meta: res.meta };
  }

  /**
   * The body is read INSIDE the timer's scope: DATA-SOURCES §5.1's 15s per-request timeout has to cover
   * the whole exchange, and clearing the abort timer as soon as the headers arrived left a
   * connection that then stalled mid-body with no timeout at all.
   */
  private async attempt(url: string, accept: string): Promise<Fetched<string>> {
    let lastError: MaxPrepsError | null = null;
    for (let attempt = 1; attempt <= this.attempts; attempt += 1) {
      const last = attempt === this.attempts;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        try {
          const res = await this.fetchImpl(url, {
            headers: { 'user-agent': this.userAgent, accept },
            signal: controller.signal,
            redirect: 'follow',
          });
          if (res.ok) {
            return {
              data: await res.text(),
              meta: { url, httpStatus: res.status, attempts: attempt },
            };
          }
          // Retry 429 and 5xx only; never retry another 4xx — a 404 means the URL is wrong
          // and retrying it just adds load (DATA-SOURCES §5.1).
          const retryable = res.status === 429 || res.status >= 500;
          // Best effort, inside the timer like a 2xx body: a body that cannot be read (or stalls
          // until the abort) leaves `body` empty rather than turning a 4xx into a retry.
          let body = '';
          try {
            body = (await res.text()).slice(0, 4096);
          } catch {
            body = '';
          }
          lastError = new MaxPrepsError(`HTTP ${res.status}`, {
            url,
            httpStatus: res.status,
            retryable,
            body,
          });
          if (!retryable) throw lastError;
          // Guarded like the network-error branch: the last attempt throws immediately rather
          // than sleeping ~4s on its way out.
          if (!last) await this.backoff(attempt, retryAfterMs(res));
        } finally {
          clearTimeout(timer);
        }
      } catch (err) {
        if (err instanceof MaxPrepsError) {
          if (!err.retryable) throw err;
          lastError = err;
          continue;
        }
        // Network error / abort: retryable.
        lastError = new MaxPrepsError((err as Error).message || 'network error', {
          url,
          retryable: true,
        });
        if (!last) await this.backoff(attempt, null);
      }
    }
    throw lastError ?? new MaxPrepsError('request failed', { url });
  }

  /** 1 s → 2 s → 4 s with ±20 % jitter, or Retry-After when the server sent one. */
  private async backoff(attempt: number, retryAfter: number | null): Promise<void> {
    const ms = backoffDelayMs(attempt, retryAfter);
    this.onLog(`retry in ${ms}ms (attempt ${attempt})`);
    await this.sleep(ms);
  }

  // -------------------------------------------------------------- endpoints

  leagueMetaUrl(leagueId: string): string {
    return maxprepsLeagueMetaUrl(leagueId);
  }

  standingsUrl(leagueId: string, sportSeasonId = SPORT_SEASON_ID): string {
    return maxprepsStandingsUrl(leagueId, sportSeasonId);
  }

  scheduleUrl(teamId: string, sportSeasonId = SPORT_SEASON_ID): string {
    return maxprepsScheduleUrl(teamId, sportSeasonId);
  }

  async getBootstrap(): Promise<Fetched<Bootstrap>> {
    const res = await this.text(BOOTSTRAP_URL);
    return { data: parseBootstrap(res.data), meta: res.meta };
  }

  async getLeagueMeta(leagueId: string): Promise<Fetched<LeagueMeta>> {
    const url = this.leagueMetaUrl(leagueId);
    const res = await this.json(url, envelope(LeagueMetaSchema));
    return { data: res.data.data, meta: res.meta };
  }

  /** `sportSeasonId` defaults to the current season; scripts/season/fetch-prior-season.ts passes last season's. */
  async getSchedule(teamId: string, sportSeasonId = SPORT_SEASON_ID): Promise<Fetched<ScheduleRow[]>> {
    const url = this.scheduleUrl(teamId, sportSeasonId);
    const res = await this.json(url, ScheduleResponseSchema);
    assertFeedHasTeam(res.data.data, teamId, 'feed', (message) =>
      new MaxPrepsError(message, { url, httpStatus: res.meta.httpStatus }),
    );
    return { data: res.data.data, meta: res.meta };
  }

  teamContextUrl(teamId: string, sportSeasonId = SPORT_SEASON_ID): string {
    return maxprepsTeamContextUrl(teamId, sportSeasonId);
  }

  /** ~738 KB. Season bootstrap only — never in the daily sweep (DATA-SOURCES §5.0). */
  async getTeamContext(
    teamId: string,
    sportSeasonId = SPORT_SEASON_ID,
  ): Promise<Fetched<TeamContext>> {
    const url = this.teamContextUrl(teamId, sportSeasonId);
    const res = await this.json(url, TeamContextSchema);
    return { data: res.data.data, meta: res.meta };
  }
}

export function rosterUrl(team: Team): string | null {
  const base = team.external.maxprepsTeamUrl;
  if (!base) return null;
  return `${base.replace(/\/+$/, '')}/roster/`;
}

/** The school's JV roster page, `<team URL>jv/roster/`: read with JV_SPORT_SEASON_ID (data/field-hockey/jv-rosters.json). */
export function jvRosterUrl(team: Pick<Team, 'external'>): string | null {
  const base = team.external.maxprepsTeamUrl;
  if (!base) return null;
  return `${maxprepsJvTeamUrl(base.replace(/\/+$/, ''))}roster/`;
}

/**
 * The school's freshman roster page, `<freshman team URL>roster/` (src/catalog/sports/current-season.ts maxprepsLevelTeamUrl): read with
 * FRESHMAN_SPORT_SEASON_ID (data/<sport>/freshman-rosters.json).
 */
export function freshmanRosterUrl(team: Pick<Team, 'external'>): string | null {
  const base = team.external.maxprepsTeamUrl;
  if (!base) return null;
  return `${maxprepsLevelTeamUrl(base.replace(/\/+$/, ''), 'freshman')}roster/`;
}

export function playerStatsUrl(teamId: string, sportSeasonId = SPORT_SEASON_ID): string {
  return `${MAXPREPS_API}/gatewayweb/react/team-season-player-stats/rollup/v1?teamId=${teamId}&sportSeasonId=${sportSeasonId}`;
}

/** The human-facing page for the same numbers: `<team url>/stats/`. */
export function teamStatsPageUrl(maxprepsTeamUrl: string | null): string | null {
  return maxprepsTeamUrl ? `${maxprepsTeamUrl.replace(/\/+$/, '')}/stats/` : null;
}

export function gameStatsUrl(teamId: string, sportSeasonId = SPORT_SEASON_ID): string {
  return `${MAXPREPS_API}/gatewayweb/react/team-season-game-stats/rollup/v1?teamId=${teamId}&sportSeasonId=${sportSeasonId}`;
}

export function boxScoreUrl(teamId: string, contestId: string): string {
  return `${MAXPREPS_API}/gatewayweb/react/team-contest-player-stats/v1?teamId=${teamId}&contestId=${contestId}`;
}
