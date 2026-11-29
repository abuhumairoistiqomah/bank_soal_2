/**
 * NEO ILMA V3.7.2i — genuine Node ESM smoke test for Vercel's isolated TS transpilation.
 * `npm run dev`/Vite resolve extensionless imports for us; Node ESM does not.
 *
 * This test compiles every module reachable from api/worksheets.ts and api/index.ts
 * separately (NO bundling), then imports and calls the emitted API in Node.
 * It uses mocked GAS JSON/HTML responses — no network or real credentials.
 */
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const require = createRequire(import.meta.url);
function loadTypeScript() {
  try { return require("typescript"); }
  catch {
    // Developer-machine fallback only; CI/Vercel uses project's devDependency.
    const tscBin = realpathSync(execFileSync("which", ["tsc"], { encoding: "utf8" }).trim());
    return require(path.join(path.dirname(tscBin), "..", "lib", "typescript.js"));
  }
}
const ts = loadTypeScript();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const temp = mkdtempSync(path.join(tmpdir(), "neo-ilma-vercel-esm-"));
const seen = new Set();
let assertions = 0;
function check(condition, description) {
  assert.ok(condition, description);
  console.log(`PASS ${description}`);
  assertions += 1;
}

function isRelative(spec) { return spec.startsWith("./") || spec.startsWith("../"); }
function resolveSource(source, spec) {
  if (!spec.endsWith(".js")) {
    throw new Error(`${path.relative(root, source)} imports '${spec}' without .js; Node ESM will fail.`);
  }
  const candidate = path.resolve(path.dirname(source), spec.slice(0, -3) + ".ts");
  if (!candidate.startsWith(root + path.sep) || !existsSync(candidate)) {
    throw new Error(`Broken Node ESM import: ${path.relative(root, source)} → ${spec}`);
  }
  return candidate;
}
function stageModule(source) {
  if (seen.has(source)) return;
  seen.add(source);
  const code = readFileSync(source, "utf8");
  const ast = ts.createSourceFile(source, code, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  if (ast.parseDiagnostics.length) {
    throw new Error(`TypeScript syntax error in ${source}: ${ast.parseDiagnostics[0].messageText}`);
  }
  const children = [];
  for (const statement of ast.statements) {
    if (ts.isImportDeclaration(statement)) {
      if (statement.importClause?.isTypeOnly) continue;
      const spec = statement.moduleSpecifier?.text;
      if (spec && isRelative(spec)) children.push(resolveSource(source, spec));
    } else if (ts.isExportDeclaration(statement) && !statement.isTypeOnly) {
      const spec = statement.moduleSpecifier?.text;
      if (spec && isRelative(spec)) children.push(resolveSource(source, spec));
    }
  }
  const relative = path.relative(root, source);
  const out = path.join(temp, relative.replace(/\.ts$/, ".js"));
  mkdirSync(path.dirname(out), { recursive: true });
  const built = ts.transpileModule(code, {
    fileName: source,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      verbatimModuleSyntax: true,
      isolatedModules: true,
    },
  });
  const errors = (built.diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error);
  if (errors.length) throw new Error(`Transpile error in ${relative}: ${errors[0].messageText}`);
  writeFileSync(out, built.outputText);
  children.forEach(stageModule);
}

try {
  writeFileSync(path.join(temp, "package.json"), JSON.stringify({ type: "module" }));
  // Index brings in server.ts, allowing this static import check to catch future regressions.
  stageModule(path.join(root, "api", "index.ts"));
  stageModule(path.join(root, "api", "worksheets.ts"));
  check(seen.size >= 8, `transitive Vercel API graph validates ${seen.size} TS modules`);
  check(!seen.has(path.join(root, "src", "types.ts")), "type-only Worksheet imports do not become runtime imports");

  // Test the secondary Vercel entrypoint as well, with minimal external stubs.
  // Only framework loading is stubbed; every NEO ILMA relative module is genuine.
  for (const dependency of ["express", "dotenv"]) {
    const folder = path.join(temp, "node_modules", dependency);
    mkdirSync(folder, { recursive: true });
    writeFileSync(path.join(folder, "package.json"), JSON.stringify({ name: dependency, version: "0.0.0-test", type: "module", main: "index.js" }));
  }
  writeFileSync(path.join(temp, "node_modules", "express", "index.js"), `
    const appFactory = () => ({ use() {}, get() {}, listen() {} });
    appFactory.json = () => () => {};
    appFactory.static = () => () => {};
    export default appFactory;
  `);
  writeFileSync(path.join(temp, "node_modules", "dotenv", "index.js"), "export default { config() {} };\n");
  const previousVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    const { default: app } = await import(pathToFileURL(path.join(temp, "api", "index.js")).href);
    check(typeof app?.get === "function", "secondary Vercel /api entrypoint loads server.ts as Node ESM");
  } finally {
    if (previousVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previousVercel;
  }

  // Node itself loads emitted .js files. This is the step that formerly failed in Vercel.
  const { default: handler } = await import(pathToFileURL(path.join(temp, "api", "worksheets.js")).href);
  check(typeof handler === "function", "Node ESM loads Vercel handler without ERR_MODULE_NOT_FOUND");

  const sample = [
    { id: "Q-0001", grade: "5 Inter - 5 MQ", subject: "Math", chapter: "Numbers", topic: "Multiplication", academicYear: "2026-2027", semester: "1", link: "https://example.org/1" },
    { id: "Q-0002", grade: "5 Inter", subject: "Math", chapter: "Numbers", topic: "Division", academicYear: "2026-2027", semester: "", link: "https://example.org/2" },
    { id: "Q-0003", grade: "5 Inter", subject: "Math", chapter: "Numbers", topic: "Fractions", academicYear: "2026-2027", semester: "2", link: "https://example.org/3" },
    { id: "Q-0004", grade: "5 Inter", subject: "Math", chapter: "Numbers", topic: "Review", academicYear: "2025-2026", semester: "1", link: "https://example.org/4" },
    { id: "Q-0005", grade: "5 Inter", subject: "Math", chapter: "Numbers", topic: "Bad Semester", academicYear: "2026-2027", semester: "3", link: "https://example.org/5" },
  ];
  const originalFetch = globalThis.fetch;
  let upstreamMode = "json";
  globalThis.fetch = async () => {
    if (upstreamMode === "html") return new Response("<!DOCTYPE html><html><body>Sign in</body></html>", { status: 200 });
    return new Response(JSON.stringify(sample), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  async function call(url, method = "GET") {
    const headers = {};
    let body;
    const response = {
      statusCode: 200,
      setHeader(key, value) { headers[key.toLowerCase()] = value; },
      end(text) { body = JSON.parse(text); },
    };
    await handler({ url, method }, response);
    return { status: response.statusCode, body, headers };
  }
  try {
    const legacy = await call("/api/worksheets");
    check(legacy.status === 200 && legacy.body.success === true && legacy.body.data.length === 5,
      "legacy API loads full resource set");

    const metadata = await call("/api/worksheets?view=metadata");
    check(metadata.status === 200 && metadata.body.success === true && metadata.body.metadata.totalResources === 5,
      "metadata endpoint works in compiled Node ESM");
    check(metadata.body.metadata.classCounts["5 MQ"] === 1,
      "metadata preserves shared-grade membership");

    const shared = await call("/api/worksheets?class=5%20MQ&year=2026-2027&semester=1");
    check(shared.body.data.map(x => x.id).join() === "Q-0001", "contextual shared-class filter works");

    const sem = await call("/api/worksheets?class=5%20Inter&year=2026-2027&semester=1");
    check(sem.body.data.map(x => x.id).join() === "Q-0001,Q-0002",
      "blank semester is universal; invalid semester excluded");

    const invalid = await call("/api/worksheets?semester=3");
    check(invalid.status === 400 && invalid.body.success === false, "invalid semester yields 400");
    const wrongMethod = await call("/api/worksheets", "POST");
    check(wrongMethod.status === 405, "POST is rejected with 405");

    const revision = await call("/api/worksheets?view=revision");
    check(revision.body.revision.ready === false, "revision remains unavailable with legacy GAS array");

    upstreamMode = "html";
    const html = await call("/api/worksheets?view=metadata");
    check(html.body.success === false && /html instead of json/i.test(html.body.error),
      "GAS HTML response is diagnosed separately from Node ESM import issues");
    check(html.status === 200 && html.body.source === "upstream-error",
      "GAS upstream failure keeps baseline response contract");
  } finally {
    globalThis.fetch = originalFetch;
  }
  console.log(`Vercel Node ESM smoke test: ${assertions}/${assertions} PASS`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
