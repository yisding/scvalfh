/**
 * Loading another sport's build in a test, with the home page's switch forced (lib/sports/current.ts SPORT_HOME;
 * lib/home.ts; DESIGN §40). Vitest runs once, as field hockey: a test that needs another build stubs SCVAL_SPORT,
 * resets the module registry and then `await import(...)`s every module that reads the build (the pattern of
 * tests/sport-pages.test.ts). A test of what the switch does forces it here and runs for both values, so it holds
 * whichever way the switch stands: setting volleyball's back to 'scores' at the August rollover turns no test red but
 * the one line that names the committed value (tests/home-switch.test.ts COMMITTED_HOME; README, "Rolling a build to
 * a new season").
 *
 * Forcing an export with `vi.doMock` and the original module is the repository's own pattern
 * (tests/ui/playoff-view.test.ts). The mock's path is relative to this file, and every module that imports
 * lib/sports/current by its own relative path gets the forced value. Only a build with the club season's hub may be
 * forced to 'club-season': lib/home.ts throws in any other.
 */
import { vi } from 'vitest';

import type { SportHome, SportId } from '../lib/sports/current';

/**
 * Makes the test's next dynamic imports `sport`'s build, with SPORT_HOME forced to `home`, or as committed when `home`
 * is left out. A module the test file imports statically stays field hockey's: import the build's modules after it.
 */
export function stubBuild(sport: SportId, home?: SportHome): void {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  if (home) {
    vi.doMock('../lib/sports/current', async (original) => ({
      ...(await original<typeof import('../lib/sports/current')>()),
      SPORT_HOME: home,
    }));
  } else {
    vi.doUnmock('../lib/sports/current');
  }
}

/** Undoes stubBuild: in the `afterAll` of every describe that called it. */
export function restoreBuild(): void {
  vi.doUnmock('../lib/sports/current');
  vi.unstubAllEnvs();
  vi.resetModules();
}
