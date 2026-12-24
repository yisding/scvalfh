/**
 * src/site/shared/players/player-anchors.ts and its two readers on the team page: every varsity roster row
 * carries a `player-…` id, and every player stats name that joins a roster row links it and prints
 * its grade and position.
 */

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import TeamPage from '../../../../app/teams/[slug]/page';
import { playerAnchors, playerFacts, type RosterEntry } from '../../../../src/site/shared/players/player-anchors';
import { buildPlayerStatsView } from '../../../../src/site/features/teams/player-stats-view';
import { getPlayerStats } from '../../../../src/store/players/player-stats';
import { getEnrichedTeamRoster, shownNameOf } from '../../../../src/store/players/rosters';
import { TEAMS } from '../../../../src/catalog/teams/teams';

async function render(slug: string): Promise<string> {
  const element = await TeamPage({ params: Promise.resolve({ slug }) } as never);
  return renderToStaticMarkup(element);
}

describe('playerAnchors', () => {
  /** A varsity row: its key, and the MaxPreps rows it answers to (none for a row only a school's list carries). */
  const p = (key: string, fullName: string, athleteIds: string[] = [key]) => ({ key, athleteIds, fullName });

  it("is the player's name in ASCII, a hyphen for every run of anything else", () => {
    const a = playerAnchors([
      p('a', 'Ana Ames'),
      p('b', 'Chloé Wall'),
      p('c', 'Sophie (Mai Lam) Vu'),
      p('d', 'Amelia "mimi" Scatena'),
      p('e', "Kate O'Neil-Smith"),
    ]);
    expect([...a.values()]).toEqual([
      'player-ana-ames',
      'player-chloe-wall',
      'player-sophie-mai-lam-vu',
      'player-amelia-mimi-scatena',
      'player-kate-o-neil-smith',
    ]);
  });

  it('numbers a repeated name in file order, and never takes a section id', () => {
    const a = playerAnchors([
      p('a', 'Mia Vega'),
      p('b', 'Mia Vega'),
      p('c', 'mia  vega'),
      p('e', 'Stats'),
      p('f', '?!'),
    ]);
    expect(Object.fromEntries(a)).toEqual({
      a: 'player-mia-vega',
      b: 'player-mia-vega-2',
      c: 'player-mia-vega-3',
      e: 'player-stats-2',
      f: 'player-unnamed',
    });
  });

  it('gives a row one anchor under its key and under every MaxPreps row it answers to; a school-list row has its key alone', () => {
    const a = playerAnchors([p('p1', 'Mia Vega', ['x', 'y']), p('p2', 'Jo Jones', [])]);
    expect(Object.fromEntries(a)).toEqual({ p1: 'player-mia-vega', x: 'player-mia-vega', y: 'player-mia-vega', p2: 'player-jo-jones' });
  });
});

describe('the team page links each player stats name to the player’s roster row, with its grade, position and shown name', () => {
  it('passes the anchors, and the name the roster row shows, through to every table row and goalkeeper', () => {
    const team = getPlayerStats().teams.find((t) => t.players.length > 0)!;
    const roster = new Map(
      team.players.flatMap((pl) =>
        pl.athleteId
          ? [[pl.athleteId, { anchor: `player-x-${pl.athleteId}`, facts: ['Junior', pl.fullName], shownName: `Row ${pl.athleteId}` }] as [string, RosterEntry]]
          : [],
      ),
    );
    const view = buildPlayerStatsView(team.slug, [], team, roster)!;
    const rows = [
      ...(view.scoring?.rows ?? []),
      ...(view.more?.rows ?? []),
      ...view.goalies,
      ...(view.tables ?? []).flatMap((t) => t.table.rows),
    ];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      // A joined line is named as its roster row shows the player; a line that joins none, by its name alone.
      const line = team.players.find((pl) => (pl.athleteId ? `Row ${pl.athleteId}` : shownNameOf(pl.fullName, team.slug)) === row.name)!;
      expect(line, row.name).toBeDefined();
      expect(row.href, row.name).toBe(line.athleteId ? `#player-x-${line.athleteId}` : undefined);
      expect(row.facts, row.name).toEqual(line.athleteId ? ['Junior', line.fullName] : undefined);
    }
    // No roster rows, no links and no facts.
    const bare = buildPlayerStatsView(team.slug, [], team, new Map())!;
    const bareRows = [...(bare.scoring?.rows ?? []), ...bare.goalies, ...(bare.tables ?? []).flatMap((t) => t.table.rows)];
    expect(bareRows.every((r) => r.href === undefined && r.facts === undefined)).toBe(true);
    expect(bareRows.every((r) => team.players.some((pl) => shownNameOf(pl.fullName, team.slug) === r.name))).toBe(true);
  });

  it('every in-page player link lands on a roster row of that page, and every id is unique', async () => {
    let links = 0;
    for (const team of TEAMS) {
      const html = await render(team.slug);
      const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(ids).size, `${team.slug}: duplicate id`).toBe(ids.length);
      const rosterIds = new Set(
        [...html.matchAll(/<li id="(player-[^"]+)" class="sx-target/g)].map((m) => m[1]),
      );
      for (const m of html.matchAll(/<a href="#(player-[^"]+)" class="sx-teamlink">/g)) {
        expect(rosterIds.has(m[1]), `${team.slug}: #${m[1]}`).toBe(true);
        links += 1;
      }
    }
    // The join works on the committed data: stat lines do link their roster rows.
    expect(links).toBeGreaterThan(0);
  });

  it("prints under each linked name the grade and position that player's roster row has", () => {
    let withFacts = 0;
    for (const team of TEAMS) {
      const roster = getEnrichedTeamRoster(team.slug)!;
      const anchors = playerAnchors(roster.players);
      const view = buildPlayerStatsView(team.slug);
      if (!view) continue;
      const rows = [...(view.scoring?.rows ?? []), ...(view.more?.rows ?? []), ...view.goalies, ...(view.tables ?? []).flatMap((t) => t.table.rows)];
      for (const row of rows) {
        if (!row.href) continue;
        const player = roster.players.find((pl) => pl.athleteId !== null && `#${anchors.get(pl.athleteId)}` === row.href)!;
        expect(row.facts, `${team.slug}: ${row.name}`).toEqual(playerFacts(player));
        if (row.facts!.length > 0) withFacts += 1;
      }
    }
    expect(withFacts).toBeGreaterThan(0);
  });
});
