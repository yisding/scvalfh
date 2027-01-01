# Design: how a result is rendered (§5, §9, §11)

## 5. Domain contract and result rendering

### 5.1 Shared types — the contract the whole UI is written against

`src/model/`. These are also the Zod schema's output types, so the cron fails loudly rather
than shipping a fake scoreline (`data-dense`'s best structural idea).

```ts
export type Division = 'de-anza' | 'el-camino';
export type TeamSlug =
  | 'cupertino' | 'fremont' | 'homestead' | 'los-altos' | 'saint-francis'
  | 'st-ignatius' | 'valley-christian' | 'wilcox'
  | 'los-gatos' | 'lynbrook' | 'mitty' | 'monta-vista'
  | 'palo-alto' | 'presentation' | 'santa-clara' | 'saratoga';

export type GameStatus =
  | 'scheduled'
  | 'in_progress'      // possible in the feed; always rendered as a scheduled window
  | 'final'
  | 'unreported'       // played, no score published — NEVER 0-0
  | 'cancelled'
  | 'postponed';

export type Outcome  = 'W' | 'L' | 'T';                      // only when status === 'final'
export type Decider  = 'REG' | 'OT' | '2OT' | 'SO' | 'FORFEIT';
export interface Record3 { w: number; l: number; t: number }

/** A non-SCVAL opponent has a name and nothing else: no monogram fill, no link. */
export type TeamRef = { kind: 'league'; slug: TeamSlug } | { kind: 'outside'; name: string };

export interface Team {
  slug: TeamSlug;
  name: string;          // "Saint Francis"
  short: string;         // "St Francis"  — desktop table
  abbr: string;          // "SF"          — monogram, hand-assigned, unique-asserted
  mascot: string; city: string; division: Division;
  colors: { primary: string; secondary: string; onPrimary: '#0e1116' | '#ffffff' };
  league: Record3; overall: Record3;
  home: Record3; away: Record3; neutral: Record3;
  goalsFor: number | null;      // a real 0 is 0; null means nothing reported
  goalsAgainst: number | null;
  streak: { kind: Outcome; n: number } | null;
  links: { maxpreps: string; sblive: string };
  hasReportedResults: boolean;  // false ⇒ rank null, sorted last, every cell an em dash
}

export interface Game {
  id: string;                    // "2026-09-24-homestead-saint-francis"
  date: string;                  // ISO date, America/Los_Angeles
  time: string | null;           // null ⇒ TIME TBA
  site: 'home' | 'away' | 'neutral';
  home: TeamRef; away: TeamRef;
  homeScore: number | null;      // null, never coerced to 0
  awayScore: number | null;
  status: GameStatus;
  decider: Decider | null;       // null unless status === 'final'
  shootout: { home: number; away: number } | null;
  forfeitBy: 'home' | 'away' | null;
  isLeague: boolean;
  venue: { name: string; address?: string } | null;   // address lazy
  streamUrl: string | null; ticketUrl: string | null; boxScoreUrl: string | null;
  note: string | null;           // "Cancelled — poor air quality"
}

export interface Snapshot {
  generatedAt: string;           // ISO instant
  teams: Team[];                 // ALWAYS 16 — built from the repo constant, left-joined
  games: Game[];
  playoffs: { seededAt: string | null; autoBerths: 7; totalBerths: 16;
              seedingDate: string; dates: { qf: string; sf: string; final: string };
              rounds: BracketRound[] };
  crossCheck: { slug: TeamSlug; field: string; ours: string; theirs: string; url: string }[];
}
```

**Zod invariants that fail the cron rather than the reader** (`src/domain/snapshot/snapshot-schema.ts`):

```ts
// 1. A final game must have two numbers.
.refine(g => g.status !== 'final' || (g.homeScore !== null && g.awayScore !== null),
        'final game with a null score')
// 2. A non-final game must have no numbers.
.refine(g => g.status === 'final' || (g.homeScore === null && g.awayScore === null),
        'non-final game carrying a score')
// 3. A decider exists only on a final.
.refine(g => (g.decider !== null) === (g.status === 'final'), 'decider/status mismatch')
// 4. Shootout data only with decider === 'SO'.
.refine(g => (g.shootout !== null) === (g.decider === 'SO'), 'shootout/decider mismatch')
// 5. Exactly 16 teams, slugs matching TEAMS, abbrs unique.
.refine(s => s.teams.length === 16 && new Set(s.teams.map(t => t.abbr)).size === 16)
```

### 5.2 `renderScore` — the single place the never-0-0 rule lives

One pure function. Every score on the site goes through it; nothing else reads
`homeScore`/`awayScore` directly. Grafted from `data-dense`, with `editorial`'s
winner-by-weight channel folded in.

```ts
export type ScoreView =
  | { kind: 'final'; home: number; away: number; outcome: Outcome;   // outcome vs `home`
      decider: Decider; shootout: { home: number; away: number } | null }
  | { kind: 'scheduled'; time: string | null }     // time === null ⇒ TIME TBA
  | { kind: 'unreported' }
  | { kind: 'cancelled'; note: string | null }
  | { kind: 'postponed'; newDate: string | null };

export function renderScore(g: Game): ScoreView {
  if (g.status === 'cancelled')  return { kind: 'cancelled', note: g.note };
  if (g.status === 'postponed')  return { kind: 'postponed', newDate: null };
  if (g.status === 'unreported') return { kind: 'unreported' };
  // in_progress falls through: a once- or twice-daily snapshot cannot keep a LIVE label true
  if (g.status !== 'final' || g.homeScore === null || g.awayScore === null)
    return { kind: 'scheduled', time: g.time };
  const outcome: Outcome =
    g.decider === 'SO' && g.shootout
      ? (g.shootout.home > g.shootout.away ? 'W' : 'L')
      : g.homeScore > g.awayScore ? 'W' : g.homeScore < g.awayScore ? 'L' : 'T';
  return { kind: 'final', home: g.homeScore, away: g.awayScore,
           outcome, decider: g.decider ?? 'REG', shootout: g.shootout };
}
```

**The nine-row rendering table. No gaps, no exceptions.**

| Case | Score slot | Written label | Chip | Row treatment | Counts in standings |
|---|---|---|---|---|---|
| **Final, regulation** | `7` / `0` — **winner 600 wt in `--sx-text`, loser 400 wt in `--sx-text-2`** | `FINAL` | `W`/`L` on each side; `T` on both when drawn | winner's line also gets a 3px `--sx-win` left rule | yes |
| **Final, `0-0` draw** | `0` / `0` — rendered **only** when `status === 'final'` and both scores are literally `0` | `FINAL` | `T` on both | both lines 400 wt | yes, as T |
| **Final, OT** | `2 – 2` then `2 OT` as a mono superscript tag | `FINAL` + `OT` | `W`/`L` as normal | — | yes; an OT win is a win |
| **Final, shootout** | `1 – 1` then `(4–3 SO)` in `--sx-text-3` mono | `FINAL` + `SO` | `W`/`L` **from the shootout** | — | yes, as a win; the *goal* score stays 1-1 so GF/GA stay right |
| **Forfeit** | `1 – 0` then an `F` tag and a `†` | `FINAL` + `FORFEIT` | `W`/`L` | recap names the forfeiting side | **W-L-T yes; GF/GA/GD no**, and excluded from `MarginStrip`; `†` footnote under every total that excludes it |
| **Scheduled** | **no score cells at all** — the time takes the column in `--sx-text-2`, or `TIME TBA` | the time / `TIME TBA` | none | `vs`/`at` + venue; stream and ticket chips when present | no |
| **In progress** | rendered exactly as **Scheduled** — no `LIVE` label, which a once- or twice-daily snapshot cannot keep true | the time / `TIME TBA` | none | as Scheduled | no |
| **Score not reported** | `—` / `—` (em dash, `--sx-text-3`, `aria-label="score not reported"`) | `SCORE NOT REPORTED` | **empty outlined** chip — never a `T` | body line naming the source that lists the game: "We will update when MaxPreps posts it." (the VAL: "…when the league posts it."), or that only the league’s schedule has it (`unreportedNote`) | **no**, and excluded from GF/GA/GD/streak/form/MarginStrip |
| **Cancelled** | no score cells; the two teams joined by `vs` | `CANCELLED` | neutral `⊘` | the **time** gets `line-through`; the names stay `--sx-text-2` and are never faded below contrast; `note` shown if present | no; removed from "games remaining" too |
| **Postponed** | no score cells | `POSTPONED` + `→ NOV 2` if known, else `→ TBD` | neutral `↻` | links to the new date when it exists | no |
| **Non-league** | identical to the above | extra `NL` mono tag | as above | 2px `--sx-border-strong` left rule; in team-page lists, grouped under a `NON-LEAGUE` eyebrow, never interleaved. A non-SCVAL opponent renders as plain text — **no monogram fill, no link** | league table no; overall record yes |

### 5.3 `0` is not `null`, and they must be told apart at 13px

Three teams in the live payload have a genuine league GF of `0` (§2). So the constraint is a
*discrimination* problem:

- A real **`0`** renders as the mono glyph `0` in **`--sx-text`** — full-strength ink.
- A **`null`** renders as an em dash **`—`** in **`--sx-text-3`**, `aria-hidden` on the glyph
  with the visually-hidden words "not reported".
- **No cell is ever blank and no cell ever coerces.** The type is `number | null` with no
  default anywhere in the pipeline.
- The standings footnote says it out loud — *"A real 0 shows as 0; a score we don't have
  shows as —"* — because a reader who sees `0 GF` will otherwise file a bug.
- CI asserts that **no route renders the string `0-0` or `0 – 0` for a game whose status is
  not `final`** (§10.9).

### 5.4 League vs non-league

Marking the majority is noise, so **league games carry no tag** in a league context.
Non-league games carry three redundant cues, none of them a hue:

1. The mono word `NL` (`NON-LEAGUE` where there is room) in `--sx-text-3`.
2. A **2px `--sx-border-strong` left rule** on the row.
3. In `MarginStrip`, an **outline column** — 1.5px stroke, no fill — a *shape* difference
   (`data-dense`). Never a second hue and never a lighter step. **[R-14]**

Non-league games are excluded from the league table **by construction** (the aggregate
iterates `games.filter(g => g.isLeague && g.status === 'final')`), and included in the
overall record. On a team page they sit under their own eyebrow.

### 5.5 Form strips

Last **5** league results everywhere — phone, desktop, home mini-table, team page. No
context shows a different window. **[R-7]**

- Oldest → newest, left to right, with the direction stated **in words** once per page.
- Each chip is a `ResultChip` with the **letter** `W`/`L`/`T` as the primary encoding, a wash
  ground, a 1px ring, and ink that clears AA on its own wash (6.67 / 5.80 / 6.71 light;
  7.49 / 6.88 / 8.28 dark). A **2px surface gap** separates chips — the gap does the
  separating, never a stroke around each chip.
- The newest chip carries a 2px `--sx-text` underline plus the visually-hidden words
  "most recent".
- **`unreported` and `cancelled` games are skipped, not shown as dots** — the strip is a
  record of results, and a placeholder square would read as a result.
- Fewer than 5 league games: render only what exists, no placeholder squares. **Zero games:
  render the words `no results` in `--sx-text-3`,** not an empty row of boxes.
- One `aria-label` sentence for the whole strip: *"Last 5 league games: loss, loss, loss,
  loss, loss."* — never five separate letters.
- The heading says what is counted: "Last 5 league games".

### 5.6 Goal differential — a hueless ink bar  **[R-1]**

**Decision: the GD bar carries no hue at all.** `editorial`'s argument is airtight and both
judges endorsed it: a bar has no adjacent letter to lean on, so a hued bar makes the CVD
failure load-bearing; and a blue↔red diverging pair would mean *blue = good* on a page where
*green = win* — two contradictory polarity languages in one table. §6.3 shows the hued
alternatives hard-failing the validator.

- **One ink**, `--sx-bar` (`#4a5461` light, 7.69:1 on the card; `#aab4bf` dark, 8.55:1).
- **Polarity is position** relative to a shared 1px `--sx-zero` rule that runs the full
  column height: positive extends right, negative extends left. Pre-attentive, non-color,
  fully grayscale-safe, and correct in `forced-colors` with no fallback path.
- **The signed numeral is always printed** adjacent (`+30`, `−24`, mono tabular). This is a
  table cell, so the *value is the content* and the bar is the redundant encoding. The bar
  itself is `aria-hidden`.
- **Domain is per division**, computed at build as `max(|gd|)` over that division's teams —
  De Anza **30**, El Camino **43** on the reference snapshot. A single shared domain of 43
  would squash Saint Francis's `+30` to 70% of track and every other De Anza bar
  proportionally, making the page's main event the less readable of the two tables. **The
  domain is printed in each table's footnote** and the footnote says the two tables are not
  comparable to each other, so the per-division scale is disclosed rather than assumed.
  **[R-2]**
- **Marks:** 8px thick on phone, 10px on desktop (well under the 24px cap); 4px rounded
  **outer** data-end, **square at the zero baseline**; 2px surface gap from the adjacent
  cell's content; no stroke around the bar.
- **`gd === 0`** renders a 2px square tick on the zero rule plus the numeral `0` — never an
  invisible zero-width bar.
- **`gd === null`** renders a `·` on the zero rule and `—` in the numeral slot. Never `0`.
- **Color never follows rank.** Re-sorting or filtering the table never repaints anything,
  because there is nothing hued to repaint.

### 5.7 `MarginStrip` — the second and last chart

Same language rotated to columns. One series → **no legend box**; the kicker
`MARGIN BY LEAGUE GAME` names it. A 2-item key *does* appear for the fill-vs-outline
non-league distinction, because that is a second encoding, not a second series.

**Geometry, computed for the 358px phone content box** (`phone-first` skipped this
arithmetic; here it is): a 14-slot league season. Left value gutter 40px leaves a 318px
track. 14 columns × **18px** + 13 × **2px** gaps = 252 + 26 = **278 ≤ 318**, with 40px spare
for the extreme labels. Columns are 18px — under the 24px cap — and each column's hit area is
18 + 6 padding each side = **30px ≥ 24px minimum**. Height: 56px above the zero rule + 1px
rule + 56px below + 15px glyph row = **128px**, which includes the axis band, so the
container never gets a nested scrollbar. Desktop: 24px columns, 4px gaps, 200px tall.

- y = **goal margin** (goals for − against) on **one** symmetric axis, clamped to the team's
  own range. There is no second axis; goals for and goals against live in the table twin.
- x = **game order**, not a time scale — the August non-league block would otherwise
  compress to nothing.
- **Unplayed games get a `?` tick on the axis with no column**, and the axis continues to
  game 14, so the reader sees how much season is left (`data-dense`). **[R-14]**
- **An `H`/`A`/`N` glyph row** sits under the axis. Home/away/neutral is never a color.
- **Exactly three direct labels:** the best margin, the worst margin, and the most recent.
  Everything else is in the tooltip and the table.
- **Tooltip on hover and keyboard focus, with zero JavaScript.** Each column is an `<a>` to
  `/game/[id]`; the tooltip is a sibling `<span>` revealed by CSS `:hover` / `:focus-visible`
  on the wrapper. It never gates a value. **[R-18]**
- **A `▸ Show as table` `<details>` sits immediately below** holding the same numbers as a
  real `<table>`. This is the relief channel and it is always present, never a fallback.
- Ties render as a 2px tick on the zero rule. **Forfeits are excluded entirely** (they have
  no goal margin), and the caption says so.

### 5.8 The result sentence

The recap is auto-generated, not editorial, so it gets no prominence: 13px `--sx-text-2`,
clamped to 2 lines, below the hairline, and suppressed entirely in dense team-page tables.

It is the site's own sentence (`resultSentence`, src/site/shared/games/result-sentence.ts), written from
the score, the venue and the site's own classification, never MaxPreps' recap, which the
pipeline no longer stores. MaxPreps wrote from the away side, so half its sentences opened on
the loser, and its "conference" / "non-conference" was its own league flag, which the
membership rule overrides. The sentence is always winner first:

- `<winner> won their home|away|neutral-site <context> against <loser> 3–1.`, the context
  being the site's own (`De Anza Division league game`, `MCAL semifinal game`, `CCS playoff
  game`, `non-league game`), plus ` in overtime` or ` by forfeit` where they apply;
- a tie leads with the home team: `<home> tied their home <context> against <away> 1–1.`;
- a shootout win with no tally says so in the section's words (`on 1 v 1s after a 1–1 tie`);
  where the section's shootouts are unverified it says only that MaxPreps credits the win.

Because the sentence restates the score, the recap is never the only place a score appears,
and its absence is never an empty state.

---

## 9. The cross-check log — the site's credibility mechanism

The source payload already carries `conferenceStandingPlacement`,
`conferenceWinningPercentage`, `conferenceContestsPlayed`, `streak` and `streakResult`. So the
cross-check is a **direct field comparison, not a reimplementation**: for each of the 16 teams,
compare our computed `(w, l, t, gf, ga, pct, place)` against the source's, and write every
mismatch into `snapshot.crossCheck`. ~20 lines in the build step.

- Every mismatch is **published**: a `⚑` on the standings row, a footnote under that table, and
  a full table on `/about#cross-check` with our number, theirs, and a deep link to their page.
- We always **show our own computation** and say so. Trust is built by publishing the
  disagreement, not by silently picking a side.
- The log doubles as the cron's QA tool: a spike in mismatches means the extractor drifted.
- MaxPreps ranking St. Ignatius (3-0-0, 1.000) above Saint Francis (4-1-0, .800) confirms the
  league sorts on **win percentage, not wins**, so our sort (§11.7) agrees with the source by
  construction rather than by luck.

---

## 11. Scoring and rendering rules — published verbatim on `/about#standings`

These are design decisions because they change what the UI can honestly show. Every standings
footnote links here.

1. **Standings count league games only** (Sep 9 – Oct 28). Non-league games appear in the
   overall record and nowhere else.
2. **League membership is the repo's list of 16, not the feed's.** De Anza's source table has
   seven rows; **Wilcox is absent, not 0-0-0**. We render all eight and say so.
3. **Computed, then cross-checked.** Records are computed from game results and compared field
   by field against MaxPreps' published table. A disagreement is **shown**, not resolved
   silently (§9).
4. **A missing score is never zero.** `homeScore: null` renders `—`. No total, average,
   differential, bar, chip, streak or form entry is ever derived from a null score. **A real `0`
   renders as `0` in full-strength ink** and is distinguishable from `—` at 13px (§5.3).
5. **OT and shootout wins are wins.** Displayed with an `OT` / `SO` superscript. In a shootout
   the *goal* score stays level (`1–1`) so GF/GA stay correct, and the W/L comes from the
   shootout.
6. **Forfeits count in W-L-T, not in goals.** Displayed `1–0 ᶠ` with the forfeiting side named
   in the recap; excluded from GF / GA / GD and from `MarginStrip`; and footnoted with a `†`
   under **every** total that excludes them.
7. **Cancelled and postponed games count for nothing** and are never rendered with a score.
   They are also removed from "games remaining".
8. **Sort order:** league win percentage desc (ties counting as half a win, CIF convention) →
   head-to-head → goal differential → goals against asc → alphabetical. **Teams with no
   reported games sort last with a `—` rank.** The chain is printed here so a ranking is never a
   mystery, and the table footnote states separately that our display order is not a ruling —
   the official tiebreak belongs to the league.
9. **Goal-differential bars are scaled per division**, and each table's footnote prints its
   domain (De Anza 30, El Camino 43 on the reference snapshot) and says the two tables are not
   comparable to each other.
10. **All times are America/Los_Angeles**, formatted server-side.

---
