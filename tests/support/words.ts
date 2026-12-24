/**
 * How the site writes a date, a score and a record, as one object, imported afresh: some of it depends on the sport of
 * the build, so a test stubs SCVAL_SPORT, resets the modules and calls `importWords()`.
 */

export async function importWords() {
  const parts = await Promise.all([
    import('../../src/core/dates'),
    import('../../src/core/words'),
    import('../../src/catalog/leagues/shootout-phrases'),
    import('../../src/catalog/sports/deciders'),
    import('../../src/domain/games/record-words'),
    import('../../src/domain/games/score'),
    import('../../src/site/words/form-words'),
    import('../../src/site/words/place-words'),
    import('../../src/site/words/score-sentence'),
  ]);
  const [dates, words, phrases, deciders, record, score, form, place, sentence] = parts;
  return { ...dates, ...words, ...phrases, ...deciders, ...record, ...score, ...form, ...place, ...sentence };
}

export type Words = Awaited<ReturnType<typeof importWords>>;
