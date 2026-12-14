import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openSlot } from "../lib/table-read.js";

/**
 * 把加密槽里的默认提示词反解回 lib/default-prompt-inject.md。
 *
 * 为什么需要：那份原文被 .gitignore 排除（注释写「嵌入前的提示词原文」），
 * 仓库里只提交 lib/asset-table.js 的加密槽。所以新克隆一份仓库之后
 * `npm run embed-prompt` 会报 missing local source，改不了提示词。
 * 先用这个脚本把原文取回来，再改、再 embed。
 *
 * 用法：node scripts/dump-default-prompt.mjs
 * 加 --force 覆盖已存在的文件。
 */

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dest = path.join(root, "lib", "default-prompt-inject.md");
const force = process.argv.includes("--force");

const text = openSlot();
if (!text.trim()) {
  throw new Error("slot is empty or failed to decrypt — check lib/asset-table.js");
}
if (fs.existsSync(dest) && !force) {
  const current = fs.readFileSync(dest, "utf8");
  if (current === text) {
    process.stdout.write(`already in sync (${text.length} chars)\n`);
    process.exit(0);
  }
  throw new Error(`${path.relative(root, dest)} exists and differs from the slot; pass --force to overwrite`);
}

fs.writeFileSync(dest, text, "utf8");
process.stdout.write(`wrote ${path.relative(root, dest)} chars=${text.length}\n`);
