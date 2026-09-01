import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const staticDir = path.join(rootDir, "static");

const args = new Set(process.argv.slice(2));
const shouldClean = args.has("--clean");
const isDev = args.has("--dev");
const shouldWatch = args.has("--watch");

await rm(distDir, { recursive: true, force: true });

if (shouldClean) {
  process.exit(0);
}

await mkdir(distDir, { recursive: true });

const buildOptions = {
  entryPoints: {
    background: path.join(rootDir, "src/background.ts"),
    popup: path.join(rootDir, "src/popup/index.tsx"),
    "job-content": path.join(rootDir, "src/content/job-content.ts"),
    "message-content": path.join(rootDir, "src/content/message-content.ts"),
    "network-content": path.join(rootDir, "src/content/network-content.ts")
  },
  outdir: distDir,
  bundle: true,
  format: "iife",
  target: "chrome120",
  sourcemap: isDev ? "inline" : false,
  minify: !isDev,
  legalComments: "none",
  // Without this React ships its development build, which is ~1.2 MB and warns
  // on every render.
  define: {
    "process.env.NODE_ENV": JSON.stringify(isDev ? "development" : "production")
  },
  loader: {
    ".ts": "ts",
    ".tsx": "tsx",
    ".css": "css"
  }
};

/** The manifest version is derived from package.json so the two never drift. */
async function copyStaticAssets() {
  const packageJson = JSON.parse(await readFile(path.join(rootDir, "package.json"), "utf8"));
  const manifest = JSON.parse(await readFile(path.join(staticDir, "manifest.json"), "utf8"));

  manifest.version = packageJson.version;

  await writeFile(
    path.join(distDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8"
  );

  await cp(path.join(staticDir, "popup.html"), path.join(distDir, "popup.html"));
  await cp(path.join(staticDir, "icons"), path.join(distDir, "icons"), { recursive: true });
}

if (shouldWatch) {
  const context = await esbuild.context(buildOptions);
  await context.watch();
  await copyStaticAssets();
  console.log("watching for changes… (static assets are copied once, re-run to refresh them)");
} else {
  await esbuild.build(buildOptions);
  await copyStaticAssets();
  console.log(`built ${isDev ? "development" : "production"} bundle into dist/`);
}
