/**
 * How this build's sport settles a level game, for the client's use: the same facts as `Sport.scoring`, read from the
 * inlined SCVAL_SPORT so that a client bundle never loads a sport definition for one of them (docs/sports/one-build-per-sport.md, "Guards that must keep passing"). tests/catalog/sports/sports.test.ts holds each to the sport's own.
 */

/**
 * Whether a game of this build's sport cannot end level (basketball: overtime is played until one team leads;
 * volleyball: a match is the best of five sets; `Sport.scoring.allowsTies` false). Read from the inlined SCVAL_SPORT (next.config.ts `env`, vite.config.ts
 * `define`), not from src/catalog/sports/current, so this leaf never loads a sport definition into a client bundle
 * (docs/sports/one-build-per-sport.md, "Guards that must keep passing"); tests/catalog/sports/sports.test.ts holds it to the sport's own `allowsTies`.
 */
export const SPORT_HAS_NO_TIES = process.env.SCVAL_SPORT === 'basketball' || process.env.SCVAL_SPORT === 'volleyball';

/**
 * What breaks a level score in a game that must have a winner, in this build's sport, when no section rule names
 * it (SectionConfig.shootout.words does for the Northern and San Diego Sections): field hockey's shootout, soccer's
 * kicks from the penalty mark. The same two grammatical shapes `shootoutPhrases` knows ('a shootout' is one event,
 * 'penalty kicks' a plural series: 'won on penalty kicks'). Basketball has none (its overtime runs until one team
 * leads); the field hockey words stand in and are never printed for it (a level basketball final is a score
 * MaxPreps has wrong, and the copy says that instead: src/site/features/game/score-note.ts). Read from the inlined
 * SCVAL_SPORT, as SPORT_HAS_NO_TIES is, so this leaf loads no sport definition; tests/catalog/sports/sports.test.ts,
 * tests/site/shared/games/soccer-deciders.test.ts and tests/site/shared/games/basketball-deciders.test.ts hold these to `Sport.scoring`.
 */
// The VAL's middle school soccer (`val-soccer`) is soccer too.
const IS_SOCCER_BUILD = process.env.SCVAL_SPORT === 'soccer' || process.env.SCVAL_SPORT === 'val-soccer';

export const SPORT_TIEBREAK_WORDS = IS_SOCCER_BUILD ? 'penalty kicks' : 'a shootout';

/** The chip tag of a tiebreak win: 'SO', or soccer's 'PK'. The stored decider is 'SO' in every sport. */
export const SPORT_TIEBREAK_TAG = IS_SOCCER_BUILD ? 'PK' : 'SO';

/**
 * Whether the sport's overtime ends on the first score (field hockey: sudden victory in every league rule this
 * site reads), so a game cannot come out of it more than one goal apart. false for soccer (two full periods)
 * and basketball (full periods until one team leads), and for volleyball, which has no overtime.
 */
export const SPORT_OVERTIME_IS_SUDDEN_VICTORY =
  !IS_SOCCER_BUILD && process.env.SCVAL_SPORT !== 'basketball' && process.env.SCVAL_SPORT !== 'volleyball';

/**
 * Whether an overtime of the sport is counted in periods a reader names ('2 OT', 'double overtime'). false for
 * soccer: its overtime is one stage of two halves, which MaxPreps may record as 1 or 2 periods, so every soccer
 * overtime reads 'OT' / 'in overtime'.
 */
export const SPORT_COUNTS_OVERTIMES = process.env.SCVAL_SPORT !== 'soccer';
