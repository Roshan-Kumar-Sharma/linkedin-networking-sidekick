/**
 * Produces the upload ZIP for the Chrome Web Store. Runs a clean production
 * build first so the archive can never contain a stale or dev bundle.
 */
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const releaseDir = path.join(rootDir, "release");

const packageJson = JSON.parse(await readFile(path.join(rootDir, "package.json"), "utf8"));
const archiveName = `${packageJson.name}-${packageJson.version}.zip`;
const archivePath = path.join(releaseDir, archiveName);

execFileSync("node", [path.join(__dirname, "build.mjs")], { stdio: "inherit" });

await mkdir(releaseDir, { recursive: true });
await rm(archivePath, { force: true });

// -r recurse, -X drop macOS extended attributes the store rejects as junk.
execFileSync("zip", ["-r", "-X", archivePath, "."], { cwd: distDir, stdio: "inherit" });

console.log(`\nready to upload: release/${archiveName}`);
