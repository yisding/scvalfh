/**
 * The join of club ties to the teams of the NCVA event files (src/domain/clubs/club-teams.ts; docs/MULTI-SPORT.md, "Club
 * volleyball on the volleyball build", "Players between school and club", "Checks"; "Ready to build", item 4):
 *
 * - on teams built in memory, the shapes the plan names: any row of a team finds it (a 17s or 18s team's two or three
 *   rows, a row in "18/17 League"), TuoCo's two teams by row id, one link per season, a season with no file finding
 *   nothing (no error), the second level (a club plays an event), a team with no club record, and nothing matched by
 *   the free-text club team;
 * - on the committed data, the check: every league-roster citation of a season whose event has a file resolves to a team of
 *   that file whose club is the tie's, with no exemption (the file keeps the age groups the cited rosters are of); a citation of
 *   a season with no file, in the club-season form, links nothing; and the counts add up. The check reads the ties and the event
 *   files only: the kept roster copy is re-committed weekly by a bot that does not run this test. The numbers themselves are in docs/MULTI-SPORT.md, dated, not asserted here: a person adds ties every
 *   week, so the test holds invariants (every count's kind is accounted for, none is unexplained) and never an exact count.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { NCVA_EVENTS } from '../../../src/domain/club-season/ncva-events';
import { readNcvaEvents } from '../../../src/store/club-season/ncva';
import { type NcvaTeam } from '../../../src/domain/club-season/ncva-event-schema';
import { type NcvaEventEntry } from '../../../src/domain/club-season/ncva-event-files';
import { isClubSeason } from '../../../src/domain/clubs/clubs-schema';
import { joinClubTeams, type TieToJoin } from '../../../src/domain/clubs/club-teams';
import { rosterUrl } from '../../../src/ingest/sources/tm2sign/requests';
import { clubsViewOf, REPO } from '../../support/helpers';
import { ALL_ROOTS } from '../../support/import-graph';

// ---------------------------------------------------------------- built fixtures

const POWER = NCVA_EVENTS.find((e) => e.key === 'power-league')!;

const row = (id: number, name = 'Team', ageGroupId = 10256) => ({ id, ageGroupId, name, club: null as string | null });
function team(slug: string, rows: number[], over: Partial<NcvaTeam> = {}): NcvaTeam {
  const code = over.code === undefined ? slug.toUpperCase() : over.code;
  return { slug, byRow: false, code, name: `Team ${slug}`, club: 'Club', clubSlug: 'vision', rows: rows.map((id) => row(id)), ...over };
}
/** An entry holding only what the join reads: the registry's info, the season and the teams. */
function entry(season: string, teams: NcvaTeam[], key = POWER.key): NcvaEventEntry {
  return { info: { ...POWER, key } as typeof POWER, season, fileName: `ncva-${key}-${season}.json`, file: { teams } as unknown as NcvaEventEntry['file'] };
}
function tie(playerId: string, club: string, rows: Array<number | [number, string | null]>, status: TieToJoin['status'] = 'current'): TieToJoin {
  return {
    playerId,
    club,
    status,
    sources: rows.map((r) => {
      const [id, sourceDate] = Array.isArray(r) ? r : [r, '2025-26'];
      return { url: rosterUrl(id), kind: 'league-roster', sourceDate };
    }),
  };
}

describe('the join, on teams built in memory', () => {
  const g17 = team('g17vsion2nc', [248401, 254735]); // a 17s team: its 17 Championship row and its 18/17 League row
  const g18 = team('g18mango1nc', [254662, 254663, 254664]); // an 18s team entered twice in 18 Championship, with its 18/17 League row
  const tuoco13 = team('power-league-257024', [257024], { byRow: true, code: 'G14TUCVBNC', clubSlug: 'tuoco' });
  const tuoco14 = team('power-league-257026', [257026], { byRow: true, code: 'G14TUCVBNC', clubSlug: 'tuoco' });
  const e2026 = entry('2025-26', [g17, g18, tuoco13, tuoco14, team('g16other1nc', [300001], { clubSlug: null })]);

  it('finds a team by any of its rows: a 17s team\'s two, an 18s team\'s three, the row in "18/17 League"', () => {
    const join = joinClubTeams([e2026], [
      tie('p1', 'vision', [248401]),
      tie('p2', 'vision', [254735]),
      tie('p3', 'vision', [248401, 254735]), // both rows: one link
      tie('p4', 'vision', [254664]),
    ]);
    for (const p of ['p1', 'p2', 'p3']) expect(join.byPlayer.get(p), p).toHaveLength(1);
    expect(join.byPlayer.get('p1')![0]).toEqual({ eventKey: 'power-league', season: '2025-26', teamSlug: 'g17vsion2nc', clubSlug: 'vision', tieClub: 'vision', clubAgrees: true, status: 'current', rowId: 248401 });
    expect(join.byPlayer.get('p2')![0].rowId).toBe(254735);
    expect(join.byPlayer.get('p4')![0].teamSlug).toBe('g18mango1nc');
    expect(join.playersOf('power-league', '2025-26', 'g17vsion2nc')).toEqual(['p1', 'p2', 'p3']);
    expect(join.playersOf('power-league', '2025-26', 'g18mango1nc')).toEqual(['p4']);
    expect(join.citations.map((c) => c.result.kind)).toEqual(['team', 'team', 'team', 'team', 'team']);
  });

  it('keeps TuoCo\'s two teams of one code apart by their row ids', () => {
    const join = joinClubTeams([e2026], [tie('a', 'tuoco', [257024]), tie('b', 'tuoco', [257026]), tie('c', 'tuoco', [257026])]);
    expect(join.byPlayer.get('a')!.map((l) => l.teamSlug)).toEqual(['power-league-257024']);
    expect(join.byPlayer.get('b')!.map((l) => l.teamSlug)).toEqual(['power-league-257026']);
    expect(join.playersOf('power-league', '2025-26', 'power-league-257026')).toEqual(['b', 'c']);
    expect(join.playersOf('power-league', '2025-26', 'power-league-257024')).toEqual(['a']);
  });

  it('gives a player\'s players in a stable order, whatever the order of the ties', () => {
    const ties = [tie('p9', 'vision', [248401]), tie('p1', 'vision', [254735]), tie('p5', 'vision', [248401])];
    expect(joinClubTeams([e2026], ties).playersOf('power-league', '2025-26', 'g17vsion2nc')).toEqual(['p1', 'p5', 'p9']);
    expect(joinClubTeams([e2026], [...ties].reverse()).playersOf('power-league', '2025-26', 'g17vsion2nc')).toEqual(['p1', 'p5', 'p9']);
  });

  it('links a season to the season\'s event: last season\'s roster to last season\'s team, this season\'s to this season\'s', () => {
    const e2027 = entry('2026-27', [team('g17vsion2nc', [900001, 900002])]);
    const join = joinClubTeams([e2026, e2027], [tie('p1', 'vision', [248401, [900001, '2026-27']])]);
    expect(join.byPlayer.get('p1')!.map((l) => [l.season, l.teamSlug])).toEqual([['2026-27', 'g17vsion2nc'], ['2025-26', 'g17vsion2nc']]);
    expect(join.playersOf('power-league', '2026-27', 'g17vsion2nc')).toEqual(['p1']);
    // The 2027 row id is not looked for in 2026's file, nor the other way round.
    const swapped = joinClubTeams([e2026, e2027], [tie('p1', 'vision', [[900001, '2025-26'], [248401, '2026-27']])]);
    expect(swapped.byPlayer.size).toBe(0);
    expect(swapped.citations.map((c) => c.result.kind)).toEqual(['not-in-file', 'not-in-file']);
  });

  it('keeps a slug that two seasons share apart: each season\'s team has its own players and its own tied-team entry', () => {
    const e2027 = entry('2026-27', [team('g17vsion2nc', [900001, 900002])]);
    const join = joinClubTeams([e2026, e2027], [tie('old', 'vision', [248401]), tie('new', 'vision', [[900002, '2026-27']]), tie('both', 'vision', [254735, [900001, '2026-27']])]);
    expect(join.playersOf('power-league', '2025-26', 'g17vsion2nc')).toEqual(['both', 'old']);
    expect(join.playersOf('power-league', '2026-27', 'g17vsion2nc')).toEqual(['both', 'new']);
    expect(join.tiedTeams.filter((t) => t.teamSlug === 'g17vsion2nc').map((t) => [t.season, t.playerIds])).toEqual([['2025-26', ['both', 'old']], ['2026-27', ['both', 'new']]]);
    expect([...join.tiedTeamSlugs('power-league', '2026-27')]).toEqual(['g17vsion2nc']);
    expect(join.tiedTeamSlugs('power-league', '2025-26').has('g17vsion2nc')).toBe(true);
  });

  it('gives one link per player and team: the strongest status, that tie\'s club, the lowest row cited, in any order', () => {
    const cur = tie('p1', 'vision', [254735]);
    const past = tie('p1', 'vision', [248401], 'past');
    const unknown = tie('p1', 'vision', [248401], 'unknown');
    for (const ties of [[cur, past], [past, cur]]) {
      const links = joinClubTeams([e2026], ties).byPlayer.get('p1')!;
      expect(links).toHaveLength(1);
      expect(links[0]).toMatchObject({ status: 'current', rowId: 248401 });
    }
    expect(joinClubTeams([e2026], [past, unknown]).byPlayer.get('p1')![0].status).toBe('unknown');
    expect(joinClubTeams([e2026], [unknown]).byPlayer.get('p1')![0]).toMatchObject({ status: 'unknown', tieClub: 'vision' });
    // One tie citing two rows, in either order.
    for (const rows of [[248401, 254735], [254735, 248401]]) {
      const links = joinClubTeams([e2026], [tie('p2', 'vision', rows)]).byPlayer.get('p2')!;
      expect(links).toHaveLength(1);
      expect(links[0].rowId).toBe(248401);
    }
    // The strongest tie's club, not the first's.
    const other = joinClubTeams([e2026], [tie('p3', 'tuoco', [248401], 'past'), tie('p3', 'vision', [248401], 'current')]).byPlayer.get('p3')!;
    expect(other).toHaveLength(1);
    expect(other[0]).toMatchObject({ tieClub: 'vision', status: 'current', clubAgrees: true });
    const j = joinClubTeams([e2026], [cur, past]);
    expect(j.playersOf('power-league', '2025-26', 'g17vsion2nc')).toEqual(['p1']);
    expect(j.citations).toHaveLength(2);
  });

  it('finds nothing, and throws nothing, for a season with no file (the 2027 league before its file, a 2024 roster)', () => {
    const join = joinClubTeams([e2026], [tie('p1', 'vision', [[900001, '2026-27'], [111, '2023-24']], 'past'), tie('p2', 'vision', [248401])]);
    expect(join.citations.slice(0, 2).map((c) => c.result.kind)).toEqual(['no-event', 'no-event']);
    expect(join.byPlayer.has('p1')).toBe(false);
    expect(join.byPlayer.get('p2')).toHaveLength(1);
  });

  it('looks a source with no season up in every file, and names a row no file holds', () => {
    const join = joinClubTeams([e2026], [tie('p1', 'vision', [[248401, null], [4242, null]])]);
    expect(join.citations.map((c) => c.result.kind)).toEqual(['team', 'not-in-file']);
  });

  it('gives a past tie\'s team with its currency, current first within a season', () => {
    const join = joinClubTeams([e2026], [{ ...tie('p1', 'vision', [248401], 'past'), sources: [...tie('p1', 'vision', [248401]).sources] }, tie('p1', 'tuoco', [257024], 'current')]);
    expect(join.byPlayer.get('p1')!.map((l) => [l.status, l.teamSlug, l.clubAgrees])).toEqual([['current', 'power-league-257024', true], ['past', 'g17vsion2nc', true]]);
  });

  it('says when a tie\'s club is not the team\'s, and keeps a team with no club record, tied, in tiedTeams', () => {
    const join = joinClubTeams([e2026], [tie('p1', 'vision', [248401]), tie('p2', 'vision', [300001]), tie('p3', 'tuoco', [248401])]);
    expect(join.byPlayer.get('p3')![0]).toMatchObject({ clubSlug: 'vision', tieClub: 'tuoco', clubAgrees: false });
    expect(join.byPlayer.get('p2')![0]).toMatchObject({ clubSlug: null, tieClub: 'vision', clubAgrees: false });
    expect(join.tiedTeams).toEqual([
      { eventKey: 'power-league', season: '2025-26', teamSlug: 'g16other1nc', clubSlug: null, tieClubs: ['vision'], playerIds: ['p2'] },
      { eventKey: 'power-league', season: '2025-26', teamSlug: 'g17vsion2nc', clubSlug: 'vision', tieClubs: ['tuoco', 'vision'], playerIds: ['p1', 'p3'] },
    ]);
    expect([...join.tiedTeamSlugs('power-league', '2025-26')]).toEqual(['g16other1nc', 'g17vsion2nc']);
    expect(joinClubTeams([e2026], []).tiedTeamSlugs('power-league', '2025-26').size).toBe(0);
  });

  it('says which events a club plays and with which teams, from the file alone (no tie, no roster)', () => {
    const e2027 = entry('2026-27', [team('g16vsion1nc', [900001])]);
    const join = joinClubTeams([e2026, e2027], []);
    expect(join.clubEvents('vision').map((p) => [p.eventKey, p.season, p.title, p.teams.map((t) => t.slug)])).toEqual([
      ['power-league', '2025-26', POWER.title, ['g17vsion2nc', 'g18mango1nc'].sort()],
      ['power-league', '2026-27', POWER.title, ['g16vsion1nc']],
    ]);
    expect(join.clubEvents('tuoco')[0].teams.map((t) => t.slug)).toEqual(['power-league-257024', 'power-league-257026']);
    expect(join.clubEvents('no-such-club')).toEqual([]);
    // A team with no club record belongs to no club's list.
    expect(join.clubEvents('vision').flatMap((p) => p.teams).some((t) => t.slug === 'g16other1nc')).toBe(false);
  });

  it('never matches by the free-text club team, and reads only league-roster sources at TM2Sign roster addresses', () => {
    const t = { ...tie('p1', 'vision', []), clubTeam: 'Team g17vsion2nc', sources: [
      { url: rosterUrl(248401), kind: 'sportsrecruits', sourceDate: '2025-26' },
      { url: 'https://rankings.gotsport.com/teams/248401/roster', kind: 'league-roster', sourceDate: '2025-26' },
      { url: `${rosterUrl(248401)}?x=1`, kind: 'league-roster', sourceDate: '2025-26' },
    ] };
    const join = joinClubTeams([e2026], [t]);
    expect(join.citations).toEqual([]);
    expect(join.byPlayer.size).toBe(0);
    expect(join.tiedTeams).toEqual([]);
    // A league-roster source no row id can be read from is listed, in tie order, and nowhere else; another kind is not.
    expect(join.unread).toEqual([
      { playerId: 'p1', tieClub: 'vision', url: 'https://rankings.gotsport.com/teams/248401/roster', sourceDate: '2025-26' },
      { playerId: 'p1', tieClub: 'vision', url: `${rosterUrl(248401)}?x=1`, sourceDate: '2025-26' },
    ]);
  });

  it('gives nothing for no files', () => {
    const join = joinClubTeams([], [tie('p1', 'vision', [248401])]);
    expect(join.byPlayer.size).toBe(0);
    expect(join.tiedTeams).toEqual([]);
    expect(join.clubEvents('vision')).toEqual([]);
    expect(join.playersOf('power-league', '2025-26', 'g17vsion2nc')).toEqual([]);
    expect(join.citations.map((c) => c.result.kind)).toEqual(['no-event']);
  });
});

describe('outside the volleyball build', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('the loader gives no events, so the join is empty', async () => {
    for (const sport of ['field-hockey', 'soccer', 'basketball', 'val-soccer']) {
      vi.stubEnv('SCVAL_SPORT', sport);
      vi.resetModules();
      const { ncvaEvents } = await import('../../../src/store/club-season/ncva');
      const { joinClubTeams: join } = await import('../../../src/domain/clubs/club-teams');
      const joined = join(ncvaEvents(), [tie('p1', 'vision', [248401])]);
      expect(joined.byPlayer.size, sport).toBe(0);
      expect(joined.tiedTeams, sport).toEqual([]);
      expect(joined.clubEvents('vision'), sport).toEqual([]);
    }
  });
});

describe('the module', () => {
  const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  const source = code(readFileSync(path.join(REPO, 'src', 'domain', 'clubs', 'club-teams.ts'), 'utf8'));

  it('imports no data file and no build-only module, and values from one leaf only (the pages may load it)', () => {
    expect(source).not.toMatch(/club-rosters|ncva-[^'"`/]*\.json|ingest\//);
    const valueImports = [...source.matchAll(/^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]);
    expect(valueImports).toEqual(['./tm2-roster-address']);
    const leaf = code(readFileSync(path.join(REPO, 'src', 'domain', 'clubs', 'tm2-roster-address.ts'), 'utf8'));
    expect(leaf).not.toMatch(/^import\b/m);
  });

  it('is the only reader of a roster address\'s row id: no second parser of the address, in any script or module', () => {
    // A pattern, a capture or a split that takes the id out of "…/scheduler-teams/<id>/roster". The fetches build the address only.
    const PARSER = /scheduler-teams(?:\\?\/)*(?:\(|\[|\\[dw]|\.[*+])|\.split\([^)]*scheduler-teams|(?:match|matchAll|exec|replace)\([^)]*scheduler-teams/;
    const exts = /\.(?:ts|tsx|mjs|js)$/;
    const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : exts.test(d.name) ? [path.join(dir, d.name)] : []));
    const offenders = ALL_ROOTS
      .flatMap((r) => walk(path.join(REPO, r)))
      .filter((f) => PARSER.test(code(readFileSync(f, 'utf8'))))
      .map((f) => path.relative(REPO, f));
    expect(offenders).toEqual(['src/domain/clubs/tm2-roster-address.ts']);
    // The rule catches the forms a second reader would take.
    for (const leak of ['/scheduler-teams\\/(\\d+)\\/roster/', '/scheduler-teams\\/([0-9]+)/', '/\\/scheduler-teams\\/(?<id>\\d+)/', '/scheduler-teams\\/[0-9]+/', "url.split('scheduler-teams/')[1]", 'x.match("scheduler-teams")']) {
      expect(PARSER.test(leak), leak).toBe(true);
    }
  });
});

// ---------------------------------------------------------------- the committed data

describe('the committed ties and event files: the check', () => {
  const entries = readNcvaEvents(REPO);
  // Every membership of the file, not the pages' view of it: a tie of a player who is on no roster this season is checked too.
  const ties = (JSON.parse(readFileSync(path.join(REPO, 'data/volleyball/clubs.json'), 'utf8')) as { memberships: TieToJoin[] }).memberships;
  const join = joinClubTeams(entries, ties);
  const seasons = new Set(entries.map((e) => e.season));

  it('reads the ties and the event files only, never the kept roster copy (a weekly bot re-commits it without this suite)', () => {
    const text = readFileSync(new URL(import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    expect(text).not.toMatch(new RegExp(`club-${'rosters'}\\.json|ClubRosters${'FileSchema'}`));
  });

  it('finds the citations: ties cite league rosters, of the 2025-26 league at least', () => {
    expect(join.citations.length).toBeGreaterThan(0);
    expect(join.citations.some((c) => c.sourceDate === '2025-26' && c.result.kind === 'team')).toBe(true);
  });

  it('reads a row id from every league-roster source: none is at an address the join cannot read', () => {
    expect(join.unread.map((u) => `${u.playerId} (${u.tieClub}): ${u.url}`)).toEqual([]);
  });

  it('checks every membership the pages show: the pages\' ties are among the file\'s', () => {
    const clubs = clubsViewOf('volleyball');
    const shown = [...clubs.affiliations, ...(clubs.jvAffiliations ?? [])];
    expect(shown.length).toBeGreaterThan(0);
    const inFile = new Set(ties.map((t) => `${t.playerId}\n${t.club}`));
    expect(shown.filter((t) => !inFile.has(`${t.playerId}\n${t.club}`)).map((t) => `${t.playerId} ${t.club}`)).toEqual([]);
  });

  it('holds every league-roster source\'s sourceDate to the club-season form, which picks the file a row id is looked up in', () => {
    const bad = ties.flatMap((t) => t.sources.filter((s) => s.kind === 'league-roster' && (s.sourceDate === null || !isClubSeason(s.sourceDate))).map((s) => `${t.playerId}: ${s.url} sourceDate ${s.sourceDate}`));
    expect(bad).toEqual([]);
  });

  it('sorts every citation into exactly one kind: a team, a season with no file, or a row not in the file', () => {
    const count = (kind: string) => join.citations.filter((c) => c.result.kind === kind).length;
    expect(count('team') + count('no-event') + count('not-in-file')).toBe(join.citations.length);
    // A season with no file is a real, later or earlier club season, not a misspelling of one with a file.
    for (const c of join.citations) expect(c.result.kind === 'no-event', `${c.url} (${c.sourceDate})`).toBe(!seasons.has(c.sourceDate!));
  });

  it('resolves every citation of a season that has a file to a team of it, at the tie\'s club: no exemption', () => {
    const failures: string[] = [];
    for (const c of join.citations) {
      if (c.result.kind === 'no-event') continue;
      const label = `${c.playerId} (${c.tieClub}, ${c.status}) cites row ${c.rowId} of ${c.sourceDate}`;
      if (c.result.kind === 'not-in-file') failures.push(`${label}: no team of the event file has that row`);
      else if (!c.result.clubAgrees) failures.push(`${label}: the team ${c.result.teamSlug} is ${c.result.clubSlug}'s, not ${c.tieClub}'s`);
    }
    expect(failures).toEqual([]);
  });

  it('puts no player on two teams of one event through her current ties (an exception is listed here, by decision)', () => {
    const allowed = new Set<string>([]);
    const twice: string[] = [];
    for (const [playerId, links] of join.byPlayer) {
      const seen = new Map<string, Set<string>>();
      for (const l of links.filter((x) => x.status === 'current')) {
        const k = `${l.eventKey} ${l.season}`;
        (seen.get(k) ?? seen.set(k, new Set()).get(k)!).add(l.teamSlug);
      }
      for (const [k, slugs] of seen) if (slugs.size > 1 && !allowed.has(`${playerId} ${k}`)) twice.push(`${playerId} ${k}: ${[...slugs].join(', ')}`);
    }
    expect(twice).toEqual([]);
  });

  it('finds every team of every file by each of its rows, at the team\'s own club, and no row on two teams', () => {
    for (const e of entries) {
      const synthetic: TieToJoin[] = e.file.teams.flatMap((t) =>
        t.rows.map((r) => ({ playerId: `${t.slug}-${r.id}`, club: t.clubSlug ?? 'none', status: 'current' as const, sources: [{ url: rosterUrl(r.id), kind: 'league-roster', sourceDate: e.season }] })),
      );
      const j = joinClubTeams([e], synthetic);
      expect(j.citations.length).toBe(e.file.teams.reduce((n, t) => n + t.rows.length, 0));
      for (const c of j.citations) expect(c.result.kind === 'team' && c.result.teamSlug === c.playerId.slice(0, c.playerId.lastIndexOf('-')), c.playerId).toBe(true);
    }
  });

  it('holds the plan\'s special shapes in the committed file: TuoCo\'s two teams by row id, and five 18s teams of three rows', () => {
    const { file } = entries.find((e) => e.season === '2025-26')!;
    const j = (rows: number[]) => joinClubTeams(entries, rows.map((id) => tie(`p${id}`, 'tuoco', [id])));
    expect(j([257024, 257026]).tiedTeams.map((t) => t.teamSlug)).toEqual(['power-league-257024', 'power-league-257026']);
    for (const code of ['G18MANGO1NC', 'G18SFJRS1NC', 'G18ENSPR1NC', 'G18SPARK1NC', 'G18SACVC1NC']) {
      const t = file.teams.find((x) => x.code === code)!;
      expect(t.rows.length, code).toBe(3);
      expect(j(t.rows.map((r) => r.id)).tiedTeams.map((x) => x.teamSlug), code).toEqual([t.slug]);
    }
    // A team of a Championship division and "18/17 League": the 17s teams with a second row.
    const two = file.teams.filter((t) => t.rows.length === 2);
    expect(two.length).toBeGreaterThan(0);
    for (const t of two) expect(j(t.rows.map((r) => r.id)).tiedTeams.map((x) => x.teamSlug), t.slug).toEqual([t.slug]);
  });

  it('is a function of the ties and the files alone: the committed players of a team are the ones whose ties cite it', () => {
    for (const t of join.tiedTeams) {
      expect(join.playersOf(t.eventKey, t.season, t.teamSlug)).toEqual(t.playerIds);
      for (const p of t.playerIds) expect(join.byPlayer.get(p)!.some((l) => l.teamSlug === t.teamSlug && l.season === t.season)).toBe(true);
    }
    // Every linked player has a tie that cites a resolved row.
    const cited = new Set(join.citations.filter((c) => c.result.kind === 'team').map((c) => c.playerId));
    expect([...join.byPlayer.keys()].sort()).toEqual([...cited].sort());
  });
});
