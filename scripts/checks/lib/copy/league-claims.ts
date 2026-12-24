/**
 * Claims no page and no view model may make about a league (DESIGN §22.5, DESIGN-socal §2.4). Each is a sourced fact the
 * copy must not contradict, not a style rule. Pure patterns and the sentence reading some of them need;
 * scripts/checks/assert-copy.ts applies them to the built pages, and says which page gets which.
 */

/**
 * A phrase that says something is limited to SCVAL: "SCVAL-only", "SCVAL only", "only SCVAL",
 * "only for the SCVAL", "SCVAL teams only".
 */
const SCVAL_LIMIT = String.raw`(?:SCVAL[- ](?:teams[- ])?only|only (?:(?:for|in|on|the) )*SCVAL)`;

/** What it must not be said about: rosters and player stats now cover every league. */
const SUBJECT = String.raw`(?:rosters?|player stats?)`;

/**
 * Rendered text (tags excluded between the two halves) claiming rosters or player stats are
 * SCVAL-only, either order, or a bare "rosters (SCVAL)" label. Rosters and player stats cover every
 * league, so any such claim on a page is stale copy.
 */
export const SCVAL_ONLY_CLAIM = new RegExp(
  String.raw`\b${SUBJECT}\b[^<>]{0,120}\b${SCVAL_LIMIT}\b|\b${SCVAL_LIMIT}\b[^<>]{0,120}\b${SUBJECT}\b|\b${SUBJECT}\s*\(\s*SCVAL(?: only| teams)?\s*\)`,
  'i',
);

//
// Five claims no page and no view model may make about the Eastern Athletic League. Each is a
// sourced fact the copy must not contradict, not a style rule; the EAL's own config strings
// (membershipNote, the official note, knownCause, the postseason note and citations) pass all five.

/**
 * Sentences, as the EAL rules read them: split after `.`, `!` or `?` followed by a space or the end
 * of the text, and at line breaks (visibleText ends every block element with one, so a heading never
 * runs into the paragraph under it). A dot inside a domain or a section number
 * ("fieldhockeyumpires.org", "§III.E.1") is followed by a letter or digit, so it ends nothing.
 */
function sentences(text: string): string[] {
  return text.split(/[.!?]+(?=\s|$)|\n+/).filter((s) => s.trim());
}

/**
 * The negation that may directly govern a claim and so excuse it: "not", "never", "no", "isn't",
 * "aren't", "wasn't", "weren't", then at most "be"/"been"/"called", "one of (the)" and an article, and
 * then the claim itself ("is not official", "has never been official", "is never called official",
 * "isn't an NS school", "is no Northern Section member", "are not one of the Northern Section
 * schools"). Anchored at the end of the text
 * before the claim, so a negation in another clause, or one that governs something else ("not only
 * official", "Chico, not Davis, is a Northern Section school", "the official grid, not the
 * umpires'"), excuses nothing: a lexical rule cannot tell what such a sentence denies, so it fails
 * and the copy says it the plain way. "If not" is no negation ("nothing if not official" asserts it).
 */
const GOVERNING_NEGATION =
  /\b(?:(?<!\bif\s+)not|never|no|isn['’]t|aren['’]t|wasn['’]t|weren['’]t)\s+(?:(?:be|been|called)\s+)?(?:one of\s+(?:the\s+)?)?(?:(?:a|an|the)\s+)?$/i;

/**
 * What, after a negated claim, can say it again of something else: a contrast ("but", "yet",
 * "while", "whereas", "though", "although", "unlike"), "and so" / "so is" / "as is", a verb left bare
 * at the end of a clause ("…; the umpires' grid is.", "…, but Davis is", "…, and Davis has been
 * too"), or "is one" ("…, but the umpires' grid is one"). A negation is no excuse when one of these
 * follows it in the same sentence: "MaxPreps is not official, but the umpires' grid is" makes the
 * claim it seems to deny. It also fails an honest "…not official, though it matches MaxPreps", which
 * the copy then says in two sentences.
 */
const REOPENER =
  /\b(?:but|yet|while|whereas|though|although|unlike|and so|so (?:is|are|was|were|does|do|did|has|have)|as (?:is|are|was|were|does|do|has|have))\b|\b(?:is|are|was|were|be|been|does|do|did|has|have|had)(?:\s+(?:too|also|so))?\s*(?=[,;:)\u2013\u2014]|[.!?]?\s*$)|\b(?:is|are|was|were|be|been|as) one\b/i;

/**
 * Whether `text` holds a match of `claim` (a global pattern) that no GOVERNING_NEGATION excuses. A
 * negated match excuses nothing when a REOPENER follows it in `rest` (the text after `text` in the
 * same sentence, for a rule that reads a clause of it). With `about`, only the matches it accepts
 * (given the text before and after each) count at all.
 */
function hasUnnegated(
  text: string,
  claim: RegExp,
  rest = '',
  about?: (before: string, after: string) => boolean,
): boolean {
  for (const m of text.matchAll(claim)) {
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + m[0].length);
    if (about && !about(before, after)) continue;
    if (!GOVERNING_NEGATION.test(before)) return true;
    if (REOPENER.test(after + rest)) return true;
  }
  return false;
}

/**
 * The EAL/SRL umpires' 2026 league grid (fieldhockeyumpires.org) matches MaxPreps game for game, but
 * it is not a league or Section document, so it is never called official: a sentence that mentions
 * an umpire and says "official" fails. Test it with `umpireOfficialClaims`, which applies it sentence
 * by sentence (the pattern itself stops at a sentence end, but not at the dots of a domain) and lets
 * an "official" through only when a negation directly governs it ("The umpires' grid is not
 * official."); this pattern alone is the lexical half.
 */
export const UMPIRE_OFFICIAL_CLAIM =
  /umpire(?:[^.!?\n]|[.!?](?=\S))*\bofficial\b|\bofficial\b(?:[^.!?\n]|[.!?](?=\S))*umpire/i;

/** Every "official" (not "officially", not "unofficial"), for the negation check. */
const OFFICIAL_WORD = /\bofficial\b/gi;

/**
 * The sentences of `text` that call the umpires' grid official (UMPIRE_OFFICIAL_CLAIM, with at least
 * one "official" that no GOVERNING_NEGATION excuses); [] when clean.
 */
export function umpireOfficialClaims(text: string): string[] {
  return sentences(text)
    .filter((s) => UMPIRE_OFFICIAL_CLAIM.test(s) && hasUnnegated(s, OFFICIAL_WORD))
    .map((s) => s.trim());
}

/** The two EAL teams that are Sac-Joaquin Section schools (CIF-SJS directory; NS member list). */
const NON_MEMBER_SCHOOL = /\b(?:Davis|Bella Vista)\b/;

/**
 * The Northern Section by any name the copy might use: "Northern Section", "Northern-Section", "NS",
 * "CIF-NS" (any dash), "CIF Northern Section", and the possessive ("the Northern Section's schools").
 */
const NORTHERN_SECTION = String.raw`(?:\bCIF[-\u2010-\u2013 ])?(?:\bNorthern[-\u2010-\u2013 ]Section|\bNS)(?:['’]s)?\b`;

/**
 * Membership in it: "Northern Section (high) school(s)", "NS member(s)", "CIF-NS team(s)", "an NS
 * program", or "member (school)(s) of the Northern Section".
 */
const NORTHERN_SECTION_MEMBER = new RegExp(
  String.raw`${NORTHERN_SECTION}[-\u2010-\u2013 ](?:high[- ])?(?:school|member|team|program)s?\b|\bmembers?(?: (?:school|team)s?)? of (?:the )?${NORTHERN_SECTION}`,
  'gi',
);

/** Davis or Bella Vista, by name (case-sensitive, as names are). */
const NON_MEMBER_NAME = /\b(?:Davis|Bella Vista)\b/;

const NON_MEMBER = String.raw`\b(?:Davis|Bella Vista)\b`;

/** A capitalized name, one or more words ("Chico", "Pleasant Valley"). */
const PROPER_NAME = String.raw`[A-Z][\w’'.-]*(?:\s+[A-Z][\w’'.-]*)*`;

/** Determiners and counts that may sit between a frame and the phrase ("beat every", "against the two"). */
const QUANTIFIER = String.raw`(?:a|an|the|every|each|all|both|any|one|two|three|four|five|six|several|of|\d+)`;

/**
 * The phrase is the object of a game verb or a preposition, so it names an opponent: "Davis defeated
 * a Northern Section team", "3-0 against NS schools", "lost to the …", "ahead of every …".
 */
const OPPONENT_FRAME = new RegExp(
  String.raw`\b(?:defeat(?:s|ed|ing)?|beat(?:s|en|ing)?|play(?:s|ed|ing)?|host(?:s|ed|ing)?|fac(?:e|es|ed|ing)|meet(?:s|ing)?|met|edg(?:e|es|ed|ing)|tops|topped|shut out|blank(?:s|ed)?|outscor(?:e|es|ed|ing)|(?:tie[sd]?|tying|dr[ae]ws?) with|(?:lost|loses?|fell|falls?) to|vs\.?|versus|against|over|than|by|from|above|below|behind|ahead of|for)\s+(?:${QUANTIFIER}\s+)*$`,
);

/** The phrase is an appositive to the names right before it: "Chico, a Northern Section school". */
const APPOSITIVE_TO = new RegExp(
  String.raw`(?<!\b(?:like|as|with)\s+)(${PROPER_NAME}(?:\s*(?:,|&|\band\b|\bor\b)\s*${PROPER_NAME})*)\s*,\s*(?:${QUANTIFIER}\s+)*$`,
);

/** Names right after the phrase that include Davis or Bella Vista: "NS schools such as Chico and Davis". */
const NAMED_AFTER_MEMBERSHIP = new RegExp(
  String.raw`^\s*,?\s*(?:(?:such as|like|including|includes?|included|namely|are|were|is|was)\s+)?(?:${PROPER_NAME}\s*(?:,|&|\band\b|\bor\b)\s*)*${NON_MEMBER}`,
);

/** A phrase fronted before the clause's subject: "As a Northern Section team, Davis …". */
const FRONTED = new RegExp(String.raw`^\s*(?:(?:as|like|being|long|once|now|still|also|${QUANTIFIER})\s+)*$`, 'i');

const FRONTED_SUBJECT = new RegExp(
  String.raw`^[^,]{0,40},\s*(?:${PROPER_NAME}\s*(?:,|&|\band\b|\bor\b)\s*)*${NON_MEMBER}`,
);

/**
 * Whether a membership phrase in a clause that names Davis or Bella Vista is said of them. Strict by
 * default: when one of them comes before the phrase it is said of them ("Davis High is a Northern
 * Section school", "Davis competes as an NS member", "Davis (a Northern Section school) …"), unless
 * the phrase names an opponent (OPPONENT_FRAME: "Davis defeated a Northern Section team") or is an
 * appositive to other names (APPOSITIVE_TO: "Davis plays Chico, a Northern Section school"). When they
 * come only after it, it is said of them when it names them (NAMED_AFTER_MEMBERSHIP) or is fronted
 * before them (FRONTED: "As a Northern Section team, Davis …"); "A Northern Section team beat Davis"
 * is about the opponent.
 */
function saidOfNonMember(before: string, after: string): boolean {
  if (NON_MEMBER_NAME.test(before)) {
    if (OPPONENT_FRAME.test(before)) return false;
    const appositive = before.match(APPOSITIVE_TO);
    return !(appositive && !NON_MEMBER_NAME.test(appositive[1]));
  }
  return NAMED_AFTER_MEMBERSHIP.test(after) || (FRONTED.test(before) && FRONTED_SUBJECT.test(after));
}

/**
 * Davis and Bella Vista play field hockey in the EAL, which the Northern Section's Guidelines
 * govern, but neither is a Northern Section school. The clauses of `text` (split on `.`, `;`, `:`
 * and line breaks) that call Davis or Bella Vista a Northern Section school, member, team or
 * program (NORTHERN_SECTION_MEMBER, any of its names, said of them: saidOfNonMember) where no
 * GOVERNING_NEGATION excuses it ("Davis and Bella Vista are not Northern Section schools" passes,
 * unless a REOPENER follows in the rest of the sentence: "Bella Vista is not a Northern Section
 * school; Davis is." fails); [] when clean. "Davis defeated a Northern Section team" speaks of the
 * opponent and passes. The EAL membershipNote names both kinds of school in separate clauses and
 * passes.
 */
export function nonMemberSectionClaims(text: string): string[] {
  const found: string[] = [];
  for (const sentence of text.split(/[.!?]+(?=\s|$)|\n+/)) {
    const clauses = sentence.split(/[;:]/);
    clauses.forEach((clause, i) => {
      const rest = clauses.slice(i + 1).join(';');
      if (NON_MEMBER_SCHOOL.test(clause) && hasUnnegated(clause, NORTHERN_SECTION_MEMBER, rest, saidOfNonMember)) {
        found.push(clause.trim());
      }
    });
  }
  return found;
}

/**
 * Red Bluff is not fielding a varsity team in 2026, and that is all a page may say: it still has a
 * JV game, and no source says its season was cancelled, that it withdrew or dropped field hockey,
 * or that it has no program.
 */
export const RED_BLUFF_STATUS_CLAIM = /Red Bluff[^.;:]{0,80}\b(cancel\w*|withdr\w*|dropped|no (field hockey )?program)\b/i;

/**
 * "EAL" here always means the field hockey grouping (four Northern Section schools and two
 * Sac-Joaquin ones), not the all-sports Eastern Athletic League, whose schools differ. So never
 * "EAL school(s)" or "EAL member(s)": the copy says "EAL teams". Case-sensitive, as the names are.
 */
export const EAL_SCHOOL_CLAIM = /\b(EAL|Eastern Athletic League) (school|member)s?\b/;

/**
 * A seed word: "1st seed", "No. 2 seed", "#1 seed", "a 3-seed", "top-seeded", "the sixth seed",
 * "the lowest seed", "seed No. 1", "seeded fifth". The Super Regional's seeding criteria are quoted,
 * never applied, and no bracket is published, so no EAL page may print one (its standings and
 * schedule pages, its team pages and the /playoffs EAL card). Wider than DESIGN §22.5's first
 * pattern, which caught only "1st", "No. N", "top", "first" and "second": the Super Regional takes
 * six teams, so "third" to "sixth" are the likely words. "Seeding", "seeds are set" and "the top six"
 * are not seed words.
 */
export const SEED_CLAIM =
  /(?:\b(?:\d+(?:st|nd|rd|th)|No\. ?\d+|\d+|top|first|second|third|fourth|fifth|sixth|last|lowest|highest|bottom)|#\d+)[- ]seed(?:ed|s)?\b|\bseed(?:ed)? (?:No\. ?|#)?\d+\b|\bseeded (?:first|second|third|fourth|fifth|sixth|last|\d+(?:st|nd|rd|th))\b/i;

//
// The Southern California amendment's claims no page may make. Like the EAL's, each is a sourced fact
// the copy must not contradict: the Sunset is a field-hockey-only grouping of ten Southern Section
// schools, NOT the all-sports Sunset League (an Orange County league with other members:
// research-cifss.md §2a; si.com's Sunset table even carries a Los Alamitos 0-0 phantom), and no SoCal
// league publishes the rules this site orders its tables by (orderScope 'site'). The non-CCS ban on
// "at-large" / "automatic qualifier" (scripts/checks/lib/copy/check-league-pages.ts forbidCcs) and SEED_CLAIM also cover
// the SoCal pages: assert-copy applies them by postseason kind.

/**
 * "Sunset League", which names the all-sports league, said where it is not set apart from it: the
 * rule reads sentence by sentence (sunsetLeagueClaims) and lets a sentence through only when it also
 * says "all-sports" ("…, not the all-sports Sunset League."). Case-sensitive, as names are: "Sunset
 * league games" (MaxPreps' flag, lower case) and "the Sunset field hockey league" are not the name.
 */
export const SUNSET_LEAGUE_CLAIM = /\bSunset League\b/;

/**
 * "Sunset school(s)" or "Sunset member(s)": the copy says "Sunset teams", because the ten belong to a
 * field hockey grouping, not to a league of schools (EAL_SCHOOL_CLAIM's twin). Case-sensitive.
 */
export const SUNSET_SCHOOL_CLAIM = /\bSunset (?:school|member)s?\b/;

/** The sentences of `text` that say "Sunset League" without "all-sports"; [] when clean. */
export function sunsetLeagueClaims(text: string): string[] {
  return sentences(text)
    .filter((s) => SUNSET_LEAGUE_CLAIM.test(s) && !/\ball-sports\b/i.test(s))
    .map((s) => s.trim());
}

/**
 * "rules require" (any case): never on the pages of a league whose table order is this site's own
 * (LeagueRules.orderScope 'site': the Sunset, City, North County, Metro). No document of theirs
 * requires anything, so "as {league} rules require" would be false (src/site/features/standings/
 * standings-view.ts orders them with "this site’s 3-1-0 points"). Applied per page by assert-copy.
 */
export const RULES_REQUIRE_CLAIM = /\brules require\b/i;
