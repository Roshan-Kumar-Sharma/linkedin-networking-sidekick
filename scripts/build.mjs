import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const staticDir = path.join(rootDir, "static");

const shouldClean = process.argv.includes("--clean");

await rm(distDir, { recursive: true, force: true });

if (shouldClean) {
  process.exit(0);
}

await mkdir(distDir, { recursive: true });

await esbuild.build({
  entryPoints: {
    background: path.join(rootDir, "src/background.ts"),
    popup: path.join(rootDir, "src/popup/index.tsx"),
    "job-content": path.join(rootDir, "src/content/job-content.ts"),
    "message-content": path.join(rootDir, "src/content/message-content.ts")
  },
  outdir: distDir,
  bundle: true,
  format: "iife",
  target: "chrome120",
  sourcemap: false,
  minify: false,
  loader: {
    ".ts": "ts",
    ".tsx": "tsx",
    ".css": "css"
  }
});

const staticFiles = ["manifest.json", "popup.html"];

for (const fileName of staticFiles) {
  const source = path.join(staticDir, fileName);
  const target = path.join(distDir, fileName);
  const content = await readFile(source, "utf8");
  await writeFile(target, content, "utf8");
}
