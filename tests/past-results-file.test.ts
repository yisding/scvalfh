/**
 * The committed archive of last season's results (data/field-hockey/past-results/, DESIGN §43, DATA-SOURCES §1.16c):
 * every edition validates and joins the site's clubs and club calendar, the loader's checks catch a bad join, the
 * TourneyMachine editions are the capture script's list, and the facts a reader relies on hold in each file.
 */

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  PAST_RESULTS_DIR,
  checkPastEditions,
  getPastEditions,
  getPastMissing,
  loadPastEdition,
  pastEditionForCalendarEvent,
  readPastEditions,
  pastEditionForPage,
  pastTeamsForClub,
  type PastEdition,
} from "../lib/past-results/past-results";
import { getClubEvents } from "../lib/players/club-events";
import { TM_EDITIONS } from "../scripts/lib/past-results-editions";
import { REPO } from "./helpers";

const DIR = path.join(REPO, PAST_RESULTS_DIR);
const editions = getPastEditions();

describe("the files", () => {
  it("are each loaded: every edition file in the folder, and nothing else", () => {
    const files = readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.slice(0, -".json".length))
      .sort();
    expect(editions.map((e) => e.id).sort()).toEqual(files);
    for (const id of files)
      expect(
        loadPastEdition(
          JSON.parse(readFileSync(path.join(DIR, `${id}.json`), "utf8")),
        ).id,
      ).toBe(id);
  });

  it("hold every TourneyMachine edition of the capture list", () => {
    for (const c of TM_EDITIONS) {
      const e = editions.find((x) => x.id === c.id);
      expect(e, c.id).toBeDefined();
      expect(e!.resultsUrl).toContain(c.tournamentId);
    }
  });

  it("are oldest first, each with a source quoted and a next edition on this site", () => {
    expect(editions.map((e) => e.start)).toEqual(
      [...editions.map((e) => e.start)].sort(),
    );
    for (const e of editions) {
      expect(e.sources.length, e.id).toBeGreaterThan(0);
      expect(e.next.calendarId !== null || e.next.href !== null, e.id).toBe(
        true,
      );
      expect(e.capturedOn >= (e.end ?? e.start), e.id).toBe(true);
    }
  });

  it("tie a team to a club only with a note saying how", () => {
    for (const e of editions) {
      const tied = e.divisions.some((d) =>
        d.teams.some((t) => t.club !== null),
      );
      if (tied) expect(e.clubNote, e.id).not.toBeNull();
    }
  });

  it("name no player: no field holds one", () => {
    const keys = new Set<string>();
    const walk = (v: unknown) => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") {
        for (const [k, x] of Object.entries(v)) {
          keys.add(k);
          walk(x);
        }
      }
    };
    walk(editions);
    for (const k of ["players", "roster", "rosters", "player", "gradYear"])
      expect(keys.has(k)).toBe(false);
  });
});

describe("read at build time, never imported", () => {
  function* sourceFiles(dir: string): Generator<string> {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) yield* sourceFiles(p);
      else if (/\.(ts|tsx|mts|js|mjs)$/.test(e.name)) yield p;
    }
  }
  /** An import, re-export, import() or require naming the folder, or a glob over data/. */
  const IMPORT =
    /(?:\bfrom|\bimport|\bimport\s*\(|\brequire\s*\()\s*['"`][^'"`]*past-results\/[^'"`]*['"`]|\bimport\.meta\.glob/;

  it("no module of the site or the scripts imports an edition file", () => {
    expect(
      IMPORT.test(
        "import x from '../../data/field-hockey/past-results/sunshine-showcase-2026.json';",
      ),
    ).toBe(true);
    expect(
      IMPORT.test(
        "const x = await import(`../data/field-hockey/past-results/${id}.json`);",
      ),
    ).toBe(true);
    expect(
      IMPORT.test(
        "import { getPastEditions } from '../lib/past-results/past-results';",
      ),
    ).toBe(true);
    const files = ["app", "components", "lib", "scripts"].flatMap((r) => [
      ...sourceFiles(path.join(REPO, r)),
    ]);
    expect(files.length).toBeGreaterThan(300);
    const offenders = files.filter((f) => {
      const text = readFileSync(f, "utf8");
      return text
        .split("\n")
        .some(
          (line) =>
            IMPORT.test(line) &&
            /data\/field-hockey\/past-results\//.test(line),
        );
    });
    expect(offenders).toEqual([]);
  });

  it("reads a folder holding the files, and refuses a root with none", () => {
    expect(readPastEditions(REPO).map((e) => e.id)).toEqual(
      editions.map((e) => e.id),
    );
    expect(() => readPastEditions(path.join(REPO, "tests"))).toThrow(
      /build time only/,
    );
  });
});

describe("the joins", () => {
  const base: PastEdition = editions[0];

  it("refuse a team tied to a club the site does not have", () => {
    const bad = structuredClone(base);
    bad.divisions[0].teams[0].club = "no-such-club";
    expect(() => checkPastEditions([bad])).toThrow(/no-such-club/);
  });

  it("refuse a calendar entry the club calendar does not have, and a repeated id", () => {
    const bad = structuredClone(base);
    bad.next.calendarId = "no-such-event";
    expect(() => checkPastEditions([bad])).toThrow(/no-such-event/);
    expect(() => checkPastEditions([base, base])).toThrow(/two editions/);
  });

  it("lead from a calendar entry to its own results or last year’s, and from an event page", () => {
    const ids = new Set(getClubEvents().map((e) => e.id));
    for (const e of editions) {
      if (e.calendarId) {
        expect(ids.has(e.calendarId)).toBe(true);
        expect(pastEditionForCalendarEvent(e.calendarId)).toEqual({
          edition: e,
          relation: "this",
        });
      }
      if (e.next.calendarId)
        expect(pastEditionForCalendarEvent(e.next.calendarId)?.relation).toBe(
          "previous",
        );
      if (e.next.href) expect(pastEditionForPage(e.next.href)?.id).toBe(e.id);
    }
    expect(
      pastEditionForCalendarEvent("roseville-league-fall-2026"),
    ).toBeNull();
  });

  it("list a club’s teams across editions", () => {
    const hawks = pastTeamsForClub("sf-hawks").map(
      (t) => `${t.edition.id} ${t.team.name}`,
    );
    expect(hawks).toEqual(
      expect.arrayContaining([
        "sunshine-showcase-2026 SF Hawks U16",
        "sunshine-showcase-2026 SF Hawks U19",
      ]),
    );
  });
});

describe("what a reader relies on", () => {
  it("the 2026 Sunshine Showcase: seven divisions, every champion, 308 teams and 808 games", () => {
    const e = editions.find((x) => x.id === "sunshine-showcase-2026")!;
    expect(e.divisions.map((d) => d.slug)).toEqual([
      "u10-co-ed",
      "u12-co-ed",
      "u14-co-ed",
      "u14-girls-11v11",
      "u14-girls-7v7",
      "u16-girls",
      "u19-girls",
    ]);
    expect(
      e.divisions.every((d) => d.placements.some((p) => p.place === 1)),
    ).toBe(true);
    expect(e.divisions.reduce((n, d) => n + d.teams.length, 0)).toBe(308);
    expect(e.divisions.reduce((n, d) => n + d.games.length, 0)).toBe(808);
  });

  it("a pool table’s figures agree with its games where the source prints both (the Spring Fling’s round robin)", () => {
    const d = editions.find((x) => x.id === "infinity-spring-fling-2026")!
      .divisions[0];
    for (const row of d.pools[0].rows) {
      const games = d.games.filter(
        (g) => g.stage === "pool" && g.sides.some((s) => s.team === row.team),
      );
      const side = (g: (typeof games)[number]) =>
        g.sides.findIndex((s) => s.team === row.team);
      expect(games.filter((g) => g.winner === side(g)).length, row.team).toBe(
        row.w,
      );
      expect(
        games.filter((g) => g.winner !== null && g.winner !== side(g)).length,
        row.team,
      ).toBe(row.l);
      expect(games.filter((g) => g.winner === null).length, row.team).toBe(
        row.t,
      );
      expect(
        games.reduce((n, g) => n + g.score![side(g)], 0),
        row.team,
      ).toBe(row.gf);
    }
  });

  it("the missing list names events, not editions the archive has, each with the pages read", () => {
    const series = new Set(editions.map((e) => e.series));
    for (const m of getPastMissing().events) {
      expect(series.has(m.series), m.series).toBe(false);
      expect(m.looked.length).toBeGreaterThan(0);
    }
  });
});
