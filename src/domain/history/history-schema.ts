/**
 * The Zod contract for data/field-hockey/history-2025-26.json — the prior-season archive (DESIGN §3.9): every
 * league of src/catalog/leagues/leagues.ts with its final standings and awards from an official source, or the
 * reason it has none.
 *
 * Separate from src/store/history/history.ts (the read API, which imports and validates the file at module
 * scope) so scripts/season/build-history.ts can validate the file it is about to write without importing
 * the one it is about to overwrite — the same split as src/domain/players/rosters-schema.ts / src/store/players/rosters.ts.
 */

import { z } from 'zod';

import { LEAGUE_IDS, divisionsOf, getLeague } from '../../catalog/leagues/leagues';
import { dateKey, slugId } from '../../core/schema-primitives';
import { SPORT } from '../../catalog/sports/current';
import { TEAMS, teamsInLeague } from '../../catalog/teams/teams';
import type { LeagueId } from '../../model/ids';

/**
 * The archive is league-aware: every league of src/catalog/leagues/leagues.ts has an entry, and each entry is
 * validated against ITS league's registry (slugs) and divisions. A league either has final
 * standings from an official source ('available') or says, with the reason, that it has none
 * ('unavailable'). There is no third state: a league missing from the file fails validation, so a
 * league cannot silently drop off the page.
 */
function leagueSchema(leagueId: LeagueId) {
  const slugs: ReadonlySet<string> = new Set(teamsInLeague(leagueId).map((t) => t.slug));
  const divisions: ReadonlySet<string> = new Set(divisionsOf(leagueId).map((d) => d.id));
  const teamSlug = slugId.refine((slug) => slugs.has(slug), `not a registry slug of league ${leagueId}`);
  /**
   * A row or a listed player may be keyed to a team of another league of this build: a school that has changed
   * leagues since (Presentation, in the WCAL in 2025-26 and in the WBAL's Foothill now, in the soccer and
   * volleyball builds). Its builder names each such school (src/ingest/history/league-documents.ts
   * `formerMembers`), so no other row lets a stray school through; the page says it moved.
   */
  const buildSlugs: ReadonlySet<string> = new Set(TEAMS.map((t) => t.slug));
  const anyTeamSlug = slugId.refine((slug) => buildSlugs.has(slug), 'not a registry slug of this build');
  const rowSlug = leagueId === 'scval' || leagueId === 'bval' ? teamSlug : anyTeamSlug;
  /**
   * A division id: one of the league's divisions now, or one of the season's own that it no longer has
   * (`seasonAlignment.pastDivisions`, BVAL boys basketball's 2025-26 Santa Teresa North and South). Which of the
   * two it may be is the entry's to say, so membership is checked on the entry (`knownDivisions` below).
   */
  const division = slugId;

  const row = z
    .object({
      /** The source's own finish order ("SCHOOL by finish" / the sheet's "Place"). Never recomputed. */
      place: z.number().int().min(1),
      /**
       * Verbatim source spelling, e.g. "St. Francis" where the registry says "Saint Francis". Kept
       * as provenance; the page prints the registry name (src/store/history/history.ts historySchoolName).
       */
      name: z.string().min(1),
      slug: rowSlug.nullable(),
      leagueRecord: z.string().regex(/^\d+-\d+(-\d+)?$/),
      w: z.number().int().min(0),
      l: z.number().int().min(0),
      /** null = the source printed no ties field (BVAL's Sobrato "4-6"): unpublished, not 0. */
      t: z.number().int().min(0).nullable(),
      /** The overall record as published, or null when the source has none (SCVAL's column is empty). */
      overallRecord: z
        .string()
        .regex(/^\d+-\d+(-\d+)?$/)
        .nullable(),
    })
    .refine(
      (r) =>
        r.leagueRecord === (r.t === null ? `${r.w}-${r.l}` : `${r.w}-${r.l}-${r.t}`) ||
        // SCVAL's parser has always stored a two-part PDF record ("2-10") with t: 0. That file is
        // unchanged; every other league must say null for a record with no ties field, unless the sport has no
        // ties to leave out (basketball, volleyball: a game cannot end level, so "12-0" is the whole record).
        ((leagueId === 'scval' || !SPORT.scoring.allowsTies) && r.t === 0 && r.leagueRecord === `${r.w}-${r.l}`),
      'leagueRecord does not match w/l/t',
    );

  const player = z.object({
    player: z.string().min(1),
    school: z.string().min(1),
    slug: rowSlug.nullable(),
    /** null = the source left the cell empty. */
    position: z.string().nullable(),
    /** null = the document's year cell is not a grade (SCVAL girls volleyball 2025-26: one JV row prints "7"). */
    year: z.number().int().min(9).max(12).nullable(),
  });

  const awards = z.object({
    division,
    level: z.enum(['varsity', 'jv']),
    /** `value` is the source's right-hand side as written; the documents write it differently. */
    overall: z.array(z.object({ award: z.string().min(1), value: z.string().min(1) })),
    firstTeam: z.array(player),
    secondTeam: z.array(player),
    /** A third team, where the document names one (SCVAL's 2025-26 boys basketball lists 1st, 2nd and 3rd). */
    thirdTeam: z.array(player).optional(),
    honorableMention: z.array(player),
  });

  const available = z
    .object({
      status: z.literal('available'),
      league: z.string(),
      provenance: z.discriminatedUnion('source', [
        z.object({
          source: z.literal('scval-pdf'),
          builtBy: z.string(),
          standingsPdf: z.string().url(),
          allLeaguePdf: z.string().url(),
          extraction: z.string(),
          notes: z.array(z.string()),
        }),
        z.object({
          /**
           * SCVAL's standings PDF and one all-league PDF per division (or one per division and level), as
           * scval.com posts them for every sport but field hockey: the standings rows parsed from the PDF's
           * text, the awards transcribed by hand from data/<sport>/official/scval-all-league-2025-26.json.
           */
          source: z.literal('scval-documents'),
          builtBy: z.string(),
          standingsPdf: z.string().url(),
          /** division -> level -> the all-league PDF, or null when none was published. */
          allLeaguePdfs: z.record(division, z.object({ varsity: z.string().url().nullable(), jv: z.string().url().nullable() })),
          /** The day the PDFs were read. */
          retrievedOn: dateKey,
          extraction: z.string(),
          notes: z.array(z.string()),
        }),
        z.object({
          /**
           * A league's own final standings and all-league teams, as it publishes them (the WCAL's two PDFs on
           * wcalsports.org, the WBAL's two pages on hs.wbalsports.org), transcribed by hand into
           * data/<sport>/official/<league>-2025-26.json (src/ingest/history/league-documents.ts).
           */
          source: z.literal('league-documents'),
          builtBy: z.string(),
          /** The site the documents are on ("wcalsports.org"), as the page's source line names it. */
          publisher: z.string().min(1),
          /** 'pdf' for a PDF, 'page' for a web page: how the page labels the link. */
          standings: z.object({ url: z.string().url(), kind: z.enum(['pdf', 'page']) }),
          allLeague: z.object({ url: z.string().url(), kind: z.enum(['pdf', 'page']) }).nullable(),
          /** The day the documents were read. */
          retrievedOn: dateKey,
          extraction: z.string(),
          notes: z.array(z.string()),
        }),
        z.object({
          source: z.literal('bval-sheet'),
          builtBy: z.string(),
          /** The official Google Sheet of final standings (the CSV export is what the build reads). */
          standingsSheet: z.string().url(),
          /** The same sheet as a reader opens it: what the page links. */
          standingsSheetView: z.string().url(),
          /** The bval.org page that links it. */
          standingsIndex: z.string().url(),
          /** division -> the official all-league document, or null when there is none. */
          allLeagueDocs: z.record(division, z.string().url().nullable()),
          /** The day the sheet and documents were read. */
          retrievedOn: dateKey,
          extraction: z.string(),
          /**
           * What the page says of JV, one sentence a reader is given: the sheets differ (field hockey's and girls
           * soccer's rank too few JV teams to publish a table; boys basketball's and girls volleyball's rank every one).
           */
          jvNote: z.string().min(20),
          notes: z.array(z.string()),
        }),
      ]),
      /**
       * Present when the season's divisions are not this site's current alignment of the league (BVAL's winter
       * sports and girls volleyball realigned for 2026-27): its divisions are then the season's own, some of the
       * league's current ones (by the same id and name) and `pastDivisions`, the ones it no longer has. Absent,
       * the entry has every current division exactly once.
       */
      seasonAlignment: z.object({ pastDivisions: z.array(slugId) }).optional(),
      divisions: z.array(
        z.object({
          division,
          label: z.string(),
          standings: z.object({ varsity: z.array(row), jv: z.array(row) }),
          awards: z.object({ varsity: awards.nullable(), jv: awards.nullable() }),
        }),
      ),
    })
    .refine(
      (h) => (h.seasonAlignment?.pastDivisions ?? []).every((d) => !divisions.has(d)),
      `a past division of ${leagueId} is one of its current divisions`,
    )
    .refine((h) => {
      const known = knownDivisions(h.seasonAlignment?.pastDivisions);
      const ids = h.divisions.map((d) => d.division);
      return (
        new Set(ids).size === ids.length &&
        ids.every((id) => known.has(id)) &&
        (h.seasonAlignment?.pastDivisions ?? []).every((id) => ids.includes(id)) &&
        Object.keys(allLeagueDocsOf(h.provenance)).every((id) => known.has(id)) &&
        h.divisions.every((d) => [d.awards.varsity, d.awards.jv].every((a) => a === null || a.division === d.division))
      );
    }, `a division is unknown to ${leagueId}, repeated, or keyed under another division`)
    .refine(
      (h) => h.seasonAlignment !== undefined || h.divisions.length === divisions.size,
      `expected each of the ${divisions.size} division(s) of ${leagueId} exactly once`,
    )
    // Places must be 1..n with no gaps, or the table would render a hole. A source that ranks teams level (BVAL's
    // sheets print "2, 2, 4"; the WBAL prints one place for both and leaves the next row's blank) gives each the
    // first's place, and the row after them takes its own row number again: standard competition ranking.
    .refine(
      (h) =>
        h.divisions.every((d) =>
          [d.standings.varsity, d.standings.jv].every((rows) =>
            rows.every((r, i) => r.place === i + 1 || (i > 0 && r.place === rows[i - 1].place)),
          ),
        ),
      'standings places are not 1..n in order (a shared place repeats the one above it)',
    )
    .refine(
      (h) => h.divisions.every((d) => d.standings.varsity.length > 0),
      'an available league needs varsity standings in every division',
    );

  const unavailable = z.object({
    status: z.literal('unavailable'),
    league: z.string(),
    /** Why there is nothing to show, in words a reader can be given. */
    reason: z.string().min(20),
    /** The day we last looked. */
    checkedOn: dateKey,
    /** What we looked at, so the claim is checkable. */
    checked: z.array(z.string().min(1)).min(1),
    /**
     * Official documents the league did publish for the season that are not final standings (MCAL's
     * 2025 all-league team). The page links them from the card; nothing in them is stored, since
     * there is no awards-only state: an entry is either a league's final standings or unavailable.
     */
    alsoPublished: z.array(z.object({ label: z.string().min(1), url: z.string().url() })).optional(),
  });

  return z.discriminatedUnion('status', [available, unavailable]);

  function knownDivisions(past: readonly string[] | undefined): ReadonlySet<string> {
    return new Set([...divisions, ...(past ?? [])]);
  }
}

/** The all-league document map of an entry's provenance, by division (none for SCVAL's single-PDF source). */
function allLeagueDocsOf(p: { source: string }): Record<string, unknown> {
  if ('allLeagueDocs' in p) return p.allLeagueDocs as Record<string, unknown>;
  if ('allLeaguePdfs' in p) return p.allLeaguePdfs as Record<string, unknown>;
  return {};
}

const leagueShape = Object.fromEntries(LEAGUE_IDS.map((l) => [l, leagueSchema(l)])) as Record<
  string,
  ReturnType<typeof leagueSchema>
>;

export const HistorySchema = z
  .object({
    season: z.string(),
    sport: z.string(),
    leagues: z.object(leagueShape).strict(),
  })
  .refine(
    (h) =>
      LEAGUE_IDS.every((l) => {
        const entry = (h.leagues as Record<string, { league: string }>)[l];
        return entry?.league === getLeague(l).name;
      }),
    'a league entry is not named after its registry league',
  );

type LeagueEntry = z.infer<ReturnType<typeof leagueSchema>>;
export type AvailableLeagueHistory = Extract<LeagueEntry, { status: 'available' }>;
export type UnavailableLeagueHistory = Extract<LeagueEntry, { status: 'unavailable' }>;
export type LeagueHistory = AvailableLeagueHistory | UnavailableLeagueHistory;
export type HistoryDivision = AvailableLeagueHistory['divisions'][number];
export type HistoryRow = HistoryDivision['standings']['varsity'][number];
export type HistoryAwards = NonNullable<HistoryDivision['awards']['varsity']>;
export type HistoryPlayer = HistoryAwards['firstTeam'][number];
export type History = z.infer<typeof HistorySchema>;
export type HistoryLevel = 'varsity' | 'jv';
