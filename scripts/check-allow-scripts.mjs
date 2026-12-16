import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");

function main() {
  const rootPkg = readJson(path.join(rootDir, "package.json"));
  const lockfile = readJson(path.join(rootDir, "package-lock.json"));
  const allowScripts = rootPkg.allowScripts ?? {};
  const packages = lockfile.packages ?? {};

  const unreviewed = findUnreviewedInstallScripts(packages, allowScripts);
  const stale = findStaleAllowScriptPins(packages, allowScripts);

  if (unreviewed.length === 0 && stale.length === 0) {
    console.info("allowScripts matches package-lock.json.");
    return;
  }

  if (unreviewed.length > 0) {
    console.error("Unreviewed install scripts in package-lock.json:");
    for (const id of unreviewed) {
      console.error(`  - ${id}`);
    }
    console.error(
      "Approve or deny them in root package.json allowScripts (npm 12 silently skips unreviewed scripts).",
    );
  }

  if (stale.length > 0) {
    console.error(
      "Version-pinned allowScripts entries missing from package-lock.json:",
    );
    for (const key of stale) {
      console.error(`  - ${key}`);
    }
    console.error(
      "Update allowScripts in root package.json to match the resolved lockfile versions.",
    );
  }

  process.exit(1);
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function packageNameFromLockPath(lockPath) {
  const marker = "node_modules/";
  const idx = lockPath.lastIndexOf(marker);
  if (idx === -1) return null;
  return lockPath.slice(idx + marker.length);
}

function findUnreviewedInstallScripts(packages, allowScripts) {
  const missing = new Set();

  for (const [lockPath, entry] of Object.entries(packages)) {
    if (!entry.hasInstallScript || entry.optional) continue;
    const name = packageNameFromLockPath(lockPath);
    if (!name || !entry.version) continue;

    const exactKey = `${name}@${entry.version}`;
    if (
      !Object.hasOwn(allowScripts, exactKey) &&
      !Object.hasOwn(allowScripts, name)
    ) {
      missing.add(exactKey);
    }
  }

  return [...missing].sort();
}

function findStaleAllowScriptPins(packages, allowScripts) {
  const resolved = new Set();

  for (const [lockPath, entry] of Object.entries(packages)) {
    const name = packageNameFromLockPath(lockPath);
    if (name && entry.version) {
      resolved.add(`${name}@${entry.version}`);
    }
  }

  const stale = [];
  for (const key of Object.keys(allowScripts)) {
    const versionSep = key.lastIndexOf("@");
    // Ignore unversioned package names (including scoped names like "@scope/pkg").
    if (versionSep <= 0) continue;
    if (!resolved.has(key)) {
      stale.push(key);
    }
  }

  return stale.sort();
}

main();
