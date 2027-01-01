/**
 * The VAL build's pipeline (SCVAL_SPORT=val-soccer), offline from the recorded corpus
 * (tests/fixtures/corpus/val-soccer-2026-11-21/): the first build whose primary source is not MaxPreps but the league's
 * own TeamSideline site (src/ingest/pipeline/primary.ts). One day's exact schedule is held here, on the corpus; what the
 * committed files must hold whatever the league posts is tests/refresh/live-data.test.ts's.
 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { Snapshot } from '../../../src/model/snapshot';
import { REPO } from '../../support/helpers';
import { importSeason } from '../../support/season';

const CORPUS = 'val-soccer-2026-11-21' as const;

let support: typeof import('../../pipeline/support/run-corpus');
let snapshot: Snapshot;
let run: Awaited<ReturnType<typeof support.snapshotOf>>['run'];

/** The site's modules, imported after this, read `published` as their snapshot. */
function loadedFrom(published: Snapshot): void {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-val-')), 'snapshot.json');
  writeFileSync(file, JSON.stringify(published));
  vi.stubEnv('SCVAL_SNAPSHOT', file);
  vi.resetModules();
}

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'val-soccer');
  vi.resetModules();
  support = await import('../../pipeline/support/run-corpus');
  ({ snapshot, run } = await support.snapshotOf({ corpus: CORPUS }));
}, 120_000);

describe('the VAL pipeline, offline from the corpus', () => {
  it('reads the league’s page as its primary source, and asks MaxPreps and si.com for nothing', () => {
    expect(run.result?.meta.requests).toMatchObject({ maxpreps: 0, sblive: 0, official: 1 });
    // The page as read on 2026-11-21: the single round robin's 55 league games, no playoff seat filled yet.
    expect(snapshot.games).toHaveLength(55);
    expect(snapshot.games.every((g) => g.countsFor === 'val' && /^teamsideline:731407-[a-z-]+-at-[a-z-]+$/.test(g.contestId))).toBe(true);
    expect(new Set(snapshot.games.map((g) => [g.home.slug, g.away.slug].sort().join('~'))).size).toBe(55);
    expect([snapshot.games[0].dateKey, snapshot.games.at(-1)?.dateKey]).toEqual(['2026-12-14', '2027-01-28']);
    expect(snapshot.games.find((g) => g.contestId === 'teamsideline:731407-sunnyvale-ms-at-lawson')).toMatchObject({
      dateLocal: '2026-12-14T16:00:00',
      venue: { name: 'Lawson Field', address: { street: '10401 Vista Drive', city: 'Cupertino', region: 'CA', postalCode: '95014' } },
      status: 'scheduled',
    });
    expect(snapshot.playoffs).toBeNull();
    expect(snapshot.season.sections.map((s) => [s.id, s.maxprepsSectionId])).toEqual([['none', null]]);
    expect(snapshot.sources.map((s) => [s.id, s.kind, s.status, s.rowCount])).toEqual([['teamsideline', 'league-schedule', 'ok', 60]]);
  });

  it('reads a game whose day has passed with no score as not reported, and one the league calls off as postponed', async () => {
    const { teamsidelineGames } = await import('../../../src/ingest/sources/teamsideline/games');
    const { parseTeamsidelinePage } = await import('../../../src/ingest/sources/teamsideline/page');
    const page = parseTeamsidelinePage(readFileSync(path.join(REPO, 'tests/fixtures/corpus', CORPUS, 'teamsideline/schedule/main.html'), 'utf8'));
    // The page as captured, with one of the four games of Dec 15 called off in the league's own comment.
    page.games.find((g) => g.home.name === 'Columbia Bulldogs')!.comments.push('Postponed: field closed');
    const statusesAt = (fetchedAt: string) =>
      teamsidelineGames({ page, scheduleId: '731407', fallYear: 2026, fetchedAt })
        .games.filter((g) => g.dateKey <= '2026-12-16')
        .map((g) => `${g.dateKey.slice(5)} ${g.home.slug} ${g.status}`);
    // 11 PM Pacific on the 15th: that day is not over.
    expect(statusesAt('2026-12-16T07:00:00.000Z')).toEqual([
      '12-14 lawson score-pending', '12-15 columbia postponed', '12-15 graham scheduled', '12-15 kennedy scheduled', '12-15 miller scheduled', '12-16 graham scheduled',
    ]);
    expect(statusesAt('2026-12-16T20:00:00.000Z')).toEqual([
      '12-14 lawson score-pending', '12-15 columbia postponed', '12-15 graham score-pending', '12-15 kennedy score-pending', '12-15 miller score-pending', '12-16 graham scheduled',
    ]);
  });

  it('lists a game with one side’s score as not scored yet, and warns of it', async () => {
    const html = readFileSync(path.join(REPO, 'tests/fixtures/corpus', CORPUS, 'teamsideline/schedule/main.html'), 'utf8');
    const half = html.replace(/(ScheduleGrid_ctl00_ctl\d+_HomeScoreLabel"[^>]*>)(<\/span>)/, '$12$2');
    expect(half).not.toBe(html);
    const variant = support.writeTempVariant({ 'teamsideline/schedule/main': { rel: 'teamsideline/schedule/main.html', body: half } });
    const r = await support.snapshotOf({ corpus: CORPUS, variants: [variant] });
    expect(r.snapshot.games).toEqual(snapshot.games);
    expect(r.run.result?.logLines.filter((l) => l.includes('one side'))).toEqual([
      "WARN teamsideline: teamsideline:731407-sunnyvale-ms-at-lawson has one side's score and not the other's; it is listed with none",
    ]);
  }, 120_000);

  it('gives Crittenden’s field its whole name, which the page cuts', () => {
    const fields = new Set(snapshot.games.map((g) => g.venue.name));
    expect(fields).toContain('Crittenden Field');
    expect([...fields].filter((name) => name?.includes('..'))).toEqual([]);
  });

  it('keeps the second level’s games when its page lists none', async () => {
    const { fetchJvFromTeamsideline, TEAMSIDELINE_JV_FILE } = await import('../../../src/ingest/levels/jv-from-teamsideline');
    const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-val-jv-'));
    const out = path.join(dir, 'jv.json');
    const html = readFileSync(path.join(REPO, 'tests/fixtures/jv', CORPUS, TEAMSIDELINE_JV_FILE), 'utf8');
    const fetched = async (body: string) => {
      writeFileSync(path.join(dir, TEAMSIDELINE_JV_FILE), body);
      const code = await fetchJvFromTeamsideline({ fixtures: dir, capture: null, out, dryRun: false }, '2026-11-21T20:00:00.000Z');
      const file = JSON.parse(readFileSync(out, 'utf8')) as { games: unknown[]; league: { status: string; error: string | null } };
      return [code, file.games.length, file.league.status, file.league.error];
    };
    expect(await fetched(html)).toEqual([0, 55, 'ok', null]);
    const empty = html.replace(/(id="[^"]*_ScheduleGrid_ctl00"[\s\S]*?<tbody>)[\s\S]*?(<\/table>)/, '$1</tbody>$2');
    expect(await fetched(empty)).toEqual([1, 55, 'carried-forward', 'the page lists no game but the previous file has 55']);
  });

  it('tells a reader the same of a game past its day with no score on every page that counts it', async () => {
    const later = await support.snapshotOf({ corpus: CORPUS, fetchedAt: '2026-12-16T20:00:00.000Z' });
    expect(later.snapshot.counts).toMatchObject({ games: 55, finals: 0, pending: 5 });
    loadedFrom(later.snapshot);
    const { buildGameView } = await import('../../../src/site/features/game/game-view');
    const { gameDescription } = await import('../../../src/site/features/game/game-sentences');
    const { buildStandingsPageView } = await import('../../../src/site/features/standings/standings-page-view');
    const { countGames, unfilteredCountLine } = await import('../../../src/site/shared/game-list/filter-data');
    const { getGames } = await import('../../../src/store/season/games');
    expect(unfilteredCountLine(countGames(getGames()))).toBe('55 games · 0 final scores · 50 to come · 5 not reported');
    const model = buildGameView('2026-12-15-hyde-at-graham')!;
    expect(model.display).toMatchObject({ statusLabel: 'SCORE NOT REPORTED', note: 'We will update when the league posts it.' });
    // The league's page says only that there is no score: whether the game was played is not known.
    expect(gameDescription(model)).toMatch(/\. No score reported yet\.$/);
    expect(buildStandingsPageView('val').views[0].footnotes[0]).toBe('5 past league games have no score yet, so they aren’t counted anywhere above.');
    // On a team's page the meeting is unreported, not one still to play.
    const { buildTeamPageView } = await import('../../../src/site/features/teams/team-view');
    const meetings = buildTeamPageView('graham')!.unbeaten;
    expect(meetings.find((o) => o.slug === 'hyde')).toMatchObject({ played: 0, remaining: 0, unreported: 1, nextDate: null });
    expect(meetings.find((o) => o.slug === 'cupertino-ms')).toMatchObject({ played: 0, remaining: 1, unreported: 0, nextDate: '2026-12-16' });
  }, 120_000);

  it('draws the semifinals from the quarterfinals they follow, not by reseeding', async () => {
    loadedFrom(snapshot);
    const data = await importSeason();
    const projection = data.getLeagueTournament('val');
    const sf = projection.games.filter((g) => g.round === 'semifinal');
    expect(sf.map((g) => [g.id, g.home.kind === 'seed' ? g.home.seed : null, g.away.kind === 'winner-of' ? g.away.gameId : null])).toEqual([
      ['sf-1', 1, 'qf-1'],
      ['sf-2', 2, 'qf-2'],
    ]);
    expect(projection.playIn).toBeNull();
    expect(projection.games.find((g) => g.id === 'final')?.site).toBeNull();
  });

  it('publishes nothing when the page cannot be read: the league freezes and the run aborts', async () => {
    const variant = support.writeTempVariant({ 'teamsideline/schedule/main': 503 });
    await expect(support.snapshotOf({ corpus: CORPUS, variants: [variant] })).rejects.toThrow(/systemic outage/);
  }, 120_000);

  it('reads no page that is another program’s or another level’s', async () => {
    const html = readFileSync(path.join(REPO, 'tests/fixtures/teamsideline/val-girls-soccer-6th7th-2026-11-21.html'), 'utf8');
    const variant = support.writeTempVariant({ 'teamsideline/schedule/main': { rel: 'teamsideline/schedule/main.html', body: html } });
    await expect(support.snapshotOf({ corpus: CORPUS, variants: [variant] })).rejects.toThrow(/systemic outage/);
  }, 120_000);
});
