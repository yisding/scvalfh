/**
 * Each sport's build to its own sport's code (vite.config.ts; docs/deployment.md, "Cloudflare Workers", "What the
 * Worker ships").
 *
 * A choice among sports is `bySport({ 'field-hockey': …, soccer: …, … })` (src/catalog/sports/current.ts): it returns
 * the build's own value at run time, so every other sport's value was still evaluated and bundled.
 * src/catalog/teams/table.ts and src/catalog/leagues/table.ts choose every sport's registry and league configs that
 * way, so every sport's Worker carried all five sports' teams and leagues. The data files were already limited to their
 * sport by the folded `process.env.SCVAL_SPORT === …` chains (tests/operations/build-watch-paths.test.ts).
 *
 * `foldBySportPlugin(sport)` does the same for `bySport`: a call whose one argument is an object literal naming each
 * sport once, by a plain key, becomes the build's own value, which is what the call returns. The other values are
 * never evaluated, and the modules only they import are dropped from the bundle. Any other call (a variable argument,
 * a spread, a computed key, a sport missing or named twice) is left as it is and still works. Only the choice of
 * value moves to build time. Registry and league-config modules are declared free of side effects, so a sport's file
 * that nothing uses is left out even though its module calls `teamSeeds()` at the top level.
 * tests/architecture/fold-by-sport.test.ts holds the rewrite.
 */

import path from 'node:path';

import { parseAst, type Plugin } from 'vite';

import { SPORT_IDS, type SportId } from '../../src/catalog/sports/current';

/**
 * Modules that only declare data (seeds, league configs, and the hand-kept tables a sport has to itself), under the repo
 * root, each a folder or one module: nothing in them needs to run unless something uses it.
 * tests/architecture/fold-by-sport.test.ts holds them to that (no top-level statement but declarations, no import for
 * its side effects).
 */
export const DECLARATION_ONLY = [
  'src/catalog/teams/registry/',
  'src/catalog/leagues/config/',
  'src/domain/off-campus/',
  'src/domain/corrections/basketball.ts',
  'src/domain/corrections/field-hockey.ts',
  'src/domain/corrections/soccer.ts',
  'src/domain/corrections/volleyball.ts',
  'src/domain/levels/school-sites/',
];
/**
 * Where `bySport` is defined, relative to the repo root; a module elsewhere folds only the `bySport` it imports from
 * it.
 */
const DEFINING_MODULE = 'src/catalog/sports/current.ts';
/** An import source naming src/catalog/sports/current (relative, or through an alias). */
const CURRENT_SOURCE = /(^|\/)sports\/current(\.[cm]?[jt]sx?)?$/;
/** How a module beside it, in src/catalog/sports/, names it. */
const CURRENT_BESIDE = /^\.\/current(\.[cm]?[jt]sx?)?$/;

interface Node {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

/** Where a module stands to the one that defines `bySport`: it is that module, or beside it. */
interface Whereabouts {
  /** True for src/catalog/sports/current.ts, whose own calls name the function it declares. */
  definesBySport?: boolean;
  /** True for the other modules of its folder, which import it as './current'. */
  besideBySport?: boolean;
}

/** Whereabouts of the module at `rel`, a path under the repo root. */
export function whereabouts(rel: string): Required<Whereabouts> {
  const definesBySport = rel === DEFINING_MODULE;
  return { definesBySport, besideBySport: !definesBySport && path.posix.dirname(rel) === path.posix.dirname(DEFINING_MODULE) };
}

/** The sport a property's key names, or null for a key this fold does not read. */
function sportKey(prop: Node): string | null {
  if (prop.type !== 'Property' || prop.computed || prop.kind !== 'init' || prop.method) return null;
  const key = prop.key as Node;
  if (key.type === 'Identifier') return key.name as string;
  if (key.type === 'Literal' && typeof key.value === 'string') return key.value;
  return null;
}

/** The source of the value `bySport(arg)` returns for `sport`, or null when the call is not one this fold rewrites. */
function chosenValue(code: string, arg: Node, sport: SportId): string | null {
  if (arg.type !== 'ObjectExpression') return null;
  const props = arg.properties as Node[];
  const keys = props.map(sportKey);
  if (keys.some((k) => k === null)) return null;
  if (keys.length !== SPORT_IDS.length || new Set(keys).size !== keys.length) return null;
  if (!SPORT_IDS.every((id) => keys.includes(id))) return null;
  const chosen = props[keys.indexOf(sport)];
  const value = chosen.value as Node;
  return code.slice(value.start, value.end);
}

/** Every node of the tree, depth first. */
function* walk(node: unknown): Generator<Node> {
  if (Array.isArray(node)) {
    for (const child of node) yield* walk(child);
    return;
  }
  if (!node || typeof node !== 'object' || typeof (node as Node).type !== 'string') return;
  yield node as Node;
  for (const [key, value] of Object.entries(node)) {
    if (key === 'type' || key === 'start' || key === 'end' || key === 'loc' || key === 'range') continue;
    if (value && typeof value === 'object') yield* walk(value);
  }
}

/**
 * The names `bySport` goes by in a module: what it imports `bySport` from src/catalog/sports/current as
 * (`import { bySport }`, `import { bySport as pick }`), and `bySport` itself in src/catalog/sports/current.ts, which
 * defines it. A `bySport` from anywhere else is some other function and is not folded, a `./current` outside
 * src/catalog/sports/ among them.
 */
function bySportNames(program: Node, { definesBySport, besideBySport }: Required<Whereabouts>): Set<string> {
  const names = new Set<string>(definesBySport ? ['bySport'] : []);
  for (const stmt of program.body as Node[]) {
    if (stmt.type !== 'ImportDeclaration' || stmt.importKind === 'type') continue;
    const source = String((stmt.source as Node).value);
    if (!CURRENT_SOURCE.test(source) && !(besideBySport && CURRENT_BESIDE.test(source))) continue;
    for (const spec of stmt.specifiers as Node[]) {
      const imported = spec.imported as Node | undefined;
      if (spec.type === 'ImportSpecifier' && spec.importKind !== 'type' && (imported?.name ?? imported?.value) === 'bySport') {
        names.add((spec.local as Node).name as string);
      }
    }
  }
  return names;
}

/**
 * `code` with every foldable `bySport({…})` call replaced by `(<the sport's value>)`, or null when there is none.
 * `code` is JavaScript (the plugin runs after Vite has stripped the types).
 */
export function foldBySport(code: string, sport: SportId, { definesBySport = false, besideBySport = false }: Whereabouts = {}): string | null {
  if (!code.includes('bySport')) return null;
  const program = parseAst(code) as unknown as Node;
  const names = bySportNames(program, { definesBySport, besideBySport });
  if (names.size === 0) return null;
  const edits: { start: number; end: number; text: string }[] = [];
  for (const node of walk(program)) {
    // `bySport<T>({…})` left in TypeScript parses as the comparisons `(bySport < T) > ({…})`, which this fold would
    // not see as a call.
    if (node.type === 'BinaryExpression' && node.operator === '>') {
      const left = node.left as Node;
      const callee = left.type === 'BinaryExpression' && left.operator === '<' ? (left.left as Node) : null;
      if (callee?.type === 'Identifier' && names.has(callee.name as string)) {
        throw new Error('fold-by-sport: the code still has TypeScript type arguments; run the fold after the types are stripped');
      }
    }
    if (node.type !== 'CallExpression') continue;
    const callee = node.callee as Node;
    const args = node.arguments as Node[];
    if (callee.type !== 'Identifier' || !names.has(callee.name as string) || args.length !== 1) continue;
    const value = chosenValue(code, args[0], sport);
    if (value !== null) edits.push({ start: node.start, end: node.end, text: `(${value})` });
  }
  if (edits.length === 0) return null;
  // Outermost calls only: a call nested in another call's value is inside the text that replaces the outer one.
  const outer = edits.filter((e) => !edits.some((o) => o !== e && o.start <= e.start && e.end <= o.end));
  let out = code;
  for (const e of outer.sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  // A nested call is folded on the next pass, now that it stands in the outer one's place.
  return foldBySport(out, sport, { definesBySport, besideBySport }) ?? out;
}

/** The Vite plugin (vite.config.ts): folds `bySport` for the build's sport in every environment. */
export function foldBySportPlugin(sport: SportId): Plugin {
  if (!SPORT_IDS.includes(sport)) throw new Error(`fold-by-sport: unknown sport '${sport}' (SCVAL_SPORT); expected one of ${SPORT_IDS.join(', ')}`);
  let root = process.cwd();
  return {
    name: 'scvalfh:fold-by-sport',
    apply: 'build',
    configResolved(config) {
      root = config.root;
    },
    transform: {
      filter: { id: /\.tsx?(\?.*)?$/ },
      handler(code, id) {
        const file = id.split('?')[0];
        const rel = path.relative(root, file).split(path.sep).join('/');
        if (rel.startsWith('../') || path.isAbsolute(rel) || rel.split('/').includes('node_modules')) return null;
        const folded = foldBySport(code, sport, whereabouts(rel));
        const declarationOnly = DECLARATION_ONLY.some((where) => rel.startsWith(where));
        if (folded === null && !declarationOnly) return null;
        return { code: folded ?? code, map: null, ...(declarationOnly ? { moduleSideEffects: false } : {}) };
      },
    },
  };
}

/**
 * The other sports' registry teams a Worker bundle's text names, one line per team: what the fold keeps out
 * (scripts/checks/assert-vinext-prerender.ts --cloudflare). A team is found by its si.com team slug
 * (`364703-homestead-mustangs`), which is one sport's team, written whole as a string literal; the data files name it
 * only inside longer strings (a URL), so it marks the registry itself. A slug the build's own sport also has is the
 * build's own, and one two other sports share is reported once. Only teams with a slug of their own can be found: every
 * field hockey and basketball team, most of soccer's, none of volleyball's or the VAL's (`markedTeams` counts them).
 */
export function otherSportsTeamsIn(
  text: string,
  sport: SportId,
  seedsBySport: Readonly<Record<SportId, ReadonlyArray<{ id: string; sbliveSlug?: string }>>>,
): string[] {
  const literals = new Set([...text.matchAll(/["'`]([0-9]+-[a-z0-9-]+)["'`]/g)].map((m) => m[1]));
  const found = new Map<string, string>();
  for (const [slug, line] of markedTeams(sport, seedsBySport)) if (literals.has(slug)) found.set(slug, line);
  return [...found.values()];
}

/** The other sports' teams `otherSportsTeamsIn` can find in `sport`'s Worker, by si.com slug, each with its line. */
export function markedTeams(
  sport: SportId,
  seedsBySport: Readonly<Record<SportId, ReadonlyArray<{ id: string; sbliveSlug?: string }>>>,
): Map<string, string> {
  const own = new Set(seedsBySport[sport].map((s) => s.sbliveSlug));
  const marked = new Map<string, string>();
  for (const id of SPORT_IDS.filter((other) => other !== sport)) {
    for (const s of seedsBySport[id]) {
      if (s.sbliveSlug && !own.has(s.sbliveSlug) && !marked.has(s.sbliveSlug)) marked.set(s.sbliveSlug, `${id} ${s.id} (${s.sbliveSlug})`);
    }
  }
  return marked;
}
