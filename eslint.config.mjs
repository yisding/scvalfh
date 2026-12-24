import path from "node:path";

import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

import { importProblem } from "./architecture.config.mjs";

const ROOT = import.meta.dirname;

/**
 * The layers of architecture.config.mjs, reported where the import is written. It judges the file a relative path
 * names, not the spelling of the path, so no way of writing an import gets around it. The `@/` alias of tsconfig.json
 * is for tools; code imports by relative path, so an import reads the same way in every bundler and script.
 */
const importLayers = {
  meta: { type: "problem", schema: [], messages: { layer: "{{why}} (architecture.config.mjs)", alias: "import by relative path, not through @/" } },
  create(context) {
    const from = path.relative(ROOT, context.filename).split(path.sep).join("/");
    const check = (source) => {
      const spec = source?.type === "TSLiteralType" ? source.literal.value : source?.value;
      if (typeof spec !== "string") return;
      if (spec.startsWith("@/")) return context.report({ node: source, messageId: "alias" });
      if (!spec.startsWith(".")) return;
      const why = importProblem(from, path.posix.join(path.posix.dirname(from), spec));
      if (why) context.report({ node: source, messageId: "layer", data: { why } });
    };
    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) => check(node.source ?? node.argument),
    };
  },
};

/* A formatter or a collator holds memory the garbage collector does not count: 200 MB a process, one made per call. */
const ONE_COLLATOR = {
  files: ["app/**", "src/**"],
  ignores: ["src/ingest/**"], // the refresh scripts' alone, never in a build
  rules: {
    "no-restricted-syntax": [
      "error",
      {
        selector: "CallExpression[callee.property.name='localeCompare'][arguments.length>2]",
        message: "Options make localeCompare build a collator per call: share one Intl.Collator (src/core/name-order.ts).",
      },
      {
        selector: ":function NewExpression[callee.object.name='Intl']:not(AssignmentExpression > NewExpression)",
        message: "Make an Intl object once, for the module or at the first call, never per call (src/core/dates.ts).",
      },
    ],
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ONE_COLLATOR,
  {
    files: ["**/*.{ts,tsx,mts,mjs}"],
    plugins: { architecture: { rules: { layers: importLayers } } },
    rules: { "architecture/layers": "error" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // vinext build output (`pnpm build:vinext`) and its dev/build cache.
    "dist/**",
    ".vinext/**",
    // The Cloudflare Workers build (`pnpm build:cloudflare`): built JS and generated workerd types.
    ".cloudflare/**",
    // Claude Code keeps agent worktrees (each with its own .next output) under .claude/.
    ".claude/**",
  ]),
]);

export default eslintConfig;
