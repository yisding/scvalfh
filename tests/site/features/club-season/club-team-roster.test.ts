/**
 * A club team's roster on its season page in the volleyball build (DESIGN §43; owner decision, 2026-12-13: "list the
 * full roster, not just the players that are associated with high schools we cover. If we know the player's high
 * school list it"): every team page the build makes, rendered from the committed event file and the committed copy of
 * the league's rosters (data/volleyball/club-rosters.json, src/store/clubs/league-rosters.ts).
 *
 *   - the roster is the league roster's players and the tracked players whose club links cite the team, each once: a
 *     tracked player takes the place of the roster row that is hers and is never listed twice;
 *   - a tracked player keeps her row of this site (her school's link, her grade and position on its roster) without
 *     the link's status or sources, which the club's page lists (DESIGN §43.6; owner decision, 2026-12-13: "I don't
 *     really want to see a bunch of evidence for the school link on the roster"); any other player is her jersey
 *     number and name, and no grade;
 *   - the list is in jersey-number order, as a school's roster is (§43.6: "Order them by jersey number, not name");
 *   - a player's own recruiting pages and college commitment are shown under her name (§43.6: "I want to see
 *     recruiting pages and commits"): a tracked player's are her school row's, any other player's those the club
 *     people's index files under her (DESIGN §47, src/store/clubs/club-player-index.ts), then her club's public list's,
 *     by the rule of src/domain/clubs/club-recruiting.ts;
 *   - any other player's high school is the one her own pages name (§47), a covered school linking its page;
 *   - a number is the league roster's, a tracked player's her roster row's (the owner's second decision of
 *     2026-12-13: "add the high school position and the jersey number too"; DESIGN §43.5);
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
import { nicknameInQuotes } from '../../../../src/domain/names/nickname-quotes';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { restoreBuild, stubBuild } from '../../../support/home-build';
import { renderAsync } from '../../../support/render-async';
import { indexClubPlayers } from '../../../../src/domain/clubs/club-player-index';
import { classesOfTeam, indexClubRecruiting, recruitingOf } from '../../../../src/domain/clubs/club-recruiting';
import { rosterOfRows } from '../../../../src/domain/clubs/league-rosters';

type View = typeof import('../../../../src/site/features/club-season/league-view');
type Rosters = typeof import('../../../../src/store/clubs/league-rosters');
type Recruiting = typeof import('../../../../src/store/clubs/club-recruiting');
type People = typeof import('../../../../src/store/clubs/club-player-index');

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
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    // Last, so that an escaped ampersand is never read as the start of another entity.
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

describe('a club team’s roster in the volleyball build', () => {
  let view: View;
  let rosters: Rosters;
  let recruiting: Recruiting;
  let people: People;
  let profileLinksOf: typeof import('../../../../src/site/shared/players/profile-links').profileLinks;
  /** What a tracked row's school roster shows of her recruiting: her profile links and her commitment's college. */
  let schoolRecruiting: (key: string) => { profiles: { label: string; url: string }[]; college: string | null };
  let nameKey: (name: string) => string;
  /** A tracked row's position on her high school roster, in the school team page's words; null where it has none. */
  let positionOf: (key: string) => string | null;
  const pages: { path: string; html: string; team: NonNullable<ReturnType<View['buildTeamView']>>; rowIds: number[]; season: string }[] = [];

  beforeAll(async () => {
    stubBuild('volleyball');
    view = await import('../../../../src/site/features/club-season/league-view');
    rosters = await import('../../../../src/store/clubs/league-rosters');
    recruiting = await import('../../../../src/store/clubs/club-recruiting');
    people = await import('../../../../src/store/clubs/club-player-index');
    const { profileLinks } = await import('../../../../src/site/shared/players/profile-links');
    profileLinksOf = profileLinks;
    const { playerCommitLine } = await import('../../../../src/site/shared/players/commit-line');
    ({ nameKey } = await import('../../../../src/domain/names/name-compare'));
    const { getAffiliatedPlayer } = await import('../../../../src/store/clubs/clubs');
    const { rowPositionWords } = await import('../../../../src/site/shared/players/player-anchors');
    type Tie = Parameters<typeof getAffiliatedPlayer>[0];
    // A row's key: '<school>-<player id>', with 'jv-' before it for a JV row.
    const tieOf = (key: string): Tie => {
      const k = key.replace(/^jv-/, '');
      const at = k.lastIndexOf('-');
      return { teamSlug: k.slice(0, at) as Tie['teamSlug'], playerId: k.slice(at + 1) };
    };
    positionOf = (key) => rowPositionWords(getAffiliatedPlayer(tieOf(key)));
    schoolRecruiting = (key) => {
      const tie = tieOf(key);
      return { profiles: profileLinks(getAffiliatedPlayer(tie).profiles), college: playerCommitLine(tie.teamSlug, tie.playerId)?.college.name ?? null };
    };
    const { TeamSeasonPage } = await import('../../../../src/site/features/club-season/pages/TeamSeasonPage');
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
      const kept = rosterOfRows(copy, p.season, p.rowIds);
      expect(roster.kept, p.path).toBe(kept.kept);
      // The tracked rows are the page's own tracked players, each once (the list's order is the jerseys').
      const tracked = roster.rows.filter((r) => r.player !== null);
      expect(tracked.map((r) => r.player!.key).sort(), p.path).toEqual(players.map((x) => x.key).sort());
      expect(roster.withSchool, p.path).toBe(players.length);
      // The plain rows are roster rows, each a name the roster has (a nickname in quotes), in no more copies than the roster has it.
      const plain = roster.rows.filter((r) => r.player === null).map((r) => r.name);
      const have = new Map<string, number>();
      for (const k of kept.players) have.set(nicknameInQuotes(k.name), (have.get(nicknameInQuotes(k.name)) ?? 0) + 1);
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

  it('orders the roster by jersey number, a row with no number after every numbered one, the tracked players among the others', () => {
    let mixed = 0;
    for (const p of pages) {
      const { rows } = p.team.roster;
      const numbers = rows.map((r) => (r.number === null ? Number.POSITIVE_INFINITY : Number(r.number)));
      expect(numbers, p.path).toEqual([...numbers].sort((a, b) => a - b));
      const at = rows.map((r, i) => (r.player ? i : -1)).filter((i) => i >= 0);
      if (at.length > 0 && at.length < rows.length && at.some((i) => i > 0) && at.some((i) => i < rows.length - 1)) mixed += 1;
    }
    expect(mixed).toBeGreaterThan(0);
  });

  it('prints one list item a player: a tracked player with her school’s link and no evidence of it, any other as her number and name', () => {
    let plainItems = 0;
    let numbered = 0;
    for (const p of pages) {
      const { roster } = p.team;
      const section = rosterSection(p.html);
      const items = listItems(section);
      expect(items.length, p.path).toBe(roster.rows.length);
      // What ties a player to her school is the club page's to show, never this list's.
      expect(textOf(section), p.path).not.toMatch(/Sources?:/);
      roster.rows.forEach((row, i) => {
        const item = items[i];
        // The number column is there when any row of the list has a number; a row with none says so to a screen reader.
        const number = roster.numberChars === 0 ? '' : row.number !== null ? `Number ${row.number} ` : '— No number listed ';
        if (row.number !== null) numbered += 1;
        // The lines under the name, in the school rosters' order: the commitment, then her own pages.
        const lines = [
          ...(row.commitment ? [row.commitment.college.href === null ? `${row.commitment.label}: ${row.commitment.college.name}` : `${row.commitment.label}: ${row.name}’s ${row.commitment.srLabel}: ${row.commitment.college.name}${row.commitment.sport ? ` (${row.commitment.sport})` : ''}`] : []),
          // An outside link says it opens in a new tab (src/site/ui/ExternalLink).
          ...row.profiles.map((x) => `${row.name}’s ${x.label} (opens in a new tab)`),
        ].join(' ');
        for (const x of row.profiles) expect(item, `${p.path} ${row.key}`).toContain(`href="${x.url}"`);
        if (row.player) {
          expect(item, `${p.path} ${row.key}`).toContain(`href="${row.player.school.href}"`);
          expect(textOf(item), `${p.path} ${row.key}`).not.toContain(row.player.status);
          expect(textOf(item), `${p.path} ${row.key}`).toBe([`${number}${row.player.name}`, `${row.player.school.name} roster`, ...row.player.facts, ...(lines ? [lines] : [])].join(' '));
        } else {
          plainItems += 1;
          // A club person's high school, as her own pages name it (DESIGN §47): a covered school links its page.
          // Her class with it, where her pages give one: no school roster of this site lists her.
          const school =
            row.school === null ? '' : ` High school: ${row.school.name}${row.school.place ? ` (${row.school.place})` : ''}${row.school.classOf !== null ? ` Class of ${row.school.classOf}` : ''}`;
          if (row.school?.href) expect(item, `${p.path} ${row.key}`).toContain(`href="${row.school.href}"`);
          if (lines === '' && row.school?.href == null) expect(item, `${p.path} ${row.key}`).not.toContain('<a ');
          expect(textOf(item), `${p.path} ${row.key}`).toBe(`${number}${row.name}${school}${lines ? ` ${lines}` : ''}`);
        }
      });
    }
    expect(plainItems).toBeGreaterThan(1000);
    expect(numbered).toBeGreaterThan(1000);
  });

  it('shows a tracked player the recruiting pages and the commitment her school’s roster shows', () => {
    let withPages = 0;
    let committed = 0;
    for (const p of pages) {
      for (const row of p.team.roster.rows) {
        if (!row.player) continue;
        const hers = schoolRecruiting(row.player.key);
        expect(row.profiles, `${p.path} ${row.name}`).toEqual(hers.profiles);
        expect(row.commitment?.college.name ?? null, `${p.path} ${row.name}`).toBe(hers.college);
        // Her commitment links her row on /commits.
        if (row.commitment) expect(row.commitment.college.href, `${p.path} ${row.name}`).toMatch(/^\/commits#/);
        if (row.profiles.length > 0) withPages += 1;
        if (row.commitment) committed += 1;
      }
    }
    expect(withPages).toBeGreaterThan(100);
    expect(committed).toBeGreaterThan(0);
  });

  it('shows any other player her own pages, school and commitment as the club people’s index files them, then her club list’s page by the rule', () => {
    const kept = recruiting.clubRecruiting();
    const copy = rosters.leagueRosters();
    const index = people.clubPlayerIndex();
    let withSchool = 0;
    let withPages = 0;
    let committed = 0;
    for (const p of pages) {
      const [, , slug, season, team] = p.path.split('/');
      const events = view.teamInSeason(slug, season, team);
      const ages = events.flatMap(({ entry, team: t }) => t.rows.flatMap((r) => entry.file.ageGroups.find((a) => a.id === r.ageGroupId)?.ages ?? []));
      const listed = rosterOfRows(copy, season, p.rowIds).players;
      const found = recruitingOf(kept, events[0].team.clubSlug, classesOfTeam(season, ages), listed.map((x) => x.name));
      for (const row of p.team.roster.rows) {
        if (row.player) continue;
        const hers = found.get(nameKey(row.name));
        const at = listed.find((x) => nameKey(x.name) === nameKey(row.name))!;
        const person = at.urls.map((u) => index.of(u, at.name)).find((x) => x !== null) ?? null;
        const pages = [...(person?.accounts ?? [])];
        if (hers && !pages.some((a) => a.url === hers.url)) pages.push({ platform: 'sportsrecruits', url: hers.url });
        expect(row.profiles, `${p.path} ${row.name}`).toEqual(profileLinksOf(pages.map((a) => ({ platform: a.platform as 'hudl', url: a.url, classOf: null, note: null }))));
        expect(row.commitment?.college.name ?? null, `${p.path} ${row.name}`).toBe(person?.commitment ?? hers?.commitment ?? null);
        expect(row.school?.name ?? null, `${p.path} ${row.name}`).toBe(person?.school ? (person.school.team ? row.school!.name : person.school.name) : null);
        expect(row.school?.href ?? null, `${p.path} ${row.name}`).toBe(person?.school?.team ? `/teams/${person.school.team}` : null);
        // No row on /commits: the college is plain text.
        if (row.commitment) expect(row.commitment.college.href, `${p.path} ${row.name}`).toBeNull();
        if (row.profiles.length > 0) withPages += 1;
        if (row.commitment) committed += 1;
        if (row.school) withSchool += 1;
      }
      expect(p.team.roster.withPageSchool, p.path).toBe(p.team.roster.rows.filter((r) => r.school !== null).length);
      expect(p.team.roster.recruiting, p.path).toBe(p.team.roster.rows.some((r) => r.profiles.length > 0 || r.commitment !== null));
    }
    // The committed files: the clubs with a public list do reach their teams' pages.
    expect(withPages).toBeGreaterThan(100);
    expect(committed).toBeGreaterThan(0);
    // ... and the club people's own pages name a high school for some of their players.
    expect(withSchool).toBeGreaterThan(0);
  });

  it('gives each player the number the league roster gives her, a tracked player her roster row’s', () => {
    const copy = rosters.leagueRosters();
    let trackedNumbered = 0;
    for (const p of pages) {
      const { roster } = p.team;
      const kept = rosterOfRows(copy, p.season, p.rowIds);
      expect(roster.numberChars, p.path).toBe(Math.max(0, ...roster.rows.map((r) => r.number?.length ?? 0)));
      // The page's numbers are the roster's, no more of any than the roster has.
      const have = new Map<string, number>();
      for (const k of kept.players) if (k.number !== null) have.set(String(k.number), (have.get(String(k.number)) ?? 0) + 1);
      for (const row of roster.rows) {
        if (row.number === null) continue;
        expect(have.get(row.number) ?? 0, `${p.path} ${row.name} ${row.number}`).toBeGreaterThan(0);
        have.set(row.number, have.get(row.number)! - 1);
        if (row.player) {
          trackedNumbered += 1;
          // Hers is the number of a roster row of her name.
          expect(kept.players.some((k) => String(k.number) === row.number), `${p.path} ${row.name}`).toBe(true);
        } else {
          expect(kept.players.some((k) => nicknameInQuotes(k.name) === row.name && String(k.number) === row.number), `${p.path} ${row.name}`).toBe(true);
        }
      }
      // Every number of the roster is on the page.
      expect([...have.values()].every((n) => n === 0), p.path).toBe(true);
    }
    expect(trackedNumbered).toBeGreaterThan(100);
  });

  it('shows a tracked player’s position on her high school roster, where it has one, after her grade', () => {
    let withPosition = 0;
    for (const p of pages) {
      for (const row of p.team.roster.rows) {
        if (!row.player) continue;
        const position = positionOf(row.player.key);
        if (position === null) continue;
        withPosition += 1;
        expect(row.player.facts, `${p.path} ${row.name}`).toContain(position);
      }
    }
    expect(withPosition).toBeGreaterThan(100);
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
      // A tracked player's school and a club person's (DESIGN §47) alike.
      const schooled = roster.withSchool + roster.withPageSchool;
      if (schooled > 0) expect(head, p.path).toContain(`${schooled} with a high school listed`);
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
      expect(text.includes('For any other player, a high school is the one her own public recruiting pages name'), p.path).toBe(roster.withPageSchool > 0);
      expect(text, p.path).toContain(roster.withSchool > 0 ? `A high school is shown for a player on the ${ROSTERS} this site tracks` : `No player on the ${ROSTERS} this site tracks is linked to this team.`);
      // The evidence of a school link is the club page's, which the note links.
      if (roster.withSchool > 0) {
        expect(text, p.path).toContain('the club’s page lists the public pages behind each link.');
        expect(rosterSection(p.html), p.path).toContain(`href="${p.team.club.href}"`);
      }
      const says = text.includes('A recruiting page is the player’s own public profile, and a commitment is one a public page reports.');
      expect(says, p.path).toBe(roster.recruiting);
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
    const made = (players: string[], lastListed: string | null = null, numbers: (number | null)[] = []) => {
      const team = {
        url: 'https://tm2sign.com/api/public/scheduler-teams/1/roster',
        players: players.map((name, i) => ({ firstName: name.split(' ')[0], lastName: name.split(' ').slice(1).join(' '), name, number: numbers[i] ?? null })),
        lastListed,
      };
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

    it('a tracked player has her roster row’s number, any other her own; with no number on the roster there is no column', () => {
      const { p, events } = sample();
      const [first, second] = p.team.players;
      const roster = view.seasonRoster(events, made(['Aaa Aardvark', first.name.toUpperCase(), 'Zed Zzyzx'], null, [0, 12, null]));
      const numberOf = (name: string) => roster.rows.find((r) => r.name === name)!.number;
      expect(numberOf('Aaa Aardvark')).toBe('0');
      expect(numberOf(first.name)).toBe('12');
      expect(numberOf('Zed Zzyzx')).toBeNull();
      // The roster does not list the second tracked player: she has no number here, never her high school's.
      expect(numberOf(second.name)).toBeNull();
      expect(roster.numberChars).toBe(2);
      expect(view.seasonRoster(events, made(['Aaa Aardvark', first.name])).numberChars).toBe(0);
    });

    it('orders by number, then by name; a player with no number, tracked or not, comes after the numbered ones', () => {
      const { p, events } = sample();
      const [first, second] = p.team.players;
      const roster = view.seasonRoster(events, made(['Zed Zzyzx', 'Aaa Aardvark', first.name, 'Bea Blank', 'Mia Middle'], null, [3, 10, 7, null, 7]));
      const head = roster.rows.slice(0, 4).map((r) => [r.number, r.name]);
      // 3, then the two 7s (by name between them), then 10.
      expect(head[0]).toEqual(['3', 'Zed Zzyzx']);
      expect(head.slice(1, 3).map((x) => x[0])).toEqual(['7', '7']);
      expect(head.slice(1, 3).map((x) => x[1]).sort()).toEqual([first.name, 'Mia Middle'].sort());
      expect(head[3]).toEqual(['10', 'Aaa Aardvark']);
      // No number: the roster's own row and the tracked players it does not list, by name among themselves.
      const tail = roster.rows.slice(4);
      expect(tail.every((r) => r.number === null)).toBe(true);
      expect(tail.map((r) => r.name)).toContain('Bea Blank');
      expect(tail.map((r) => r.name)).toContain(second.name);
    });

    it('gives a player of no tracked roster her club list’s page and commitment, by the rule alone', () => {
      const { p, events } = sample();
      const [first] = p.team.players;
      const club = events[0].team.clubSlug!;
      const ages = events.flatMap(({ entry, team: t }) => t.rows.flatMap((r) => entry.file.ageGroups.find((a) => a.id === r.ageGroupId)?.ages ?? []));
      const classes = classesOfTeam(events[0].entry.season, ages)!;
      const url = (id: string) => `https://my.sportsrecruits.com/athlete/${id}`;
      const list = (players: { club?: string; name: string; classYear: number; id: string; commitment?: string }[]) =>
        indexClubRecruiting({
          builtBy: 'a test',
          fetchedAt: '2026-12-13T00:00:00.000Z',
          notes: [],
          lists: [],
          players: players.map((x) => ({ club: x.club ?? club, name: x.name, classYear: x.classYear, url: url(x.id), ...(x.commitment ? { commitment: x.commitment } : {}) })),
        });
      const roster = (kept: ReturnType<typeof list>) => view.seasonRoster(events, made(['Aaa Aardvark', first.name, 'Zed Zzyzx']), kept);
      const rowOf = (r: ReturnType<typeof roster>, name: string) => r.rows.find((x) => x.name === name)!;

      // The list's spelling of her name, whatever its case; a commitment only where the list player has one.
      const found = roster(list([{ name: 'AAA AARDVARK', classYear: classes.first, id: 'aaa_aardvark', commitment: 'Example University' }, { name: 'Zed Zzyzx', classYear: classes.last, id: 'zed_zzyzx' }]));
      expect(rowOf(found, 'Aaa Aardvark').profiles).toEqual([{ label: 'SportsRecruits profile', url: url('aaa_aardvark') }]);
      expect(rowOf(found, 'Aaa Aardvark').commitment).toEqual({ label: 'Committed', srLabel: 'college commitment', college: { name: 'Example University', href: null }, sport: null });
      expect(rowOf(found, 'Zed Zzyzx').profiles).toEqual([{ label: 'SportsRecruits profile', url: url('zed_zzyzx') }]);
      expect(rowOf(found, 'Zed Zzyzx').commitment).toBeNull();
      expect(found.recruiting).toBe(true);

      // Not hers: a class the team does not admit, a name the list gives twice, another club's list.
      const older = roster(list([{ name: 'Aaa Aardvark', classYear: classes.first - 1, id: 'aaa_aardvark' }]));
      expect(rowOf(older, 'Aaa Aardvark').profiles).toEqual([]);
      const younger = roster(list([{ name: 'Aaa Aardvark', classYear: classes.last + 1, id: 'aaa_aardvark' }]));
      expect(rowOf(younger, 'Aaa Aardvark').profiles).toEqual([]);
      const twice = roster(list([{ name: 'Aaa Aardvark', classYear: classes.first, id: 'aaa_aardvark' }, { name: 'Aaa Aardvark', classYear: classes.first, id: 'aaa_aardvark2' }]));
      expect(rowOf(twice, 'Aaa Aardvark').profiles).toEqual([]);
      const elsewhere = roster(list([{ club: 'another-club', name: 'Aaa Aardvark', classYear: classes.first, id: 'aaa_aardvark' }]));
      expect(rowOf(elsewhere, 'Aaa Aardvark').profiles).toEqual([]);

      // A tracked player's pages are her school row's, never the list's.
      const none = roster(list([]));
      const tracked = roster(list([{ name: first.name, classYear: classes.first, id: 'not_hers', commitment: 'Example University' }]));
      expect(rowOf(tracked, first.name).profiles).toEqual(rowOf(none, first.name).profiles);
      expect(rowOf(tracked, first.name).commitment).toEqual(rowOf(none, first.name).commitment);
      expect(rowOf(tracked, first.name).profiles.map((x) => x.url)).not.toContain(url('not_hers'));
    });

    it('gives a club person her school, class, pages and commitment as the club people’s index files them, and a tracked player none of it', () => {
      const { p, events } = sample();
      const [first] = p.team.players;
      const url = 'https://tm2sign.com/api/public/scheduler-teams/1/roster';
      const empty = indexClubRecruiting({ builtBy: 'a test', fetchedAt: '2026-12-13T00:00:00.000Z', notes: [], lists: [], players: [] });
      const index = indexClubPlayers({
        builtBy: 'a test',
        notes: [],
        rows: { [url]: { aaaaardvark: 'p0000000001', zedzzyzx: 'p0000000002', [nameKey(first.name)]: 'p0000000003' } },
        people: {
          p0000000001: { school: ['Mitty', null, null, 'mitty'], commitment: null, classOf: 2028, accounts: [['hudl', 'https://www.hudl.com/profile/1']] },
          p0000000002: { school: ['Redwood High School', 'Larkspur', 'CA', null], commitment: 'Example University', classOf: null, accounts: [['prepdig', 'https://prepdig.com/player/zed-zzyzx/'], ['sportsrecruits', 'https://my.sportsrecruits.com/athlete/zed_zzyzx']] },
          p0000000003: { school: ['Elsewhere High School', null, null, null], commitment: 'Not Hers College', classOf: 2027, accounts: [['hudl', 'https://www.hudl.com/profile/3']] },
        },
      });
      const roster = view.seasonRoster(events, made(['Aaa Aardvark', first.name, 'Zed Zzyzx', 'Bea Blank']), empty, index);
      const rowOf = (name: string) => roster.rows.find((x) => x.name === name)!;
      // Her class as her pages give it, with the school: no school roster of the site lists her.
      expect(rowOf('Aaa Aardvark').school).toEqual({ name: 'Archbishop Mitty', href: '/teams/mitty', slug: 'mitty', place: null, classOf: 2028 });
      expect(rowOf('Aaa Aardvark').profiles).toEqual([{ label: 'Hudl profile', url: 'https://www.hudl.com/profile/1' }]);
      expect(rowOf('Zed Zzyzx').school).toEqual({ name: 'Redwood High School', href: null, slug: null, place: 'Larkspur, CA', classOf: null });
      // In the school rosters' order: SportsRecruits before Prep Dig.
      expect(rowOf('Zed Zzyzx').profiles.map((x) => x.label)).toEqual(['SportsRecruits profile', 'Prep Dig profile']);
      expect(rowOf('Zed Zzyzx').commitment?.college).toEqual({ name: 'Example University', href: null });
      expect(rowOf('Bea Blank').school).toBeNull();
      // A tracked player's row is her school row's: the index is never read for her.
      expect(rowOf(first.name).school).toBeNull();
      expect(rowOf(first.name).profiles.map((x) => x.url)).not.toContain('https://www.hudl.com/profile/3');
      expect(roster.withPageSchool).toBe(2);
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

  it('reads no roster and no recruiting file, and makes no team page', async () => {
    const view = await import('../../../../src/site/features/club-season/league-view');
    const { leagueRosters } = await import('../../../../src/store/clubs/league-rosters');
    const { clubRecruiting } = await import('../../../../src/store/clubs/club-recruiting');
    expect(view.teamParams()).toEqual([]);
    expect(leagueRosters().fetchedAt).toBeNull();
    expect(clubRecruiting().fetchedAt).toBeNull();
    expect(clubRecruiting().ofClub('academy-volleyball')).toEqual([]);
    const { clubPlayerIndex } = await import('../../../../src/store/clubs/club-player-index');
    expect(clubPlayerIndex().of('https://tm2sign.com/api/public/scheduler-teams/1/roster', 'Ann Lee')).toBeNull();
  });
});
