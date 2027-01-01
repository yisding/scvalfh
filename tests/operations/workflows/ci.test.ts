/** What ci.yml has to cover, and what it compares a pull request with. */
import { describe, expect, it } from 'vitest';

import { SITE_SPORTS } from '../../../scripts/bundler/site-paths.mjs';
import { readWorkflow, stepBody } from '../../support/workflow';

const ci = readWorkflow('ci.yml');

describe('ci.yml', () => {
  it('checks every site that is deployed', () => {
    expect(ci).toContain(`sport: [${SITE_SPORTS.join(', ')}]\n        server: [workers]\n`);
  });

  it('builds the pages of the day of the change, and the same ones in a rerun', () => {
    // Each is in the event, which a rerun is given again. The repository's own `updated_at` is when its settings last changed.
    expect(stepBody(ci, 'Build')).toContain('SCVAL_BUILD_AT: ${{ github.event.head_commit.timestamp || github.event.pull_request.updated_at || github.event.repository.pushed_at }}\n');
  });

  it('compares a pull request with the commit it was merged onto, and needs both commits for it', () => {
    // GitHub checks out the merge of the two, so its first parent is main as it was then: a record edited on main since
    // is never put on the pull request.
    expect(ci).toContain("BASE: ${{ github.event_name == 'pull_request' && 'HEAD^1' || '' }}");
    expect(stepBody(ci, 'Check out')).toContain('fetch-depth: 2');
    expect(stepBody(ci, 'Roster drift')).toContain('${BASE:+--base "$BASE"}');
    expect(stepBody(ci, 'Stale citations')).toMatch(/if: env\.BASE\n\s+run: pnpm -s stale-citations-check --base "\$BASE" --github/);
  });
});
