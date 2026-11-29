import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module from "node:module";
import ts from "typescript";

const cache = new Map();
const router = { push() {}, replace() {}, back() {} };

// Load the real page and its source dependencies; only the Next router needs
// a host outside Next.js. React itself stays real to catch invalid hook calls.
export function loadSource(filename) {
  const candidates = [
    filename,
    `${filename}.ts`,
    `${filename}.tsx`,
    `${filename}.json`,
    path.join(filename, "index.ts"),
    path.join(filename, "index.tsx"),
  ];
  filename = candidates.find(
    (candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile(),
  );
  assert.ok(filename, "Source dependency must exist");
  if (filename.endsWith(".json"))
    return JSON.parse(fs.readFileSync(filename, "utf8"));
  if (cache.has(filename)) return cache.get(filename).exports;

  const sourceModule = new Module(filename);
  sourceModule.filename = filename;
  sourceModule.paths = Module._nodeModulePaths(path.dirname(filename));
  cache.set(filename, sourceModule);
  const requireDependency = sourceModule.require.bind(sourceModule);
  sourceModule.require = (specifier) => {
    if (specifier === "next/navigation") return { useRouter: () => router };
    if (specifier.startsWith("@/"))
      return loadSource(path.resolve("src", specifier.slice(2)));
    if (specifier.startsWith("."))
      return loadSource(path.resolve(path.dirname(filename), specifier));
    return requireDependency(specifier);
  };
  sourceModule._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );
  return sourceModule.exports;
}
