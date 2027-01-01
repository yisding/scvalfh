/**
 * The Zod contract for data/field-hockey/national-clubs.json, the one list of the field hockey clubs outside this
 * site's own California club pages (DESIGN §56): the clubs the tournament pages name (/festival, /shootingstar,
 * /nitq, /winterescape) and the clubs the national club rating ranks (DESIGN §52).
 *
 * TourneyMachine and the other result pages name teams, not clubs ('U14 Gateway Red Stars', 'AGH U16 2'), so which
 * club a team plays for is research, written by hand like data/field-hockey/clubs.json. A club lists lower-case
 * `match` prefixes, and a team joins the club whose prefix is the longest one its name starts with, at a word
 * boundary, after a leading age token (src/domain/tournaments/national-club-match.ts). `teams` settles a name no prefix
 * can for the rating: a team tied by a page to a club, or left out (`club: null`) because none ties it.
 *
 * **A club.** `name` is the one name every page prints, chosen by the rule of DESIGN §76.13. `state` and `usafh` are as
 * USA Field Hockey's December 2026 rankings list the club, and `alsoNamed` holds what else it goes by, for the search.
 * `aliases` are the slugs the club had before (its tournament pages' old URLs). A club with `programOf` is a team or
 * program of another club ('NorCal Wolves', a NorCal Impact team): it has pages of its own, and the rating counts its
 * games as the parent's. A **joint squad** (§51.3) is a club with `joint.members`. With `together` the squad and its
 * members are one: their teams are its sides in the rating, and its teams are listed on their pages. Without, each is a
 * club of its own at both (§52.2).
 *
 * A club has a page for the teams it has at the tournaments here. A `listed` club has one without any (DESIGN §82): a
 * youth club whose own site says it is running, with no team tied to it yet.
 *
 * The profile facts (`region`, `california`, `norCal`, `siteClub`, `website`, `description`) are each claimed only
 * with `evidence`: the page it was read from and the words it says.
 *
 * **An event** (`events`, keyed by the event's data name: festival, shootingstar, nitq, winterescape) lists the clubs
 * researched for it (`clubs`); a team at the event matches only those clubs, and a team none matches gets an automatic
 * club of its own name (src/store/tournaments/live-event-files.ts). `overrides` holds what is true of a club at that
 * event alone: extra prefixes (which win over another listed club's prefix there) and notes on its teams. Its name,
 * region, website and description are its entry's at every event: every page of a club says one thing of it (DESIGN
 * §74.1). `teams` ties a team name at the event to a listed club, or to none.
 *
 * Invariants (one file-level `superRefine`):
 *   1. club slugs and aliases are unique together;
 *   2. a prefix is lower case, trimmed and single-spaced, and belongs to one club (an event's own prefixes win at that
 *      event); a club with no prefix of its own is matched by an event's prefix, a `teams` entry or as a joint squad;
 *   3. a USA Field Hockey name belongs to one club;
 *   4. a joint squad's members are clubs, not joint squads, and in at most one joint squad each;
 *   5. a `programOf` names a club that is no program itself and no joint squad;
 *   6. a `teams` name is listed once, its clubs are clubs, and `clubAt` names only events of its `events`;
 *   7. a Northern California club is a California club; a region, California flag, siteClub, website or description
 *      cites at least one piece of evidence; a description is at most 25 words;
 *   8. an event lists a club once, overrides only a club it lists, and ties a team only to a club it lists;
 *   9. a club with a `siteClub` has no website or description here: data/field-hockey/clubs.json has them, once (DESIGN
 *      §75.2);
 *  10. a `listed` club has a state, a website and a description, which are all its page may have to say, and is no
 *      program, joint squad or `siteClub`.
 * That every siteClub names a club in data/field-hockey/clubs.json is checked by
 * src/domain/tournaments/national-club-registry.ts, which can see the clubs; this file cannot.
 *
 * Pure: no filesystem, so the site bundle imports it.
 */

import { z } from 'zod';

import { calendarDateKey, httpUrl, httpsUrl, slugId } from '../../core/schema-primitives';
import { US_STATE_NAMES } from '../../core/us-states';

const text = z.string().min(1);

/** http is allowed alongside https: a few clubs' own sites serve no https (UPRISE FHC). */
export const ClubEvidenceSchema = z.object({ url: httpUrl, quote: text });

const prefix = text;

export const NationalClubSchema = z.object({
  slug: slugId,
  /** The name every page prints: the one its own site and teams use most, with initials written out unless it goes by them (DESIGN §76.13). */
  name: text,
  /** What the rankings' map writes, where cutting "Field Hockey Club" off `name` leaves something long or that nobody says ('PPA'). */
  short: text.optional(),
  /** Other names it goes by, which finding a club by name also reads: its initials, or what an event's list calls it. */
  alsoNamed: z.array(text).min(1).optional(),
  /** The slugs this club had before, on the tournament pages (so an old URL can be sent on). */
  aliases: z.array(slugId).optional(),
  /**
   * The club this one is a team or program of: its pages are its own, and the rating counts its games as the parent's.
   */
  programOf: slugId.optional(),
  /** The club has a page though no team is tied to it: its own website shows a youth club that is running (DESIGN §82). */
  listed: z.literal(true).optional(),
  /**
   * A US state's postal code, or a country ('Canada'): as USA Field Hockey's rankings list the club, else as its
   * `evidence` or a `note` says (DESIGN §63); absent where no page says.
   */
  state: text
    .refine((state) => !/^[A-Z]{2}$/.test(state) || state in US_STATE_NAMES, 'not a US state’s postal code: a club in a province of Canada has "Canada"')
    .nullable()
    .optional(),
  /** The club's names in USA Field Hockey's December 2026 rankings (any age group); absent when it is not there. */
  usafh: z.array(text).optional(),
  /** Lower-case prefixes tried at a word boundary against a team name without its leading age token. */
  match: z.array(prefix),
  note: text.optional(),
  joint: z
    .object({
      members: z.array(slugId).min(2),
      /** One club with its members: ranked as one line, the squad's teams on their pages too. False: ranked and listed apart. */
      together: z.boolean(),
      note: text,
    })
    .optional(),
  /**
   * Where the club is from, only with evidence: a town ('San Francisco, Calif.'), several ('Denver and Boulder,
   * Colo.'), a region ('South Jersey') or a state.
   */
  region: text.optional(),
  california: z.boolean().optional(),
  norCal: z.boolean().optional(),
  /**
   * The club's slug in data/field-hockey/clubs.json, when this site has a page for it (/clubs/<slug>). A club with no
   * prefix is tied to its archived teams through it (their hand-checked `club`), and needs no evidence of its own.
   */
  siteClub: slugId.optional(),
  /**
   * The club's own website (its page links it), only with evidence and no `siteClub`. https where the site serves it;
   * http only for a site that serves no https.
   */
  website: httpUrl.optional(),
  /**
   * One plain sentence on the club, at most 25 words, paraphrased from its own site: who it serves and what it runs.
   * No superlatives or rankings, no people's names. Only with evidence and no `siteClub`.
   */
  description: text.optional(),
  evidence: z.array(ClubEvidenceSchema).optional(),
});

export const NationalClubTeamSchema = z.object({
  /** The team's name exactly as its event prints it, with no space around it (the resolver trims what it looks up). */
  name: text.refine((n) => n === n.trim(), 'a team name has no space before or after it'),
  club: slugId.nullable(),
  /**
   * The rated events the tie was checked at, for a name any club could use ("Thunder"). The tie itself is by name
   * alone, so tests/data/club-rating-file.test.ts fails when the name plays another event, until that event is checked
   * too.
   */
  events: z.array(slugId).min(1).optional(),
  /**
   * Rated event → the club the name is there, where that is known of some of `events` and not of all: "Storm" is one
   * club's at a Winter Escape and nobody knows whose at a qualifier in Michigan (DESIGN §76.12). `club` is its tie elsewhere.
   */
  clubAt: z.record(slugId, slugId).optional(),
  note: text.optional(),
});

export const ClubEventOverrideSchema = z.strictObject({
  /** Prefixes tried for this club at this event only; one another listed club also has gives way to it here. */
  match: z.array(prefix).min(1).optional(),
  /** A note on one team, keyed by its TourneyMachine name verbatim. */
  teamNotes: z.record(z.string().min(1), text).optional(),
});

export const ClubEventSchema = z.object({
  checkedOn: calendarDateKey,
  sources: z.array(z.object({ url: httpsUrl, what: text })).min(1),
  /** The clubs researched for the event: a team there matches only these. */
  clubs: z.array(slugId),
  overrides: z.record(slugId, ClubEventOverrideSchema).optional(),
  /** A team name at the event tied to one of its clubs, or to none (it takes an automatic club of its own name). */
  teams: z.array(NationalClubTeamSchema.omit({ note: true, events: true, clubAt: true })).optional(),
});

const NationalClubsObject = z.object({
  /** When `state`, `usafh` and the rating's ties were checked, and against what. */
  checkedOn: calendarDateKey,
  sources: z.array(z.object({ url: httpsUrl, what: text })).min(1),
  clubs: z.array(NationalClubSchema).min(1),
  teams: z.array(NationalClubTeamSchema),
  events: z.record(slugId, ClubEventSchema),
});

type Ctx = z.RefinementCtx;
const issue = (ctx: Ctx, path: Array<string | number>, message: string) => ctx.addIssue({ code: 'custom', path, message });

const normalPrefix = (m: string) => m === m.trim().replace(/\s+/g, ' ').toLowerCase();

/** The words of a description, as invariant 7 counts them. */
export const descriptionWords = (d: string) => d.split(/\s+/).length;

function checkNationalClubs(f: z.infer<typeof NationalClubsObject>, ctx: Ctx): void {
  const clubs = new Map(f.clubs.map((c) => [c.slug, c]));
  const names = new Map<string, string>();
  const prefixOwner = new Map<string, string>();
  const usafhOwner = new Map<string, string>();
  const memberOf = new Map<string, string>();
  const teamTied = new Set(f.teams.flatMap((t) => [...(t.club === null ? [] : [t.club]), ...Object.values(t.clubAt ?? {})]));
  const eventPrefixed = new Set(Object.values(f.events).flatMap((e) => Object.entries(e.overrides ?? {}).flatMap(([s, o]) => (o.match ? [s] : []))));
  const memberSlugs = new Set(f.clubs.flatMap((c) => c.joint?.members ?? []));
  f.clubs.forEach((c, i) => {
    for (const [j, name] of [c.slug, ...(c.aliases ?? [])].entries()) {
      const other = names.get(name);
      if (other !== undefined) issue(ctx, j === 0 ? ['clubs', i, 'slug'] : ['clubs', i, 'aliases', j - 1], `${name} is also ${other}'s slug or alias`);
      names.set(name, c.slug);
    }
    c.match.forEach((m, j) => {
      if (!normalPrefix(m)) issue(ctx, ['clubs', i, 'match', j], `${m} is not a lower-case, single-spaced prefix`);
      const other = prefixOwner.get(m);
      if (other !== undefined) issue(ctx, ['clubs', i, 'match', j], `${m} is also ${other}'s prefix`);
      prefixOwner.set(m, c.slug);
    });
    if (c.match.length === 0 && !c.joint && !teamTied.has(c.slug) && !eventPrefixed.has(c.slug) && !memberSlugs.has(c.slug) && c.siteClub === undefined) {
      issue(ctx, ['clubs', i, 'match'], `${c.slug} has no prefix, and no event prefix, teams entry or siteClub ties a team to it`);
    }
    c.usafh?.forEach((n, j) => {
      const other = usafhOwner.get(n);
      if (other !== undefined) issue(ctx, ['clubs', i, 'usafh', j], `${n} is also ${other}'s`);
      usafhOwner.set(n, c.slug);
    });
    c.joint?.members.forEach((m, j) => {
      const member = clubs.get(m);
      if (!member) issue(ctx, ['clubs', i, 'joint', 'members', j], `${m} is not a club`);
      else if (member.joint) issue(ctx, ['clubs', i, 'joint', 'members', j], `${m} is itself a joint squad`);
      const other = memberOf.get(m);
      if (other !== undefined) issue(ctx, ['clubs', i, 'joint', 'members', j], `${m} is also in ${other}`);
      memberOf.set(m, c.slug);
    });
    if (c.programOf !== undefined) {
      const parent = clubs.get(c.programOf);
      if (!parent || parent.slug === c.slug) issue(ctx, ['clubs', i, 'programOf'], `${c.programOf} is not another club`);
      else if (parent.programOf !== undefined) issue(ctx, ['clubs', i, 'programOf'], `${c.programOf} is itself a program of ${parent.programOf}`);
      else if (parent.joint) issue(ctx, ['clubs', i, 'programOf'], `${c.programOf} is a joint squad`);
    }
    if (c.norCal && !c.california) issue(ctx, ['clubs', i, 'norCal'], 'a Northern California club is a California club');
    if ((c.region !== undefined || c.california || (c.siteClub !== undefined && c.match.length > 0) || c.website || c.description) && (c.evidence ?? []).length === 0) {
      issue(ctx, ['clubs', i, 'evidence'], 'a region, California flag, siteClub, website or description cites its evidence');
    }
    if (c.siteClub !== undefined && (c.website !== undefined || c.description !== undefined)) {
      issue(ctx, ['clubs', i, 'siteClub'], `${c.slug}'s website and description are ${c.siteClub}'s in data/field-hockey/clubs.json`);
    }
    if (c.listed && (!c.state || !c.website || !c.description)) {
      issue(ctx, ['clubs', i, 'listed'], `${c.slug} has a page with no team on it, so it needs a state, a website and a description`);
    }
    if (c.listed && (c.programOf !== undefined || c.joint || c.siteClub !== undefined)) {
      issue(ctx, ['clubs', i, 'listed'], `${c.slug} is a program, a joint squad or a club of /clubs, whose page is not this entry's`);
    }
    if (c.description && descriptionWords(c.description) > 25) {
      issue(ctx, ['clubs', i, 'description'], 'a club description is one sentence of at most 25 words');
    }
  });
  const teamNames = new Set<string>();
  f.teams.forEach((t, i) => {
    if (teamNames.has(t.name)) issue(ctx, ['teams', i, 'name'], `${t.name} is listed twice`);
    teamNames.add(t.name);
    if (t.club !== null && !clubs.has(t.club)) issue(ctx, ['teams', i, 'club'], `${t.club} is not a club`);
    for (const [event, club] of Object.entries(t.clubAt ?? {})) {
      if (!clubs.has(club)) issue(ctx, ['teams', i, 'clubAt', event], `${club} is not a club`);
      if (!t.events?.includes(event)) issue(ctx, ['teams', i, 'clubAt', event], `${event} is not one of ${t.name}'s events`);
    }
  });
  for (const [key, e] of Object.entries(f.events)) {
    const listed = new Set<string>();
    e.clubs.forEach((s, i) => {
      if (!clubs.has(s)) issue(ctx, ['events', key, 'clubs', i], `${s} is not a club`);
      if (listed.has(s)) issue(ctx, ['events', key, 'clubs', i], `${s} is listed twice`);
      listed.add(s);
    });
    const eventOwner = new Map<string, string>();
    for (const [s, o] of Object.entries(e.overrides ?? {})) {
      if (!listed.has(s)) issue(ctx, ['events', key, 'overrides', s], `${s} is not one of the event's clubs`);
      const club = clubs.get(s);
      o.match?.forEach((m, j) => {
        if (!normalPrefix(m)) issue(ctx, ['events', key, 'overrides', s, 'match', j], `${m} is not a lower-case, single-spaced prefix`);
        if (club?.match.includes(m)) issue(ctx, ['events', key, 'overrides', s, 'match', j], `${m} is already ${s}'s own prefix`);
        const other = eventOwner.get(m);
        if (other !== undefined) issue(ctx, ['events', key, 'overrides', s, 'match', j], `${m} is also ${other}'s prefix at ${key}`);
        eventOwner.set(m, s);
      });
    }
    const tied = new Set<string>();
    e.teams?.forEach((t, i) => {
      if (tied.has(t.name)) issue(ctx, ['events', key, 'teams', i, 'name'], `${t.name} is listed twice`);
      tied.add(t.name);
      if (t.club !== null && !listed.has(t.club)) issue(ctx, ['events', key, 'teams', i, 'club'], `${t.club} is not one of the event's clubs`);
    });
  }
}

export const NationalClubsFileSchema = NationalClubsObject.superRefine(checkNationalClubs);

export type ClubEvidence = z.infer<typeof ClubEvidenceSchema>;
export type NationalClub = z.infer<typeof NationalClubSchema>;
export type NationalClubTeam = z.infer<typeof NationalClubTeamSchema>;
export type ClubEvent = z.infer<typeof ClubEventSchema>;
export type ClubEventOverride = z.infer<typeof ClubEventOverrideSchema>;
export type NationalClubsFile = z.infer<typeof NationalClubsFileSchema>;
