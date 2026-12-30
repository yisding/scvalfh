/**
 * What holds for every workflow: a job installs in one way (.github/actions/setup), after a checkout of its own; an
 * action is pinned to one commit wherever it is used; only a job that pushes keeps the checkout's credentials, and it
 * starts the deploy; and a local action a step names is there.
 */
import { describe, expect, it } from 'vitest';

import { ifOf, inlineActions, jobsOf, localActions, otherWorkflows, pinnedActions, readAction, readWorkflow, stepBody, stepNames, uncommented } from '../../support/workflow';

const WORKFLOWS = otherWorkflows();
/** Every job that pushes, with the file it is in. */
const PUSHING = WORKFLOWS.flatMap((file) => jobsOf(file).map((job) => ({ file, job }))).filter(({ job }) => stepNames(job).includes('Push'));

describe('every workflow', () => {
  it.each(WORKFLOWS)('%s installs only through the setup action, once a job, after its own checkout', (file) => {
    expect(uncommented(readWorkflow(file))).not.toMatch(/pnpm\/action-setup|actions\/setup-node|pnpm install/);
    for (const job of jobsOf(file)) {
      const steps = stepNames(job);
      const calls = [...uncommented(job).matchAll(/uses: \.\/\.github\/actions\/setup$/gm)].length;
      expect(calls).toBeLessThanOrEqual(1);
      // A job that runs pnpm has it from the action; one that only looks at the clock checks nothing out.
      if (/\bpnpm\b/.test(uncommented(job))) expect(calls, steps.join(' | ')).toBe(1);
      if (calls === 0) continue;
      expect(job).toMatch(/^ {6}- name: Install dependencies\n(?: {8}if: .+\n)? {8}uses: \.\/\.github\/actions\/setup$/m);
      expect(steps).toContain('Check out');
      expect(steps.indexOf('Install dependencies')).toBeGreaterThan(steps.indexOf('Check out'));
    }
  });

  it('that has a job of its own installs in it, nearly always', () => {
    const installing = WORKFLOWS.flatMap(jobsOf).filter((job) => job.includes('uses: ./.github/actions/setup\n'));
    expect(installing.length).toBeGreaterThanOrEqual(9);
  });

  it('gives a job the permissions it uses, and none to the workflow around it', () => {
    for (const file of WORKFLOWS) {
      const text = uncommented(readWorkflow(file));
      // A caller has one job, another workflow's: what it writes here is what it passes on. Reading needs no such care.
      const own = /^permissions: ?(\{\})?\n((?: {2}.+\n)*)/m.exec(text);
      expect(own, file).not.toBeNull();
      if (!text.includes('uses: ./.github/workflows/')) expect(own![2], file).not.toContain('write');
    }
  });

  it('pins each published action to one version, in the workflows and in the local actions', () => {
    const pins = new Map<string, Set<string>>();
    for (const text of [...WORKFLOWS.map(readWorkflow), ...localActions().map(readAction)]) {
      for (const [action, pin] of pinnedActions(text)) pins.set(action, new Set([...(pins.get(action) ?? []), pin]));
    }
    expect([...pins.keys()].sort()).toEqual(['actions/cache/restore', 'actions/cache/save', 'actions/checkout', 'actions/setup-node', 'docker://rhysd/actionlint:1.7.12', 'github/codeql-action/analyze', 'github/codeql-action/init', 'pnpm/action-setup', 'zizmorcore/zizmor-action']);
    for (const [action, versions] of pins) {
      expect([...versions], action).toHaveLength(1);
      // A tag can be moved to other code; a commit cannot, nor an image's digest. The version is for people, and for Dependabot.
      expect([...versions][0], action).toMatch(action.startsWith('docker://') ? /^sha256:[0-9a-f]{64}$/ : /^[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
    }
    expect(pins.get('actions/cache/save')).toEqual(pins.get('actions/cache/restore'));
    expect(pins.get('github/codeql-action/analyze')).toEqual(pins.get('github/codeql-action/init'));
  });

  it('calls only local actions and workflows that exist', () => {
    const actions = new Set(localActions());
    for (const file of WORKFLOWS) {
      const text = uncommented(readWorkflow(file));
      for (const [, name] of text.matchAll(/uses: \.\/\.github\/actions\/(\S+)/g)) expect(actions, `${file}: ${name}`).toContain(name);
      for (const [, name] of text.matchAll(/uses: \.\/\.github\/workflows\/(\S+)/g)) expect(WORKFLOWS, `${file}: ${name}`).toContain(name);
    }
  });

  it('a job that pushes checks out the branch’s tip, not the commit its run was queued at', () => {
    // A run that waited behind another would commit over that one's files, and conflict with it on the rebase.
    expect(PUSHING.length).toBeGreaterThanOrEqual(4);
    for (const { file, job } of PUSHING) expect(stepBody(job, 'Check out'), file).toContain('ref: ${{ github.ref_name }}');
  });

  it('a job that pushes to main starts the deploy at once, which its push does not, and a start that fails costs nothing', () => {
    for (const { file, job } of PUSHING) {
      const steps = stepNames(job);
      expect(steps.indexOf('Start the deploy'), file).toBe(steps.indexOf('Push') + 1);
      expect(ifOf(job, 'Start the deploy'), file).toBe(`${ifOf(job, 'Push')} && github.ref_name == 'main'`);
      const start = stepBody(job, 'Start the deploy');
      expect(start, file).toContain('continue-on-error: true\n');
      expect(start, file).toMatch(/^ {8}run: gh workflow run deploy\.yml --ref main$/m);
      expect(readWorkflow(file), file).toMatch(/^ +actions: write\b/m);
    }
    // No other step pushes, and a workflow that calls one of these grants it what it asks for.
    for (const file of WORKFLOWS) {
      const text = uncommented(readWorkflow(file));
      if (/\bgit push\b/.test(text)) expect(PUSHING.map((p) => p.file)).toContain(file);
      if (PUSHING.some((p) => text.includes(`uses: ./.github/workflows/${p.file}`))) expect(text, file).toMatch(/^ {2}actions: write\b/m);
    }
  });

  it('a job that does not push leaves no credentials behind its checkout', () => {
    for (const file of WORKFLOWS) {
      for (const job of jobsOf(file)) {
        const checkout = stepBody(uncommented(job), 'Check out');
        if (checkout) expect(/^ {10}persist-credentials: false$/m.test(checkout), file).toBe(!stepNames(job).includes('Push'));
      }
    }
  });

  it('names no shell, so tests/support/shell.ts runs a step as the runner does', () => {
    for (const file of WORKFLOWS) expect(uncommented(readWorkflow(file)), file).not.toMatch(/^\s*(shell|defaults):/m);
  });
});

describe('the setup action', () => {
  it('sets pnpm up before Node, and installs what the lockfile says', () => {
    const steps = stepNames(inlineActions('      - name: Install dependencies\n        uses: ./.github/actions/setup\n'));
    expect(steps).toEqual(['Install dependencies', 'Set up pnpm', 'Set up Node', 'Install from the lockfile']);
    expect(uncommented(readAction('setup'))).toContain('run: pnpm install --frozen-lockfile\n');
  });
});
