/**
 * Loading another sport's build in a test, with the home page's switch forced (src/catalog/sports/home-switch.ts
 * SPORT_HOME; src/catalog/sports/home.ts; DESIGN §40). Vitest runs once, as field hockey: a test that needs another
 * build stubs SCVAL_SPORT, resets the module registry and then `await import(...)`s every module that reads the build
 * (the pattern of tests/store/clubs/sport-pages.test.ts). A test of what the switch does forces it here and runs for
 * both values, so it holds whichever way the switch stands: setting volleyball's back to 'scores' at the August
 * rollover turns no test red but the one line that names the committed value (tests/site/prefs/home-switch.test.ts
 * COMMITTED_HOME; docs/season-rollover.md, "Rolling a build to a new season").
 *
 * Forcing an export with `vi.doMock` and the original module is the repository's own pattern
 * (tests/site/features/playoffs/playoffs-page.test.ts). The mock's path is relative to this file, and every module that
 * imports src/catalog/sports/current by its own relative path gets the forced value. Only a build with the club
 * season's hub may be forced to 'club-season': src/catalog/sports/home.ts throws in any other.
 */
import { vi } from 'vitest';

import type { SportId } from '../../src/catalog/sports/current';
import type { SportHome } from '../../src/catalog/sports/home-switch';

/**
 * Makes the test's next dynamic imports `sport`'s build, with SPORT_HOME forced to `home`, or as committed when `home`
 * is left out. A module the test file imports statically stays field hockey's: import the build's modules after it.
 */
export function stubBuild(sport: SportId, home?: SportHome): void {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  if (home) {
    vi.doMock('../../src/catalog/sports/home-switch', async (original) => ({
      ...(await original<typeof import('../../src/catalog/sports/home-switch')>()),
      SPORT_HOME: home,
    }));
  } else {
    vi.doUnmock('../../src/catalog/sports/home-switch');
  }
}

/** Undoes stubBuild: in the `afterAll` of every describe that called it. */
export function restoreBuild(): void {
  vi.doUnmock('../../src/catalog/sports/home-switch');
  vi.unstubAllEnvs();
  vi.resetModules();
}
