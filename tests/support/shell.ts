/**
 * Runs a workflow step's shell, or a script a workflow calls, as the runner does: with GITHUB_OUTPUT and
 * GITHUB_STEP_SUMMARY to write to, and stand-in commands first on PATH. A stand-in that is to be checked logs each
 * call as a line of "$CALLS".
 */
import { spawnSync, type SpawnSyncOptionsWithStringEncoding, type SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { onTestFinished } from 'vitest';

import { REPO, TSX } from './helpers';

/** A scratch directory of the running test, removed when the test is done. */
export function scratchDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-'));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** Writes executables into `dir` (made if need be), each a name and its bash body, and returns `dir`. */
export function fakeCommands(dir: string, commands: Record<string, string>): string {
  mkdirSync(dir, { recursive: true });
  for (const [name, body] of Object.entries(commands)) writeFileSync(path.join(dir, name), `#!/usr/bin/env bash\n${body}\n`, { mode: 0o755 });
  return dir;
}

/** Where the real command is, for a stand-in that passes some calls on to it. */
export function realCommand(name: string): string {
  return spawnSync('bash', ['-c', `command -v ${name}`], { encoding: 'utf8' }).stdout.trim();
}

/** Stand-ins that fail one call and pass every other on: a `cp` with an argument holding `text`, */
export function failingCp(text: string): string {
  return `for a in "$@"; do case "$a" in *"${text}"*) echo "cp: cannot copy" >&2; exit 1 ;; esac; done\nexec ${realCommand('cp')} "$@"`;
}

/** and a `git` that will not give `file` back, from the index (`checkout`) or from HEAD (`show`). */
export function failingGitRestore(file: string): string {
  return `for a in "$@"; do if [ "$a" = "${file}" ] || [ "$a" = "HEAD:${file}" ]; then case "$1" in checkout | show) exit 1 ;; esac; fi; done\nexec ${realCommand('git')} "$@"`;
}

/**
 * A stand-in for vitest, with the report scripts/refresh/blame.ts reads: one test of `file`, which fails while the
 * command `fails` does not.
 */
export const fakeVitest = (file: string, fails: string): string => `
  results=
  if ${fails}; then results='{"name":"'"$PWD"'/${file}","status":"failed","message":"","assertionResults":[{"fullName":"holds","status":"failed","failureMessages":["AssertionError: it does not\\n    at line 1"]}]}'; fi
  for a in "$@"; do case "$a" in --outputFile.json=*) echo '{"testResults":['"$results"']}' > "\${a#*=}" ;; esac; done
  [ -z "$results" ] || exit 1`;

/** Runs git in `cwd` and returns what it printed, trimmed. A git that fails is a broken test, so it throws. */
export function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}

/** Makes `dir` a repository on `main` with someone to commit as. */
export function gitInit(dir: string): void {
  mkdirSync(dir, { recursive: true });
  git(dir, 'init', '-q', '-b', 'main');
  gitUser(dir);
}

export function gitUser(dir: string): void {
  git(dir, 'config', 'user.email', 't@example.com');
  git(dir, 'config', 'user.name', 't');
}

/** Commits everything in `dir`. */
export function commitAll(dir: string, message: string): void {
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', message);
}

/** Writes a file under `dir`, with its folders. */
export function put(dir: string, file: string, text: string): void {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), text);
}

/** A file's text, or null when there is none. */
export function textOf(file: string): string | null {
  return existsSync(file) ? readFileSync(file, 'utf8') : null;
}

/** A repository `dir` with a remote it has pushed `main` to, and `meanwhile`, which has someone else push a file there. */
export function withRemote(dir: string) {
  const root = scratchDir();
  const remote = path.join(root, 'remote.git');
  const other = path.join(root, 'other');
  git(root, 'init', '-q', '--bare', '-b', 'main', remote);
  git(dir, 'remote', 'add', 'origin', remote);
  git(dir, 'push', '-q', 'origin', 'main');
  git(root, 'clone', '-q', remote, other);
  gitUser(other);
  return {
    meanwhile: (file: string, text: string) => {
      put(other, file, text);
      commitAll(other, 'meanwhile');
      git(other, 'push', '-q', 'origin', 'main');
    },
    onMain: (file: string) => git(remote, 'show', `main:${file}`),
    log: () => git(remote, 'log', '--format=%s', 'main').split('\n'),
  };
}

export interface ShellRun {
  status: number | null;
  stdout: string;
  stderr: string;
  /** What it wrote to GITHUB_OUTPUT, trimmed, and the same by name. */
  output: string;
  outputs: Record<string, string>;
  /** What it wrote to GITHUB_STEP_SUMMARY. */
  summary: string;
  /** The lines the stand-ins logged. */
  calls: string[];
}

interface ShellOptions {
  cwd?: string;
  /** The directory of stand-in commands, put first on PATH. */
  bin?: string;
  env?: Record<string, string>;
}

/** Starts a shell as a run on main does, with the runner's files and the stand-ins, and reads what it left in them. */
function asRunner({ cwd, bin, env }: ShellOptions, start: (options: SpawnSyncOptionsWithStringEncoding) => SpawnSyncReturns<string>): ShellRun {
  const dir = scratchDir();
  const files = { GITHUB_OUTPUT: path.join(dir, 'output'), GITHUB_STEP_SUMMARY: path.join(dir, 'summary'), CALLS: path.join(dir, 'calls') };
  for (const file of Object.values(files)) writeFileSync(file, '');
  const PATH = bin === undefined ? process.env.PATH : `${bin}:${process.env.PATH}`;
  const r = start({ cwd, encoding: 'utf8', env: { ...process.env, PATH, GITHUB_REF_NAME: 'main', GITHUB_REPOSITORY_OWNER: 'owner', ...files, ...env } });
  const output = readFileSync(files.GITHUB_OUTPUT, 'utf8').trim();
  const lines = (text: string) => text.split('\n').filter(Boolean);
  return {
    status: r.status,
    stdout: r.stdout,
    stderr: r.stderr,
    output,
    outputs: Object.fromEntries(lines(output).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])),
    summary: readFileSync(files.GITHUB_STEP_SUMMARY, 'utf8'),
    calls: lines(readFileSync(files.CALLS, 'utf8')),
  };
}

/** Runs a step's shell (`runBlock`) as the runner does when a workflow names no shell: `bash -e`, with no pipefail. */
export function runShell(script: string, options: ShellOptions = {}): ShellRun {
  return asRunner(options, (spawn) => spawnSync('bash', ['-e', '-c', script], spawn));
}

/** Runs one of the repo's scripts, by its repo path, as a step that names it does. */
export function runScriptFile(file: string, args: string[] = [], options: ShellOptions = {}): ShellRun {
  return asRunner(options, (spawn) => spawnSync(file.endsWith('.ts') ? TSX : 'bash', [path.join(REPO, file), ...args], spawn));
}
