/**
 * Reads the repository's Markdown for tests/architecture/doc-paths.test.ts: headings with the anchors GitHub gives them,
 * relative links, the repo paths and `pnpm` scripts a page names, and the numbered sections other files cite. Every
 * function takes text, so the test can show that each check fails on a planted fault.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const REPO = path.resolve(import.meta.dirname, '..', '..');

export interface Heading {
  line: number;
  level: number;
  title: string;
  /** The anchor GitHub gives it. A repeated title gets "-1", "-2". */
  anchor: string;
}

export const readRepo = (file: string): string => readFileSync(path.join(REPO, file), 'utf8');

/** Every file under `dir` (repo-relative) whose name ends with one of `endings`, repo-relative and sorted. */
export function filesUnder(dir: string, endings: readonly string[]): string[] {
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const e of readdirSync(path.join(REPO, d), { withFileTypes: true })) {
      if (e.name === 'node_modules') continue;
      if (e.isDirectory()) walk(`${d}/${e.name}`);
      else if (endings.some((x) => e.name.endsWith(x))) out.push(`${d}/${e.name}`);
    }
  };
  walk(dir);
  return out.sort();
}

/** The text with fenced code blanked, its line count kept. */
export const withoutFences = (md: string): string =>
  md.replace(/^( *)```[^\n]*\n[\s\S]*?^\1```[^\n]*$/gm, (block) => block.replace(/[^\n]/g, ''));

export const lineAt = (text: string, index: number): number => text.slice(0, index).split('\n').length;

export function anchorOf(title: string): string {
  return title
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '')
    .replace(/ /g, '-');
}

export function headingsOf(md: string): Heading[] {
  const seen = new Map<string, number>();
  return [...withoutFences(md).matchAll(/^(#{1,6}) +(.+?) *$/gm)].map((m) => {
    const base = anchorOf(m[2]!);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return { line: lineAt(md, m.index), level: m[1]!.length, title: m[2]!, anchor: n === 0 ? base : `${base}-${n}` };
  });
}

/** The relative links of a page: no URL, no code. */
export function relativeLinks(md: string): { line: number; href: string }[] {
  const text = withoutFences(md).replace(/`[^`\n]*`/g, (code) => ' '.repeat(code.length));
  return [...text.matchAll(/\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)/g)]
    .map((m) => ({ line: lineAt(text, m.index), href: m[1]! }))
    .filter(({ href }) => !/^[a-z][a-z+.-]*:/i.test(href));
}

/** What is wrong with the links of `file` (repo-relative) holding `md`: a file that is not there, or no such heading. */
export function brokenLinks(file: string, md: string, read: (f: string) => string = readRepo): string[] {
  return relativeLinks(md).flatMap(({ line, href }) => {
    const [to = '', anchor] = href.split('#');
    const target = to === '' ? file : path.normalize(path.join(path.dirname(file), decodeURI(to))).replace(/\/$/, '');
    if (to !== '' && !existsSync(path.join(REPO, target))) return [`${file}:${line} ${href}: no such file`];
    if (anchor === undefined) return [];
    const headings = headingsOf(to === '' ? md : read(target));
    return headings.some((h) => h.anchor === anchor) ? [] : [`${file}:${line} ${href}: no such heading`];
  });
}

const TOP = '(?:src|app|scripts|tests|data|docs|patches|public|\\.github)';

/**
 * Every repo path a page names, in code or in prose. `<sport>`, `*` and `{a,b}` stand for something: such a path is a
 * pattern. A path marked `(gone)` right after it is history, and left out.
 */
export function pathsNamed(md: string): { line: number; path: string }[] {
  const re = new RegExp(`(?<![\\w./@-])${TOP}/(?:<[\\w -]+>|\\{[\\w,.-]+\\}|[\\w./@*[\\]-])*(?<![.])`, 'g');
  const text = md.replace(/\]\([^)\s]*\)/g, (link) => `]${' '.repeat(link.length - 1)}`);
  return [...text.matchAll(re)]
    .filter((m) => !/^`? \(gone\)/.test(text.slice(m.index + m[0].length)))
    .map((m) => ({ line: lineAt(text, m.index), path: unbracketed(m[0]) }));
}

/** `docs/x.md]` out of a Markdown link's text: a closing bracket nothing opened is not the path's. */
const unbracketed = (p: string): string => (p.includes('[') ? p : p.replace(/\].*$/, ''));

/** Whether a path, or a pattern of one, is in the repository. */
export function pathExists(named: string): boolean {
  const alternatives = /\{([\w,.-]+)\}/.exec(named);
  if (alternatives) return alternatives[1]!.split(',').every((a) => pathExists(named.replace(alternatives[0], a)));
  if (!/[<*]/.test(named)) return existsSync(path.join(REPO, named));
  let found = [''];
  for (const part of named.split('/').filter((p) => p !== '')) {
    if (part === '**') return found.length > 0;
    const re = new RegExp(`^${part.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/<[^>]*>|\*/g, '.+')}$`);
    found = found.flatMap((d) => {
      const dir = path.join(REPO, d);
      if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
      return readdirSync(dir).filter((e) => re.test(e)).map((e) => path.join(d, e));
    });
  }
  return found.length > 0;
}

export const missingPaths = (file: string, md: string): string[] =>
  pathsNamed(md)
    .filter((p) => !pathExists(p.path))
    .map((p) => `${file}:${p.line} ${p.path}`);

/** The package.json scripts a page tells the reader to run: `pnpm x`, `pnpm -s x`, `pnpm run x`, in code only. */
export function scriptsNamed(md: string): string[] {
  const code = [...md.matchAll(/^ *```[^\n]*\n([\s\S]*?)^ *```/gm), ...withoutFences(md).matchAll(/`([^`\n]+)`/g)];
  const names = code.flatMap((m) => [...m[1]!.matchAll(/\bpnpm (?:-s )?(?:run )?([a-z][\w:-]*)/g)].map((x) => x[1]!));
  return [...new Set(names)].filter((n) => !['install', 'exec', 'add', 'dlx'].includes(n)).sort();
}

// ------------------------------------------------------------------ numbered sections

export type NumberedDoc = 'DESIGN' | 'DATA-SOURCES';

/** The text of a file as prose: comment markers and line breaks between words folded away, so a citation can wrap. */
const asProse = (text: string): string => text.replace(/\n[ \t]*(?:\*(?!\/)|\/\/|#|>)?[ \t]*/g, ' ');

/**
 * Every `DESIGN §n` and `DATA-SOURCES §n`, and the numbers that follow one ("§17.2 and §21.2"). The letter of a bold
 * paragraph, `§1.1j2` or `§1.1 (b)`, is part of the number.
 */
export function sectionCitations(text: string): { doc: NumberedDoc; section: string }[] {
  const prose = asProse(text);
  const one = String.raw`§{1,2}\s?\d+(?:\.\d+)*[a-z]?\d*(?:\s?\([a-z]\d?\))?`;
  const re = new RegExp(String.raw`\b(DESIGN|DATA-SOURCES)(?:\.md)?[,:]?\s?(${one}(?:(?:,| and|, and| to|;| \/)\s?${one})*)`, 'g');
  return [...prose.matchAll(re)].flatMap((m) =>
    [...m[2]!.matchAll(/(\d+(?:\.\d+)*[a-z]?\d*)(?:\s?\(([a-z]\d?)\))?/g)].map((s) => ({
      doc: m[1] as NumberedDoc,
      section: s[1]! + (s[2] ?? ''),
    })),
  );
}

/**
 * How many places in a numbered document carry each number. The document's index page links every file that holds a part
 * of it. A number is a heading's (`### 17.2 …`), a bold lettered paragraph's (`**(j2) …` under §1.1; a file that starts in
 * the middle of a section names it in its title, "(§1.1j-§1.1m)"), or, where no heading has it, that of an item of the
 * numbered list under a heading (`9. …` under §10), whose own `(a)` is §10.9a.
 */
export function sectionsOf(indexFile: string, read: (f: string) => string = readRepo): Map<string, number> {
  const dir = path.dirname(indexFile);
  const files = new Set(
    relativeLinks(read(indexFile))
      .map(({ href }) => href.split('#')[0]!)
      .filter((f) => f.endsWith('.md'))
      .map((f) => path.normalize(path.join(dir, f))),
  );
  const count = new Map<string, number>();
  const add = (n: string): void => void count.set(n, (count.get(n) ?? 0) + 1);
  const items = new Set<string>();
  for (const file of files) {
    let section: { n: string; level: number } | null = null;
    let item: string | null = null;
    for (const line of withoutFences(read(file)).split('\n')) {
      const heading = /^(#+) (?:(\d+(?:\.\d+)*[a-z]?)\.? )?/.exec(line);
      if (heading) {
        const level = heading[1]!.length;
        const n = heading[2] ?? /\(§(\d+(?:\.\d+)*)[a-z]/.exec(level === 1 ? line : '')?.[1];
        if (heading[2] !== undefined) add(heading[2]);
        if (n !== undefined) section = { n, level };
        else if (section !== null && level <= section.level) section = null;
        item = null;
        continue;
      }
      if (section === null) continue;
      const letter = /^(?:- )?\*\*\(([a-z]\d?)\)/.exec(line)?.[1];
      if (letter !== undefined) add(section.n + letter);
      const number = /^(\d+)\. /.exec(line)?.[1];
      if (number !== undefined) items.add((item = `${section.n}.${number}`));
      if (item !== null) for (const m of line.matchAll(/(?:^|\s)\(([a-z])\)\s/g)) items.add(item + m[1]!);
    }
  }
  for (const n of items) if (!count.has(n)) add(n);
  return count;
}

// ------------------------------------------------------------------ old citations

/** Straight quotes, single spaces, no closing stop. */
export const plainTitle = (s: string): string =>
  s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').replace(/[.,:]$/, '').trim();

/**
 * The headings a data file cites from the README and MULTI-SPORT.md as they were before they were split, quoted
 * (`docs/people/clubs.md`, a second title after it) or by date (`README, the 2026-12-18 entry`).
 */
export function oldCitations(json: string): string[] {
  const out: string[] = [];
  for (const at of json.matchAll(/README|MULTI-SPORT/g)) {
    const after = plainTitle(json.slice(at.index, at.index + 260).replace(/\\"/g, '"').replace(/\\n/g, ' '));
    const lead = /^(?:README|MULTI-SPORT)(?:\.md)?,? ?\(?/.exec(after)![0].length;
    const rest = after.slice(lead);
    const quoted = /^"([^"]{3,120})"(?:,? (?:and )?"([^"]{3,120})")?/.exec(rest) ?? /^'(.{3,120}?)'(?=[ ,.;:)\]]|$)/.exec(rest);
    if (quoted) out.push(plainTitle(quoted[1]!), ...(quoted[2] === undefined ? [] : [plainTitle(quoted[2])]));
    else {
      const dated = /^the (\d{4}-\d\d-\d\d (?:club )?(?:entry|round))/.exec(rest);
      if (dated) out.push(`the ${dated[1]!}`);
    }
  }
  return out;
}

/** The first cells of the tables under "Where an old citation points" in docs/README.md: each quoted title in them. */
export function aliasTitles(readme: string): Set<string> {
  const from = readme.indexOf('## Where an old citation points');
  if (from === -1) throw new Error('docs/README.md has no "Where an old citation points"');
  const cells = [...readme.slice(from).matchAll(/^\| ("[^|]*?) \|/gm)].map((m) => m[1]!);
  return new Set(cells.flatMap((c) => [...c.matchAll(/"([^"]+)"/g)].map((m) => plainTitle(m[1]!))));
}
