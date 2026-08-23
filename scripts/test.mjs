/**
 * Bundles each tests/*.test.ts through esbuild before handing it to the Node
 * test runner. Bundling (rather than Node's type stripping) is what lets the
 * source keep extensionless imports.
 */
import { execFileSync } from "node:child_process";
import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const testsDir = path.join(rootDir, "tests");
// Kept out of node_modules: the Node test runner refuses to discover files there.
const outDir = path.join(rootDir, ".cache", "tests");

const entryPoints = (await readdir(testsDir))
  .filter((file) => file.endsWith(".test.ts"))
  .map((file) => path.join(testsDir, file));

if (!entryPoints.length) {
  console.log("no tests found");
  process.exit(0);
}

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

await esbuild.build({
  entryPoints,
  outdir: outDir,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  sourcemap: "inline"
});

const compiled = entryPoints.map((entry) =>
  path.join(outDir, `${path.basename(entry, ".ts")}.js`)
);

execFileSync("node", ["--test", ...compiled], { stdio: "inherit", cwd: rootDir });
