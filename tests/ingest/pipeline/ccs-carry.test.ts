/**
 * Step 09's CCS carry (src/ingest/pipeline/steps/secondary-step.ts `stepCcs`): a run that does not read CCS —
 * `--leagues mcal` (no CCS league in the run), `--no-ccs`, the season gate, a corpus without the
 * resources, a failed request, or a tournament page `readTournamentPage` does not recognise (the 403
 * body MaxPreps' WAF serves) — keeps the previous snapshot's `bracketPublished`, `divisionsPublished`,
 * `ccsCalendar` and `keyDatesConfirmed`, per part, instead of unpublishing a live bracket. With no
 * previous snapshot it publishes today's empty state; a run that reads a recognised page publishes
 * what it read, per division.
 *
 * The previous snapshot is the corpus run's own output with the four fields set, so it stays
 * schema-valid. The unpublished page is the REAL capture of 2026-10-29 (tests/fixtures/ccs/).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { SnapshotSchema } from '../../../src/domain/snapshot/snapshot-invariants';
import type { CcsCalendarEvent } from '../../../src/model/postseason';
import type { Snapshot } from '../../../src/model/snapshot';
import { REPO } from '../../support/helpers';
import { snapshotOf, writeTempVariant } from '../../pipeline/support/run-corpus';

const STEP = 'src/ingest/pipeline/steps/secondary-step.ts';

/** One event the corpus never contains, so a carried calendar is unmistakable. */
const EVENT: CcsCalendarEvent = {
  date: '2026-11-07',
  summary: 'CCS Quarterfinals at High Seeds',
  kind: 'quarterfinals',
  uid: 'carry-test@prestosports.com',
  detail: null,
};

/** After requireCcs().pollFrom (2026-10-25), so the season gate is open. */
const POLL_OPEN = '2026-11-08T15:00:00.000Z';

const ICS = readFileSync(path.join(REPO, 'tests', 'fixtures', 'ccs', 'field-hockey.ics'), 'utf8');
/** The live MaxPreps tournament page of 2026-10-29: both divisions still carry the not-published marker. */
const UNPUBLISHED = readFileSync(path.join(REPO, 'tests', 'fixtures', 'ccs', 'tournament-2026-10-29-unpublished.html'), 'utf8');
/** MaxPreps' WAF body: 200 to the transport, but not the bracket page. */
const FORBIDDEN = readFileSync(path.join(REPO, 'tests', 'fixtures', 'ccs', 'tournament-403.html'), 'utf8');
const PREVIOUS_DIVISIONS = { 'Division 1': true, 'Division 2': false } as const;

let previous: Snapshot;

beforeAll(async () => {
  const { snapshot } = await snapshotOf();
  previous = {
    ...snapshot,
    playoffs: {
      ...snapshot.playoffs!,
      bracketPublished: true,
      divisionsPublished: { ...PREVIOUS_DIVISIONS },
      ccsCalendar: [EVENT],
      keyDatesConfirmed: true,
    },
  };
  expect(SnapshotSchema.safeParse(previous).success, 'the shaped previous snapshot is schema-valid').toBe(true);
}, 600_000);

const ccsLog = (lines: readonly string[] | undefined) => (lines ?? []).filter((l) => l.startsWith('  ccs'));
/** The log's one CCS line gives the cause and what became of the previous state (the wording is the step's own). */
const expectOneLine = (lines: readonly string[] | undefined, says: RegExp) => expect(ccsLog(lines), STEP).toEqual([expect.stringMatching(says)]);

describe('CCS not read this run: the previous snapshot’s bracket and calendar are carried', () => {
  it('--leagues mcal (no CCS league in the run) keeps a published bracket and the confirmed calendar', async () => {
    const { snapshot, run } = await snapshotOf({ extraArgs: ['--leagues', 'mcal'], previous });
    expect(snapshot.playoffs!.bracketPublished, STEP).toBe(true);
    expect(snapshot.playoffs!.divisionsPublished, STEP).toEqual(PREVIOUS_DIVISIONS);
    expect(snapshot.playoffs!.ccsCalendar, STEP).toEqual([EVENT]);
    expect(snapshot.playoffs!.keyDatesConfirmed, STEP).toBe(true);
    expectOneLine(run.result?.logLines, /skipped \(no CCS league in this run\).* carried /);
    // The ledger rows are unchanged: CCS was not queried.
    expect(snapshot.sources.filter((s) => s.scope?.section === 'ccs').map((s) => [s.label, s.status])).toEqual([
      ['ccs calendar', 'skipped'],
      ['ccs bracket', 'skipped'],
    ]);
  });

  it('--leagues mcal with no previous snapshot: bracket not published, no calendar', async () => {
    const { snapshot, run } = await snapshotOf({ extraArgs: ['--leagues', 'mcal'] });
    expect(snapshot.playoffs!.bracketPublished, STEP).toBe(false);
    expect(snapshot.playoffs!.divisionsPublished, STEP).toBeUndefined();
    expect(snapshot.playoffs!.ccsCalendar, STEP).toBeUndefined();
    expect(snapshot.playoffs!.keyDatesConfirmed, STEP).toBeUndefined();
    expectOneLine(run.result?.logLines, /skipped \(no CCS league in this run\).* nothing to carry/);
  });

  it('--no-ccs keeps them too', async () => {
    const { snapshot, run } = await snapshotOf({ extraArgs: ['--no-ccs'], previous });
    expect(snapshot.playoffs!.bracketPublished, STEP).toBe(true);
    expect(snapshot.playoffs!.ccsCalendar, STEP).toEqual([EVENT]);
    expect(snapshot.playoffs!.keyDatesConfirmed, STEP).toBe(true);
    expectOneLine(run.result?.logLines, /skipped \(--no-ccs\).* carried /);
  });

  it('the season gate keeps them (a full run on the corpus date, before requireCcs().pollFrom)', async () => {
    const { snapshot, run } = await snapshotOf({ previous });
    expect(snapshot.playoffs!.bracketPublished, STEP).toBe(true);
    expect(snapshot.playoffs!.ccsCalendar, STEP).toEqual([EVENT]);
    expectOneLine(run.result?.logLines, /skipped \(season gate: .*\).* carried /);
  });

  it('gate open but neither resource in the corpus: both carried', async () => {
    const { snapshot, run } = await snapshotOf({ previous, fetchedAt: POLL_OPEN });
    expect(snapshot.playoffs!.bracketPublished, STEP).toBe(true);
    expect(snapshot.playoffs!.ccsCalendar, STEP).toEqual([EVENT]);
    expectOneLine(run.result?.logLines, /calendar not in corpus, bracket not in corpus.* carried /);
  });
});

describe('CCS read this run: what was read is published', () => {
  it('a full run with CCS in scope reports the calendar and bracket it read, not the previous ones', async () => {
    const variant = writeTempVariant({
      'ccs/ical': { rel: 'ccs/ical.ics', body: ICS },
      'ccs/bracket': { rel: 'ccs/bracket.html', body: UNPUBLISHED },
    });
    const { snapshot, run } = await snapshotOf({ variants: [variant], previous, fetchedAt: POLL_OPEN });
    // The previous snapshot said Division 1 was published; a recognised page that says neither is flips it back.
    expect(snapshot.playoffs!.bracketPublished, STEP).toBe(false);
    expect(snapshot.playoffs!.divisionsPublished, STEP).toEqual({ 'Division 1': false, 'Division 2': false });
    expect(snapshot.playoffs!.ccsCalendar?.map((e) => e.date), STEP).toEqual([
      '2026-11-02',
      '2026-11-07',
      '2026-11-11',
      '2026-11-14',
      '2026-11-19',
    ]);
    expect(snapshot.playoffs!.keyDatesConfirmed, STEP).toBe(true);
    expect(snapshot.sources.filter((s) => s.scope?.section === 'ccs').map((s) => [s.label, s.status, s.rowCount])).toEqual([
      ['ccs calendar', 'ok', 5],
      ['ccs bracket', 'ok', 0],
    ]);
    const lines = ccsLog(run.result?.logLines);
    expect(lines.some((l) => /calendar: 5 events/.test(l)), STEP).toBe(true);
    expect(lines.some((l) => /bracket: .*Division 1 not published.*Division 2 not published/.test(l)), STEP).toBe(true);
    expect(lines.some((l) => l.includes('carried')), STEP).toBe(false);
  });

  it('a page with Division 1’s marker gone publishes Division 1 only, and counts it on the source row', async () => {
    const MARKER = '<div class="not-published" >This tournament bracket will go live when published.</div>';
    const variant = writeTempVariant({
      'ccs/ical': { rel: 'ccs/ical.ics', body: ICS },
      'ccs/bracket': { rel: 'ccs/bracket.html', body: UNPUBLISHED.replace(MARKER, '') },
    });
    const unpublished = { ...previous, playoffs: { ...previous.playoffs!, bracketPublished: false, divisionsPublished: { 'Division 1': false, 'Division 2': false } } };
    const { snapshot, run } = await snapshotOf({ variants: [variant], previous: unpublished, fetchedAt: POLL_OPEN });
    expect(snapshot.playoffs!.bracketPublished, STEP).toBe(true);
    expect(snapshot.playoffs!.divisionsPublished, STEP).toEqual({ 'Division 1': true, 'Division 2': false });
    expect(snapshot.sources.find((s) => s.label === 'ccs bracket')?.rowCount, STEP).toBe(1);
    expect(ccsLog(run.result?.logLines).some((l) => /bracket: .*Division 1 PUBLISHED.*Division 2 not published/.test(l)), STEP).toBe(true);
  });

  it('a 403 body (200 to the transport, not the bracket page) carries the previous bracket state and says so', async () => {
    const variant = writeTempVariant({
      'ccs/ical': { rel: 'ccs/ical.ics', body: ICS },
      'ccs/bracket': { rel: 'ccs/bracket.html', body: FORBIDDEN },
    });
    const { snapshot, run } = await snapshotOf({ variants: [variant], previous, fetchedAt: POLL_OPEN });
    expect(snapshot.playoffs!.bracketPublished, STEP).toBe(true);
    expect(snapshot.playoffs!.divisionsPublished, STEP).toEqual(PREVIOUS_DIVISIONS);
    expect(snapshot.playoffs!.ccsCalendar?.length, STEP).toBe(5);
    const bracket = snapshot.sources.find((s) => s.label === 'ccs bracket');
    expect(bracket?.status).toBe('error');
    expect(bracket?.error).toMatch(/^page not recognised: /);
    expect(ccsLog(run.result?.logLines).some((l) => /bracket page not recognised.* carried bracket state/.test(l)), STEP).toBe(true);
  });

  it('a failed bracket page carries only the bracket; the calendar read this run wins', async () => {
    const variant = writeTempVariant({ 'ccs/ical': { rel: 'ccs/ical.ics', body: ICS }, 'ccs/bracket': 503 });
    const { snapshot, run } = await snapshotOf({ variants: [variant], previous, fetchedAt: POLL_OPEN });
    expect(snapshot.playoffs!.bracketPublished, STEP).toBe(true);
    expect(snapshot.playoffs!.ccsCalendar?.length, STEP).toBe(5);
    const bracket = snapshot.sources.find((s) => s.label === 'ccs bracket');
    expect(bracket?.status).toBe('error');
    expect(ccsLog(run.result?.logLines).some((l) => /bracket page failed.* carried bracket state/.test(l)), STEP).toBe(true);
  });
});
