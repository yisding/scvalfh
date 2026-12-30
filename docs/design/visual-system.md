# Design: the visual system (§4, §6, §26, §30, §33, §39)

## 33. UI refresh (2026-11-12)

> **§33 UI refresh (2026-11-12) — wins over everything below where they disagree.**
> The owner asked for a modern, simpler, more usable UI after the header stamp was found cut off at 1280,
> and rejected the earlier card look and a black-and-yellow draft as AI design tropes; the direction was
> then checked against Awwwards-level sites and against FotMob, SofaScore and StatMuse, and corrected once
> after a blind review. What changed, and which earlier decisions it reverses:
> - **No live indicators (§39, 2026-12-03)**: the live board, the "Live" status and the live red described in
>   this list were removed; a game in progress at the last refresh reads as a game still to play. §39 wins
>   over the lines below where they mention them.
> - **The club season's home on the volleyball build (§40, 2026-12-06)**: there `/` is the club season's hub, not
>   the score view, until the build rolls to its next high school season in August; §40 wins over "Home is Scores"
>   and the Chrome line below for that build.
> - **Planes**: the page is white (`--sx-bg` = `--sx-surface` = `#ffffff`; dark a neutral charcoal
>   `#121417`). A solid navy band (`--sx-band` `#0c1b33`; dark `#0c1c3a` with a 1px edge) is the header,
>   the footer and the LIVE BOARD. A tint (`--sx-surface-2` `#f1f4f9` / `#1c1f24`) is used for group
>   title strips and row hover only. The grey canvas, ring cards and their radii and shadows (§26) are
>   gone. Rows are separated by a 1px light line; sections by space, never by a rule. *Since 2026-12-25 the band also
>   holds the map of /rankings, title and switch included, with one color of its own for a chosen state,
>   `--sx-band-land` `#3d4f75` in both themes (§78.9).*
> - **Live board**: on the Scores page for today, while any game is live, the band continues under the
>   header and holds the live games (white 40–48px scores, "Live", the period, "Updated 3:42 PM"). Those
>   games are not repeated in the list below. No live game, no board.
> - **Colour**: light = one ink (`--sx-text` `#0c1b33`) with every grey on its hue; dark = near-neutral
>   greys (all r ≤ g ≤ b). One accent blue (`--sx-accent` `#1747d1` / `#8fb0ff`) for the selected bar,
>   focus, "Today", the your-team star and a hovered link. Hue otherwise marks results and state: a solid
>   green W chip, an outlined red L chip, a green 2px qualification line, `--sx-live` red for Live. §4.1's
>   matrix is superseded by the contrast floors of tests/site/ui/contrast.test.ts. "No per-league hue" stands.
> - **Type**: text is Public Sans (variable). Figures AND titles are Barlow Semi Condensed 500/600/700
>   (`--font-num`; `.sx-num` / `font-mono` for figures, a base rule for `h1`, `h2` and the wordmark); this
>   replaces Geist Mono (§4.2 is reversed). The scale has a gap: 15px group strips, 22px section heads,
>   then the page title at 36–60px, used only where the title is the page's identity. Score pages have a
>   visually hidden h1. No text under 12px. No uppercase styling, no letter-spacing.
> - **Chrome**: the navy top bar holds the wordmark (the home link), Scores, Standings, Playoffs, Teams,
>   Leaders, JV (and, in the volleyball build while the club season is home, Club season: §40) and a team search (a field from 1024, a magnifier link to /teams below). The freshness
>   stamp, the "Report an error" pill, the theme button and the phone "See something missing?" bar left the
>   header (§1.3, §7.15 superseded). "Updated 3:42 PM" is plain text beside the scores (the live board's
>   head, else the league row); the long form is in the footer; the time appears a moment after the page, in a
>   place kept for it, and not without JavaScript (`/updated.json`); a bordered notice under the bar appears
>   only when the data is stale. Region is one segmented switch in the league row at every width, plus a
>   text button in the footer and the More sheet. The theme follows the device, with one text button
>   ("Dark mode" / "Light mode") in the footer and the More sheet. tests/site/shell/header-fit.test.ts proves the
>   header row fits for every build. Bar heights (48/64) and sticky offsets are unchanged.
> - **Phone bar**: five text cells on the page colour, Scores, Standings, Playoffs, Teams, More; each
>   cell is its word plus an equal share of the spare width.
> - **Selection**: bold + a 3px accent bar; unselected items are `--sx-text-2` (white on the band).
> - **Home is Scores**: `/` is the score day view for today (date bar: 3 / 5 / 7 game days by its own
>   width, step arrows, Calendar; then the day's games grouped under competition strips; the reader's
>   league standings in a rail from 768). "Latest results" and "Next up" appear only when today has no
>   games. The separate home feed and its your-team strip are gone. Not in the volleyball build from December
>   2026 to its August rollover (§40): there the same view is `/schedule`.
> - **Rows and tables**: one `GameRow`, one shape, three columns: a status slot (start time / Final / Live
>   / Postponed), two team lines, the scores flush right. A list 44rem wide or more lays its rows in two
>   or three columns. In a final the loser is grey. On a mouse team names link to teams and the row to
>   the game; on touch the row is one link. Groups sit under a tint strip. One `StandingsTable` with
>   logos, untinted column heads over an ink rule, grouped columns (W L T Pts | GF GA GD | Overall |
>   Last 5; no Pct beside Pts), 16px Last 5 chips and the labelled qualification line; the full table is
>   capped at 47rem. Leaders are a grid of top-5 boards; a player row is the name over the school, then the
>   roster's grade and position on a line of their own (restored 2026-11-16), and links the player's roster
>   row on the team page (`#player-<name>`, src/site/shared/players/player-anchors.ts), as the team page's stats
>   tables link each name. GD bars, LEFT/MAX columns, recap sentences and
>   per-row link trios are gone.
> - **Logos**: the real files, drawn straight on the page (a corner a quarter of the side, restored
>   2026-11-16; no tile or border).
> - **Your team**: an accent star after the name; a bold name in tables. No bar, tint or fill.
> - **Motion**: row hover 120ms, the More sheet 160ms, a live-dot pulse; all under
>   `prefers-reduced-motion: no-preference`. Nothing else moves. *Since 2026-12-25 three things on /rankings do, under
>   the same query: its map glides to a state (620ms), its rows slide to a new order (460ms), and the map's marks change
>   as the list scrolls (200ms) (§78.9).*
> - **Pages**: /teams is a team directory; standings live on /standings. Method prose lives on /about only.
> Typeface-dependent proofs: tests/support/text-metrics.ts is Public Sans 12px/500.

## 4. Visual system

### 4.1 Color tokens — every value measured, none asserted

Four planes per mode. Every number below is output from
`contrast()` exported by the dataviz validator; the script that produces this table ships as
the Vitest test in §8.4, so a token edit that breaks a floor **fails `pnpm test`**
(`editorial`'s best idea, adopted as a gate). **[R-16]**

| Role | Token | Light | Dark | Measured |
|---|---|---|---|---|
| Page plane | `--sx-bg` | `#f6f7f8` | `#0b0d10` | body background |
| Card surface | `--sx-surface` | `#ffffff` | `#14171b` | the chart surface |
| Subtle plane | `--sx-surface-2` | `#f2f4f6` | `#1c2026` | table header, zebra, **row hover** |
| Chrome plane | `--sx-surface-3` | `#e6e9ec` | `#252a31` | chip track, disabled, active tab pill |
| Hairline | `--sx-border` | `#d9dde2` | `#2b3138` | 1.36 / 1.37 vs surface |
| Strong rule | `--sx-border-strong` | `#b9c0c8` | `#3d444d` | 1.84 / 1.83 — zero line, dividers |
| Primary ink | `--sx-text` | `#0e1116` | `#f2f5f8` | **18.91 / 16.43** surface · 17.15 / 14.95 s2 · 15.52 / 13.20 s3 |
| Secondary ink | `--sx-text-2` | `#4a5461` | `#aab4bf` | **7.69 / 8.55** · 6.97 / 7.78 · 6.31 / 6.87 |
| Muted ink | `--sx-text-3` | `#5d6874` | `#919ba5` | **5.68 / 6.37** · 5.15 / 5.79 · **4.66 / 5.11** — AA on all four planes |
| Accent | `--sx-accent` | `#1558b0` | `#4f95ee` | **6.87 / 5.88** · 6.24 / 5.35 |
| Accent ink | `--sx-accent-ink` | `#0f4a96` | `#9cc6f8` | **6.50 / 7.55** on accent wash |
| Accent wash | `--sx-accent-wash` | `#d4e1f3` | `#213043` | also the `BerthMeter` track — fill:track = **5.19 / 4.38** |
| **Win mark** | `--sx-win` | `#036a34` | `#179765` | **6.74 / 4.84** surface · 6.11 / 4.40 s2 |
| Win ink | `--sx-win-ink` | `#03562a` | `#5fd39c` | **6.67 / 7.49** on win wash |
| Win wash | `--sx-win-wash` | `#d5e3d8` | `#1c302a` | chip ground |
| **Loss mark** | `--sx-loss` | `#df6860` | `#e9523f` | **3.34 / 4.92** surface · 3.03 / 4.47 s2 · *2.74* / 3.95 s3 |
| Loss ink | `--sx-loss-ink` | `#a32f28` | `#ff9c8c` | **5.80 / 6.88** on loss wash |
| Loss wash | `--sx-loss-wash` | `#fde4e1` | `#3e2625` | chip ground |
| **Tie (hueless)** | `--sx-tie` | `#55606d` | `#8b959f` | **6.40 / 5.90** — no hue by design |
| Tie ink | `--sx-tie-ink` | `#414b56` | `#c3ccd6` | **6.71 / 8.28** on tie wash |
| Tie wash | `--sx-tie-wash` | `#dee0e3` | `#2b2f35` | |
| **Bar ink** | `--sx-bar` | `#4a5461` | `#aab4bf` | **7.69 / 8.55** — the *only* GD/margin mark color |
| Zero rule | `--sx-zero` | `#b9c0c8` | `#3d444d` | the diverging midpoint is a neutral gray, never a hue |
| Focus ring | `--sx-focus` | `#1558b0` | `#4f95ee` | = accent, 6.87 / 5.88 (≫ 3:1) |
| Selection | `--sx-select` | `#cbdaf0` | `#213043` | |

**The two lintable exclusions** (`editorial`'s idea — named, published, and asserted in the
test rather than left to reviewer memory):

1. **In light mode, the `--sx-loss` mark never sits on `--sx-surface-3`** (2.74, below the
   3:1 mark floor). `--sx-surface-3` is *chrome only* — chip tracks, disabled controls, the
   active tab-bar pill. Row hover/press is `--sx-surface-2`, where loss measures **3.03** and
   every other mark clears comfortably. Nothing on the site puts a result mark on plane 3.
2. **No token pair below AA is permitted for text at any size.** The weakest ink/plane pair in
   the whole system is `--sx-text-3` on `--sx-surface-3` at **4.66 light / 5.11 dark** — both
   clear 4.5:1, so there is no "decorative gray" on this site that quietly fails.

**Game states are not hues.** They are ink + a written label:

| State | Ink | Chip | Written label | Extra |
|---|---|---|---|---|
| `final` | `--sx-text` score, `--sx-text-3` label | `W`/`L`/`T` | `FINAL` | winner 600 / loser 400 |
| `scheduled` | `--sx-text-2` | none | the time, or `TIME TBA` | — |
| `unreported` | `--sx-text-3` | empty **outlined** chip | `SCORE NOT REPORTED` | "We will update when MaxPreps posts it.", or the note of the source that lists the game (`rendering-rules.md`) |
| `cancelled` | `--sx-text-3` | neutral `⊘` chip | `CANCELLED` | the *time* gets `line-through`; names never do |
| `postponed` | `--sx-text-3` | neutral `↻` chip | `POSTPONED` | `→ new date` when known, else `→ TBD` |

**School colors are never a data encoding.** They appeared only inside `TeamMonogram`, which
enforced letter contrast at build time (§7.1); since 2026-10-13 the tile is the school's mascot
(§12.4) and no school color is drawn anywhere. Sixteen uncontrolled brand hues blow past both
the 8-slot categorical ceiling and the all-pairs cap of three, so they are decoration with a
guardrail. **Divisions get no hue either** (§6.4).

### 4.2 `app/globals.css` — ready to paste

```css
@import "tailwindcss";

/* The `dark:` variant follows the toggle AND the OS. Tokens carry the theme, so
   `dark:` should be rare — it is for the handful of non-color facts that differ
   (e.g. `dark:shadow-none`). */
@custom-variant dark {
  &:where([data-theme="dark"], [data-theme="dark"] *) { @slot; }
  @media (prefers-color-scheme: dark) {
    &:where(:root:not([data-theme="light"]), :root:not([data-theme="light"]) *) { @slot; }
  }
}

/* ── Light (default) ─────────────────────────────────────────────────────── */
:root {
  color-scheme: light;

  /* planes */
  --sx-bg:            #f6f7f8;
  --sx-surface:       #ffffff;
  --sx-surface-2:     #f2f4f6;   /* table header, zebra, ROW HOVER */
  --sx-surface-3:     #e6e9ec;   /* chrome only — never hosts a result mark (light) */
  --sx-border:        #d9dde2;
  --sx-border-strong: #b9c0c8;

  /* ink */
  --sx-text:          #0e1116;
  --sx-text-2:        #4a5461;
  --sx-text-3:        #5d6874;

  /* accent — links, focus, LIVE, the berth meter */
  --sx-accent:        #1558b0;
  --sx-accent-ink:    #0f4a96;
  --sx-accent-wash:   #d4e1f3;   /* doubles as the meter track */

  /* the two reserved data hues + the hueless third state */
  --sx-win:           #036a34;
  --sx-win-ink:       #03562a;
  --sx-win-wash:      #d5e3d8;
  --sx-loss:          #df6860;
  --sx-loss-ink:      #a32f28;
  --sx-loss-wash:     #fde4e1;
  --sx-tie:           #55606d;
  --sx-tie-ink:       #414b56;
  --sx-tie-wash:      #dee0e3;

  /* data-viz: ONE ink for every bar on the site, and a neutral zero */
  --sx-bar:           #4a5461;
  --sx-zero:          #b9c0c8;

  --sx-focus:         #1558b0;
  --sx-select:        #cbdaf0;

  /* radii */
  --sx-r-tag: 4px;
  --sx-r-chip: 6px;
  --sx-r-card: 10px;
  --sx-r-card-lg: 14px;

  /* the only two shadows in the system */
  --sx-shadow-sticky: 0 1px 0 var(--sx-border);
  --sx-shadow-raised: 0 1px 2px rgb(14 17 22 / 0.05), 0 2px 12px rgb(14 17 22 / 0.05);

  /* motion */
  --sx-dur-tap: 120ms;
  --sx-dur-ui: 200ms;
  --sx-ease: cubic-bezier(0.2, 0, 0.2, 1);
}

/* ── Dark, under the OS setting when no data-theme is stamped ────────────── */
@media (prefers-color-scheme: dark) {
  :root:where(:not([data-theme="light"])) {
    color-scheme: dark;
    --sx-bg:            #0b0d10;
    --sx-surface:       #14171b;
    --sx-surface-2:     #1c2026;
    --sx-surface-3:     #252a31;
    --sx-border:        #2b3138;
    --sx-border-strong: #3d444d;
    --sx-text:          #f2f5f8;
    --sx-text-2:        #aab4bf;
    --sx-text-3:        #919ba5;
    --sx-accent:        #4f95ee;
    --sx-accent-ink:    #9cc6f8;
    --sx-accent-wash:   #213043;
    --sx-win:           #179765;
    --sx-win-ink:       #5fd39c;
    --sx-win-wash:      #1c302a;
    --sx-loss:          #e9523f;
    --sx-loss-ink:      #ff9c8c;
    --sx-loss-wash:     #3e2625;
    --sx-tie:           #8b959f;
    --sx-tie-ink:       #c3ccd6;
    --sx-tie-wash:      #2b2f35;
    --sx-bar:           #aab4bf;
    --sx-zero:          #3d444d;
    --sx-focus:         #4f95ee;
    --sx-select:        #213043;
    /* shadows do not read on #0b0d10 — the hairline does the work */
    --sx-shadow-raised: none;
  }
}

/* ── Dark, under the explicit toggle (wins over the OS in both directions) ── */
:root[data-theme="dark"] {
  color-scheme: dark;
  --sx-bg:            #0b0d10;
  --sx-surface:       #14171b;
  --sx-surface-2:     #1c2026;
  --sx-surface-3:     #252a31;
  --sx-border:        #2b3138;
  --sx-border-strong: #3d444d;
  --sx-text:          #f2f5f8;
  --sx-text-2:        #aab4bf;
  --sx-text-3:        #919ba5;
  --sx-accent:        #4f95ee;
  --sx-accent-ink:    #9cc6f8;
  --sx-accent-wash:   #213043;
  --sx-win:           #179765;
  --sx-win-ink:       #5fd39c;
  --sx-win-wash:      #1c302a;
  --sx-loss:          #e9523f;
  --sx-loss-ink:      #ff9c8c;
  --sx-loss-wash:     #3e2625;
  --sx-tie:           #8b959f;
  --sx-tie-ink:       #c3ccd6;
  --sx-tie-wash:      #2b2f35;
  --sx-bar:           #aab4bf;
  --sx-zero:          #3d444d;
  --sx-focus:         #4f95ee;
  --sx-select:        #213043;
  --sx-shadow-raised: none;
}

/* ── Tailwind theme. `inline` is required: the utilities must resolve the
      var() at use-site so the dark overrides above take effect. ─────────── */
@theme inline {
  /* fonts — the variables come from next/font in layout.tsx */
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);

  /* colors → bg-surface, text-ink-2, border-hairline, bg-win, fill-bar, … */
  --color-bg:           var(--sx-bg);
  --color-surface:      var(--sx-surface);
  --color-surface-2:    var(--sx-surface-2);
  --color-surface-3:    var(--sx-surface-3);
  --color-hairline:     var(--sx-border);
  --color-rule:         var(--sx-border-strong);
  --color-ink:          var(--sx-text);
  --color-ink-2:        var(--sx-text-2);
  --color-ink-3:        var(--sx-text-3);
  --color-accent:       var(--sx-accent);
  --color-accent-ink:   var(--sx-accent-ink);
  --color-accent-wash:  var(--sx-accent-wash);
  --color-win:          var(--sx-win);
  --color-win-ink:      var(--sx-win-ink);
  --color-win-wash:     var(--sx-win-wash);
  --color-loss:         var(--sx-loss);
  --color-loss-ink:     var(--sx-loss-ink);
  --color-loss-wash:    var(--sx-loss-wash);
  --color-tie:          var(--sx-tie);
  --color-tie-ink:      var(--sx-tie-ink);
  --color-tie-wash:     var(--sx-tie-wash);
  --color-bar:          var(--sx-bar);
  --color-zero:         var(--sx-zero);

  /* type scale — 8 steps, two of them fluid. No three steps inside 2px. */
  --text-kicker: 0.6875rem;                    /* 11 — mono caps, the kicker voice */
  --text-kicker--line-height: 1;
  --text-kicker--letter-spacing: 0.10em;
  --text-kicker--font-weight: 600;

  --text-micro: 0.75rem;                       /* 12 — tab labels, chip letters */
  --text-micro--line-height: 1rem;
  --text-micro--font-weight: 500;

  --text-meta: 0.8125rem;                      /* 13 — timestamps, footnotes, recaps, cells */
  --text-meta--line-height: 1.125rem;

  --text-body: 0.9375rem;                      /* 15 — default reading size, team names */
  --text-body--line-height: 1.375rem;

  --text-lead: 1.0625rem;                      /* 17 — the next-game line, card leads */
  --text-lead--line-height: 1.5rem;
  --text-lead--font-weight: 600;

  --text-score: 1.25rem;                       /* 20 — mono tabular scores in lists */
  --text-score--line-height: 1.5rem;
  --text-score--font-weight: 600;

  --text-h1: clamp(1.375rem, 1.1rem + 1.1vw, 1.75rem);    /* 22 → 28 */
  --text-h1--line-height: 1.15;
  --text-h1--letter-spacing: -0.02em;
  --text-h1--font-weight: 600;

  --text-figure: clamp(1.75rem, 1.4rem + 1.6vw, 2.5rem);  /* 28 → 40 — stat values */
  --text-figure--line-height: 1;
  --text-figure--letter-spacing: -0.02em;
  --text-figure--font-weight: 600;

  /* named layout constants used in the fold arithmetic of §3 */
  --spacing-gutter:    1rem;      /* 16px phone side gutter */
  --spacing-gutter-lg: 1.5rem;    /* 24px desktop */
  --spacing-topbar:    2.75rem;   /* 44px phone */
  --spacing-topbar-lg: 3.5rem;    /* 56px desktop */
  --spacing-tabbar:    3.5rem;    /* 56px */
  --spacing-row:       3.75rem;   /* 60px two-line standings row */
  --spacing-gamerow:   4.25rem;   /* 68px game row */

  --radius-tag:     var(--sx-r-tag);
  --radius-chip:    var(--sx-r-chip);
  --radius-card:    var(--sx-r-card);
  --radius-card-lg: var(--sx-r-card-lg);

  --shadow-sticky: var(--sx-shadow-sticky);
  --shadow-raised: var(--sx-shadow-raised);

  --ease-sx: var(--sx-ease);
}

@layer base {
  html { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }

  body {
    background: var(--sx-bg);
    color: var(--sx-text);
    font-family: var(--font-sans), ui-sans-serif, system-ui, sans-serif;
    font-size: 0.9375rem;
    line-height: 1.375rem;
    font-synthesis-weight: none;
    -webkit-font-smoothing: antialiased;
    /* room for the fixed bottom tab bar + the notch */
    padding-bottom: calc(var(--spacing-tabbar) + env(safe-area-inset-bottom));
  }
  @media (min-width: 768px) { body { padding-bottom: 0; } }

  /* Mono is the voice of facts; Sans is the voice of names and prose. Nothing else. */
  .sx-num {                     /* digits that stack in a column */
    font-family: var(--font-mono), ui-monospace, monospace;
    font-variant-numeric: tabular-nums;
  }
  .sx-figure {                  /* large standalone numbers — never tabular */
    font-family: var(--font-sans), ui-sans-serif, system-ui, sans-serif;
    font-variant-numeric: proportional-nums;
  }

  /* The signature move: a 1px rule with an 11px mono kicker sitting on it. */
  .sx-kicker {
    display: flex; align-items: center; gap: 0.75rem;
    font-family: var(--font-mono), ui-monospace, monospace;
    font-size: var(--text-kicker); font-weight: 600;
    letter-spacing: 0.10em; text-transform: uppercase;
    color: var(--sx-text-3);
    border-top: 1px solid var(--sx-border);
    padding-top: 0.5rem; margin-bottom: 0.5rem;
    min-height: 1.75rem;
  }
  .sx-kicker > .sx-kicker-rule { flex: 1 1 auto; height: 1px; background: var(--sx-border); }
  .sx-kicker > a { margin-left: auto; color: var(--sx-accent); }

  /* Long lists stay in the HTML without costing layout on first paint. */
  .sx-dategroup { content-visibility: auto; contain-intrinsic-size: auto 480px; }

  ::selection { background: var(--sx-select); }

  :where(a, button, input, select, summary, [role="tab"], [tabindex]):focus-visible {
    outline: 2px solid var(--sx-focus);
    outline-offset: 2px;
    border-radius: var(--sx-r-tag);
  }

  @media (prefers-reduced-motion: reduce) {
    html { scroll-behavior: auto; }
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }

  @media (forced-colors: active) {
    /* Hue is gone. The letter, the written label and the bar's side of the zero
       rule already carry every meaning, so nothing needs a fallback channel. */
    .sx-chip { forced-color-adjust: none; border: 1px solid CanvasText;
               background: Canvas; color: CanvasText; }
    .sx-bar  { forced-color-adjust: none; background: CanvasText; }
    .sx-zero { forced-color-adjust: none; background: CanvasText; }
  }
}
```

### 4.3 Type scale in practice

| Token | px / line-height | Weight | Family | Used for |
|---|---|---|---|---|
| `text-kicker` | 11 / 1, `+0.10em`, caps | 600 | **Mono** | every section kicker, `FINAL`, `NL`, `OT`, column heads, tags |
| `text-micro` | 12 / 16 | 500 | Sans | chip letters, bottom-tab labels |
| `text-meta` | 13 / 18 | 400 | Sans | timestamps, footnotes, recaps, dense table cells |
| `text-body` | 15 / 22 | 400 / 600 | Sans | default prose, team names in rows |
| `text-lead` | 17 / 24 | 600 | Sans | the next-game line, card leads |
| `text-score` | 20 / 24 | 600 | **Mono, tabular** | scores in every list |
| `text-h1` | clamp 22 → 28 | 600 | Sans | page titles |
| `text-figure` | clamp 28 → 40 | 600 | Sans, **proportional** | stat-tile values; **one per view** at the top of the clamp |

**The typographic rule, in one sentence:** *Mono is the voice of facts, Sans is the voice of
names and prose, and nothing else.* Mono + `tabular-nums` only where digits stack vertically
— scores in a list, standings columns, axis ticks, game-log dates. Large standalone numbers
use Sans with **proportional** figures, because `tabular-nums` makes `−24` look loose at
40px. Headlines cap at an **18-character measure**; prose caps at **62ch**. Never a serif or
display face anywhere.

### 4.4 Spacing, radii, borders, shadows, motion

- **Spacing:** 4px base. Canonical steps 2 · 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64. Phone side
  gutter 16px, desktop 24px, content max-width 1120px. Vertical rhythm: 8 inside a row,
  12 between rows, 32 between kicker sections on phone, 48 on desktop.
- **Tap targets:** 44×44 minimum, never overlapping. Standings row **60px** (the whole
  two-line row is one block-level `<a>`; its hit area is exactly the row). Game row 68px.
  Chip links 40px tall with 8px gaps. Bottom tab items 78×56. *The states' buttons on the map of /rankings are 25px high
  (§78.9): the State select beside the search does the same.*
- **Radii:** tag 4 · chip 6 · card 10 (phone) / 14 (desktop) · pill 999. **Tables and
  full-bleed phone lists have no radius** — they run edge to edge, buying 32px of width back
  at 390px.
- **Borders:** one hairline, `1px solid var(--sx-border)`. Rows are separated by
  `border-bottom` only; never a box per row. The zero line in a diverging bar is
  `--sx-zero`, **solid, never dashed**. Non-league games get a 2px left border in
  `--sx-border-strong` **plus** the `NL` tag — a shape-and-word cue, not a hue.
- **Shadows:** two, neither decorative. `--sx-shadow-sticky` (a 1px hairline) on the sticky
  bar, scrolled or not, and `--sx-shadow-raised` under cards. The bar never swaps to the raised
  shadow: `data-sticky="scrolled"`, like the `.sx-on-fill` and `.sx-sticky-head` focus hooks,
  was not adopted, and globals.css carries none of them. Dark mode sets
  `--sx-shadow-raised: none` and leans on the border. **Neither token is self-referential**
  — each is a literal value in `:root`, aliased once into `@theme inline`. **[R-17]**
- **Motion:** 120ms tap feedback (`background-color` → `--sx-surface-2`), 200ms for the theme
  swap and `<details>` disclosure. Nothing else animates. No page
  transitions; no skeleton flash — a re-filter holds the previous render at `opacity: .6`.
  All of it collapses under `prefers-reduced-motion: reduce`.
- **Focus:** `:focus-visible` only — 2px `--sx-focus`, 2px offset, 4px radius, on links,
  buttons, inputs (the team finder's search field), selects, summaries, tabs and `[tabindex]`;
  inside a `.sx-flush` card (`overflow: clip`) the ring is drawn inset (`outline-offset: -2px`) so the
  clip cannot eat it (globals.css). No table header cell is focusable, so the `editorial` inset
  ring on sticky heads was dropped with the unused `.sx-sticky-head` hook. Accent-vs-surface is
  6.87 light / 5.88 dark, far past 3:1.
- **Print:** one unlayered `@media print` block at the end of globals.css. Paper is always light
  (the light token values, copied, for `:root` and `:root[data-theme="dark"]`; a white body), so a
  dark-theme reader never prints pale ink on white. The chrome (`.sx-chrome-top`,
  `.sx-chrome-bottom`), every `.sx-js-only` control, the league chip rows, the report line and the
  jump pills (`.sx-print-hide`, `.sx-jump`) are hidden; nothing is sticky; rows, small cards and
  insets avoid a page break inside. A bracket prints every round, stacked where the sheet is too
  narrow for its columns: no tab can be pressed on paper.

---

## 6. Data-viz decisions

### 6.1 Form: what is a table, what is a tile, what is a chart

Per the form heuristic, the answer is *usually not a chart*, and on this site it almost never
is.

| Thing | Form | Why |
|---|---|---|
| League standings | **Table** — 4 visual columns on phone in 2 lines, 13 on desktop | Eight teams × ten measures. "More than ~7 classes that all carry meaning → a table." A chart of this is a worse table. |
| Record, GF/GA, streak, goals per game | **StatTile row** | "A handful of headline numbers → a KPI row of stat tiles." A grouped bar chart of a team's own five numbers is the textbook mistake. |
| The team-page record | **One `text-figure` value** per tile, max one at the top of the clamp per view | The single number a page leads with. |
| Last night's results | **Rows** | Scores are text. There is no magnitude question. |
| Form (last 5) | **Chip strip with letters** | Five ordered categorical states, each carrying a letter. A micro-table, not a chart. |
| **Goal differential** | **Diverging bar column, hueless ink** ✅ | Polarity against a baseline, one row per team, one scale per table. Comparing sixteen signed integers down a column is slow; comparing bar lengths is instant. |
| **Margin by game** | **Diverging column micro-chart, hueless ink** ✅ | The one genuine change-over-time question a parent asks: "are the losses getting closer?" One series, signed, ≤14 points. |
| SCVAL's share of the CCS field | **Meter** | "A single ratio against a limit → a meter." `7 / 16` printed, accent fill on an accent-wash track. Not a pie of two slices. |
| Playoff projection | **Table with written status words** | A categorical outcome per team, and we have no probability model. |
| Playoff bracket | **CSS-grid tree** | A diagram, not a chart. |

**Two charts ship. That is the entire data-viz surface area.** *Since 2026-12-25 /rankings has two more: a map, and a
scale on each row's rule for the places a club could really hold (§78).*

### 6.2 Rejected charts, and why

- **Standings position over time (bump chart).** Eight lines that cross constantly. Crossing
  lines are an all-pairs form in practice, and the documented all-pairs cap is **three**
  series. Eight cannot be fixed by re-ordering or re-stepping; the answer is fewer series or
  facets, and neither tells the story. Cut.
- **Goals for vs goals against, two axes.** A dual-axis chart is the #1 charting mistake —
  the alignment of two scales invents a correlation. Even on one axis (both are goals) a
  two-line chart of a 5-game sample is noise. Both numbers are already stat tiles and their
  difference is the GD bar. **Explicitly banned by the brief.** Cut.
- **Scatter of GF vs GA, one dot per team.** Scatter is an all-pairs form: 16 teams need 16
  distinguishable hues against a cap of three. Cut.
- **Pie/donut of home vs away.** A 2-slice pie is a stat tile with extra steps. Rendered as
  `Home 0-3-0 · Away 0-2-0 · Neutral 0-0-0`. Cut.
- **Heatmap of the 8×8 division round-robin.** Genuinely a grid-magnitude problem, but a
  parent on a sideline does not have an 8×8 question and each cell would be 40px at 390px.
  Reconsider as a desktop-only extra *after* launch; never phone. Cut for v1. **[R-11]**
- **Any sparkline in a stat tile.** A 14-game season has no trend shape worth 12 points, and
  `MarginStrip` covers it honestly. `data-dense` argued this and then shipped one anyway;
  we don't. **[R-13]**
- **Playoff-berth probability bars.** *Nothing.* We have no probability model. A bar chart of
  invented percentages is the worst anti-pattern on this list. The `BerthMeter` shows the one
  real ratio (`7 / 16`) and the projection table shows ordered **words**.
- **Remaining-schedule-strength bars, and a `PTS` 3-1-0 column.** Coach tools, and the PTS
  column is not an SCVAL standing. Cut. **[R-11]**

### 6.3 Why the GD bar is ink — the validator says so

If the GD column had its own diverging pair (as `data-dense` shipped), the standings row
would carry four hues at once: GD-positive, GD-negative, win and loss. Run on the actual
on-screen set:

```
$ node validate_palette.js "#2a78d6,#e34948,#036a34,#df6860" --mode light --surface "#ffffff" --pairs all
Palette (light, surface #ffffff, categorical): 4 slots
  [PASS] Lightness band         all 4 inside L 0.43–0.77
  [PASS] Chroma floor           all 4 >= 0.1
  [FAIL] CVD separation         worst all-pairs #df6860↔#e34948 ΔE 3.8 (deutan) · tritan 6.0
  [FAIL] Normal-vision floor    worst all-pairs #df6860↔#e34948 ΔE 5.5 (normal) — below 15
  [PASS] Contrast vs surface    all 4 >= 3:1
  → FAILED — fix the marked checks                                              exit=1
```

Two different reds meaning two different things, five and a half ΔE apart, in a 60px row. The
same test on `data-dense`'s exact shipped row reproduces the judges' figures verbatim:

```
$ node validate_palette.js "#2a78d6,#e34948,#0ca30c,#d03b3b" --mode light --surface "#ffffff" --pairs all
  [FAIL] CVD separation         worst all-pairs #0ca30c↔#e34948 ΔE 2.5 (deutan) · tritan 4.7
  [FAIL] Normal-vision floor    worst all-pairs #d03b3b↔#e34948 ΔE 4.8 (normal) — below 15
  → FAILED                                                                      exit=1

$ node validate_palette.js "#3987e5,#e66767,#0ca30c,#d03b3b" --mode dark --surface "#14171b" --pairs all
  [FAIL] CVD separation         worst all-pairs #d03b3b↔#0ca30c ΔE 4.1 (deutan) · tritan 5.1
  [FAIL] Normal-vision floor    worst all-pairs #d03b3b↔#e66767 ΔE 9.9 (normal) — below 15
  → FAILED                                                                      exit=1
```

There is no re-stepping that fixes this, because the *roles* collide, not the hexes: a
quantity and a state cannot share a hue family in one visual field. **An ink bar removes the
hues rather than negotiating with them**, and it is the only GD encoding that is correct in
`forced-colors: active` with no fallback path.

### 6.4 Why divisions have no hue  **[R-15]**

`editorial` shipped a De Anza / El Camino categorical pair alongside its status hues and never
validated the combination. Run:

```
$ node validate_palette.js "#2a78d6,#eb6834,#036a34,#df6860" --mode light --surface "#ffffff" --pairs all
  [FAIL] CVD separation         worst all-pairs #df6860↔#eb6834 ΔE 5.0 (deutan) · tritan 2.4
  [FAIL] Normal-vision floor    worst all-pairs #df6860↔#eb6834 ΔE 5.0 (normal) — below 15
  → FAILED                                                                      exit=1

$ node validate_palette.js "#3987e5,#d95926,#179765,#e9523f" --mode dark --surface "#14171b" --pairs all
  [FAIL] CVD separation         worst all-pairs #e9523f↔#d95926 ΔE 2.3 (deutan) · tritan 3.1
  [FAIL] Normal-vision floor    worst all-pairs #e9523f↔#d95926 ΔE 4.0 (normal) — below 15
  → FAILED                                                                      exit=1
```

Division orange and loss coral are **4.0 ΔE apart in dark mode** and they coexist in any mixed
schedule list. `data-dense` caught this and removed orange; we go one step further and remove
the *channel*: the two divisions live in separate tables under separate kickers, are named in
text everywhere they appear, and need no color at all. **The site has no categorical palette.**
That is the cheapest possible resolution and it is also the correct one — division is an
identity the reader already has from the heading.

### 6.5 W / L / T without color-only meaning

Every result carries **four** redundant encodings, in this priority order:

1. **A letter** — `W`, `L`, `T` inside the chip. The primary channel. It survives grayscale,
   CVD, `forced-colors`, and a screenshot pasted into a group text.
2. **A written label** — `FINAL`, `SCORE NOT REPORTED`, `CANCELLED`, `POSTPONED`, spelled out in
   `text-kicker`, never abbreviated to a dot.
3. **Weight and lightness on the number itself** — the winner's score is 600 weight in
   `--sx-text`, the loser's 400 in `--sx-text-2`. Who won survives *total* desaturation with
   no chip at all (`editorial`'s fourth channel, folded into `GameRow`). **[R-19]**
4. **Hue** — win green, loss coral, tie neutral gray. The *last* channel, and the only
   optional one.

Plus `aria-label` on every chip and a sentence-form `aria-label` on every strip and score.
**There is no state anywhere on this site whose only difference is color**, and §10.9 makes
that a CI gate rather than a claim.

**Tie is deliberately hueless.** A tie is the "nothing happened either way" state, and a
neutral gray is exactly the diverging midpoint the rules ask for. It also removes the third
hue that would otherwise have to survive CVD beside green and coral. One decision satisfying
two rules.

**`ResultChip` has one visual treatment, not two.** Wash ground + 1px ring at the mark hue +
letter in the ink token. There is no `solid` variant, so the raw `--sx-loss` mark never
becomes a load-bearing fill under a letter. `editorial` claimed fill-vs-outline as a redundant
channel, but its `W` and `T` were both solid, so the channel distinguished only `L`; that
oversold channel is dropped in favour of the honest one (#3 above). **[R-20]**

### 6.6 Palette validation — the final runs

Surfaces validated: light card `#ffffff`, light plane `#f6f7f8`, light subtle plane `#f2f4f6`;
dark card `#14171b`, dark plane `#0b0d10`, dark subtle planes `#1c2026` and `#252a31`.
**`--pairs all` throughout**, because a `W` chip, an `L` chip and an accent `LIVE` pill can all
sit in the same visible list — the adjacent-only pairlist would hide a real collapse.

The complete on-screen hue set is **three slots**: win, loss, accent. There is nothing else.
The GD/margin bars are one ink, ties are gray, divisions have no hue, and school colors are
never an encoding.

#### ✅ The result pair, both modes, all four page planes

```
$ node validate_palette.js "#036a34,#df6860" --mode light --surface "#ffffff" --pairs all
Palette (light, surface #ffffff, categorical): 2 slots
  [PASS] Lightness band         all 2 inside L 0.43–0.77
  [PASS] Chroma floor           all 2 >= 0.1
  [PASS] CVD separation         worst all-pairs #df6860↔#036a34 ΔE 10.4 (protan) · tritan 34.0
  [PASS] Normal-vision floor    worst all-pairs #df6860↔#036a34 ΔE 31.3 (normal)
  [PASS] Contrast vs surface    all 2 >= 3:1
  → ALL CHECKS PASS                                                             exit=0

$ node validate_palette.js "#036a34,#df6860" --mode light --surface "#f6f7f8" --pairs all
  … identical figures …                          → ALL CHECKS PASS              exit=0

$ node validate_palette.js "#179765,#e9523f" --mode dark --surface "#14171b" --pairs all
Palette (dark, surface #14171b, categorical): 2 slots
  [PASS] Lightness band         all 2 inside L 0.48–0.67
  [PASS] Chroma floor           all 2 >= 0.1
  [PASS] CVD separation         worst all-pairs #e9523f↔#179765 ΔE 9.0 (protan) · tritan 34.8
  [PASS] Normal-vision floor    worst all-pairs #e9523f↔#179765 ΔE 29.4 (normal)
  [PASS] Contrast vs surface    all 2 >= 3:1
  → ALL CHECKS PASS                                                             exit=0

$ node validate_palette.js "#179765,#e9523f" --mode dark --surface "#0b0d10" --pairs all
  … identical figures …                          → ALL CHECKS PASS              exit=0
```

#### ✅ The full on-screen set — win + loss + accent, every plane it renders on

```
$ node validate_palette.js "#036a34,#df6860,#1558b0" --mode light --surface "#ffffff" --pairs all
Palette (light, surface #ffffff, categorical): 3 slots
  [PASS] Lightness band         all 3 inside L 0.43–0.77
  [PASS] Chroma floor           all 3 >= 0.1
  [PASS] CVD separation         worst all-pairs #df6860↔#036a34 ΔE 10.4 (protan) · tritan 4.8
  [PASS] Normal-vision floor    worst all-pairs #1558b0↔#036a34 ΔE 22.0 (normal)
  [PASS] Contrast vs surface    all 3 >= 3:1
  → ALL CHECKS PASS                                                             exit=0

$ node validate_palette.js "#036a34,#df6860,#1558b0" --mode light --surface "#f6f7f8" --pairs all
  → ALL CHECKS PASS   (same ΔE figures; contrast all ≥ 3:1)                      exit=0

$ node validate_palette.js "#036a34,#df6860,#1558b0" --mode light --surface "#f2f4f6" --pairs all
Palette (light, surface #f2f4f6, categorical): 3 slots
  [PASS] Lightness band · [PASS] Chroma floor
  [PASS] CVD separation         worst all-pairs #df6860↔#036a34 ΔE 10.4 (protan) · tritan 4.8
  [PASS] Normal-vision floor    worst all-pairs #1558b0↔#036a34 ΔE 22.0 (normal)
  [PASS] Contrast vs surface    all 3 >= 3:1        ← loss = 3.03 on the hover plane
  → ALL CHECKS PASS                                                             exit=0

$ node validate_palette.js "#179765,#e9523f,#4f95ee" --mode dark --surface "#14171b" --pairs all
Palette (dark, surface #14171b, categorical): 3 slots
  [PASS] Lightness band         all 3 inside L 0.48–0.67
  [PASS] Chroma floor           all 3 >= 0.1
  [PASS] CVD separation         worst all-pairs #e9523f↔#179765 ΔE 9.0 (protan) · tritan 7.6
  [PASS] Normal-vision floor    worst all-pairs #4f95ee↔#179765 ΔE 21.8 (normal)
  [PASS] Contrast vs surface    all 3 >= 3:1
  → ALL CHECKS PASS                                                             exit=0

$ node validate_palette.js "#179765,#e9523f,#4f95ee" --mode dark --surface "#0b0d10" --pairs all
  → ALL CHECKS PASS                                                             exit=0
$ node validate_palette.js "#179765,#e9523f,#4f95ee" --mode dark --surface "#1c2026" --pairs all
  → ALL CHECKS PASS                                                             exit=0
$ node validate_palette.js "#179765,#e9523f,#4f95ee" --mode dark --surface "#252a31" --pairs all
  → ALL CHECKS PASS                                                             exit=0
```

**Seven planes, two modes, all-pairs, zero failures.** The one honest caveat: the *reported*
tritan figures are low — 4.8 light and 7.6 dark on win↔loss. Tritanopia is rare and the
validator does not gate on it, but this is precisely why the letter is channel 1, the written
label is channel 2, and the winner's weight is channel 3. Under tritan simulation the green
and the coral converge and a `W` still reads as a `W`. No design change; a reason the design
is already right.

#### ❌ Rejected — a third status hue for LIVE

```
$ node validate_palette.js "#036a34,#df6860,#a5730a" --mode light --surface "#ffffff" --pairs all
  [WARN] CVD separation         worst all-pairs #a5730a↔#df6860 ΔE 7.7 (protan) · tritan 11.5
  [FAIL] Normal-vision floor    worst all-pairs #a5730a↔#df6860 ΔE 13.9 (normal) — below 15
  → FAILED                                                                      exit=1

$ node validate_palette.js "#179765,#e9523f,#f0a72a" --mode dark --surface "#14171b" --pairs all
  [FAIL] Lightness band         outside band: [["#f0a72a",0.78]]
  → FAILED                                                                      exit=1
```

The normal-vision floor is a hard gate that secondary encoding does not excuse, and in dark
mode the 0.48–0.67 band forbids a bright gold outright. Every amber that *did* pass a grid
search came out a light-mode olive (`#928a07`) or a dark-mode brown at 3.05:1 (`#8d5901`) —
legal and ugly. **So the amber slot was deleted rather than tolerated**, and `LIVE` moved to
the accent + a pulsing dot + the word. `editorial` shipped `#fab219` here anyway; a passing
alternative existed and this is it.

#### ❌ Rejected — the documented status scale as-is

For the record, the reference `good / critical / warning` steps do not clear this product's
bar, which is why a product-specific instance was derived:

```
$ node validate_palette.js "#0ca30c,#d03b3b,#fab219" --mode light --surface "#ffffff"
  [FAIL] Lightness band         outside band: [["#fab219",0.811]]
  [FAIL] CVD separation         worst adjacent #d03b3b↔#0ca30c ΔE 4.1 (deutan) · tritan 24.4
  [WARN] Contrast vs surface    below 3:1 — relief required: [["#fab219",1.83]]
  → FAILED                                                                      exit=1
```

`ΔE 4.1` between good and critical is the classic red/green collapse. The shipped pair gets
**10.4 light / 9.0 dark** by spreading the two hues apart in *lightness* as well as hue —
which is also why win reads as a deep forest green and loss as a lighter coral, and why
darkening the coral for extra contrast is not available (a test at `#d6564e` clears 3:1 on
every plane but collapses CVD separation from 10.4 to **5.5**, `exit=1`; the lightness spread
*is* the CVD margin).

#### Not run through the categorical validator, on purpose

- **Ink, surface and structure tokens.** These are not a categorical palette. Checked with
  WCAG text contrast instead — the full matrix is §4.1, weakest pair `--sx-text-3` on
  `--sx-surface-3` at 4.66 light / 5.11 dark, both AA.
- **Chip inks on their own washes.** Text-on-fill pairs: weakest is loss ink on loss wash at
  **5.80 light / 6.88 dark**. All AA.
- **`--sx-bar`.** A single gray ink; it sits below the chroma floor *by design* and running
  the categorical validator on it would FAIL for the wrong reason. Checked as WCAG contrast:
  **7.69 light / 8.55 dark** on the card, 6.31 / 6.87 on the chrome plane — far past the 3:1
  mark floor everywhere it renders.
- **The GD diverging scale.** Two arms of one ink plus a neutral gray midpoint — there is no
  multi-step ramp, so there is no lightness monotonicity to validate.
- **The `BerthMeter` track.** One ratio, accent fill on accent-wash track; fill-to-track
  contrast measured at **5.19 light / 4.38 dark**, and `7 / 16` is printed, so the value is
  never carried by the fill alone.
- **No ordinal ramp is defined.** `data-dense` built a 4-step blue ordinal ramp for berth
  tiers, which passed `--ordinal` but made one hex mean three things (link accent, positive
  differential, "likely" tier) — a collision both judges flagged. Our berth statuses are
  **written words** with a 2px rule after the 7th berth, so the ramp is unnecessary and is
  not shipped. **[R-21]**
- **School colors.** Not a palette — 16 uncontrolled brand hues, never used as an encoding.
  `TeamMonogram` enforces per-school letter contrast at build time (§7.1).

### 6.7 Interaction layer

- **GD bar:** the whole 60px standings row is the hit target and links to the team page.
  Focus shows the same outline as hover. No tooltip — the numeral is printed beside the bar.
- **MarginStrip:** each column is an `<a>` to `/game/[id]` with a ≥30px hit area; hover and
  `:focus-visible` reveal a CSS-only tooltip with date, opponent, H/A/N, score, margin and
  league flag. **The tooltip never gates a value** — the `<details>` table twin is directly
  below.
- **Filters:** one row, above everything they scope, on `/schedule` only. Never per-card,
  never per-section. Re-filtering never repaints a mark, because color follows the entity's
  *state*, not its row number.
- **Refetch:** there is none. The page is static; a new snapshot is a new deploy. A re-filter
  holds the previous list at `opacity: .6` — no skeleton flash, no layout jump.
  *(The festival pages are the one exception, §35.7: a GET of one small festival page every three
  minutes while the tab is visible, read only for its scores stamp, to say "New scores are in" —
  never a refetch of the page itself.)*

---

## 26. Visual refresh amendment (2026-10)

A pass to take the site off the generic template look (Geist on pale gray, every block a
soft-shadowed rounded card, every control a capsule, a tinted pill for the current page) and back
toward this spec's own idea of a ruled scoreboard. It wins over §4.4 and §7.2 where they disagree.

### 26.1 Decisions this reverses

- **The section rule is back (§7.2, R-9).** A page-level h2 sits under a 2px ink rule, an h3 under
  a 1px `--sx-border-strong` hairline; in-card labels (`size="label"`) stay bare. Kickers remain
  sentence case (§15.8). Stacked headings on `/standings` now have a visible rank.
- **Flat surfaces.** `--sx-shadow-raised` is a transparent zero layer in light mode too, so a card is
  its 1px ring and nothing else, as dark mode always was; hover (`.sx-lift`) darkens the ring rather
  than floating the card.
- **Radii.** tag 4 · chip 8 · control 10 · card 8 · card-lg 10. `control` (new) is the selectors:
  league, region and filter chips, division tabs and the date rail. Buttons and link pills use
  `chip`. A full pill survives only where the shape is the meaning (the dashed "pending" chip) and
  for the round theme toggle.
- **Selected selector = inverse ink** (`--sx-text` fill, `--sx-surface` text: the measured
  18.91 / 16.43 pair swapped), not accent wash plus an ink ring. The check glyph stays. The pre-paint
  scope stylesheet draws the same state.
- **Top-bar current page = ink, semibold, 2px ink underline**, not an accent-wash capsule. The phone
  tab bar keeps its wash capsule.
- **Team stat tiles are unboxed**: a hairline over label, value, sub; a box-score line rather than
  eight floating cards.

### 26.2 Home: the latest results first

On a first visit (no remembered league) the cross-league "Latest from every … league" block now comes
before "Find your team" and the league cards. With the finder first, a 390 x 844 phone's first screen
held no score at all; the league cards are a directory, not news. DOM order is still reading order.
From 768px the latest block's league groups run two-up, so a score sits next to its team names
instead of across a 1,100px row. §15.6's composition is otherwise unchanged.

### 26.3 Copy: no implementation words

Reader-facing text does not describe how the page is drawn or built: no pixel sizes ("2px rule" is
"the labelled line"), no "ink", "rendering", "pipeline", "snapshot", "run", "static", "API" or
`localStorage`. The About page says "update" for a data refresh. Comments and pipeline logs are
unaffected.

### 26.4 Not changed, and recommended next

- **Typeface.** Geist is the create-next-app default and reads as such. A face with more character
  (a variable grotesque with a width axis, condensed for headings and figures) would do the most
  for the site's identity, but `tests/support/text-metrics.ts` is calibrated to Geist's advances and the
  tab-label and pin-label tests depend on it, so a swap must re-measure those tables.
- **The phone "See something missing?" bar** takes 44px of every page's fold (§1.3 budgets the
  chrome at 100px) and repeats the header's and footer's report links.
- **Long intros.** `/leaders` and `/playoffs` open with five to nine lines of method before any
  data; the caveats could move into a disclosure under a one-line lead.

### 26.5 Consistency pass (2026-10-13)

Rules this pass set, so later work keeps them:

- **Measures.** From 768px a game list (Home's latest and next slates, `/schedule` day blocks, JV
  day games) is capped at 48rem, left-aligned; from 1024px so are the compact standings tables
  (`/standings`, `/teams`), the `/jv` tables and the tournament seeds table. Home's My-team card and
  its header stop at 36rem (576px, still wider than a 390 phone card, so its 24.5rem floor holds);
  Home's "Other leagues" list keeps the 46rem measure, each row's arrow right after its text. A section header with an action over one of
  these (Home's slates, a `/schedule` day row, `/playoffs` seeds, `/jv` and `/teams` league
  headers) takes the same cap, so the action sits over the list it opens. Below those widths every
  one still bleeds or fills the column.
- **Pills.** `.sx-pill` has 10px of block padding: a one-line pill keeps its 40/44px, and a
  label that wraps (the `/about` PDF pills, Home's 2-up "Show <LEAGUE> here" buttons at 390) is
  60px, with even space above and below, rather than text touching its edges.
- **PageHeader.** Below 1024px the aside stacks under the title block, 16px down and left-aligned,
  on every page. From 1024px it sits beside the title and the title block keeps at least 28rem; an
  aside too wide for that wraps under the title, right-aligned, with a 16px row gap (no current
  aside does). Amended by §30: from 768px the aside sat beside the title or under it by its own
  width, so one route's header changed height by league. The `/history` league jump pills show from
  768px at every width.
- **Jump targets** rely on `html`'s `scroll-padding-top` (6.5rem on a phone, 7.5rem from 768px)
  alone; no section adds its own `scroll-mt-*`.
- **Whole-row links.** Compact standings, `/jv`, `/history` standings and `/leaders` school-board
  rows are one link each: the name link's `::after` stretches over a `relative` row. A `/leaders`
  player-board row is about the player, so its school stays an inline link in the meta line. The JV table carries the
  team monogram and the pinned row's "Your team." note like the compact table, and its names wrap
  to two lines rather than truncating.
- **Grid lists (§10.8).** A short last row is finished by aria-hidden filler cells
  (`components/ui/GridRowFiller.tsx` (gone)) with the same `border-t border-divider` hairline, shown only
  where the count leaves the row short. No container gap rules, no new elevation, no hue.
- **Separators.** In a dotted or comma list the dot or comma sits inside the nowrap span of the
  item before it, then a plain space, so no line starts with one. A no-break space after an
  inline-flex `.sx-action` link does not do this: the link is an atomic inline.
- **Schedule filters.** The More-filters tray floats over the list from 1024px (Escape and a press
  outside close it); below that it is an in-flow inset tray. Removing a filter chip moves focus to
  the chip now in its place, or to the count line when none is left. The timeline rail's `● Today`
  chip reads `● Next` on a day with no game and jumps to the next game day.
- **Team page.** From 768px the Last card uses the Next card's 44px pills ("Full game page",
  "MaxPreps box score" or "MaxPreps game", "NFHS stream"). In "Who we haven't beaten" an
  official-only fixture dated today or later reads "next <date>"; "unreported" is for past-dated
  ones only. A game-log row whose content box is under 16.75rem (large text) moves the opponent and
  status to a second line.
- **Pin focus.** After an unpin the team's tile takes focus only when it is on screen; otherwise
  the My-team finder does, with `preventScroll`.
- **Playoffs.** In Key dates the league label follows the title. A lone pairing card under a
  "Play-in" header shows only its date and time, and "they move with every result" is said once:
  on the unsettled card, or in the footer when every pairing is settled.
- **Copy.** The standings legend's subject is the league's `standaloneName` ("North County
  publishes no standings…"; "the LA independents publish…"). Spoken row labels give the record in
  words with real plurals ("1 point"). `/about` cross-check rows print dates with `shortDate` in a
  `<time>`.

## 30. Text-width amendment (2026-10)

The owner reported that layouts differed because text widths differed. An audit measured every
route at 320–1440px (Playwright, `getBoundingClientRect`) and found the same component laid out
differently by the length of its words: a status that fit beside a name in one row and wrapped under
it in the next, a column sized by the longest label in one table and not its neighbour, a chip a
check wider on its own league's page, and fallback fonts that were not the width of Geist. This
section wins where earlier sections disagree.

**The rule.** Geometry comes from the layout, never from the text. A column, slot or track that
repeats down a list, across sibling tables or cards, or across a league's pages has a fixed width,
or one taken from a shared grid; text that does not fit wraps or ellipsizes inside it. A row grows
only when its content genuinely cannot fit (a name that wraps, SCORE NOT REPORTED), never because a
neighbouring label is longer.

- **Game summary rows** (GameRow, Home's latest rows; the shared `SummaryLead`). The 80px lead holds
  three fixed slots: clock 16px, status and decider tag 16px on one line, chips 20px, reserved when
  empty. That is 52px, the two team lines' height, so every row is 76px whatever its labels say.
  SCORE NOT REPORTED (two caps lines, 84px), a shootout tally, a 2 OT tag with the †, a postseason
  chip or a wrapped team name still grow their row. Home's latest rows are GameRow's lead and team
  lines without the mascot tiles. JV day rows: a 24px status or clock slot over a 20px chips slot,
  every row 60px. A postseason chip is a phrase, not a code: a wrapping capsule, never a Tag in a
  fixed tag track; in "Next up" (whose tag track is a fixed 4rem) it takes its own line.
- **Game log.** Under 25rem of row width the opponent ends line 1 and the status is always line 2,
  under the result chip; from 25rem the status has its own track (7.5rem, 10rem from 30rem, 14rem
  from 40rem), left-aligned, so FINAL starts at one x down a log. §26.5's large-text rule stands.
- **Form going in, official fixtures.** Below 768px the form strip always sits under the name. A
  league's official fixtures put the status under the date in a 5.25rem lead and the division under
  the matchup; on a team page the status is a fixed 4.75rem and a team outside the registry gets the
  ghost monogram.
- **Tables.** Tables that repeat on a page, side by side or stacked, take their column widths from
  `table-fixed`, a `<colgroup>` or explicit widths no shorter than their longest value; content-sized
  `w-px` columns are for one-off tables only. The /playoffs projection is `table-fixed` from 768px
  (Status 55%, 13rem from 1024px; the monogram hides at 768–1023), `/history` decides its Overall
  column once per league, and the /about cross-check, MCAL seeds and awards columns are fixed.
- **Numbers that stack** sit in a right-aligned `inline-block` of `min-w-[Nch]` sized to the longest
  value (the phone standings' "10/12 GP" and "10-1-0 overall"), so the words after them start at one
  x. A mark after a value (the backfill †) hangs into the cell's padding and never moves the digits.
  Below 390px the phone standings' League column is 56px with 1px of left padding (PTS takes 4px of
  right padding instead), so a six-character record fits without the column growing in some tables.
- **Connectors.** "at" or "vs" between two names never ends a line: on a phone it wraps with the
  second name; from 768px a pairing is three columns (side, connector, side).
- **Cells side by side line up line for line.** Where grid cells with a fixed number of lines sit
  side by side (Home's league cards, `/commits` and club player cells, bracket rounds), each cell is
  a subgrid of the parent's rows (`grid-rows-subgrid row-span-N`; `GridRowFiller` spans N too), with
  `gap-y-0` because a subgrid inherits the parent's row gap. Lists whose cells vary in line count
  (`/recruiting`, `/clubs`) are exempt. A league card's "Show <LEAGUE> here" button is one size per
  breakpoint: full width and 60px tall two-up below 640px, 200px wide from 640px.
- **Brackets.** Every card in a bracket is one height: when any game has a note, every card keeps a
  one-line note row, ellipsized, with the whole note in the card's screen-reader sentence. Round
  headings and the byes row share subgrid rows across rounds. Round columns start at 768px for up to
  three rounds and at 1024px for four or five.
- **Leading slots and status columns belong to the table.** If any row has a jersey number, every
  row keeps the box (a dash, "No number listed" to a screen reader). "Who we haven't beaten" keeps a
  92px status column; where the league has no fixed schedule it widens to 148px from 640px, and below
  that "no league game listed" wraps inside it.
- **State never changes width.** A selected chip, pill or nav item holds its semibold width at rest
  (`.sx-weight-hold`: a hidden zero-height semibold copy of the label), so the current or pending item
  never moves the others. Chips always lay out their check (§15.4). The schedule filter selects are
  fixed from 768px (team 13rem, division 12rem), so "More filters" sits at one x per league shape.
  PageHeader stacks below 1024px (§26.5).
- **Fonts.** Fallbacks are metric-matched, so the swap to Geist moves nothing. Sans keeps next/font's
  "Geist Fallback" (Arial at 104.76%) plus a bold face (Arial Bold at 99.3%, weights 600–900; the
  body sets `font-synthesis-weight: none`). Geist Mono's fallback is a system monospace with its line
  metrics ("Geist Mono Fallback"; Consolas, 0.55em wide, size-adjusted to 109.13%), never Arial,
  which next/font picked at 134.59% and which made mono text 25–32% wider until Geist Mono loaded.
  The theme's font stacks end in a generic family, so a machine without Arial no longer falls to
  serif. A pinned team's own page hides "This replaces your pinned team." before first paint (a
  server-rendered style keyed to its slug), instead of showing it and shifting the page by 28px.
- **League share card.** Place and stats are fixed tracks and the name takes the rest on one line;
  a card with three or more division columns puts the stats under the name rather than ellipsize it.

**Not changed (owner calls).** League games still carry their league chip in a league context
(§5.4 says they carry none; [the JV pages](../jv-and-freshman.md#the-jv-pages) say JV rows carry it), and the decider tag stays in the
status line rather than after the score (§7.4). Home's mini standings keep their GD bars on phones,
where about a third of the names wrap; `/leaders` player rows keep their full school · league ·
grade · position line, which wraps on some rows. The arrows →, ← and ↗ are still glyphs from a
system font (the served Geist subset lacks them); tests pin them as text.

## 39. No live indicators on the season sites; gated ones on the tournament pages (2026-12-03)

Owner decision, 2026-12-03, after the basketball site showed nine 7:00 and 7:30 PM games under "Live" with no score
from an 8:34 PM refresh until the next morning's: "Let's not mark games as live based on the last refresh." This
restores R-12 (§1.2, §5.2 row 7) and reverses §33's live board.

### 39.1 The season sites

- **Nothing is marked live.** The live board (`components/schedule/LiveBoard.tsx` (gone), `.sx-liveboard`, `.sx-livegame*`),
  the "Live" status of a game row, the game page's board and a bracket cell (`.sx-live`, its pulse), the date bar's
  "2 live" count, and the tokens `--sx-live` and `--sx-band-live` are deleted. A row has three states: final,
  upcoming, off (`src/site/shared/games/row-parts.tsx` `rowState`).
- **A game in progress at the last refresh** keeps `status: 'live'` in the snapshot (the source's fact: the cross-checks
  and the standings' missing-game list read it) and renders as a game still to play: its start time in the status
  slot, no score, in the day's list like any other. The next refresh brings its final.
- **Why not the reader's clock.** A label worked out from the start time and the browser's clock would not go stale,
  but it would be a guess (a game length per sport, no late starts, no postponements, no time-TBA games) for a site
  that has no score to show beside it: the refreshes are twice a day at most. The start time already says it.
- **The stamp.** "Updated 3:42 PM" is at the end of the league row on every Scores page (it sat in the board's head
  while a board showed). The page keeps its place and the time comes from `/updated.json` (`UpdatedTime`), so that a
  refresh leaves the pages it brings nothing new to as they were. The navy band is the header and the footer only.

### 39.2 The tournament pages (§35, §37)

Their feed is re-read every 10 minutes while games are played (§35.6), so "Live", a team's "Now" and a score so far
are true then, and only then. The pages are static, and a refresh commits only when the feed changed, so neither the
build nor the file's `fetchedAt` can say whether the refreshes are still running; the reader's clock can.

- **The windows.** `src/domain/tournaments/event-crons.ts` `shortRefreshWindows`: one per unbroken run of slot refreshes (a
  day of the event), from its first scheduled run to 20 minutes after its last (GitHub's lateness plus one interval).
  The day's catch-up run is not one.
- **The clock.** `src/site/features/tournaments/event/EventLiveWindow.tsx` (client, rendered in the head of each of the event's
  pages, `EventChrome.tsx`, only when the file has a game in progress) stamps `<html data-fest-live>` while the reader's clock is inside a window, at each
  edge and whenever the tab is shown again; `src/site/features/tournaments/event/live-window.ts` is the import-free logic.
- **The words.** Every live word and in-progress score carries `data-fest-live-only`, hidden without the stamp; a
  team's "Now" sits beside a `data-fest-live-off` "Next", and a team's row gives its start time in place of the score
  so far (`src/site/features/tournaments/event/LiveWords.tsx`; the schedule row, the team list, the finals box, the team card, the
  team and club pages). Without JavaScript, between an event's days and after it, such a game reads as one still to
  play.
- **Now.** Both 2026 events are over and every game in both files is final (295 and 730), so no page carries a live
  word or the clock; tests/site/features/tournaments/event-live.test.ts holds that, and the gating on edited copies of the file.
