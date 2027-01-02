# DESIGN: where each section is

Code and data cite this record as `DESIGN §n`. A number is a section's name for good: it is never reused or changed. The
text is in [design/](design/), one file per subject.

Sections were added in the order decisions were made, so **a later section wins over an earlier one**. The last column
says where that matters most. §33 is the look of the site today.

| § | Section | File | Standing |
|---:|---|---|---|
| 1 | [Information architecture](design/pages.md#1-information-architecture) | design/pages.md | §1.1 and §1.2 are the first plan ([routes.md](routes.md) lists today's routes); §1.2 "No PTS column" superseded by the by-laws (3 points for a win); §1.3 superseded by §33 |
| 2 | [The reference data every wireframe in this spec is drawn against](design/pages.md#2-the-reference-data-every-wireframe-in-this-spec-is-drawn-against) | design/pages.md |  |
| 3 | [Page-by-page wireframes](design/pages.md#3-page-by-page-wireframes) | design/pages.md |  |
| 4 | [Visual system](design/visual-system.md#4-visual-system) | design/visual-system.md | type and the color matrix superseded by §33 |
| 5 | [Domain contract and result rendering](design/rendering-rules.md#5-domain-contract-and-result-rendering) | design/rendering-rules.md |  |
| 6 | [Data-viz decisions](design/visual-system.md#6-data-viz-decisions) | design/visual-system.md |  |
| 7 | [Component inventory](design/components.md#7-component-inventory) | design/components.md | the footer (§7.15) superseded by §33 |
| 8 | [Empty and edge states](design/pages.md#8-empty-and-edge-states) | design/pages.md | postseason parts superseded by §31 |
| 9 | [The cross-check log — the site's credibility mechanism](design/rendering-rules.md#9-the-cross-check-log--the-sites-credibility-mechanism) | design/rendering-rules.md |  |
| 10 | [Accessibility checklist](design/accessibility.md#10-accessibility-checklist) | design/accessibility.md |  |
| 11 | [Scoring and rendering rules — published verbatim on `/about#standings`](design/rendering-rules.md#11-scoring-and-rendering-rules--published-verbatim-on-aboutstandings) | design/rendering-rules.md |  |
| 12 | [Appendix A — what the real data forced into this design](design/decision-log.md#12-appendix-a--what-the-real-data-forced-into-this-design) | design/decision-log.md |  |
| 13 | [Appendix B — resolution index](design/decision-log.md#13-appendix-b--resolution-index) | design/decision-log.md | history |
| 14 | [Build checklist, ordered by dependency](design/decision-log.md#14-build-checklist-ordered-by-dependency) | design/decision-log.md | history |
| 15 | [Multi-league amendment (2026-10)](design/leagues-and-regions.md#15-multi-league-amendment-2026-10) | design/leagues-and-regions.md | reverses parts of §1–14 |
| 16 | [Leaders amendment (2026-10)](design/leaders-and-ratings.md#16-leaders-amendment-2026-10) | design/leaders-and-ratings.md |  |
| 17 | [Clubs amendment (2026-10)](design/clubs-and-recruiting.md#17-clubs-amendment-2026-10) | design/clubs-and-recruiting.md |  |
| 18 | [Teams and standings amendment (2026-10)](design/pages.md#18-teams-and-standings-amendment-2026-10) | design/pages.md |  |
| 19 | [Probabilities amendment (2026-10)](design/leaders-and-ratings.md#19-probabilities-amendment-2026-10) | design/leaders-and-ratings.md |  |
| 20 | [Elo ratings amendment (2026-10)](design/leaders-and-ratings.md#20-elo-ratings-amendment-2026-10) | design/leaders-and-ratings.md |  |
| 21 | [College commitments amendment (2026-10)](design/clubs-and-recruiting.md#21-college-commitments-amendment-2026-10) | design/clubs-and-recruiting.md |  |
| 22 | [Eastern Athletic League amendment (2026-10)](design/leagues-and-regions.md#22-eastern-athletic-league-amendment-2026-10) | design/leagues-and-regions.md | wins over §15 |
| 23 | [Leaders layout amendment (2026-10)](design/leaders-and-ratings.md#23-leaders-layout-amendment-2026-10) | design/leaders-and-ratings.md |  |
| 24 | [Southern California amendment (2026-10)](design/leagues-and-regions.md#24-southern-california-amendment-2026-10) | design/leagues-and-regions.md | wins over §22; inside it, §24.10 over §24.9 |
| 25 | [Recruiting amendment (2026-10)](design/clubs-and-recruiting.md#25-recruiting-amendment-2026-10) | design/clubs-and-recruiting.md |  |
| 26 | [Visual refresh amendment (2026-10)](design/visual-system.md#26-visual-refresh-amendment-2026-10) | design/visual-system.md | the card look superseded by §33 |
| 27 | [Elo-adjusted scoring amendment (2026-10)](design/leaders-and-ratings.md#27-elo-adjusted-scoring-amendment-2026-10) | design/leaders-and-ratings.md |  |
| 28 | [Leaders reading amendment (2026-10)](design/leaders-and-ratings.md#28-leaders-reading-amendment-2026-10) | design/leaders-and-ratings.md | the board index, the notes and the disclosures superseded by §33 |
| 29 | [The independents' table is their league on /leaders (2026-10)](design/leagues-and-regions.md#29-the-independents-table-is-their-league-on-leaders-2026-10) | design/leagues-and-regions.md |  |
| 30 | [Text-width amendment (2026-10)](design/visual-system.md#30-text-width-amendment-2026-10) | design/visual-system.md |  |
| 31 | [Postseason week and brackets (2026-10-29)](design/postseason.md#31-postseason-week-and-brackets-2026-10-29) | design/postseason.md | wins over §3.8, §7.11, §8, §22.4 and §24.4–24.8; §32 changed its layout |
| 32 | [One shape for every league's postseason (2026-10-31)](design/postseason.md#32-one-shape-for-every-leagues-postseason-2026-10-31) | design/postseason.md | wins over §3.8, §15.8, §31.1 and §31.2 |
| 33 | [UI refresh (2026-11-12)](design/visual-system.md#33-ui-refresh-2026-11-12) | design/visual-system.md | **current**: wins over every earlier section on looks |
| 34 | [Club calendar amendment (2026-11)](design/tournaments.md#34-club-calendar-amendment-2026-11) | design/tournaments.md |  |
| 35 | [National Hockey Festival amendment (2026-11-26)](design/tournaments.md#35-national-hockey-festival-amendment-2026-11-26) | design/tournaments.md |  |
| 36 | [The region switch on every region-scoped page (2026-11-26)](design/pages.md#36-the-region-switch-on-every-region-scoped-page-2026-11-26) | design/pages.md |  |
| 37 | [Shooting Star Thanksgiving amendment (2026-11-28)](design/tournaments.md#37-shooting-star-thanksgiving-amendment-2026-11-28) | design/tournaments.md |  |
| 38 | [Winter Escape and Sunshine Showcase, before their schedules (2026-11-29)](design/tournaments.md#38-winter-escape-and-sunshine-showcase-before-their-schedules-2026-11-29) | design/tournaments.md |  |
| 39 | [No live indicators on the season sites; gated ones on the tournament pages (2026-12-03)](design/visual-system.md#39-no-live-indicators-on-the-season-sites-gated-ones-on-the-tournament-pages-2026-12-03) | design/visual-system.md | wins over §33 on live indicators |
| 40 | [The club season's home on the volleyball build (2026-12-06)](design/club-season.md#40-the-club-seasons-home-on-the-volleyball-build-2026-12-06) | design/club-season.md | volleyball only: `/` is the club season's hub |
| 41 | [The NCVA league's pages on the volleyball build (2026-12-12)](design/club-season.md#41-the-ncva-leagues-pages-on-the-volleyball-build-2026-12-12) | design/club-season.md |  |
| 42 | [Launch: the NCVA league's refresh and the club season's scope text (2026-12-12)](design/club-season.md#42-launch-the-ncva-leagues-refresh-and-the-club-seasons-scope-text-2026-12-12) | design/club-season.md |  |
| 43 | [The full roster on a club team's page (volleyball, 2026-12-13)](design/club-season.md#43-the-full-roster-on-a-club-teams-page-volleyball-2026-12-13) | design/club-season.md |  |
| 44 | [Last season's club results (2026-12-13)](design/tournaments.md#44-last-seasons-club-results-2026-12-13) | design/tournaments.md |  |
| 45 | [Club rosters of high school age and older (field hockey, 2026-12-13)](design/clubs-and-recruiting.md#45-club-rosters-of-high-school-age-and-older-field-hockey-2026-12-13) | design/clubs-and-recruiting.md |  |
| 46 | [The club pages read on a phone (volleyball, 2026-12-13)](design/club-season.md#46-the-club-pages-read-on-a-phone-volleyball-2026-12-13) | design/club-season.md |  |
| 47 | [Club players as people, with their own pages and schools (volleyball, 2026-12-14)](design/club-season.md#47-club-players-as-people-with-their-own-pages-and-schools-volleyball-2026-12-14) | design/club-season.md |  |
| 48 | [One name for each player, part by part, shown the same everywhere (2026-12-14)](design/clubs-and-recruiting.md#48-one-name-for-each-player-part-by-part-shown-the-same-everywhere-2026-12-14) | design/clubs-and-recruiting.md |  |
| 49 | [National Indoor Tournament Qualifier (2026-12-18)](design/tournaments.md#49-national-indoor-tournament-qualifier-2026-12-18) | design/tournaments.md |  |
| 50 | [Regional Club Championships kept for a national rating (2026-12-19)](design/club-rating.md#50-regional-club-championships-kept-for-a-national-rating-2026-12-19) | design/club-rating.md |  |
| 51 | [A national club rating: the open questions, thought through (2026-12-19)](design/club-rating.md#51-a-national-club-rating-the-open-questions-thought-through-2026-12-19) | design/club-rating.md | questions, answered in §52 and after |
| 52 | [The national club rating, built (2026-12-19)](design/club-rating.md#52-the-national-club-rating-built-2026-12-19) | design/club-rating.md |  |
| 53 | [The national club rating, sharpened: indoor games, programs, the forward-chain test (2026-12-20)](design/club-rating.md#53-the-national-club-rating-sharpened-indoor-games-programs-the-forward-chain-test-2026-12-20) | design/club-rating.md |  |
| 54 | [NFHCA Winter Escape Showcase (2026-12-20)](design/tournaments.md#54-nfhca-winter-escape-showcase-2026-12-20) | design/tournaments.md |  |
| 55 | [The National Indoor Festivals in the club rating (2026-12-20)](design/club-rating.md#55-the-national-indoor-festivals-in-the-club-rating-2026-12-20) | design/club-rating.md |  |
| 56 | [One national club registry (2026-12-20)](design/club-rating.md#56-one-national-club-registry-2026-12-20) | design/club-rating.md |  |
| 57 | [One home for the tournament pages: /tournaments (2026-12-20)](design/tournaments.md#57-one-home-for-the-tournament-pages-tournaments-2026-12-20) | design/tournaments.md |  |
| 58 | [Every archived edition under /tournaments (2026-12-20)](design/tournaments.md#58-every-archived-edition-under-tournaments-2026-12-20) | design/tournaments.md |  |
| 59 | [Every tournament for a club: /national-clubs (2026-12-20)](design/tournaments.md#59-every-tournament-for-a-club-national-clubs-2026-12-20) | design/tournaments.md |  |
| 60 | [The national club rating: a club's depth (2026-12-21)](design/club-rating.md#60-the-national-club-rating-a-clubs-depth-2026-12-21) | design/club-rating.md |  |
| 61 | [The national club rating: a named team across events (2026-12-21)](design/club-rating.md#61-the-national-club-rating-a-named-team-across-events-2026-12-21) | design/club-rating.md |  |
| 62 | [SFH is Sun Field Hockey (2026-12-21)](design/club-rating.md#62-sfh-is-sun-field-hockey-2026-12-21) | design/club-rating.md |  |
| 63 | [A state for the clubs USA Field Hockey's rankings leave out (2026-12-21)](design/club-rating.md#63-a-state-for-the-clubs-usa-field-hockeys-rankings-leave-out-2026-12-21) | design/club-rating.md |  |
| 64 | [The national club rating: more teams tied, indoor depth, honest ranges, win odds (2026-12-22)](design/club-rating.md#64-the-national-club-rating-more-teams-tied-indoor-depth-honest-ranges-win-odds-2026-12-22) | design/club-rating.md |  |
| 65 | [The rank ranges say where a club stands today (2026-12-22)](design/club-rating.md#65-the-rank-ranges-say-where-a-club-stands-today-2026-12-22) | design/club-rating.md |  |
| 66 | [The national club rating: depth shown twice (2026-12-22)](design/club-rating.md#66-the-national-club-rating-depth-shown-twice-2026-12-22) | design/club-rating.md |  |
| 67 | [The national club rating against the 2026 NCC, and Texas Pride (2026-12-22)](design/club-rating.md#67-the-national-club-rating-against-the-2026-ncc-and-texas-pride-2026-12-22) | design/club-rating.md |  |
| 68 | [The national club rating: more events, and the Winter Escape's open division (2026-12-22)](design/club-rating.md#68-the-national-club-rating-more-events-and-the-winter-escapes-open-division-2026-12-22) | design/club-rating.md |  |
| 69 | [The national club rating: a check of its games and club ties (2026-12-22)](design/club-rating.md#69-the-national-club-rating-a-check-of-its-games-and-club-ties-2026-12-22) | design/club-rating.md |  |
| 70 | [The national club rating: 7v7, 6v6 and co-ed games (2026-12-22)](design/club-rating.md#70-the-national-club-rating-7v7-6v6-and-co-ed-games-2026-12-22) | design/club-rating.md |  |
| 71 | [The national club rating: Region 5's 2025 U-19 championship (2026-12-23)](design/club-rating.md#71-the-national-club-rating-region-5s-2025-u-19-championship-2026-12-23) | design/club-rating.md |  |
| 72 | [The national club rating: three more events, Thanksgiving's odds, and frozen forecasts (2026-12-23)](design/club-rating.md#72-the-national-club-rating-three-more-events-thanksgivings-odds-and-frozen-forecasts-2026-12-23) | design/club-rating.md |  |
| 73 | [The national club rating lists every club (2026-12-23)](design/club-rating.md#73-the-national-club-rating-lists-every-club-2026-12-23) | design/club-rating.md |  |
| 74 | [One page per club, and results that say how they were won (2026-12-24)](design/tournaments.md#74-one-page-per-club-and-results-that-say-how-they-were-won-2026-12-24) | design/tournaments.md | wins over §35.3, §44.3, §57.5, §58.2, §58.3, §59.1 and §59.4 on the tournament pages |
| 75 | [California's clubs are listed once (2026-12-24)](design/tournaments.md#75-californias-clubs-are-listed-once-2026-12-24) | design/tournaments.md | wins over §17.6, §59.1, §59.4, §74.1, §74.3 and §74.6 on the clubs |
| 76 | [The national club rating: 2023-24, ten more events, and what a club calls its teams (2026-12-24)](design/club-rating.md#76-the-national-club-rating-2023-24-ten-more-events-and-what-a-club-calls-its-teams-2026-12-24) | design/club-rating.md |  |
| 77 | [A club rating for Northern California's girls' volleyball (2026-12-24)](design/volleyball-rating.md#77-a-club-rating-for-northern-californias-girls-volleyball-2026-12-24) | design/volleyball-rating.md |  |
| 78 | [The club rankings on a page and a map: /rankings (2026-12-25)](design/club-rating.md#78-the-club-rankings-on-a-page-and-a-map-rankings-2026-12-25) | design/club-rating.md | wins over §51.8 and §52.6 on showing the rating, §33 on the band, motion and touch sizes there, and §75.3 on the More sheet and the footer |
| 79 | [Canada's clubs in the club rankings (2026-12-25)](design/club-rating.md#79-canadas-clubs-in-the-club-rankings-2026-12-25) | design/club-rating.md | wins over §52.4 and §73 on ranking Canada's clubs, and §78.7 on what the map draws |
| 80 | [The clubs' logos (2026-12-28)](design/tournaments.md#80-the-clubs-logos-2026-12-28) | design/tournaments.md | wins over §33 on the squares, for clubs |
| 81 | [The national club rating: events taken in by a rule, and indoor days show no depth (2026-12-28)](design/club-rating.md#81-the-national-club-rating-events-taken-in-by-a-rule-and-indoor-days-show-no-depth-2026-12-28) | design/club-rating.md | wins over §60.2, §64.2 and §66.2 on which events show depth, and over §68.4 on which are taken in; §81.8 adds a lower flight's team to what §70.3 holds back |
| 82 | [Youth clubs with no team at a tournament here (2027-01-01)](design/tournaments.md#82-youth-clubs-with-no-team-at-a-tournament-here-2027-01-01) | design/tournaments.md | wins over §59 and §75.3 on which clubs `/national-clubs` lists |
| 83 | [Every NCAA field hockey team on one list: /college-rankings (2027-01-02)](design/college-rankings.md#83-every-ncaa-field-hockey-team-on-one-list-college-rankings-2027-01-02) | design/college-rankings.md |  |

`§n.m` is a heading inside section n. Where section 10 or 11 has no such heading, `§10.9`, `§10.11` and `§11.6` are
items of its numbered list.
