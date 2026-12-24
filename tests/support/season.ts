/**
 * src/store/season/ as one object, imported afresh: a test points SCVAL_SNAPSHOT at a file, resets the modules and
 * calls `importSeason()`, and the modules it gets have loaded that file. A test that needs no other file than the
 * committed one imports the module it uses.
 */

export async function importSeason() {
  const [snapshot, sourceReport, leagues, teams, games, standings, phase, headToHead, teamForm, postseason, ratings, registry] = await Promise.all([
    import('../../src/store/season/snapshot'),
    import('../../src/store/season/source-report'),
    import('../../src/store/season/leagues'),
    import('../../src/store/season/teams'),
    import('../../src/store/season/games'),
    import('../../src/store/season/standings'),
    import('../../src/store/season/phase'),
    import('../../src/store/season/head-to-head'),
    import('../../src/store/season/team-form'),
    import('../../src/store/season/postseason'),
    import('../../src/store/season/ratings'),
    import('../../src/catalog/teams/teams'),
  ]);
  const { getTeamById, getTeamBySlug } = registry;
  return { ...snapshot, ...sourceReport, ...leagues, ...teams, ...games, ...standings, ...phase, ...headToHead, ...teamForm, ...postseason, ...ratings, getTeamById, getTeamBySlug };
}

export type Season = Awaited<ReturnType<typeof importSeason>>;
