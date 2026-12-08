#!/usr/bin/env node
// QA-006: dependency check, run inside the Docker image build (after `npm ci --omit=dev` and `COPY . .`)
// and runnable locally: `node scripts/check-deps.js`.
//
// Starting from the entry points (default: server.js), it follows every require()/import of a local
// file and collects the packages the running server can load. The build fails (exit 1) when:
//   - a reached local file is missing, or its name differs in letter case (works on Windows,
//     crashes on Linux / Cloud Run);
//   - a package is used but not listed in package.json "dependencies" (devDependencies are not
//     installed in the image);
//   - a listed package is not installed or throws when loaded (e.g. a native module without a binary).
// Files the server never loads (one-off scripts, tests) are not checked.
//
// Usage: node scripts/check-deps.js [entry or folder ...]   (a folder adds every .js file in it)
"use strict";
const fs = require("fs");
const path = require("path");
const { builtinModules } = require("module");

const appDir = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const entries = (args.length ? args : ["server.js"]).flatMap((a) => {
  const p = path.resolve(appDir, a);
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
    return fs.readdirSync(p).filter((f) => f.endsWith(".js")).sort().map((f) => path.join(p, f));
  }
  return [p];
});

const pkg = JSON.parse(fs.readFileSync(path.join(appDir, "package.json"), "utf8"));
const deps = new Set(Object.keys(pkg.dependencies || {}));
const devDeps = new Set(Object.keys(pkg.devDependencies || {}));
const builtins = new Set(builtinModules);

const problems = [];
const used = new Map(); // package -> first file that loads it
const seen = new Set();

const rel = (p) => path.relative(appDir, p).replace(/\\/g, "/");

// True when every part of the path exists with exactly this letter case.
function exactCase(p) {
  const parts = path.relative(appDir, p).split(path.sep);
  let dir = appDir;
  for (const part of parts) {
    if (!fs.readdirSync(dir).includes(part)) return false;
    dir = path.join(dir, part);
  }
  return true;
}

function resolveLocal(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  const tries = [base, base + ".js", base + ".json", base + ".cjs", path.join(base, "index.js")];
  for (const t of tries) {
    if (fs.existsSync(t) && fs.statSync(t).isFile()) return t;
  }
  return null;
}

function packageName(spec) {
  const parts = spec.split("/");
  return spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
}

const SPEC_PATTERNS = [
  /\brequire\(\s*(['"])([^'"]+)\1\s*\)/g,
  /\bimport\s+(?:[\w*{}\s,]+\s+from\s+)?(['"])([^'"]+)\1/g,
  /\bexport\s+[\w*{}\s,]+\s+from\s+(['"])([^'"]+)\1/g,
  /\bimport\(\s*(['"])([^'"]+)\1\s*\)/g,
];

function visit(file, from) {
  if (seen.has(file)) return;
  seen.add(file);
  if (!fs.existsSync(file)) {
    problems.push(`missing file ${rel(file)}${from ? ` (loaded by ${rel(from)})` : ""}`);
    return;
  }
  if (!exactCase(file)) {
    problems.push(`letter case of ${rel(file)} does not match the file on disk${from ? ` (loaded by ${rel(from)})` : ""}`);
  }
  if (!/\.(c?js|mjs)$/.test(file)) return; // .json etc.
  const src = stripComments(fs.readFileSync(file, "utf8"));
  for (const re of SPEC_PATTERNS) {
    for (const m of src.matchAll(re)) {
      const spec = m[2];
      if (spec.startsWith(".") || spec.startsWith("/")) {
        const target = resolveLocal(file, spec);
        if (!target) problems.push(`missing file '${spec}' (loaded by ${rel(file)})`);
        else visit(target, file);
        continue;
      }
      if (spec.startsWith("node:")) continue;
      const name = packageName(spec);
      if (builtins.has(name) || builtins.has(spec)) continue;
      if (!used.has(name)) used.set(name, rel(file));
    }
  }
}

for (const e of entries) visit(e, null);

for (const [name, file] of [...used].sort()) {
  if (!deps.has(name)) {
    problems.push(
      `package '${name}' is used by ${file} but not listed in "dependencies"` +
        (devDeps.has(name) ? " (it is only a devDependency, which the image does not install)" : "")
    );
    continue;
  }
  try {
    require(require.resolve(name, { paths: [appDir] }));
  } catch (err) {
    problems.push(`package '${name}' (used by ${file}) cannot be loaded: ${String(err.message).split("\n")[0]}`);
  }
}

if (problems.length) {
  console.error(`check-deps: FAILED (${problems.length} problem${problems.length > 1 ? "s" : ""})`);
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}
console.log(`check-deps: OK - ${seen.size} files, ${used.size} packages, all listed and loadable`);
