# Design: routes and pages (§1-§3, §8, §18, §36)

## 1. Information architecture

> **Amended 2026-12-31.** §1.1 and §1.2 are the plan for the first site, two divisions of one league. Every route of
> today's sites is in [routes.md](../routes.md), and the header has a team search.

### 1.1 Routes — exact and complete

| URL | Answers first | Rendering | Params |
|---|---|---|---|
| `/` | "What just happened, and when's the next one?" | static | — |
| `/standings` | "Where do we stand?" Both divisions, De Anza first, `#de-anza` / `#el-camino` anchors | static | — |
| `/schedule` | "What's the whole season look like?" All ~174 contests, date-grouped | static shell + client filters | — |
| `/scores/[date]` | "What were Tuesday's scores?" One day's slate | static, `generateStaticParams` over every date with a contest (~50) | `date` = `YYYY-MM-DD` |
| `/game/[id]` | "What was the final, and can I send it to the group chat?" | static, `generateStaticParams` over all 174 games | `id` = the game's slug (`2026-10-06-santa-catalina-at-greenfield`: [Game URLs](../routes.md#game-urls)); every URL it had before redirects to it |
| `/teams` | "Find my school." 16 monogram tiles by division | static | — |
| `/teams/[slug]` | "How is *my* team doing?" | static, `generateStaticParams` over 16 | `slug` = `homestead`, `los-gatos`, … |
| `/playoffs` | "Are we in, and who do we play?" Two modes on `snapshot.playoffs.seededAt` | static | — |
| `/history/2025-26` | "How did last year finish?" 2025-26 final standings + all-league awards | static | — |
| `/about` | "Where does this come from and can I trust it?" | static | — |
| `/clubs` *(§17)* | "Which clubs do players here play for?" The youth clubs by region, each with its tied players' count and schools | static | — |
| `/clubs/[slug]` *(§17)* | "Who here plays for this club, and how do we know?" | static, `generateStaticParams` over `data/field-hockey/clubs.json` (13, a club with no tied player included) | `slug` = `sf-hawks`, `fly-fhc`, … |
| `/commits` *(§21)* | "Who here has committed to play in college, and where?" Players by class year, then the colleges | static | — |

Machine routes: `/sitemap.xml` (`app/sitemap.ts`), `/robots.txt` (`app/robots.ts`),
`/manifest.webmanifest`, and `opengraph-image.tsx` at the root plus under
`teams/[slug]/`, `scores/[date]/` and `game/[id]/` via `ImageResponse`.

**Why `/game/[id]` exists** (it was `phone-first`'s largest product gap). A final score is
the object people actually share, and a `<details>` row inside a date page has no URL, no OG
card, and nothing to land on. The page is not "one paragraph": it is the shareable
scoreboard — both teams' monograms and records, the line score with its decider, the
result sentence, venue with a directions link, stream and ticket links, both teams' form
strips going into the game, the head-to-head history between these two schools this season,
and the MaxPreps box-score deep link. 174 pages of that is ~180 KB of extra HTML across the
whole build and it prerenders in the same pass. **[R-4]**

### 1.2 Deliberately absent

- **No search.** 16 teams, 10 pages; `/teams` beats a search box.
- **No login, notifications or comments.** A cron-fed snapshot has nothing to gate.
- **No division sub-routes.** Both tables fit one page and the page's job is comparison;
  the "tabs" are `#de-anza` / `#el-camino` anchors, so they work with JS off and are
  shareable. A tab that *hides* the other division is a worse deal here.
- **No standings-position bump chart, no GF/GA dual axis, no GF-vs-GA scatter, no
  home/away pie, no 8×8 heatmap on phone, no sparkline in a stat tile.** §6.2.
- **No `WHO'S HOT`, no remaining-schedule-strength bars, no `PTS` column, no 8×8 tiebreak
  matrix.** These serve a coach; the brief names a parent first. Both judges flagged them
  as `data-dense`'s audience drift and they are not imported. **[R-11]**
- **No live clock, no named-player lede, no `cacheLife('minutes')`, no `LiveRefresh`.**
  The snapshot is a once-daily cron of auto-generated one-sentence recaps with no player
  names and no game clock. `/about` says so in plain words, and a game MaxPreps marks in
  progress renders exactly like a scheduled one: a static page published hours earlier cannot
  know whether the game is still on, so a `LIVE` marker would go stale. **[R-12]**

### 1.3 Global chrome — measured

**Phone (390×664 logical).**

| Element | Height | Behaviour |
|---|---|---|
| Top bar | **44px** | `position: sticky; top: 0`. Wordmark (or `←` + page title) · freshness stamp · theme toggle, **all on one line** |
| Content | — | 16px side gutter; full-bleed zero-radius lists |
| Bottom tab bar | **56px** + `env(safe-area-inset-bottom)` | `position: fixed; bottom: 0`; in Firefox `sticky` as the body's last child (Firefox for Android did not draw the fixed bar while its toolbar was collapsed) |

Permanent chrome is **100px of 664 (15.1%)**, down from `phone-first`'s 104px, and the
freshness stamp moves *into* the top bar rather than occupying its own 28px row — a real
28px returned to the fold on every page. **[R-5]**

**Desktop (≥768px).** 56px sticky top bar: wordmark + 7 nav links + theme toggle. No
sidebar, no bottom bar (`body { padding-bottom: 0 }`). Content max-width 1120px, centered,
24px gutters.

**Every page** ends in the `Attribution` footer: *"Data from MaxPreps and SBLive/SI"* with
live deep links, the snapshot timestamp, and the not-affiliated line.

---

## 2. The reference data every wireframe in this spec is drawn against

`phone-first`'s wireframes used invented numbers (Homestead 4-1-0, form `WWW`), and both
judges flagged that the layout was never stress-tested against the real distribution. Every
figure below comes from the verified MaxPreps league payloads in this session's scratchpad
(`da.json`, `ec.json`, snapshot **2026-09-28**). **All §3 wireframes use these numbers and
nothing else.** **[R-6]**

**De Anza — the source table has SEVEN rows. Wilcox is absent.**

| # | Team | League | Pct | GF | GA | GD | Form (old→new) |
|---|---|---|---|---|---|---|---|
| 1 | St. Ignatius | 3-0-0 | 1.000 | 14 | 3 | **+11** | W W W |
| 2 | Saint Francis | 4-1-0 | .800 | 36 | 6 | **+30** | W W L W W |
| 3 | Los Altos | 2-1-1 | .625 | 9 | 8 | **+1** | W T L W |
| 4 | Valley Christian | 2-1-1 | .625 | 6 | 14 | **−8** | L W W T |
| 5 | Fremont | 1-4-0 | .200 | 5 | 18 | **−13** | L W L L L |
| 6 | Cupertino | 0-5-0 | .000 | **0** | 23 | **−23** | L L L L L |
| 7 | Homestead | 0-5-0 | .000 | **0** | 24 | **−24** | L L L L L |
| — | **Wilcox** | **—** | **—** | **—** | **—** | **—** | **—** (absent from source) |

**El Camino — eight rows.**

| # | Team | League | Pct | GF | GA | GD | Form |
|---|---|---|---|---|---|---|---|
| 1 | Los Gatos | 5-0-0 | 1.000 | 32 | 6 | **+26** | W W W W W |
| 2 | Archbishop Mitty | 4-1-0 | .800 | 24 | 9 | +15 | W W L W W |
| 3 | Presentation | 3-1-1 | .700 | 18 | 11 | +7 | W L W T W |
| 4 | Saratoga | 2-2-1 | .500 | 14 | 16 | −2 | T W L W L |
| 5 | Palo Alto | 2-3-0 | .400 | 12 | 17 | −5 | W L W L L |
| 6 | Santa Clara | 1-3-1 | .300 | 10 | 19 | −9 | L T L W L |
| 7 | Lynbrook | 1-4-0 | .200 | 7 | 18 | −11 | L L W L L |
| 8 | Monta Vista | 0-4-0 | .000 | **0** | 43 | **−43** | L L L L |

**Seven facts in that data that changed the design.** (Full detail in §12.)

1. **Wilcox is absent from the feed** → membership is a repo constant, left-joined. **[R-6]**
2. **Three teams have a genuine league GF of `0`** (Cupertino, Homestead, Monta Vista). So
   "never render a missing score as 0-0" is a *discrimination* problem, not an avoidance
   problem: a real `0` and a `null` must be told apart at 13px on a phone. §5.3.
3. **GD spread differs by ~19 goals between divisions** — De Anza `|GD|max = 30`, El Camino
   `|GD|max = 43`. A single shared bar domain squashes every De Anza bar; the domain is
   **per division**. **[R-2]**
4. **MaxPreps ranks St. Ignatius (3-0-0, 1.000) above Saint Francis (4-1-0, .800)** — the
   league sorts on win percentage, not wins. Our sort matches the source by construction.
5. **Los Altos and Valley Christian are both 2-1-1, separated by 9 goals of differential**
   (+1 vs −8). That pair is why GD earns a visual mark at all.
6. **The pinned-team example in every wireframe is Homestead at 0-5-0 with a genuine
   `0` GF and an `L L L L L` form strip.** The design is stress-tested against the worst
   row in the league, not a flattering one. **[R-6]**
7. **The example MaxPreps disagreement is Fremont**: we compute 1-4-0, MaxPreps publishes
   2-4-0. It is published in-page, not resolved silently. §9.

**Recap shape** (§5.8): the site writes its own sentence, winner first: *"Santa Clara won
their away El Camino Division league game against Saratoga 3–2."* MaxPreps' own sentence (*"On
9/24, the Saratoga varsity field hockey team lost their home conference game against Santa
Clara (CA) by a score of 3-2."*) is no longer stored or printed.

---

## 3. Page-by-page wireframes

Phone frames are drawn to **390px** and must not break at 360px or 400px. Desktop frames are
drawn to **1280px**. `[HM]` = a `TeamMonogram`. `(W)` `(L)` `(T)` = a `ResultChip`.
`▓` = the pinned team's 2px accent left rule.
A rule-and-kicker header renders as `──── KICKER ─────────────── action →`.

**Fold arithmetic.** Usable content height on a 390×664 viewport is
`664 − 44 (top bar) − 56 (bottom bar) = 604px`. Every page below states what fits in it.

### 3.1 Home — `/`

**Fold budget, pinned:** top bar 44 · `MY TEAM` kicker 28 · `MyTeamCard` 240 ·
`LATEST SCORES` kicker 28 · 3 × `GameRow` 68 = 204. **Total 544 of 604**, leaving 60px so the
fourth row *peeks* — the correct signal that the list continues.

**Fold budget, not pinned:** top bar 44 · `PinPrompt` 88 · kicker 28 · 6 × `GameRow` 68 =
408. **Total 568 of 604.** Six rows, designed as its own composition rather than as a gap.

```
PHONE 390px  —  /   (pinned: Homestead)
┌────────────────────────────────────────────────┐ 0
│ SCVAL FIELD HOCKEY   Sun 5:04 AM · Wk 4   [◐] │ 44  sticky; stamp is IN the bar
├────────────────────────────────────────────────┤
│ ──── MY TEAM ──────────────── change team →   │ 28  rule-and-kicker
│▓ [HM] Homestead  Mustangs · De Anza            │
│▓ ────────────────────────────────────────────  │
│▓ LAST                            Thu Sep 24    │ 11px mono kicker
│▓ (L) Homestead        0                        │ 20px mono; loser 400 wt, --ink-2
│▓     Saint Francis    7    FINAL               │ winner 600 wt, --ink
│▓ "Homestead lost their home conference game    │ 13px, 2 lines max
│▓  against Saint Francis by a score of 7-0."    │
│▓ ────────────────────────────────────────────  │
│▓ NEXT            Tue Sep 29 · 5:30 PM · league │
│▓ at Los Altos                                  │ 17px / 600
│▓ [ Directions ↗ ] [ Stream ↗ ] [ Tickets ↗ ]  │ 3 chips, 40px tall, 8px gaps
│▓ ────────────────────────────────────────────  │
│▓ FORM  oldest → newest                         │
│▓ (L)(L)(L)(L)(L)   0-5-0 league · 1-7-0 overall│ 240 total  MyTeamCard
├────────────────────────────────────────────────┤ ← fold ≈ 544
│ ──── LATEST SCORES ─── Thu Sep 24 · all 12 →  │ 28
├────────────────────────────────────────────────┤
│ (W) Saint Francis     7                        │
│     Homestead         0   FINAL            ⌄  │ 68  whole row → /game/[id]
├────────────────────────────────────────────────┤
│ (W) Los Gatos         4                        │
│     Saratoga          1   FINAL            ⌄  │ 68
├────────────────────────────────────────────────┤
│ ( ) Mitty             —                        │
│     Presentation      —   NOT REPORTED     ⌄  │ 68  em dash, NEVER 0-0
├────────────────────────────────────────────────┤
│ (⊘) Wilcox                                  NL │
│ │   Valley Christian      CANCELLED         ⌄  │ 68  2px left rule = non-league
├────────────────────────────────────────────────┤
│              See all 12 games  →               │ 48
├────────────────────────────────────────────────┤
│ ──── DE ANZA ──────────────── full table →    │ 28
│ 1 [SI] St. Ignatius   3-0-0   +11  ──▐▐▐      │
│ 2 [SF] Saint Francis  4-1-0   +30  ──▐▐▐▐▐▐▐  │ 44 per row, top 4
│ 3 [LA] Los Altos      2-1-1    +1  ──▐        │
│ 4 [VC] Valley Chr.    2-1-1    −8  ▐▐──       │
├────────────────────────────────────────────────┤
│ ──── EL CAMINO ────────────── full table →    │ 28
│ 1 [LG] Los Gatos      5-0-0   +26  ──▐▐▐▐▐▐   │
│ … 3 more rows …                                │
├────────────────────────────────────────────────┤
│ ──── NEXT UP ───────────────── Tue Sep 29 →   │ 28
│ 5:30 PM   Homestead at Los Altos               │
│ 5:30 PM   Lynbrook at Monta Vista              │ 3 × 44
│ 6:00 PM   Palo Alto at Santa Clara             │
├────────────────────────────────────────────────┤
│ ──── CCS PLAYOFFS ─────────────── bracket →   │ 28
│ Seeding meeting Mon Nov 2.                     │
│ ▮▮▮▮▮▮▮░░░░░░░░  7 / 16                        │ 88  BerthMeter
│ SCVAL holds 7 of 16 automatic berths.          │
│ QF Nov 7 · SF Nov 11 · Final Nov 14            │
├────────────────────────────────────────────────┤
│ Data from MaxPreps ↗ and SBLive/SI ↗           │
│ Snapshot Sun Sep 28, 5:04 AM PT · About        │ 96  Attribution
│ Unofficial. Not affiliated with SCVAL or CCS.  │
├────────────────────────────────────────────────┤
│  ⌂ Home  ▤ Scores  ▦ Table  ◇ Teams  ⑃ CCS   │ 56  fixed, 5 tabs × 78px
└────────────────────────────────────────────────┘
```

Bottom tab bar arithmetic: 5 tabs × **78px** = 390px exactly. Each tab is 78×56 (well past
the 44×44 minimum), a 20px glyph over a 10px/600 Sans label, active tab gets
`--sx-accent` ink + a 2px top rule + `aria-current="page"`. Labels are short enough to never
truncate at 360px (`Home` `Scores` `Table` `Teams` `CCS` — 5 chars max). **[R-3]**

```
DESKTOP 1280px  —  /
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ SCVAL FIELD HOCKEY  Home Standings Schedule Teams Playoffs History About    Sun 5:04 AM PT     [◐]  │ 56
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ─── MY TEAM ─────────────────────── change →  │ ─── DE ANZA ──────────────────── full table →       │
│ ┌───────────────────────────────────────────┐ │  #  TEAM              LG     GD            L5       │
│ │▓ [HM] Homestead Mustangs · De Anza · 7th  │ │  1  [SI] St. Ignatius 3-0-0   +11 ──▐▐▐   (W)(W)(W) │
│ │▓ LAST Thu Sep 24        NEXT Tue Sep 29   │ │  2  [SF] St Francis   4-1-0   +30 ──▐▐▐▐▐▐▐ (W)(W)(L)(W)(W)│
│ │▓ (L) Homestead     0    5:30 PM           │ │  3  [LA] Los Altos    2-1-1    +1 ──▐    (W)(T)(L)(W) │
│ │▓     St Francis    7    at Los Altos      │ │  4  [VC] Valley Chr.  2-1-1    −8 ▐▐──   (L)(W)(W)(T)│
│ │▓ "Homestead lost …"     [Dir][Str][Tix]   │ │  5  [FR] Fremont      1-4-0   −13 ▐▐▐──  (L)(W)(L)(L)(L)│
│ │▓ ───────────────────────────────────────  │ │  6  [CU] Cupertino    0-5-0   −23 ▐▐▐▐▐── (L)(L)(L)(L)(L)│
│ │▓ FORM (L)(L)(L)(L)(L)  0-5-0 · 1-7-0      │ │  7  [HM] Homestead ▓  0-5-0   −24 ▐▐▐▐▐▐── (L)(L)(L)(L)(L)│
│ └───────────────────────────────────────────┘ │  8  [WX] Wilcox         —       —    ·    no results │
│                                               │  Bars scaled to De Anza |GD| max = 30.              │
│ ─── LATEST SCORES · THU SEP 24 ───── all →   │ ─── EL CAMINO ────────────────── full table →       │
│ ┌────────────────┬────────────────┬────────┐ │  … 8 rows, |GD| max = 43 …                          │
│ │(W) St Francis 7│(W) Los Gatos  4│( ) Mitty —│ ├─────────────────────────────────────────────────────┤
│ │    Homestead  0│    Saratoga   1│   Pres.  —│ │ ─── CCS PLAYOFFS ───────────── bracket →            │
│ │ FINAL   box ↗  │ FINAL   box ↗  │NOT REPORTED│ │ ▮▮▮▮▮▮▮░░░░░░░░  7 / 16                             │
│ └────────────────┴────────────────┴────────┘ │ Seeding Mon Nov 2 · QF Nov 7 · F Nov 14             │
│  … 3 more rows of GameCards, 3-up …          │                                                      │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Data from MaxPreps ↗ and SBLive/SI ↗ · Snapshot Sun Sep 28 5:04 AM PT · About · Unofficial          │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
     2fr                                                              1fr    (1 col below 900px)
```

The desktop grid's **source order is the phone order**, so a screen reader and a
400%-zoom reader both get: my team → latest scores → standings → playoffs.

(2026-10-30: in the postseason weeks each region's "This week in the postseason" strip, at most eight rows, sits
above the latest results, outside every league panel: §31.1.)

### 3.2 Standings — `/standings`

**The phone row is two lines at 60px** — grafted from `editorial`, which both judges said
reads better than cramming five columns into a 358px box, and which lets the form strip be
**Last 5 on phone and desktop alike** rather than `phone-first`'s inconsistent Last 3 /
Last 5. **[R-7]**

**Fold budget:** top bar 44 · division tabs 44 · caption 28 · header row 30 = 146, leaving
**458px = 7.6 rows of 60px**. Rows **1–7 of 8** are above the fold, beating `phone-first`'s
1–6. **Zero horizontal scroll, zero gestures.**

```
PHONE 390px  —  /standings
┌────────────────────────────────────────────────┐
│ ← Standings          Sun 5:04 AM          [◐] │ 44 sticky
├────────────────────────────────────────────────┤
│ [ De Anza ]  [ El Camino ]                     │ 44 sticky anchor tabs
├────────────────────────────────────────────────┤
│ ──── DE ANZA ──── league games only · Sep 28  │ 28  rule-and-kicker
├──┬─────────────────────┬───────┬───────────────┤
│# │ TEAM                │ W-L-T │      GD       │ 30 header, 11px mono caps, sticky
├──┼─────────────────────┼───────┼───────────────┤
│1 │[SI] St. Ignatius    │ 3-0-0 │  ──▐▐▐   +11  │
│  │  (W)(W)(W)  ·  5-1-0 overall                │ 60   ← two-line row
├──┼─────────────────────┼───────┼───────────────┤
│2 │[SF] Saint Francis   │ 4-1-0 │  ──▐▐▐▐▐▐▐+30 │
│  │  (W)(W)(L)(W)(W)  ·  7-2-0 overall          │ 60
├──┼─────────────────────┼───────┼───────────────┤
│3 │[LA] Los Altos       │ 2-1-1 │  ──▐      +1  │
│  │  (W)(T)(L)(W)  ·  4-3-1 overall             │ 60
├──┼─────────────────────┼───────┼───────────────┤
│4 │[VC] Valley Christian│ 2-1-1 │  ▐▐──     −8  │
│  │  (L)(W)(W)(T)  ·  3-4-1 overall             │ 60
├──┼─────────────────────┼───────┼───────────────┤
│5 │[FR] Fremont         │ 1-4-0 │ ▐▐▐──    −13  │
│  │  (L)(W)(L)(L)(L)  ·  2-6-0 overall       ⚑ │ 60  ⚑ = MaxPreps mismatch
├──┼─────────────────────┼───────┼───────────────┤
│6 │[CU] Cupertino       │ 0-5-0 │▐▐▐▐▐──   −23  │
│  │  (L)(L)(L)(L)(L)  ·  0-8-0 overall          │ 60
├──┼─────────────────────┼───────┼───────────────┤
│7 │[HM] Homestead     ▓ │ 0-5-0 │▐▐▐▐▐▐──  −24  │
│  │  (L)(L)(L)(L)(L)  ·  1-7-0 overall          │ 60  ▓ = pinned
├──┼─────────────────────┼───────┼───────────────┤ ← fold ≈ 604
│— │[WX] Wilcox          │   —   │     ·     —   │
│  │  no results reported yet                    │ 60  sorted last, still a link
├──┴─────────────────────┴───────┴───────────────┤
│ GD = league goals for − goals against. Bars    │
│ are scaled to this division only (|GD| max 30),│
│ so De Anza and El Camino bars are not          │ 96 footnote, 13px --ink-3
│ comparable to each other. A real 0 shows as 0; │
│ a score we don't have shows as —. Wilcox is    │
│ in the league but absent from the source table. │
│ Forfeits count in W-L-T, not in GF/GA/GD.      │
├────────────────────────────────────────────────┤
│ ⚑ Fremont: we compute 1-4-0, MaxPreps shows    │
│   2-4-0. We show our computation. Details →    │ 56
├────────────────────────────────────────────────┤
│ ──── EL CAMINO ── league games only · Sep 28  │ #el-camino
│ … same 8-row table, |GD| max = 43 …            │
├────────────────────────────────────────────────┤
│ How standings are computed  →                  │ 48 → /about#standings
├────────────────────────────────────────────────┤
│ Attribution footer · bottom tab bar            │
└────────────────────────────────────────────────┘
```

**Phone column arithmetic** in the 358px content box (390 − 2×16 gutter):

*Line 1:* `#` 18 · monogram 24 + 6 gap · team name 150 (ellipsis) · `W-L-T` 52 (mono
tabular) · GD cell 108 = **358**. The GD cell is a 72px track (36px each side of a centered
1px zero rule) + 4px gap + 32px signed number.
*Line 2:* 48px indent (clears `#` + monogram) · `FormStrip` 5 × 20 + 4 × 2 gaps = 108 ·
8px gap · overall record 130 = **294 ≤ 358**. **[R-7]**

**The whole two-line row is one `<a>`** to `/teams/[slug]`, 60px tall, with `display: block`
so its hit area is exactly the row and **never overflows into the neighbouring row** — the
overlapping-target bug both judges flagged in `data-dense`. **[R-10]**

```
DESKTOP 1280px  —  /standings
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ top nav                                                                                              │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│  Standings · 2026 SCVAL girls field hockey          League games only · through Thu Sep 24           │
│  ─── DE ANZA ───────────────────────────────────────────────────────────────────────────────────────  │
│  ┌────────────────────────────────────────────────────────────────────────────────────────────────┐  │
│  │ #  TEAM              LEAGUE  PCT   OVERALL  GF  GA        GD        STK  HOME   AWAY  NEUT  L5 │  │
│  ├────────────────────────────────────────────────────────────────────────────────────────────────┤  │
│  │ 1  [SI] St.Ignatius  3-0-0  1.000  5-1-0    14   3  ────▐▐▐▐   +11  W3  2-0-0 1-0-0 0-0-0 WWW │  │
│  │ 2  [SF] Saint Francis 4-1-0  .800  7-2-0    36   6  ────▐▐▐▐▐▐▐▐▐▐+30 W2 3-0-0 1-1-0 0-0-0 WWLWW│ │
│  │ 3  [LA] Los Altos    2-1-1   .625  4-3-1     9   8  ────▐        +1  W1  2-0-1 0-1-0 0-0-0 WTLW│  │
│  │ 4  [VC] Valley Chr.  2-1-1   .625  3-4-1     6  14  ▐▐▐───       −8  T1  1-1-0 1-0-1 0-0-0 LWWT│  │
│  │ 5  [FR] Fremont ⚑    1-4-0   .200  2-6-0     5  18  ▐▐▐▐▐──     −13  L3  1-1-0 0-3-0 0-0-0 LWLLL│ │
│  │ 6  [CU] Cupertino    0-5-0   .000  0-8-0     0  23 ▐▐▐▐▐▐▐▐──   −23  L5  0-2-0 0-3-0 0-0-0 LLLLL│ │
│  │ 7  [HM] Homestead ▓  0-5-0   .000  1-7-0     0  24 ▐▐▐▐▐▐▐▐▐─   −24  L5  0-3-0 0-2-0 0-0-0 LLLLL│ │
│  │ —  [WX] Wilcox         —       —     —       —   —       ·        —   —    —     —   0-0-0  no results│
│  └────────────────────────────────────────────────────────────────────────────────────────────────┘  │
│  Bars are scaled to this division only: De Anza |GD| max = 30. El Camino's table uses 43, so the two │
│  are not comparable. The zero line is the hairline. GF `0` is a real zero; `—` means not reported.   │
│  NEUT is all 0-0-0 today and fills in with the CCS rounds in November. Forfeits count in W-L-T only. │
│  ⚑ Fremont: our computed 1-4-0 differs from MaxPreps' 2-4-0 (MaxPreps ↗). We show our computation.   │
│                                                                                                      │
│  ─── EL CAMINO ──── … same 13-column table, |GD| max = 43 …                                          │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

The **`NEUT` column ships now, full of zeros** rather than appearing mid-season — a column
that materialises in November breaks the reader's model of the table (`data-dense` §9.5).

### 3.3 Schedule & results — `/schedule`

**Fold budget:** top bar 44 · filter row 48 · count line 24 · timeline rail 36 · date header
34 = 186, leaving **418px = 6.1 `GameRow`s**. Six results above the fold.

All 174 contests are in the HTML. Each date group carries
`content-visibility: auto; contain-intrinsic-size: auto 480px`, so the page stays
Ctrl-F-able with no pagination and no virtualization (`data-dense`'s idea; measured win on
the longest page on the site).

```
PHONE 390px  —  /schedule
┌────────────────────────────────────────────────┐
│ ← Schedule           Sun 5:04 AM          [◐] │ 44
├────────────────────────────────────────────────┤
│ [ All teams ▾ ][ Both divisions ▾ ][ League ⃞ ]│ 48 sticky ScheduleFilters
│ 174 games · 96 final scores · 76 to come       │ 24 aria-live="polite"
├────────────────────────────────────────────────┤
│ ↑ Aug 21  ● Sep 28  Oct 28  ⑃ Nov 7–14 ↓      │ 36 TimelineRail (anchor links)
├────────────────────────────────────────────────┤
│ THU SEP 24 · 12 games                  share →│ 34 sticky DateHeader → /scores/…
├────────────────────────────────────────────────┤
│ 5:30 (W) Saint Francis    7                    │
│      ( ) Homestead        0   FINAL         ⌄ │ 68
├────────────────────────────────────────────────┤
│ 5:30 (W) Los Gatos        4                    │
│          Saratoga         1   FINAL         ⌄ │ 68
├────────────────────────────────────────────────┤
│ 6:00     Mitty            —                    │
│          Presentation     —   NOT REPORTED  ⌄ │ 68
├────────────────────────────────────────────────┤
│ 6:00 (W) Los Altos        2                    │
│          Valley Christian 2   FINAL      2 OT ⌄│ 68  decider as superscript
├────────────────────────────────────────────────┤
│ 6:00 (⊘) Wilcox                             NL │
│ │        Menlo School         CANCELLED     ⌄ │ 68  2px left rule + NL tag
├────────────────────────────────────────────────┤
│ 7:00     Palo Alto        TBA                  │
│          Santa Clara          TIME TBA      ⌄ │ 68
├────────────────────────────────────────────────┤ ← fold ≈ 604
│ TUE SEP 29 · 6 games                           │
│ 5:30     Homestead at Los Altos                │
│          Los Altos HS · Stream ↗ · Tix ↗    ⌄ │ 68
├────────────────────────────────────────────────┤
│ … expanded <details> panel, when tapped: …     │
│ ┌────────────────────────────────────────────┐ │
│ │ "Homestead lost their home conference game │ │
│ │  against Saint Francis by a score of 7-0." │ │ 148
│ │ Homestead HS, 21370 Homestead Rd, Cupertino│ │
│ │ [ Directions ↗ ] [ NFHS stream ↗ ]         │ │
│ │ [ Tickets ↗ ]    [ MaxPreps box ↗ ]        │ │
│ │ Full game page →                           │ │ → /game/[id]
│ └────────────────────────────────────────────┘ │
└────────────────────────────────────────────────┘
```

**Filters, exactly.** One row above everything it scopes — never inside a card, never per
section. `ScheduleFilters` is the only client component on this page. The **complete,
unfiltered, server-rendered list is already in the HTML**; the filter toggles `hidden` on
`data-*`-tagged rows and date groups (a group whose every child is hidden hides itself).
Consequences: the page is useful before hydration, works fully with JS off, filtering costs
zero network, and no `searchParams` reaches a page signature. Active filters echo back as
removable mono chips (`HOMESTEAD ✕`) so state is always visible (`editorial`). The week
"pager" is plain anchor `<a href="#2026-09-24">` links in the `TimelineRail` — real,
shareable, JS-free URLs, and a `/scores/[date]` page exists for every one of them.

```
DESKTOP 1280px  —  /schedule
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ top nav                                                                                              │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│  Schedule & results                                                                                  │
│  ┌────────────────────────────────────────────────────────────────────────────────────────────────┐  │
│  │ Team [All ▾]  Division [Both ▾]  Type [All ▾]  State [All ▾]   HOMESTEAD ✕  LEAGUE ✕   clear   │  │
│  │ 174 games · 96 final scores · 76 to come · 2 cancelled                                         │  │
│  └────────────────────────────────────────────────────────────────────────────────────────────────┘  │
│  Aug ─────────── Sep ──────────●── Oct ─────────── │ Nov  CCS                                        │ 40
│  ─── THU SEP 24 · 12 GAMES ──────────────────────────────────────────────── share this day →         │
│  ┌──────────────────────────┬──────────────────────────┬──────────────────────────┐                  │
│  │ 5:30 (W) St Francis   7  │ 5:30 (W) Los Gatos    4  │ 6:00 ( ) Mitty        —  │                  │
│  │      ( ) Homestead    0  │      ( ) Saratoga     1  │      ( ) Presentation —  │                  │
│  │ FINAL                    │ FINAL                    │ SCORE NOT REPORTED       │                  │
│  │ "Homestead lost their …" │ "Saratoga lost their …"  │ We'll update when        │                  │
│  │ Homestead HS · box ↗     │ Los Gatos HS · box ↗     │ MaxPreps posts it.       │                  │
│  └──────────────────────────┴──────────────────────────┴──────────────────────────┘                  │
│  … 3 more rows, 3-up at ≥1120px, 2-up at ≥768px, 1-up (GameRow) below 768px …                        │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 3.4 One day — `/scores/[date]`

The same `DateHeader` + `GameRow` list as one group of `/schedule`, with no filters, an
`ImageResponse` OG card naming the date and the headline result, and `← previous day` /
`next day →` anchors to the neighbouring dates that have contests. This is the URL the
`share →` action on a date header copies.

(2026-10-29: a postseason game is counted apart from a league's league games, and one no league owns is filed in
an event group such as "CCS · 4" or "San Diego Section playoffs · 3": §31.7.)

### 3.5 One game — `/game/[id]`  **[R-4]**

```
PHONE 390px  —  /game/2026-09-24-homestead-saint-francis
┌────────────────────────────────────────────────┐
│ ← Thu Sep 24                              [◐] │ 44
├────────────────────────────────────────────────┤
│ FINAL · league · Homestead HS                  │ 28 11px mono kicker
│                                                │
│  [SF] Saint Francis                        7   │ 32px mono, 600, --ink
│       4-1-0 De Anza                            │
│  ──────────────────────────────────────────────│ zero-ish hairline
│  [HM] Homestead                            0   │ 32px mono, 400, --ink-2
│       0-5-0 De Anza                            │ 176  ScoreBoard
├────────────────────────────────────────────────┤
│ "Homestead lost their home conference game     │
│  against Saint Francis by a score of 7-0."     │ 56 14px, --ink-2
├────────────────────────────────────────────────┤
│ ──── DETAILS ────────────────────────────────  │
│ Thu Sep 24, 2026 · 5:30 PM PT                  │
│ Homestead HS, 21370 Homestead Rd, Cupertino    │ 128
│ [ Directions ↗ ] [ NFHS stream ↗ ]             │
│ [ Tickets ↗ ]    [ MaxPreps box score ↗ ]      │ "MaxPreps game ↗" if not final
├────────────────────────────────────────────────┤
│ ──── FORM GOING IN ──────────────────────────  │
│ Saint Francis  (W)(W)(L)(W)  → then W          │ 84
│ Homestead      (L)(L)(L)(L)  → then L          │
├────────────────────────────────────────────────┤
│ ──── THESE TWO THIS SEASON ──────────────────  │
│ Sep 24  (W) Saint Francis 7 – 0 Homestead      │ 96
│ Oct 15      at Saint Francis · 5:30 PM         │
│ Season series: Saint Francis leads 1-0.        │
├────────────────────────────────────────────────┤
│ Attribution footer · bottom tab bar            │
└────────────────────────────────────────────────┘
```

Desktop is the same content in a 2fr/1fr grid: scoreboard + recap + head-to-head left,
details card right. `generateMetadata` gives it a real title
(*"Saint Francis 7, Homestead 0 — Sep 24, 2026"*) and `opengraph-image.tsx` renders that
same line score on the card, so a link pasted into a group text previews the score itself.

### 3.6 Teams index — `/teams`

```
PHONE 390px  —  /teams
┌────────────────────────────────────────────────┐
│ ← Teams                                   [◐] │ 44
├────────────────────────────────────────────────┤
│ ──── DE ANZA ────────────────── standings →   │ 28
│ ┌───────────┬───────────┬───────────┐          │
│ │   [CU]    │   [FR]    │   [HM] ▓  │          │
│ │ Cupertino │  Fremont  │ Homestead │          │ 3-up, 116px tiles
│ │  0-5-0    │  1-4-0    │  0-5-0    │          │
│ ├───────────┼───────────┼───────────┤          │
│ │   [LA]    │   [SF]    │   [SI]    │          │
│ │ Los Altos │St Francis │St Ignatius│          │
│ │  2-1-1    │  4-1-0    │  3-0-0    │          │
│ ├───────────┼───────────┼───────────┤          │
│ │   [VC]    │   [WX]    │           │          │
│ │Valley Chr.│  Wilcox   │           │          │
│ │  2-1-1    │    —      │           │          │
│ └───────────┴───────────┴───────────┘          │
├────────────────────────────────────────────────┤
│ ──── EL CAMINO ──────────────── standings →   │
│ … 8 tiles, same grid …                         │
└────────────────────────────────────────────────┘
```

Tiles are 116×116 with a 40px monogram, the school name at 13px/600 (two lines allowed), and
the league record in 13px mono. The whole tile is the link. 4-up at ≥768px, 8-up at ≥1120px.

### 3.7 Team page — `/teams/[slug]`

**Fold budget:** top bar 44 · `TeamIdentity` 84 · `StatTile` row 76 · `LAST` block 100 ·
`NEXT` block 104 = 408, leaving **196px** — the second stat-tile row (76) and the `FORM`
block (60) also land. The parent's three questions plus the season shape, no scrolling.

```
PHONE 390px  —  /teams/homestead
┌────────────────────────────────────────────────┐
│ ← Homestead                               [◐] │ 44
├────────────────────────────────────────────────┤
│ ┌────┐  Homestead  Mustangs                    │
│ │ HM │  De Anza · Cupertino, CA · 7th of 8     │ 84  monogram 56px
│ └────┘  [ ★ Pin this team ]                    │
├────────────────────────────────────────────────┤
│  0-5-0            1-7-0            L5          │
│  LEAGUE           OVERALL          STREAK      │ 76 StatTile ×3
├────────────────────────────────────────────────┤
│ ──── LAST · THU SEP 24 · LEAGUE ─────────────  │
│ (L)  Homestead 0   Saint Francis 7   FINAL  ⌄ │ 100
│ "Homestead lost their home conference game …"  │
├────────────────────────────────────────────────┤
│ ──── NEXT · TUE SEP 29 · 5:30 PM · LEAGUE ───  │
│ at Los Altos                                   │ 104
│ [ Directions ↗ ] [ Stream ↗ ] [ Tickets ↗ ]   │
├────────────────────────────────────────────────┤
│  0 / 24           −24              0.0         │
│  GOALS F / A      GOAL DIFF        GOALS/GAME  │ 76 StatTile ×3
├────────────────────────────────────────────────┤ ← fold ≈ 604 + FORM
│ ──── FORM · LEAGUE · OLDEST → NEWEST ────────  │
│ (L)(L)(L)(L)(L)      ▔▔▔ most recent           │ 60
├────────────────────────────────────────────────┤
│ ──── MARGIN BY LEAGUE GAME ──────────────────  │
│  ──────────────────────────────────  0         │
│   ▌  ▌   ▌  ▌  ▌  ?  ?  ?  ?  ?  ?  ?  ?  ?   │ 128 MarginStrip
│   ▌      ▌  ▌  ▌            −7 ← worst loss    │
│   H  A   H  A  H  A  H  A  H  A  H  A  H  A    │ 15 H/A/N glyph row
│  ▸ Show as table                               │ 28 <details> twin
├────────────────────────────────────────────────┤
│ ──── SPLITS ─────────────────────────────────  │
│  Home 0-3-0 · Away 0-2-0 · Neutral 0-0-0       │ 56
├────────────────────────────────────────────────┤
│ ──── WHO WE HAVEN'T BEATEN ──────────────────  │
│ Still to play: Los Altos (Sep 29), Valley      │ 80
│ Christian (Oct 6), Wilcox (Oct 13) …           │
├────────────────────────────────────────────────┤
│ ──── LEAGUE GAME LOG · 5 of 14 ──────────────  │
│ Sep  9 (L) 0–4  vs Fremont          FINAL   ⌄ │
│ Sep 12 (L) 0–6  at Cupertino        FINAL   ⌄ │ 52 each
│ Sep 17 (L) 0–5  at St. Ignatius     FINAL   ⌄ │
│ Sep 19 (L) 2–2  vs Los Altos   2 OT FINAL   ⌄ │
│ Sep 24 (L) 0–7  vs Saint Francis    FINAL   ⌄ │
│ Sep 29 ( )  —   at Los Altos      5:30 PM   ⌄ │
├────────────────────────────────────────────────┤
│ ──── NON-LEAGUE · 3 GAMES ───────────────────  │
│ Aug 21 (W) 2–1  vs Menlo School     FINAL   ⌄ │ 52 each — own eyebrow,
│ Aug 28 (L) 1–3  at Sacred Heart     FINAL   ⌄ │      never interleaved
│ Sep  4 (L) 0–2  vs Notre Dame       FINAL   ⌄ │
├────────────────────────────────────────────────┤
│ ──── ELSEWHERE ──────────────────────────────  │
│ MaxPreps: Homestead field hockey ↗              │ 80
│ SBLive/SI: Homestead ↗                          │
└────────────────────────────────────────────────┘
```

Non-league games sit under **their own eyebrow**, never interleaved with league games
(`editorial`), so `0-5-0 in league` is never contradicted by a `(W)` in the list beneath it.

Desktop is 3fr/2fr: identity + 5 stat tiles + `MarginStrip` + the two game logs on the left;
`NEXT`, `LAST`, `FORM`, `SPLITS` and `WHO WE HAVEN'T BEATEN` in a right rail that collapses
below 900px. Source order is the phone order.

### 3.8 Playoffs — `/playoffs`

Two modes on `snapshot.playoffs.seededAt`. Today, and for the next five weeks, mode 1 is live,
so it is built first.

```
PHONE 390px  —  /playoffs   (BEFORE Nov 2 — not seeded)
┌────────────────────────────────────────────────┐
│ ← CCS Playoffs                            [◐] │ 44
├────────────────────────────────────────────────┤
│ NOT SEEDED YET                                 │ 11px mono, --ink-3
│ The CCS seeding meeting is Mon Nov 2. The games │ 76
│ appear here as MaxPreps lists them.            │
├────────────────────────────────────────────────┤
│ ──── SCVAL's SHARE OF THE FIELD ─────────────  │
│ ▮▮▮▮▮▮▮░░░░░░░░░                    7 / 16     │ 88  BerthMeter, 8px tall
│ 7 of 16 CCS berths are automatic to SCVAL.      │
├────────────────────────────────────────────────┤
│ ┌──────────┬──────────┬──────────┐             │
│ │ SAT NOV 7│ WED NOV11│ SAT NOV14│             │ 84 3 StatTiles
│ │ QUARTERS │ SEMIS    │ FINAL    │             │
│ └──────────┴──────────┴──────────┘             │
├────────────────────────────────────────────────┤
│ ──── HOW IT WORKS ──────────────────────────   │
│ Single elimination. Two divisions of 8 teams —  │
│ 16 berths total. SCVAL receives 7 automatic     │ 120
│ berths. The rest are filled by the CCS seeding  │
│ committee. Official bracket ↗ (not yet posted)  │
├────────────────────────────────────────────────┤ ← fold ≈ 604
│ ──── PROJECTION · NOT OFFICIAL ──────────────  │
│ Ordered by league record through Sep 28 only.   │ 24 13px --ink-3
│ No probabilities — we have no model.            │
├──┬──────────────────────────┬──────────────────┤
│  │ TEAM                     │ STATUS           │ 30
├──┼──────────────────────────┼──────────────────┤
│1 │[LG] Los Gatos      5-0-0 │ In · auto berth  │ 48
│2 │[SI] St. Ignatius   3-0-0 │ In · auto berth  │ 48
│3 │[SF] Saint Francis  4-1-0 │ In · auto berth  │ 48
│4 │[MI] Mitty          4-1-0 │ In · auto berth  │ 48
│5 │[PR] Presentation   3-1-1 │ In · auto berth  │ 48
│6 │[LA] Los Altos      2-1-1 │ In · auto berth  │ 48
│7 │[VC] Valley Chr.    2-1-1 │ In · last auto   │ 48
├══┼══════════════════════════┼══════════════════┤ ← 2px rule = the 7th berth
│8 │[SG] Saratoga       2-2-1 │ Bubble · at-large│ 48
│9 │[PA] Palo Alto      2-3-0 │ Bubble · at-large│ 48
│10│[SC] Santa Clara    1-3-1 │ Out              │ 48
│… │                          │                  │
│16│[WX] Wilcox           —   │ Not ranked       │ 48
├──┴──────────────────────────┴──────────────────┤
│ The 2px rule marks the 7th automatic berth.     │
│ Every status is a written word — no color-only.  │ 56
│ Berths are assigned by the CCS committee.       │
└────────────────────────────────────────────────┘
```

```
PHONE 390px  —  /playoffs   (AFTER Nov 2 — seeded; vertical rounds, never a tree)
┌────────────────────────────────────────────────┐
│ [ Division I ]  [ Division II ]                │ 44 anchor tabs
│ ──── DIVISION I · QUARTERFINALS · SAT NOV 7 ─  │ 28
│ (W) 1 Los Gatos          4                     │
│     8 Santa Clara        0   FINAL          ⌄ │ 68 BracketGame = GameRow
│     4 Los Altos          2                     │
│ (W) 5 Saint Francis      3   FINAL          ⌄ │ 68
│ … 2 more …                                     │
│ ──── SEMIFINALS · WED NOV 11 ────────────────  │
│     1 Los Gatos                                │
│     5 Saint Francis    6:00 PM · Watsonville   │ 68
│ ──── FINAL · SAT NOV 14 ─────────────────────  │
│     TBD                                        │
│     TBD                1:00 PM · venue TBD     │ 68  never a blank box
│ ──── HOMESTEAD'S PATH ───────────────────────  │
│ Homestead is not in the CCS field.             │ 40  PathSummary (pinned)
└────────────────────────────────────────────────┘
```

Desktop (seeded) is a 3-column CSS grid; connectors are `::before`/`::after` elbows made of
1px borders. **No SVG, no library, no absolute positioning.** Phone is the same `rounds`
array as stacked `GameRow` groups — a horizontally scrolling tree on a 390px screen is a
usability failure and is not offered. **There is no greyed-out skeleton bracket before
Nov 2**: a skeleton bracket reads as real data (`editorial`).

**As built for the 2026 postseason (2026-10-29/30, §31 wins over the wireframes above).** The page opens each
region with "This week in the postseason" (§31.1). The not-seeded state's "Not seeded yet" sentence, the berth
meter, the key dates (each round with the CCS calendar's site words) and the projection tables stand; the
league intros and the home card footer are dated around the Mon Nov 2 meeting (§31.2). Seeded means a path to
draw (`paths.length > 0`), not `bracketPublished`: one path per proven CCS division under its own `h3` ("CCS
Division 1", "CCS Division 2"), seeds from `data/field-hockey/ccs-bracket-2026.json`, pairing cards ("Winner of 1 v 8", "TBD")
where MaxPreps lists no game yet, and each unplayed card's date, time, location and Tickets / NFHS stream pills
(§31.3); the anchor tabs and the "Homestead's path" block of the second wireframe were not built. The EAL card
lists the Super Regional's results (§31.6); the San Diego block lists the round dates and, once the owner file is
filled, draws the Section's published brackets (`#sds-bracket`, §31.5). `/playoffs/mcal` leads with a "Next" or
"Champion" block and reads the results in its seeds table (§31.4).

### 3.9 History — `/history/2025-26`

Two `StandingsTable`s in `variant="archive"` (final records only, no GD bars, no form — the
PDF has no game-level data), then the all-league awards as two `<dl>`s (First Team / Second
Team) and the overall award lines. Every award line names the player, then school · grade ·
position, the way the roster and `/leaders` print a player (the grade a word: "Senior"); a part no
source gives is left out. Credits `scval.com` beside the global attribution line,
because the two source PDFs are SCVAL's.

### 3.10 About — `/about`

Phone: one column of rule-and-kicker sections. Desktop: 3fr prose / 1fr sticky TOC.
Sections, in order, each with a stable anchor:

`#sources` — "Data from MaxPreps and SBLive/SI" with both deep links; the one sentence about
mascot images (amended 2026-10-13, §12.4: "each school is shown with its MaxPreps mascot, copied
to this site rather than hotlinked").
`#updates` — "Rebuilt twice daily by cron, about 10 PM and 7 AM Pacific
(.github/workflows/update-data.yml). A game that finished at 7pm Thursday appears that night if
its score is entered by about 10 PM, otherwise Friday morning. **Live scores are not
collected** — a game MaxPreps marks as in progress is shown as scheduled, with no score and no “live” label."
`#standings` — §11's eight rules, verbatim. Linked from every standings table footnote.
`#conventions` — the nine-row result-rendering table from §5.2, verbatim.
`#cross-check` — the published MaxPreps comparison log (§9), every mismatch with a deep link.
`#gaps` — Wilcox's absence from the De Anza source; the empty `NEUT` column; no player names.
`#corrections` — the forum's Data errors thread (`DATA_CORRECTIONS_URL`), what to include in a
report, and the advice to check the primary source and the cross-check log first.
`#a11y` — the contrast floor, the no-color-only rule, the keyboard model, and the statement
of what the site stores, all locally (§10.12).

---

## 8. Empty and edge states

**The house rule** (`editorial`): *say what is true, say when it changes.* Every state below is
a designed composition, not a blank area. `EmptyState` is a heading, one sentence, and at most
one action — no illustrations, no icons, no dashed borders, and **never a greyed-out skeleton**,
because a skeleton reads as real data.

| State | Where | What renders |
|---|---|---|
| **Preseason** (before Aug 21) | `/`, `/standings` | Home leads with a `PreseasonCard`: *"The season starts Fri Aug 21. League play begins Wed Sep 9."* Standings render **all 16 rows**, every record `0-0-0`, every GD a `·` on the zero rule, sorted alphabetically with rank `—` and the caption *"No games played yet — sorted alphabetically."* The structure is visible from day one, so a parent learns the page before it matters. "Latest scores" becomes "First games" listing Aug 21. |
| **Non-league only** (Aug 21 – Sep 8) | `/standings` | A banner above both tables: *"League play starts Wed Sep 9. These tables count league games only — the 38 non-league games played so far are on the schedule."* Tables stay in the preseason shape. This is the single most likely source of confused email, so it gets a full sentence. |
| **No results reported for the latest day** | `/`, `/scores/[date]` | The day's section still renders, every row `SCORE NOT REPORTED` with `—` scores, and a heading note: *"12 games played Thursday; no scores reported yet. Scores usually appear the next morning."* Home then **falls back to the most recent day that does have results, labelled with its date** — never silently showing stale data as if it were last night. |
| **A single cancelled game** | everywhere | §5.2: `CANCELLED`, struck-through *time* (never the names), `⊘` chip, `--sx-text-3` ink, no score cells, excluded from every total and from "games remaining". The expanded panel carries `note` when the source gives one. |
| **A whole day cancelled** (rain, air quality) | `/scores/[date]` | *"All 6 games on Oct 3 were cancelled."* Rows still listed, so the page is not empty and the URL stays shareable. |
| **A filter returning nothing** | `/schedule` | *"No contests match these filters."* plus **the active filter chips, still visible, still removable**, so the reader can see exactly what to remove. Not an empty div. |
| **Playoffs not yet seeded** | `/playoffs` | The full pre-Nov-2 layout of §3.8: `NOT SEEDED YET`, the `BerthMeter`, the three round dates as tiles, the berth math in prose, the official-bracket deep link (*"not yet posted"*), and the projection table with every status written out and a 2px rule after the 7th berth. **No bracket skeleton.** |
| **Seeded, rounds unplayed** | `/playoffs` | Real bracket with unplayed slots as `TBD` and the scheduled time/venue in each. Seeds always shown. (2026-10-30, §31.3: "seeded" means a path to draw, `paths.length > 0`; a slot MaxPreps has not listed is a pairing card, "Winner of 1 v 8" or "TBD", only when the seed file is filled; seeds show only from it. An unplayed game card prints "Sat Nov 7 · time TBA" and its location.) |
| **A CCS division posted, its games not yet read** | `/playoffs` | "CCS has posted CCS Division 1; its games appear here after the next update." (from `playoffs.divisionsPublished`, while that division has nothing to draw; 2026-10-30) |
| **Nothing postseason in the next week** | `/playoffs`, `/` | The "This week in the postseason" strip is not rendered at all, never an empty strip (§31.1). |
| **Team with no reported results** (Wilcox) | `/standings`, `/teams/wilcox` | Standings: sorted **last**, rank `—`, every cell `—`, GD `·`, note *"no league results yet"*, and a table footnote naming the team and saying it is in the league but absent from the source. Still a link. Team page: identity block, links and the **full schedule** all render normally; the `StatTile` row shows `—` in every tile at full height; `FormStrip` and `MarginStrip` are replaced by one `EmptyState` — *"No results reported for Wilcox. Their schedule is below, and MaxPreps may have results we haven't picked up yet ↗"*. **A team with no data still gets a complete, useful page.** |
| **A team with a genuine `0`** (Cupertino, Homestead, Monta Vista) | `/standings`, `/teams/[slug]` | `0` renders as full-strength mono `0`; the standings footnote distinguishes it from `—` in words (§5.3). `GOALS/GAME` reads `0.0`, not `—`. The `MarginStrip` renders five real columns below the zero rule; `worst loss −7` is direct-labelled. Nothing is hidden because it is unflattering. |
| **A non-SCVAL opponent** | `/schedule`, team pages | Plain text name, **no monogram fill, no link, no record**. A `TeamRef` of kind `outside` cannot fake its way into the design. |
| **Team not in the CCS field** | `/teams/[slug]` | The playoffs block reads *"Homestead is not in the CCS field"* with a link to the bracket, rather than disappearing. |
| **Pinned team removed from the snapshot** | `/`, `/teams/[slug]` | `MyTeamCard` catches the unknown slug, clears storage, renders `PinPrompt`, and says *"That team is no longer in the data."* |
| **`localStorage` unavailable** | `/`, `PinControl`, `ThemeToggle` | Every access is in `try/catch`. Pin falls back to `PinPrompt` with the button hidden; the theme toggle still works for the session and simply doesn't persist. **The page is fully correct without storage.** |
| **Snapshot stale** (> 36h) | every page | §7.15 — the footer stamp becomes body ink and reads *"Not updated since <date>, so newer scores may be missing. Why?"*; the top bar shows the pill *"Updated N days ago"*, linking to `/about#updates`. Neither shows when `getSitePhase() === 'complete'`. |
| **Reader's day past the snapshot's** (no refresh landed since: one failed, or never ran, as on 2026-12-02) | `/`, `/schedule` (`/schedule` alone while `/` is the club season's home, §40), the date bar and calendar everywhere, the league schedule's rail | A blocking head script (src/site/features/schedule/day-behind.ts) compares the reader's clock with the Pacific midnights of the next eight days, which each of these pages carries (DayAhead.tsx), and stamps `<html data-day-behind data-day-ahead="k">` (k days past; 8 is more than a week). `/` and `/schedule` then open on the latest game day up to the reader's (`location.replace`, before first paint), and a click on a link to either (the wordmark, the Scores tab) goes there too, at once from a page that carries the days, else by way of today's view; a link that means the snapshot's own day (the date bar, a "Next games" link) carries `data-keep-day` and is left alone. CSS alone moves the date bar's and calendar's "Today" to the cell k days later (`data-ahead-day`), relabels the snapshot's cell with its weekday, turns its "No games today." into "No games on <day>." when no game day has passed since (the snapshot's view then stays on `/`) and hides the league schedule's Today chip. No banner (owner decision, 2026-12-03): the header's 36-hour stale strip stays the one freshness alarm. Server-rendered text never changes, so nothing hydrates differently; without JavaScript the build's own words stand. An open tab relabels at midnight (one timer, and a check whenever it is shown again) but is never redirected. Not when `getSitePhase() === 'complete'`. A refresh that finds no new score on a new Pacific day still commits the snapshot (the update workflows compare `today` as well as `contentHash`), so a working refresh always moves the day. |
| **The season is over** (every league done, no game left, and the refreshes' days past: src/store/season/phase.ts `isSeasonOver`) | `/`, `/schedule` | The refreshes have stopped, so the snapshot's day is not today and nothing is called "Today": the date bar is the last seven game days with none selected, and the page says *"The Fall 2026 season is over."* over the latest results. |
| **A standings disagreement with MaxPreps** | `/standings`, `/about#cross-check` | A `⚑` on the row and a footnote: *"Fremont: we compute 1-4-0, MaxPreps shows 2-4-0 (MaxPreps ↗). We show our computation."* §9. |

---

## 18. Teams and standings amendment (2026-10)

The phone's Table tab and Teams tab showed the same 43 teams in the same grouping (section → league
→ division, with the same anchors), one as standings and one as tiles to find a school in. They are
now one page, `/teams`, and the freed tab goes to the leaderboards. This section wins where §1-§17
disagree.

### 18.1 The page

`/teams` ("Teams and standings") keeps its search box and league chips, and under each division the
team tiles are replaced by that division's compact standings table: place (`T7` when shared), team
(monogram and short name, a link to the team page), GP, W-L-T, PTS, the league's labelled ladder
line, and a `Full <division> table →` link to `/standings/<league>#<division>`. It is the
/standings overview's own table, built by the same view (`buildOverviewDivision`) and drawn by the
same block (`OverviewDivisionBlock`: the h4, the table and the link), so the two pages cannot
disagree about a place. Every registry team is a row; a team with no results is listed
last with dashes, never 0-0-0.

The search filters the tables in place: it hides the rows that do not match (`data-team-tile` on
each team row), the ladder rows while a query is active (`data-hide-while-searching`, since a ladder
line means nothing between filtered rows) and any division, league or section left with no visible
row. Without JavaScript the search is not painted and the full tables are the page.

`/standings` and `/standings/<league>` stay as they are: the overview keeps its old anchors for links
in the wild, and the league pages are where every table's full view lives.

### 18.2 Navigation

| | Before | Now |
|---|---|---|
| Phone tabs | Home, Scores, Table, Teams, Playoffs | Home, Scores, Teams, Leaders, Playoffs |
| Desktop nav | Home, Standings, Schedule, Teams, Leaders, Playoffs, History, About | Home, Schedule, Teams, Leaders, Playoffs, History, About |

Teams is lit (`aria-current="true"`) on every `/standings` page as well as on team pages, and it
follows the league the way Table did: after hydration it points at the page's league, else the
remembered one, as `/teams#<league>`, that league's tables. Leaders' glyph is a podium (1st in the
middle), not a bar chart, which would read as statistics. "Leaders" is about 50px at 12px/500
against the 56px label limit. The footer's "Season leaders" link (§16.3) is gone: the phone has
the tab now.

With seven links the header goes back to its spacing before §16, measured in Chromium with the
widest stamp ("Updated Nov 30 12:48 PM") forced in: 10px capsule padding below 1024px, the stamp
back from 896px with about 33px to spare, and its weekday from 1024 (about 95px to spare).

### 18.3 Budgets

`/teams` HTML gzip stays within 3.0 x its baseline: 24.3 KB on 2026-10-03 (it was 23.2 KB with the
tiles), against 28.4 KB.

## 36. The region switch on every region-scoped page (2026-11-26)

Owner request: a page whose content is split by region shows the NorCal/SoCal switch at its top, as
`/leaders` does. `/commits`, `/clubs`, `/recruiting` and `/about` had none of their own (only the footer
and the More sheet switched them); each now renders a `ScopeBar` with no league row and no stamp under
its header (under the recruiting family's tabs on the first three), the §21.8 and §25.1 placement
again. One tab row a page still holds: the switch is the region control, not a tab row. `/commits`
draws it only when there is a commitment and `/clubs` only when there is a club (nothing to switch
otherwise). A one-region build draws nothing (`SINGLE_REGION`). The footer and the More sheet keep
their text button. This supersedes §33's "the footer and the More sheet carry it" for these four pages;
everything else in §1-§35 still stands.
