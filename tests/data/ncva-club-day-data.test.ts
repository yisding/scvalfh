/**
 * The committed event files as days of play (src/domain/club-season/club-day.ts; DESIGN §41.7): invariants that hold for any file, with
 * no count of any file pinned. Every shown match is on exactly one day, a day with a shown match is a day with a page, the
 * local matches of a day are the shown ones with a team that has a page (a club slug with a record in
 * data/volleyball/clubs.json, read here from the JSON), and each day is in the order played.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { byInstant, dayIndex, groupDay, leagueState } from '../../src/domain/club-season/club-day';
import { leagueOf } from '../../src/domain/club-season/league-index';
import { readNcvaEvents } from '../../src/store/club-season/ncva';
import { pacificDay } from '../../src/domain/club-season/ncva-event-schema';
import { REPO } from '../support/helpers';
import { restoreBuild, stubBuild } from '../support/home-build';

const entries = readNcvaEvents(REPO);
/** The clubs with a record, from the JSON itself: the check the pages make through src/store/clubs/clubs.ts. */
const RECORDS = new Set<string>((JSON.parse(readFileSync(path.join(REPO, 'data/volleyball/clubs.json'), 'utf8')) as { clubs: { slug: string }[] }).clubs.map((c) => c.slug));
const withRecord = (clubSlug: string) => RECORDS.has(clubSlug);

describe.skipIf(entries.length === 0)('every committed event file, by day', () => {
  for (const entry of entries) {
    const league = leagueOf(entry.file);
    const index = dayIndex(league, withRecord);
    const label = `${entry.file.key} ${entry.season}`;
    const hiddenRounds = new Set(entry.file.rounds.filter((r) => !r.resultsPublic).map((r) => r.id));

    it(`${label}: puts each match on the Pacific day of its start, once`, () => {
      let total = 0;
      for (const [day, rec] of index.days) {
        for (const m of [...rec.shown, ...rec.local]) expect(pacificDay(m.match.start), day).toBe(day);
        total += rec.shown.length + rec.hidden;
      }
      expect(total).toBe(entry.file.matches.length);
    });

    it(`${label}: has a page for each day with a shown match and for no other`, () => {
      expect(index.playDays).toEqual([...index.days.entries()].filter(([, r]) => r.shown.length > 0).map(([d]) => d).sort());
      for (const d of index.playDays) expect(entry.file.event.resultsPublic, d).toBe(true);
    });

    it(`${label}: lists as local the shown matches with a team that has a page, in the order played`, () => {
      const local = new Set(entry.file.teams.filter((t) => t.clubSlug !== null && RECORDS.has(t.clubSlug)).flatMap((t) => t.rows.map((r) => r.id)));
      for (const rec of index.days.values()) {
        const expected = rec.shown.filter((m) => m.locals.length > 0 && [m.match.one.team, m.match.two.team].some((id) => id !== null && local.has(id)));
        expect(rec.local.map((m) => m.match.id)).toEqual(expected.map((m) => m.match.id));
        expect(rec.local.map((m) => m.match)).toEqual([...rec.local.map((m) => m.match)].sort(byInstant));
        for (const m of rec.shown) expect(hiddenRounds.has(m.round.id), String(m.match.id)).toBe(false);
        expect(groupDay(league, rec.local).reduce((n, g) => n + g.count, 0)).toBe(rec.local.length);
      }
    });

    it(`${label}: reads as a state of the league with a next or latest day that has the page it says`, () => {
      const state = leagueState({ listed: entry.file.event.dates, pages: index.playDays, resultsPublic: entry.file.event.resultsPublic, fetchedAt: entry.file.fetchedAt });
      for (const ref of [state.next, state.latest]) if (ref?.page) expect(index.playDays).toContain(ref.day);
      if (state.kind === 'finished') expect(state.next).toBeNull();
    });
  }

  afterAll(restoreBuild);

  // M2: "the other N matches of the day" against a count made from the JSON alone, for every day of every season. The
  // day page is volleyball's, whose clubs file says which teams have a page.
  it('says, for every day, the other matches of the day as an independent count from the file gives them', async () => {
    stubBuild('volleyball');
    const { dayViewOf } = await import('../../src/site/features/club-season/league/day-view');
    const seasons = [...new Set(entries.map((e) => e.season))];
    const pacific = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });
    let days = 0;
    for (const season of seasons) {
      const mine = entries.filter((e) => e.season === season);
      const allDays = new Set(mine.flatMap((e) => e.file.matches.map((m) => pacific.format(new Date(m.start)))));
      for (const date of [...allDays].sort()) {
        const view = dayViewOf(mine, season, date);
        const perEvent = mine.map((e) => {
          const f = e.file;
          const shownRound = new Map(f.rounds.map((r) => [r.id, f.event.resultsPublic && r.resultsPublic]));
          const roundOfPool = new Map(f.pools.map((p) => [p.id, f.groups.find((g) => g.id === p.groupId)!.roundId]));
          const clubOfRow = new Map(f.teams.flatMap((t) => t.rows.map((r) => [r.id, t.clubSlug !== null && RECORDS.has(t.clubSlug)] as const)));
          const shown = f.matches.filter((m) => pacific.format(new Date(m.start)) === date && shownRound.get(roundOfPool.get(m.poolId)!));
          const local = shown.filter((m) => [m.one.team, m.two.team].some((id) => id !== null && clubOfRow.get(id)));
          const ageGroupOfRound = new Map(f.rounds.map((r) => [r.id, r.ageGroupId]));
          const ageGroups = new Set(shown.map((m) => ageGroupOfRound.get(roundOfPool.get(m.poolId)!)!)).size;
          return { shown: shown.length, local: local.length, ageGroups };
        });
        if (perEvent.every((e) => e.shown === 0)) {
          expect(view, date).toBeNull();
          continue;
        }
        days += 1;
        const sections = view!.events;
        const wanted = mine.map((e, i) => ({ e, ...perEvent[i] })).filter((x) => x.shown > 0);
        expect(sections.map((x) => x.counts), date).toEqual(wanted.map((x) => `${x.local} of ${x.shown} ${x.shown === 1 ? 'match' : 'matches'}`));
        sections.forEach((sec, i) => {
          const rest = wanted[i].shown - wanted[i].local;
          const said = /the other (\d+) (match|matches) of the day/.exec(sec.note);
          // The links to every match: one per age group with a shown match that day, local or not.
          expect(sec.ageGroupLinks, `${date} ${sec.key}`).toHaveLength(wanted[i].ageGroups);
          if (wanted[i].local === 0) expect(sec.note, date).toBe('No match of a team with a page on this site. Every match of an age group is on its page and its rounds’ pages.');
          else if (rest === 0) expect(said, date).toBeNull();
          else {
            expect(said?.[1], `${date} ${sec.key}`).toBe(String(rest));
            expect(said?.[2], date).toBe(rest === 1 ? 'match' : 'matches');
          }
        });
      }
    }
    expect(days).toBeGreaterThan(0);
  }, 120_000);
});
