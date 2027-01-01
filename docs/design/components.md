# Design: components (§7)

## 7. Component inventory

> **Amended 2026-12-31.** This is the inventory as it was designed. The count of four client modules no longer holds
> (`git grep -l "^'use client'" -- app src` lists today's), and `MyTeamCard`, `GoalDiffBar`, `MarginStrip`,
> `BerthMeter`, `StatTile` and `GameCard`, described below, are gone.

Everything is a **Server Component** unless marked **`'use client'`**. There are **four**
client modules in the whole app, counted honestly: `ThemeToggle`, `PinControl`, `MyTeamCard`
(which *imports* `PinControl` — one module, not two) and `ScheduleFilters`.
`phone-first` claimed six and listed a softer set; two of those are deleted outright — the
`DivisionTabs` scroll-spy (anchor tabs don't need one) and the `MarginStrip` tooltip (CSS
`:hover` / `:focus-visible` does it). **[R-18]**

### 7.1 `TeamMonogram`

> **Amended 2026-10-13 (§12.4).** The tile is now the school's MaxPreps mascot, self-hosted as
> square WebPs in `public/mascots/`, written by `pnpm fetch-mascots` (scripts/season/fetch-mascots.ts):
> one file per tile size at 1× and at 2× (src/catalog/schools/mascots.ts, 20–128px), each resized from the full
> source and lightly sharpened, so the browser draws it pixel for pixel (`src` 1×, `srcset` 2×)
> instead of resampling a larger file into a blurred 24px row tile. It is an `<img>` with an empty
> alt, the same rounded square (`border-radius: 25%`) and a 1px `--sx-border` ring drawn as an
> inset outline (a border would shrink the image to 22px and resample it again). The props are
> `team: Pick<Team, 'slug' | 'name'>`, `size`, `decorative`, `className`. A school we do not track
> keeps `GhostMonogram`'s letters. The letter-and-color tile below is the original design.

```ts
interface TeamMonogramProps {
  team: Pick<Team, 'abbr' | 'name' | 'colors'>;
  size?: 20 | 24 | 40 | 56;        // 24 = table row, 40 = teams tile, 56 = team page
  decorative?: boolean;            // default true → aria-hidden when the name is adjacent
}
```

A rounded square (`--radius-tag` at 20, `--radius-chip` above) filled with the school's
**primary** color, carrying the 2-letter `abbr` in `colors.onPrimary` at 600 weight, Sans,
sized 10 / 11 / 15 / 20px. A 1px `--sx-border` ring keeps a near-white primary from vanishing
into the surface; a 2px inset of `colors.secondary` on sizes ≥40 gives the second school color
a place to live without touching legibility.

**`colors.onPrimary` is computed by the cron, never by eye:** whichever of `#0e1116` /
`#ffffff` has higher WCAG contrast on `colors.primary`, asserted ≥ 4.5:1. If neither clears it
(a mid-value gold), the build steps the *fill*'s OKLCH L until one does, capped at 3 steps, and
records the adjustment in the snapshot so it is auditable. **No third-party image request is
ever made** — this is the whole answer to the no-hotlinking constraint, by construction. The
source's `schoolMascotUrl` is read and discarded, and `/about#sources` says so in one sentence.

### 7.2 `SectionHeader` — the rule-and-kicker  **[R-9]**

```ts
interface SectionHeaderProps {
  kicker: string;                  // "LATEST SCORES" — uppercased by CSS, passed sentence-free
  meta?: string;                   // "Thu Sep 24" — sits right of the kicker, --sx-text-3
  action?: { href: string; label: string };   // right-aligned link
  as?: 'h2' | 'h3';                // default h2
}
```

A 1px hairline with the 11px/600/`+0.10em` mono kicker sitting on it, the optional meta beside
it, and the action link pushed right. Ten lines of CSS (`.sx-kicker` in §4.2) and it opens
every section on every page. This is the entire brand.

### 7.3 `StandingsTable`

```ts
type StandingsVariant = 'full' | 'mini';
interface StandingsTableProps {
  division: Division;
  rows: StandingsRow[];            // already sorted & ranked by src/domain/standings/engine.ts
  variant: StandingsVariant;       // full: 2-line rows on a phone, 13 columns on a desktop; mini: the top four
  caption: string;                 // "De Anza Division league standings through Sep 24"
  berthRuleAfter?: number;         // draw a 2px rule after row N (the 7th auto berth)
  footnotes?: string[];            // rendered under the table, 13px --sx-text-3
}
interface StandingsRow {
  rank: number | null;             // null when hasReportedResults === false
  team: Team;
  league: Record3; overall: Record3;
  pct: number | null;
  gf: number | null; ga: number | null; gd: number | null;
  home: Record3; away: Record3; neutral: Record3;
  streak: Team['streak'];
  form: FormEntry[];               // last 5 LEAGUE results, oldest first
  note?: string;                   // "no results reported yet"
  flags: { forfeitAffectsGoals?: boolean; maxprepsMismatch?: CrossCheckEntry };
}
```

A real `<table>` with `<caption>` (visually hidden on phone, shown on desktop as the
"through …" line), `<thead>` with `scope="col"`, and the team cell as `<th scope="row">`.
On a phone a row has the two lines of §3.2, 60px; the values it omits live on the team
page, never behind a tooltip. Header is `position: sticky` under the anchor tabs; its cells
hold nothing focusable, so they carry no focus ring of their own.

**No client-side sorting.** `data-dense` shipped a `SortableTableHead`; the table has one
correct order (league win pct desc, §11.7) and re-sorting it is a coach's affordance that
costs a client component and a whole `aria-sort` surface. Desktop readers who want another
order have `/teams/[slug]`.

A row with `hasReportedResults === false` renders **last** in the division, `rank` as `—`,
every numeric cell as `—`, `gd` as a `·` on the zero rule, and its `note` on line 2. It is
**never `0-0-0`, never `.000`, never rank 8 by merit** — and it is still a link.
`flags.maxprepsMismatch` puts a `⚑` on the row and the full sentence in a footnote with the
deep link.

### 7.4 `GameRow` / `GameCard` / `ScoreBoard`

```ts
interface GameViewProps {
  game: Game;
  perspective?: TeamSlug;          // orients "vs / at" and the W/L/T from this team's side
  density: 'row' | 'card' | 'line';// phone list / desktop grid / one-line "next up"
  showDate?: boolean;
  showRecap?: boolean;             // default true on /schedule and /, false in dense tables
  defaultExpanded?: boolean;
}
interface ScoreGlyphProps { side: SideView; size?: 'score' | 'board' | 'meta' }  // one side of describeGame(); the never-0-0 rule itself lives in renderScore (§5.2)
interface ScoreBoardProps { game: Game }   // the /game/[id] hero
```

`GameRow` is a two-line stack — **away team on top, home team below** — each line
`[chip] [monogram] [name] … [score]`. The score column is mono/tabular so scores align down
the list; the winner's number is 600 weight in `--sx-text` and the loser's 400 in
`--sx-text-2`. The status label sits right of the home score in `text-kicker`.

The row is a `<details>` / `<summary>` pair, so **expand works with zero JavaScript**. Venue
address, stream, tickets, box score and the `/game/[id]` link live in the panel, so 174 venue
addresses never enter the initial payload of any list page. The MaxPreps link reads "MaxPreps box
score" only for a final and "MaxPreps game" otherwise, since there is no box score to promise. On desktop the same data renders
as a `GameCard` in a 3-up grid (2-up at 768px, `GameRow` below) with the recap and venue always
visible and nothing to expand.

Deciders render as **mono superscript tags** after the score: `2–2 ᴼᵀ`, `1–1 (4–3 ˢᴼ)`,
`1–0 ᶠ` (`editorial`). Every score pair carries an `aria-label` sentence: *"Saint Francis 7,
Homestead 0, final"*, *"Mitty versus Presentation, score not reported"*, *"Wilcox at Valley
Christian, cancelled"*.

### 7.5 `ResultChip`

```ts
interface ResultChipProps {
  kind: Outcome | 'pending' | 'cancelled' | 'postponed';
  size?: 16 | 20 | 24;             // 20 = standings form strip, 24 = game row
}
```

A square with the **letter inside** — `W`, `L`, `T`, an empty outline for `pending`, `⊘` for
cancelled, `↻` for postponed. Wash ground, 1px ring at the mark hue, glyph in the ink token
(5.80–8.28:1 everywhere, §4.1). **One treatment only** — no `solid` variant (§6.5).
`aria-label` is `"Win"` / `"Loss"` / `"Tie"` / `"Score not reported"` / `"Cancelled"` /
`"Postponed"`. No `title` attribute — touch devices never see it. The `⊘` and `↻` glyphs are
`aria-hidden` with the written label beside them.

### 7.6 `FormStrip`

```ts
interface FormStripProps {
  entries: FormEntry[];            // oldest → newest, league only, max 5
  size?: 20 | 24;                  // 20 in tables, cards and the game page; 24 on the team page
  label: string;                   // "Homestead last 5 league games"
}
interface FormEntry {
  outcome: Outcome; href?: string; opponent?: string;
  score?: string; date?: string;   // href (gameHref(game)) links the chip; standings strips pass outcomes only (toFormEntries)
}
```

Row of `ResultChip`s with a **2px surface gap** between them. Newest gets a 2px `--sx-text`
underline + visually-hidden "most recent". Each chip with an `href` links to `/game/[id]` with
`aria-label="Loss 0-7 vs Saint Francis, Sep 24"`. One sentence `aria-label` on the strip.
Rules for zero/partial/skipped games are in §5.5. The direction caption and the `+ N non-league`
caption are rendered by the page around the strip, not by the strip: the team page puts the
direction in its Form heading and the count of other games on a line of its own.

### 7.7 `StatTile`

```ts
interface StatTileProps {
  label: string;                   // sentence case or mono caps; no trailing colon
  value: string | number | null;   // null → "—", and the tile keeps its full height
  sub?: string;                    // "league games only", "7th of 8"
  emphasis?: 'default' | 'hero';   // 'hero' = top of the text-figure clamp, ONE per view
  srLabel?: string;                // spoken in place of label: "L5" → "5 losses in a row"
  srValue?: string;                // spoken in place of value: "0 / 52" → "0 for, 52 against"
  className?: string;
}
```

Each tile is unboxed (§26.1): a hairline over it (`border-t border-rule pt-2 md:pt-3`), not an
`.sx-card`, and it holds one `<dl>` group: the `<dt>` label in `text-meta`
`--sx-text-3`, then the `<dd>` value in `.sx-figure` (Sans, **proportional** figures), then an
optional `<dd>` `sub` in `text-meta` `--sx-text-2` (a step smaller below 768px). The row is
2-up below 768px and 4-up above. **No sparkline** (§6.2). `null` renders `—` and the
tile reserves its footprint so the row never reflows.

### 7.8 `GoalDiffBar`

```ts
interface GoalDiffBarProps {
  value: number | null;            // null → a `·` on the zero rule, "—" in the numeral slot
  domain: number;                  // max |gd| for THIS division
  track?: 56 | 64;                 // phone and mini 56px (28 per arm), desktop 64px (the default)
  thickness?: 8 | 10;
}
```

Two `<div>`s either side of a 1px `--sx-zero` rule, both filled `--sx-bar`. Width is
`|value| / domain` of the arm. 4px rounded outer data-end, square at the baseline, no stroke.
`aria-hidden` — the signed numeral in the adjacent cell is the accessible value. §5.6.

### 7.9 `MarginStrip`

```ts
interface MarginStripProps {
  team: Team;
  games: Game[];                   // chronological, league only, played + remaining
  slots?: number;                  // default 14 — the full league season
  height?: 128 | 200;              // phone / desktop, INCLUDING the axis band
}
```

Inline SVG (the one SVG on the site), or plain flex `<div>`s — either is acceptable; the spec
constrains geometry, not markup. Columns 18px/2px gap phone, 24px/4px desktop. Non-league is
never in this chart. Unplayed slots are a `?` tick. `H`/`A`/`N` glyph row under the axis.
Exactly three direct labels. CSS-only tooltip. `<details>` table twin below. §5.7.

### 7.10 `BerthMeter`

```ts
interface BerthMeterProps { claimed: 7; total: 16; label: string }
```

8px tall, `--sx-accent` fill on an `--sx-accent-wash` track (a lighter step of the same hue, so
state reads across the whole bar), 4px rounded fill end, `7 / 16` printed at the right,
`role="img"` with the full sentence *"7 of 16 CCS berths are automatic to SCVAL"* as
`aria-label`. One ratio against a limit → a meter, not a pie, not a bar chart.

### 7.11 `PlayoffBracket` / `PlayoffProjection`

```ts
interface PlayoffBracketProps {
  division: 'I' | 'II';
  rounds: BracketRound[];
}
interface BracketRound { name: 'Quarterfinals' | 'Semifinals' | 'Final';
                         date: string; games: BracketGame[] }
type BracketGame = Game & { seeds: { home: number | null; away: number | null } };

interface PlayoffProjectionProps {
  rows: { team: Team; league: Record3; standing: number;
          status: 'auto' | 'last-auto' | 'bubble' | 'out' | 'unranked';
          note: string }[];        // note is the WRITTEN status, e.g. "In · auto berth"
  autoBerths: 7; totalBerths: 16; seedingDate: string; asOf: string;
}
```

Desktop bracket = a 3-column CSS grid; connectors are `::before` / `::after` elbows made of 1px
borders. **No SVG, no library, no absolute positioning.** Phone = the same `rounds` array as
stacked `GameRow` groups under round kickers. Unplayed slots read `TBD`, never a blank box;
seeds always show, because a seed is information before a score. The winner's row gets 600
weight **and** a 2px `--sx-text` left rule, never color alone.

Every projection status is a **written word**; the 2px rule after row 7 is the redundant cue.
There are **no percentages anywhere**, because there is no model — and the card is always
capped by *"Berths are assigned by the CCS committee. Nothing here is official until Nov 2."*

(2026-10-30, §31.2–§31.4: the props above are the first draft. `buildBrackets(playoffs, seeds)` returns paths of
rounds of `BracketCard`s, a game with its seeds or a pairing of seed sides, "Winner of" sides or TBD; a division is
proven from the feed's `bracket.name` or the seed file, never guessed; rounds are windows on the key dates; with
seeds the quarterfinal slots are 1v8, 4v5, 3v6, 2v7. Seeds show only from the owner file. The winner rule, 600
weight and the inset 2px `--sx-text` rule, is applied on the CCS bracket, the MCAL bracket and the San Diego
bracket, each with a screen-reader sentence. The card's cap is now dated: "Berths are assigned by the CCS
committee. Nothing here is official until the seeding meeting." through Nov 2, "Berths were assigned by the CCS
committee on Mon Nov 2; results update twice a day." after it. The San Diego bracket shares the history drawer,
`BracketView` over `BracketDivisionView`, §31.5.)

### 7.12 `MyTeamCard` + `PinControl` — **`'use client'`**

```ts
interface MyTeamCardProps { teams: TeamSnapshot[] }   // all 16, pre-serialized by the server
interface PinControlProps {
  slug: TeamSlug; leagueId: LeagueId; label: string;   // label: pinLabel(), 'Pin Leigh, Mt. Hamilton · BVAL'
  knownSlugs?: readonly TeamSlug[];                    // a pin outside the snapshot is cleared
}
type TeamSnapshot = {
  team: Team; last: Game | null; next: Game | null; form: FormEntry[]; rank: number | null;
};
```

`localStorage['scvalfh.pinnedTeam']`. **Every read and write is in `try/catch`**, and the
component renders the `PinPrompt` fallback when storage is unavailable, empty, or holds a slug
that is no longer in the snapshot (in which case it clears storage and says *"That team is no
longer in the data."*). **No layout shift:** the card's height is reserved server-side at 240px
(88px for `PinPrompt`) and content swaps after mount. The UI states plainly that the pin lives
in this browser only.

`PinControl` is an action button, not a toggle: no `aria-pressed`. Its visible label says what a
tap does, "Pin this team" or "Unpin this team" (the same verb as the home card's "Unpin"), followed
by an sr-only "— <team>, saved/pinned in this browser only". The star fills and the pill takes the
accent wash while the team is pinned (keyed on `data-pinned`, never colour alone: the words change
too). `md:min-w-40` (160 px) holds both labels, so the button's left edge never moves. It is
`invisible` until the stored pin has been read: the footprint stays and no state is guessed.
Without JS the whole control is `sx-js-only`, so there is neither a dead button nor an empty band
where it would sit. When a different team is pinned, a one-line `text-meta` note says "This
replaces your pinned team." (there is one pin): under the button on a phone, and from 768px
positioned under its right edge, out of the row's flow (the hero's bottom padding holds it), so
showing or hiding the note never moves the button or squeezes the title. The stale-pin sentence
stays in the row's flow.

### 7.13 `ScheduleFilters` — **`'use client'`**

```ts
interface ScheduleFiltersProps {
  teams: Team[];
  initial: FilterState;            // parsed from the URL on mount, inside <Suspense>
  counts: { total: number; final: number; upcoming: number; cancelled: number };
}
interface FilterState {
  team: TeamSlug | 'all';
  division: Division | 'all';
  type: 'all' | 'league' | 'non-league';
  state: 'all' | 'final' | 'upcoming';
}
```

Reads `useSearchParams()` and writes with `router.replace(href, { scroll: false })`, wrapped in
`<Suspense>` so everything above it prerenders. Verified in this repo:
`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-search-params.md:181` —
"During production builds, a static page that calls `useSearchParams` from a Client Component
**must be wrapped in a `Suspense` boundary**, otherwise the build fails." One filter row above
everything it scopes. `team` is a native `<select>` (16 options; a custom listbox is worse on
every phone); the rest are pill groups, whose selected pill is inverse ink with a ✓, the league
chip's selected state (§15.4), never the accent wash. Live count via `aria-live="polite"`. Active filters
echo as removable mono chips. Zero results is a designed state (§8).

### 7.14 `ThemeToggle` — **`'use client'`**

```ts
interface ThemeToggleProps {
  className?: string;
}
```

Three states — **System / Light / Dark** — cycled by one 44×44 button whose glyph shows the
*current* state and whose visually hidden sentence (its whole accessible name, no `aria-label`)
names both: "Light theme is on. Switch to dark theme." Writes `data-theme` on `<html>` and mirrors
to `localStorage['scvalfh.theme']`, both in `try/catch`. A ~300-byte blocking inline script in
`layout.tsx` stamps the attribute before first paint, so there is no flash and no CLS;
`color-scheme` on `:root` keeps form controls and scrollbars in step. The button is `sx-js-only`:
without JS it could not do anything, and the OS scheme still applies.

The browser chrome follows an explicit choice too. The layout's two `theme-color` metas follow
the OS (`media`), so for Light or Dark the script, and `stampTheme` on a tap or on a choice made in
another tab, prepend one media-less `<meta id="sx-theme-color">` with that theme's `--sx-bg` (the
first matching meta wins); System removes it. The two hex values are one exported constant (`THEME_COLOR` in
src/site/prefs/theme-script.ts) that the layout and both scripts read; the added meta writes
them in upper case, because React 19 adopts an existing meta with the same name and content (it
ignores `media`) and then drops it on the next client-side navigation. Rewriting the layout's own
metas does not hold either: Next re-creates them on every client-side navigation.

### 7.15 `Attribution`

```ts
interface AttributionProps {
  snapshotAt: string;              // ISO instant
  now?: string;                    // the instant staleness is measured against (the build)
}
```

Always visible, never a tooltip, on **every** page: **"Data from MaxPreps and High School on SI
(si.com)"**, each name a real link to the source. The footer is rendered once, by the root
layout, so it carries only the global attribution and takes no per-page props: the *team's* and
*game's* own source pages are deep-linked on the rows themselves, in `GameSources` on
`/game/[id]` and on the team page, and `/history/2025-26`'s `scval.com` credit sits in that
page's body (§3.9). Plus the snapshot timestamp in Pacific, a link to `/about`, and the
not-affiliated line. The footer OPENS with the corrections call-out: a raised card across both
columns, **"See something missing?"** and an accent pill, **"Report a data error ↗"**, to the
forum's Data errors thread (`DATA_CORRECTIONS_URL`). The team page's Elsewhere row ends with the
same pill, beside the sources a reader checks a score or roster entry against. The top bar
carries it too (`SiteHeader`): from 1120px (70rem) a ringed **"Report an error ↗"** pill beside
the stamp; below that a second, non-sticky line under the bar, **"See something missing? Report
a data error ↗"**, that scrolls away with the page, so the sticky stack stays the 48/64px bar.
Never in the phone tab bar (navigation only). `text-meta` `--sx-text-2` (7.69 / 8.55 — well past
AA).

**Stale-snapshot treatment** (`editorial`): at > 36h the footer stamp switches to `--sx-text`
body ink on `--sx-accent-wash` and reads **"Not updated since Oct 2, so newer scores may be
missing. Why?"**, the *Why?* linking to `/about#updates`; the top bar's compact stamp becomes a
single pill link, **"Updated 2 days ago"**, to the same place. Neither appears once
`getSitePhase() === 'complete'`: the scheduled update stops on purpose then, and the footer reads
*"Season complete — final update <date>."* in quiet grey. Never hide a failure behind a
timestamp nobody reads.

### 7.16 Small shared pieces

`Tag` (`NL` `OT` `SO` `F` — mono 11px, 4px radius, `--sx-surface-3` fill) · `StatusChip`
(Tag's sentence-case sibling for a postseason status phrase, accent only for an automatic
qualifier) ·
`StatusLabel` · `DateHeader` (sticky, `text-kicker`, with a `Day page` link, `dayHref`, to `/scores/[date]`) ·
`TimelineRail` (anchor links to date-group ids) · `DivisionTabs` (plain `<a href="#de-anza">`
anchors, 44px, `scroll-margin-top` equal to the sticky stack; **no scroll-spy**) ·
`LeagueJumpLinks` (the "Jump to <league>" pills on `/standings`, `/schedule` and `/playoffs`,
each shown before paint only for the remembered league by the league-scope stylesheet) ·
`EmptyState` · `ExternalLink` (adds `↗`, `rel="noopener"`, and a visually-hidden "opens in a
new tab") · `MissingValue` (an aria-hidden `—` plus visually hidden words such as "not recorded",
§5.3) · `PlaceMark` (a team's place in the two notations, `T7` in a table and `T-7th` in a pill
or tile, with an sr-only "tied for 7th", or a dash and "not ranked" before any result; src/site/words/place-words's
`placeMark` / `placeWords` are the same notation as strings) · `Arrow` (a link's direction arrow, `→` `←` `↑` `↓`, aria-hidden so the link's name is its
words alone; never baked into a data string) · `OverviewDivisionBlock` (one division of the
/standings and /teams overviews: its h4, its `CompactStandingsTable` and its `Full <division>
table →` link, §18.1) · `BottomTabBar` · `TopNav` · `UpdatedTime` (the time of the last update,
put into a kept place from `/updated.json`) · `LastUpdated` (the stale notice's date, `<time dateTime>`, formatted
server-side in `America/Los_Angeles` so it never hydration-mismatches).

---
