/**
 * 补丁目标 home 的隔离守卫。
 *
 * 为什么需要这个文件：
 * `core.js` 里 `targetFiles(aiBase, dshHome = findDshHome())` 会在隔离副本上跑 apply
 * 时仍然去扫真实 DSH_HOME/profiles/* 下的 pi-ai 副本并改写，导致副本和生产被同时改掉，
 * 且生产侧不会留下任何 .dshpurge.bak 备份。
 *
 * 2026-12-13 实际踩到：在 ~/Projects/dsh-purge-0225/host 上跑 apply，把生产
 * /opt/homebrew/.../pi-ai/dist/api 下 3 个文件改掉了（已从 npm 官方包恢复并校验哈希）。
 *
 * 规则：
 *   - DSH_PURGE_PATCH_HOME 非空 → 只认这个 home
 *   - DSH_PURGE_ISOLATED=1 且没设上面那个 → 用一个临时目录，绝不回落真实 home
 *   - 都没设 → 交给调用方传进来的值（保持旧行为）
 */

import os from "node:os";
import path from "node:path";

export const ISOLATED_ENV = "DSH_PURGE_ISOLATED";
export const PATCH_HOME_ENV = "DSH_PURGE_PATCH_HOME";

export function isIsolatedPatchRun(env = process.env) {
  return String(env[ISOLATED_ENV] || "").trim() === "1";
}

/**
 * 解析补丁真正要扫的 dshHome。
 * 传 fallback 是为了让 core.js 保留原来的 findDshHome() 语义。
 */
export function resolvePatchDshHome(fallback, env = process.env) {
  const explicit = String(env[PATCH_HOME_ENV] || "").trim();
  if (explicit) return path.normalize(explicit);
  if (isIsolatedPatchRun(env)) {
    return path.normalize(path.join(os.tmpdir(), "dsh-purge-isolated-home"));
  }
  return fallback;
}

/** 隔离模式下，这个路径是否指向真实 DSH_HOME（应当拒绝写入）。 */
export function isProtectedRealPath(fp, realHome, env = process.env) {
  if (!isIsolatedPatchRun(env)) return false;
  if (!realHome) return false;
  const target = path.normalize(String(fp || ""));
  const allowed = resolvePatchDshHome("", env);
  if (allowed && (target === allowed || target.startsWith(allowed + path.sep))) return false;
  return target === path.normalize(realHome) || target.startsWith(path.normalize(realHome) + path.sep);
}
