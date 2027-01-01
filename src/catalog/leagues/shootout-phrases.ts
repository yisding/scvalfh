/**
 * The phrases copy builds around a section's shootout words. Client-safe: a caller passes the words in.
 */

import type { ShootoutInference } from './config/shape';

/**
 * The phrases copy builds around a section's shootout words (SectionConfig.shootout.words in
 * src/catalog/leagues/config/sections.ts, which this client-safe module cannot import, so callers pass the words in):
 *
 *   words        noun        onPhrase          wonOn               decidedOn               decidedIt               win               tally
 *   '1 v 1s'     '1 v 1'     'on 1 v 1s'       'won on 1 v 1s'     'decided on 1 v 1s'     '1 v 1s decided it'     'a 1 v 1 win'     'the 1 v 1 tally'
 *   'a shootout' 'shootout'  'in a shootout'   'won in a shootout' 'decided by a shootout' 'a shootout decided it' 'a shootout win'  'the shootout tally'
 *
 * The Northern Section's words are a plural series of duels ("1 v 1s", NS Guidelines §VII.E.4), so a
 * team wins ON them, as every EAL string has always said (pinned by tests); the San Diego Section's
 * are one event with its article ("a shootout", SDFHOA 2026 procedures), so a team wins IN it. The
 * article is what tells the two apart: no other preposition table is needed while those are the only
 * two shapes, and a third section's words would be one of them.
 *
 * `inference` (SectionConfig.shootout.inference) decides what the phrases that describe ONE game may say.
 * 'verified' (the default; the Northern Section, whose box score shows an 'SO Win' column) gives the table
 * above, unchanged. 'unverified' (the San Diego Section: si.com and the Section's power rankings record
 * Mt. Carmel–Poway, Sep 11, as 2-0 where MaxPreps has 0-0 marked W and L) never says a shootout decided the
 * game, only that MaxPreps credits the win on a level score:
 *
 *   onPhrase 'on a level score'   wonOn 'credited with the win'   decidedOn 'credited as a win on a level score'
 *   decidedIt 'MaxPreps credits the win on a level score'
 *
 * noun, win, tally and pronoun do not describe what happened in a game ('no shootout winner flagged', 'may
 * have recorded a shootout win as a goal'), so they stay the rule's words. A sentence that states the RULE
 * ('a varsity game there outside a tournament is decided by a shootout', src/site/features/game/GameSources.tsx;
 * src/ingest/crosscheck/backfill.ts's D24 note) calls this with the default: the rule is sourced whatever MaxPreps
 * recorded.
 */
export interface ShootoutPhrases {
  /** '1 v 1' | 'shootout': the thing itself, singular, no article ('no 1 v 1 winner flagged'). */
  noun: string;
  /**
   * 'on 1 v 1s' | 'in a shootout': the phrase that follows a verb and a score, for a line that says
   * who won without the word 'won' ('beating Davis on 1 v 1s after a 0–0 tie',
   * src/site/features/playoffs/unbracketed-view.ts). For a 'verified' section `wonOn` is 'won ' + this.
   */
  onPhrase: string;
  wonOn: string;
  decidedOn: string;
  decidedIt: string;
  win: string;
  tally: string;
  /** 'them' (the 1 v 1s) | 'it' (the shootout): 'si.com does not say who won them'. */
  pronoun: 'it' | 'them';
}

export function shootoutPhrases(words: string, inference: ShootoutInference = 'verified'): ShootoutPhrases {
  const single = /^an? /.exec(words);
  if (inference === 'unverified') {
    const noun = single ? words.slice(single[0].length) : words.replace(/s$/, '');
    return {
      noun,
      onPhrase: 'on a level score',
      wonOn: 'credited with the win',
      decidedOn: 'credited as a win on a level score',
      decidedIt: 'MaxPreps credits the win on a level score',
      win: single ? `${single[0]}${noun} win` : `a ${noun} win`,
      tally: `the ${noun} tally`,
      pronoun: single ? 'it' : 'them',
    };
  }
  if (single) {
    const noun = words.slice(single[0].length);
    return {
      noun,
      onPhrase: `in ${words}`,
      wonOn: `won in ${words}`,
      decidedOn: `decided by ${words}`,
      decidedIt: `${words} decided it`,
      win: `${single[0]}${noun} win`,
      tally: `the ${noun} tally`,
      pronoun: 'it',
    };
  }
  const noun = words.replace(/s$/, '');
  return {
    noun,
    onPhrase: `on ${words}`,
    wonOn: `won on ${words}`,
    decidedOn: `decided on ${words}`,
    decidedIt: `${words} decided it`,
    win: `a ${noun} win`,
    tally: `the ${noun} tally`,
    pronoun: 'them',
  };
}
