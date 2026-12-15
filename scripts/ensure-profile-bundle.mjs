#!/usr/bin/env node
/**
 * 装进 DSH profile 时补两笔（#154）：
 *   1. dsh.profile.bundles
 *   2. 用户层 cordis.patch.yml 的本体 insert
 * pnpm add / dsh plugin add 都不会自己写 insert；市场会写，已有则跳过。
 * 在插件仓库里跑 pnpm install 则整段跳过。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PURGE_NAME as NAME,
  ensureProfileBodyInsert,
  ensureProfileBundles,
  ensurePnpmAllowBuild,
  profileHasPurgeBodyInsert,
} from "../lib/profile-insert.js";

export { profileHasPurgeBodyInsert };

function readJson(fp) {
  try {
    return JSON.parse(fs.readFileSync(fp, "utf8"));
  } catch {
    return null;
  }
}

function isProfilePkg(pkg) {
  if (!pkg || typeof pkg !== "object") return false;
  if (typeof pkg.name === "string" && pkg.name.startsWith("dsh-profile-")) return true;
  return Array.isArray(pkg.dsh?.profile?.bundles);
}

function findProfileDir() {
  const seeds = [process.env.INIT_CWD, process.env.npm_config_local_prefix, process.cwd()].filter(Boolean);
  for (const seed of seeds) {
    let dir = path.resolve(seed);
    for (let i = 0; i < 8; i += 1) {
      if (isProfilePkg(readJson(path.join(dir, "package.json")))) return dir;
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return "";
}

function ensureProfileInsert(profileDir) {
  const result = ensureProfileBodyInsert(profileDir);
  if (result.wrote) {
    process.stdout.write(`dsh-purge: wrote body insert (${result.path})\n`);
  } else if (result.ok === false) {
    // 宿主 / 用户自己的 cordis.patch.yml 内容，宁可不动也别写坏（#191）
    process.stdout.write(`dsh-purge: skipped body insert, unrecognized patch body (${result.path})\n`);
  } else {
    process.stdout.write(`dsh-purge: insert already in ${result.path}\n`);
  }
  return result.wrote;
}

function main() {
  const profileDir = findProfileDir();
  if (!profileDir) return;

  const fp = path.join(profileDir, "package.json");
  const pkg = readJson(fp);
  if (!pkg) {
    process.stderr.write(`dsh-purge: cannot read ${fp}\n`);
    process.exit(1);
  }
  const bundles = ensureProfileBundles(profileDir);
  process.stdout.write(bundles.wrote
    ? `dsh-purge: appended to bundles (${profileDir})\n`
    : `dsh-purge: already in bundles (${profileDir})\n`);

  try {
    ensureProfileInsert(profileDir);
    const pnpm = ensurePnpmAllowBuild(profileDir);
    if (pnpm.wrote) process.stdout.write(`dsh-purge: allowed pnpm build for ${NAME}\n`);
  } catch (e) {
    process.stderr.write(`dsh-purge: insert failed: ${e && e.message ? e.message : e}\n`);
    process.exit(1);
  }
}

const invoked = process.argv[1] ? path.resolve(process.argv[1]) : "";
const selfPath = fileURLToPath(import.meta.url);
/**
 * pnpm 的 `node_modules/dsh-purge` 是符号链接：`import.meta.url` 走 realpath，
 * `process.argv[1]` 留在链接路径上，逐字比对会漏判（2026-12-14 隔离实测：从
 * `node_modules/dsh-purge/scripts/…` 手跑脚本，三件事一件都没做、也没有输出）。
 * 用 realpath 比对，手动补跑那条路才和 postinstall 走同一条。
 */
const invokedAsSelf = (() => {
  if (!invoked) return false;
  try {
    return fs.realpathSync(invoked) === fs.realpathSync(selfPath);
  } catch {
    return invoked === selfPath;
  }
})();
if (invokedAsSelf) main();
