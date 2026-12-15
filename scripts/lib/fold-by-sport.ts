/**
 * Each sport's build to its own sport's code (vite.config.ts; README "Cloudflare Workers", "What the Worker ships").
 *
 * A choice among sports is `bySport({ 'field-hockey': …, soccer: …, … })` (lib/sports/current.ts): it returns the
 * build's own value at run time, so every other sport's value was still evaluated and bundled. lib/teams.ts and
 * lib/leagues.ts choose every sport's registry and league configs that way, so every sport's Worker carried all five
 * sports' teams and leagues. The data files were already limited to their sport by the folded
 * `process.env.SCVAL_SPORT === …` chains (tests/build-watch-paths.test.ts).
 *
 * `foldBySportPlugin(sport)` does the same for `bySport`: a call whose one argument is an object literal naming each
 * sport once, by a plain key, becomes the build's own value, which is what the call returns. The other values are
 * never evaluated, and the modules only they import are dropped from the bundle. Any other call (a variable argument,
 * a spread, a computed key, a sport missing or named twice) is left as it is and still works. Only the choice of
 * value moves to build time. Registry and league-config modules are declared free of side effects, so a sport's file
 * that nothing uses is left out even though its module calls `teamSeeds()` at the top level.
 * tests/fold-by-sport.test.ts holds the rewrite.
 */

import { parseAst, type Plugin } from 'vite';

import { SPORT_IDS, type SportId } from '../../lib/sports/current';

/** Modules that only declare data (seeds, league configs): nothing in them needs to run unless something uses it. */
const DECLARATION_ONLY = /\/lib\/(registry|league-config)\//;

interface Node {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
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
 * `code` with every foldable `bySport({…})` call replaced by `(<the sport's value>)`, or null when there is none.
 * `code` is JavaScript (the plugin runs after Vite has stripped the types).
 */
export function foldBySport(code: string, sport: SportId): string | null {
  if (!code.includes('bySport')) return null;
  const edits: { start: number; end: number; text: string }[] = [];
  for (const node of walk(parseAst(code))) {
    if (node.type !== 'CallExpression') continue;
    const callee = node.callee as Node;
    const args = node.arguments as Node[];
    if (callee.type !== 'Identifier' || callee.name !== 'bySport' || args.length !== 1) continue;
    const value = chosenValue(code, args[0], sport);
    if (value !== null) edits.push({ start: node.start, end: node.end, text: `(${value})` });
  }
  if (edits.length === 0) return null;
  // Outermost calls only: a call nested in another call's value is inside the text that replaces the outer one.
  const outer = edits.filter((e) => !edits.some((o) => o !== e && o.start <= e.start && e.end <= o.end));
  let out = code;
  for (const e of outer.sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  // A nested call is folded on the next pass, now that it stands in the outer one's place.
  return foldBySport(out, sport) ?? out;
}

/** The Vite plugin (vite.config.ts): folds `bySport` for the build's sport in every environment. */
export function foldBySportPlugin(sport: SportId): Plugin {
  return {
    name: 'scvalfh:fold-by-sport',
    apply: 'build',
    transform: {
      filter: { id: /\.(ts|tsx|js|mjs)$/ },
      handler(code, id) {
        if (id.includes('/node_modules/')) return null;
        const folded = foldBySport(code, sport);
        const declarationOnly = DECLARATION_ONLY.test(id.split('?')[0]);
        if (folded === null && !declarationOnly) return null;
        return { code: folded ?? code, map: null, ...(declarationOnly ? { moduleSideEffects: false } : {}) };
      },
    },
  };
}
