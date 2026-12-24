/**
 * The NCVA league's view modules (src/site/features/club-season/league) as one object, for the tests that walk every
 * page of the league. They are imported when this is called, so the caller's `SCVAL_SPORT` and mocks are in place.
 */
export async function leagueViews() {
  return {
    ...(await import('../../src/site/features/club-season/league/entries')),
    ...(await import('../../src/site/features/club-season/league/league-words')),
    ...(await import('../../src/site/features/club-season/league/age-group-view')),
    ...(await import('../../src/site/features/club-season/league/round-view')),
    ...(await import('../../src/site/features/club-season/league/team-players')),
    ...(await import('../../src/site/features/club-season/league/team-season-roster')),
    ...(await import('../../src/site/features/club-season/league/team-season-view')),
  };
}

export type LeagueViews = Awaited<ReturnType<typeof leagueViews>>;
