/**
 * A GitHub Actions workflow as text: the file, its steps, and the shell inside a step. The tests of
 * tests/operations/workflows/ read a workflow as it is written, without a YAML parser, because what they hold is the
 * text: a literal `if:`, the order of the steps, a value that reaches a script through `env`. What a step does is
 * tested by running its shell (tests/support/shell.ts).
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { REPO } from './helpers';

const WORKFLOWS = path.join(REPO, '.github', 'workflows');
const ACTIONS = path.join(REPO, '.github', 'actions');

/** A workflow's text, by file name (`update-data.yml`). */
export const readWorkflow = (file: string): string => readFileSync(path.join(WORKFLOWS, file), 'utf8');

/** Every workflow but the ones named: what a rule about "every other workflow" loops over. */
export const otherWorkflows = (...except: string[]): string[] => readdirSync(WORKFLOWS).filter((f) => f.endsWith('.yml') && !except.includes(f));

/** A workflow's jobs, each its own text. */
export const jobsOf = (file: string): string[] =>
  readWorkflow(file)
    .split(/^jobs:$/m)[1]!
    .split(/^ {2}(?=[\w-]+:$)/m)
    .slice(1);

/** A local action's text, by folder name (`setup`). */
export const readAction = (name: string): string => readFileSync(path.join(ACTIONS, name, 'action.yml'), 'utf8');
export const localActions = (): string[] => readdirSync(ACTIONS);

/**
 * A workflow with the steps of each local action it calls written in after the step that calls it, indented as the
 * job's own: every step that runs, wherever its text is kept.
 */
export function inlineActions(text: string): string {
  return text.replace(/^( *)- name: .+\n(?:\1 {2}.*\n|\n(?=\1 {2}))*?\1 {2}uses: \.\/\.github\/actions\/([\w-]+)\n(?:\1 {2}.*\n)*/gm, (step, indent: string, name: string) => {
    const action = readAction(name);
    const steps = action.slice(action.indexOf('\n  steps:\n') + '\n  steps:\n'.length);
    return `${step}\n${steps.replace(/^ {4}(?=.)/gm, indent)}`;
  });
}

/** Each published action a text calls, as [name, pin]: the pin is all that follows the @, the version comment too. */
export function pinnedActions(text: string): (readonly [string, string])[] {
  return [...uncommented(text).matchAll(/^\s*(?:-\s+)?uses:\s*([^\s@]+)@(.+)$/gm)].map((m) => [m[1], m[2]] as const);
}

/** The body of one named step: from its `- name:` line to the next step (or the file's end). */
export function stepBody(text: string, name: string): string {
  const start = text.indexOf(`- name: ${name}\n`);
  if (start < 0) return '';
  const rest = text.slice(start + 1);
  const next = rest.search(/\n\s*- (name|uses): /);
  return next < 0 ? rest : rest.slice(0, next);
}

/** The names of a workflow's steps, in order. */
export function stepNames(text: string): string[] {
  return [...text.matchAll(/^ {6}- name: (.+)$/gm)].map((m) => m[1]);
}

/** The `if:` of one named step, as written; empty for a step that always runs. */
export const ifOf = (text: string, name: string): string => /^ {8}if: (.+)$/m.exec(stepBody(text, name))?.[1] ?? '';

/** The `run: |` block of a step, dedented: the shell GitHub runs. */
export function runBlock(step: string): string {
  const lines = step.split('\n');
  const at = lines.findIndex((l) => /^\s*run: \|\s*$/.test(l));
  if (at < 0) return '';
  const body: string[] = [];
  let indent = -1;
  for (const line of lines.slice(at + 1)) {
    if (line.trim() === '') {
      body.push('');
      continue;
    }
    const n = line.length - line.trimStart().length;
    if (indent < 0) indent = n;
    if (n < indent) break;
    body.push(line.slice(indent));
  }
  return `${body.join('\n').trimEnd()}\n`;
}

/** Every script a workflow runs: each `run: |` block and each one-line `run:`. */
export function runScripts(text: string): string[] {
  const lines = text.split('\n');
  const out: string[] = [];
  lines.forEach((line, i) => {
    const one = /^\s*run: (?!\|\s*$)(.+)$/.exec(line);
    if (one) out.push(one[1]);
    else if (/^\s*run: \|\s*$/.test(line)) out.push(runBlock(lines.slice(i).join('\n')));
  });
  return out;
}

/** YAML or shell with its comment lines dropped: what runs, not what explains it. */
export function uncommented(text: string): string {
  return text
    .split('\n')
    .filter((l) => !l.trimStart().startsWith('#'))
    .join('\n');
}

/** The cron lines of a workflow's schedule, in order. */
export function cronLines(text: string): string[] {
  return [...text.matchAll(/^ +- cron: '([^']+)'/gm)].map((m) => m[1]);
}

/** The `with:` block of a caller's one job, by input, each value as written. */
function writtenWith(text: string): Record<string, string> {
  const block = /^ {4}with:\n((?: {6}.*\n?|\n)+)/m.exec(text);
  return Object.fromEntries([...(block?.[1] ?? '').matchAll(/^ {6}(\w+): (.*)$/gm)].map((m) => [m[1], m[2]]));
}

const unquoted = (value: string) => value.replace(/^'(.*)'$/, '$1');

/** What a caller passes the job it calls, by input (a quoted value unquoted). */
export function withOf(text: string): Record<string, string> {
  return Object.fromEntries(Object.entries(writtenWith(text)).map(([name, value]) => [name, unquoted(value)]));
}

/**
 * A caller as the job it runs: its own text, then the called workflow's jobs with the caller's inputs written in: as
 * the caller wrote one where it is a whole value, and unquoted inside a string. An input the caller leaves out is the
 * called workflow's default; inside a longer expression (`inputs.force && '1'`) it is the caller's expression.
 */
export function expandCalledJob(own: string, called: string): string {
  const at = called.indexOf('\njobs:\n');
  const declared = called.slice(0, at);
  const given = writtenWith(own);
  const value = (name: string): string => given[name] ?? new RegExp(`^ {6}${name}:\\n(?: {8}.*\\n)*? {8}default: (.*)$`, 'm').exec(declared)?.[1] ?? '';
  const jobs = called
    .slice(at)
    .replace(/(?<=^ *[\w-]+: )\$\{\{ inputs\.(\w+) \}\}$/gm, (_, name: string) => value(name))
    .replace(/\$\{\{ inputs\.(\w+) \}\}/g, (_, name: string) => unquoted(value(name)))
    .replace(/(?<=\$\{\{[^}]*)\binputs\.(\w+)\b(?=[^}]*\}\})/g, (_, name: string) => value(name).replace(/^\$\{\{ (.*) \}\}$/, '$1'));
  return `${own}${jobs}`;
}
