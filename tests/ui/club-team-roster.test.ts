/**
 * A club team's roster on its season page in the volleyball build (DESIGN §43; owner decision, 2026-12-13: "list the
 * full roster, not just the players that are associated with high schools we cover. If we know the player's high
 * school list it"): every team page the build makes, rendered from the committed event file and the committed copy of
 * the league's rosters (data/volleyball/club-rosters.json, lib/players/league-rosters.ts).
 *
 *   - the roster is the league roster's players and the tracked players whose club links cite the team, each once: a
 *     tracked player takes the place of the roster row that is hers and is never listed twice;
 *   - a tracked player keeps her row of this site (her school's link, her status, her sources); any other player is a
 *     name and nothing more: no link, no school, no grade;
 *   - the section's count is the list's, and the count "with a high school listed" the tracked players';
 *   - a page with a roster says when and where it was read; one with none says so, and why;
 *   - the club page's lists under each team stay the tracked players' (`teamSeasonPlayers`);
 *   - another build has none of it.
 *
 * Then the merge on rosters built in memory (`seasonRoster`): the roster's own spelling of a tracked player
 * (`rosterName`), a roster that no longer lists her, a roster carried from an earlier read, and no roster at all.
 *
 * Structural: no count of the files is pinned.
 */
import { createElement } from 'react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { restoreBuild, stubBuild } from '../home-build';
import { renderAsync } from '../render-async';

type View = typeof import('../../components/club-season/league-view');
type Rosters = typeof import('../../lib/players/league-rosters');

const ROSTERS = 'varsity rosters and JV lists';

/** The text of the page's Roster section: from its heading to the end of its section. */
function rosterSection(html: string): string {
  const at = html.indexOf('<section aria-labelledby="players"');
  expect(at).toBeGreaterThan(-1);
  return html.slice(at, html.indexOf('</section>', at));
}

/** A roster's list items, each as its inner markup. */
function listItems(section: string): string[] {
  const ul = section.indexOf('<ul');
  return ul < 0 ? [] : section.slice(ul).split('<li').slice(1);
}

const textOf = (markup: string): string =>
  markup
    .replace(/^[^>]*>/, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    // Last, so that an escaped ampersand is never read as the start of another entity.
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

describe('a club team’s roster in the volleyball build', () => {
  let view: View;
  let rosters: Rosters;
  let nameKey: (name: string) => string;
  const pages: { path: string; html: string; team: NonNullable<ReturnType<View['buildTeamView']>>; rowIds: number[]; season: string }[] = [];

  beforeAll(async () => {
    stubBuild('volleyball');
    view = await import('../../components/club-season/league-view');
    rosters = await import('../../lib/players/league-rosters');
    ({ nameKey } = await import('../../lib/players/name-compare'));
    const { TeamSeasonPage } = await import('../../components/club-season/pages/TeamSeasonPage');
    for (const p of view.teamParams()) {
      const team = view.buildTeamView(p.slug, p.season, p.team, ROSTERS)!;
      const rowIds = [...new Set(view.teamInSeason(p.slug, p.season, p.team).flatMap((f) => f.team.rows.map((r) => r.id)))];
      pages.push({
        path: `/clubs/${p.slug}/${p.season}/${p.team}`,
        html: await renderAsync(createElement(TeamSeasonPage, { slug: p.slug, season: p.season, team: p.team })),
        team,
        rowIds,
        season: p.season,
      });
    }
  }, 120_000);

  afterAll(restoreBuild);

  it('renders the team pages', () => {
    expect(pages.length).toBeGreaterThan(100);
  });

  it('lists the league roster’s players and the tracked players, each once, a tracked player in her roster row’s place', () => {
    const copy = rosters.leagueRosters();
    let listed = 0;
    let replaced = 0;
    for (const p of pages) {
      const { roster, players } = p.team;
      const kept = rosters.rosterOfRows(copy, p.season, p.rowIds);
      expect(roster.kept, p.path).toBe(kept.kept);
      // The tracked rows are the page's own tracked players, in their order.
      const tracked = roster.rows.filter((r) => r.player !== null);
      expect(tracked.map((r) => r.player!.key), p.path).toEqual(players.map((x) => x.key));
      expect(roster.withSchool, p.path).toBe(players.length);
      // The plain rows are roster rows, each a name the roster has, in no more copies than the roster has it.
      const plain = roster.rows.filter((r) => r.player === null).map((r) => r.name);
      const have = new Map<string, number>();
      for (const k of kept.players) have.set(k.name, (have.get(k.name) ?? 0) + 1);
      for (const name of plain) {
        expect(have.get(name) ?? 0, `${p.path} ${name}`).toBeGreaterThan(0);
        have.set(name, have.get(name)! - 1);
      }
      // Every roster player is on the page: as her own row, or as the tracked player who took it.
      expect(plain.length + tracked.length, p.path).toBeGreaterThanOrEqual(kept.players.length);
      expect(plain.length, p.path).toBeGreaterThanOrEqual(kept.players.length - tracked.length);
      replaced += kept.players.length - plain.length;
      listed += roster.rows.length;
      // No row twice.
      expect(new Set(roster.rows.map((r) => r.key)).size, p.path).toBe(roster.rows.length);
      // A tracked player is never also a plain row under her own spelling.
      const trackedKeys = new Set(tracked.map((r) => nameKey(r.name)));
      for (const name of plain) {
        if (trackedKeys.has(nameKey(name))) {
          // Two players of one name on one roster: the roster itself must list the name at least twice.
          expect(kept.players.filter((k) => nameKey(k.name) === nameKey(name)).length, `${p.path} ${name}`).toBeGreaterThan(1);
        }
      }
    }
    expect(listed).toBeGreaterThan(1000);
    // The committed files: tracked players do take roster rows (a join that matched none would list every one twice).
    expect(replaced).toBeGreaterThan(100);
  });

  it('orders the roster by last name, the tracked players among the others', () => {
    let mixed = 0;
    for (const p of pages) {
      const { rows } = p.team.roster;
      const at = rows.map((r, i) => (r.player ? i : -1)).filter((i) => i >= 0);
      if (at.length > 0 && at.length < rows.length && at.some((i) => i > 0) && at.some((i) => i < rows.length - 1)) mixed += 1;
    }
    expect(mixed).toBeGreaterThan(0);
  });

  it('prints one list item a player: a tracked player with her school’s link, any other as a name alone', () => {
    let plainItems = 0;
    for (const p of pages) {
      const { roster } = p.team;
      const section = rosterSection(p.html);
      const items = listItems(section);
      expect(items.length, p.path).toBe(roster.rows.length);
      roster.rows.forEach((row, i) => {
        const item = items[i];
        if (row.player) {
          expect(item, `${p.path} ${row.key}`).toContain(`href="${row.player.school.href}"`);
          expect(textOf(item), `${p.path} ${row.key}`).toContain(row.player.status);
        } else {
          plainItems += 1;
          expect(item, `${p.path} ${row.key}`).not.toContain('<a ');
          expect(textOf(item), `${p.path} ${row.key}`).toBe(row.name);
        }
      });
    }
    expect(plainItems).toBeGreaterThan(1000);
  });

  it('heads the section “Roster” with the list’s count, and counts the players with a high school listed', () => {
    for (const p of pages) {
      const { roster } = p.team;
      const section = rosterSection(p.html);
      const head = textOf(section.slice(0, section.includes('<ul') ? section.indexOf('<p') : section.length));
      expect(head.startsWith('Roster'), `${p.path}: ${head.slice(0, 60)}`).toBe(true);
      if (roster.rows.length === 0) {
        expect(head, p.path).not.toMatch(/\d+ players?/);
        continue;
      }
      expect(head, p.path).toContain(`${roster.rows.length} player${roster.rows.length === 1 ? '' : 's'}`);
      if (roster.withSchool > 0) expect(head, p.path).toContain(`${roster.withSchool} with a high school listed`);
      else expect(head, p.path).not.toContain('with a high school listed');
    }
  });

  it('says when the roster was read and from where, or that there is none and why', () => {
    let none = 0;
    let empty = 0;
    for (const p of pages) {
      const { roster } = p.team;
      const text = textOf(rosterSection(p.html));
      if (roster.rows.length === 0) {
        if (roster.kept) {
          empty += 1;
          expect(text, p.path).toContain('The NCVA’s roster of this team lists no player.');
        } else {
          none += 1;
          expect(text, p.path).toContain('This site has no copy of the NCVA’s roster of this team, so its players are not listed.');
        }
        expect(roster.stamp === null, p.path).toBe(!roster.kept);
        continue;
      }
      if (roster.kept) {
        expect(roster.stamp, p.path).toMatch(/^Roster as (of [A-Z][a-z]{2} \d{1,2}, \d{4}, from the NCVA’s team roster on TM2Sign\.|the NCVA’s team roster on TM2Sign last listed it, on [A-Z][a-z]{2} \d{1,2}, \d{4}; on [A-Z][a-z]{2} \d{1,2}, \d{4} it listed no player\.)$/);
        expect(text, p.path).toContain(roster.stamp!);
      } else {
        expect(text, p.path).toContain('This site has no copy of the NCVA’s roster of this team: only players linked to it are listed.');
      }
      expect(text, p.path).toContain('A player with no school listed may still play for one, here or elsewhere.');
      expect(text, p.path).toContain(roster.withSchool > 0 ? `A high school is shown for a player on the ${ROSTERS} this site tracks` : `No player on the ${ROSTERS} this site tracks is linked to this team.`);
    }
    // The committed files have both: a team whose row answers no roster, and a roster that lists nobody.
    expect(none).toBeGreaterThan(0);
    expect(empty).toBeGreaterThan(0);
  });

  it('keeps the club page’s lists under each team the tracked players’', () => {
    for (const p of pages) {
      const [, , slug, season, team] = p.path.split('/');
      expect(view.teamSeasonPlayers(slug, season, team).map((x) => x.key), p.path).toEqual(p.team.players.map((x) => x.key));
    }
  });

  describe('the merge, on rosters built in memory', () => {
    /** A team page with at least two tracked players, and its events. */
    function sample() {
      const p = pages.find((x) => x.team.players.length >= 2)!;
      const [, , slug, season, team] = p.path.split('/');
      return { p, events: view.teamInSeason(slug, season, team) };
    }
    const made = (players: string[], lastListed: string | null = null) => {
      const team = { url: 'https://tm2sign.com/api/public/scheduler-teams/1/roster', players: players.map((name) => ({ firstName: name.split(' ')[0], lastName: name.split(' ').slice(1).join(' '), name })), lastListed };
      return { fetchedAt: '2026-12-12T06:05:40.108Z', ofRow: () => team };
    };

    it('a tracked player takes the row of her own spelling, whatever its case, and the others stay names', () => {
      const { p, events } = sample();
      const [first, second] = p.team.players;
      const roster = view.seasonRoster(events, made(['Aaa Aardvark', first.name.toUpperCase(), 'Zed Zzyzx', second.name]));
      expect(roster.rows.filter((r) => r.player === null).map((r) => r.name)).toEqual(['Aaa Aardvark', 'Zed Zzyzx']);
      expect(roster.rows.filter((r) => r.player !== null).map((r) => r.player!.key)).toEqual(p.team.players.map((x) => x.key));
      expect(roster.rows).toHaveLength(2 + p.team.players.length);
      expect(roster.rows[0].name).toBe('Aaa Aardvark');
      expect(roster.rows.at(-1)!.name).toBe('Zed Zzyzx');
      expect(roster.kept).toBe(true);
      expect(roster.stamp).toBe('Roster as of Dec 11, 2026, from the NCVA’s team roster on TM2Sign.');
    });

    it('a tracked player the roster no longer lists is still listed, once; a name the roster gives twice is one player', () => {
      const { p, events } = sample();
      const [first] = p.team.players;
      const without = view.seasonRoster(events, made(['Aaa Aardvark']));
      expect(without.rows.filter((r) => r.player !== null).map((r) => r.player!.key)).toEqual(p.team.players.map((x) => x.key));
      expect(without.rows).toHaveLength(1 + p.team.players.length);
      // The roster gives her name twice (a row entered twice at the source): one player, hers.
      const twice = view.seasonRoster(events, made([first.name, first.name]));
      expect(twice.rows.filter((r) => r.player === null)).toEqual([]);
      expect(twice.rows).toHaveLength(p.team.players.length);
    });

    it('says a carried roster is the one last listed, and when it stopped being listed', () => {
      const { events } = sample();
      const carried = view.seasonRoster(events, made(['Aaa Aardvark'], '2026-11-27'));
      expect(carried.stamp).toBe('Roster as the NCVA’s team roster on TM2Sign last listed it, on Nov 27, 2026; on Dec 11, 2026 it listed no player.');
    });

    it('with no copy of the roster, lists the tracked players alone and has no stamp', () => {
      const { p, events } = sample();
      const none = view.seasonRoster(events, { fetchedAt: null, ofRow: () => undefined });
      expect(none.kept).toBe(false);
      expect(none.stamp).toBeNull();
      expect(none.rows.map((r) => r.player?.key)).toEqual(p.team.players.map((x) => x.key));
    });
  });
});

describe('a club team’s roster in another build', () => {
  beforeAll(() => stubBuild('soccer'));
  afterAll(restoreBuild);

  it('reads no roster and makes no team page', async () => {
    const view = await import('../../components/club-season/league-view');
    const { leagueRosters } = await import('../../lib/players/league-rosters');
    expect(view.teamParams()).toEqual([]);
    expect(leagueRosters().fetchedAt).toBeNull();
  });
});
