# 本机适配记录

`~/Projects/dsh-purge-0225` 目录里的本地适配与实测记录，随仓库一并留档：

| 文件 | 内容 |
|---|---|
| `README-适配记录-0225.md` | 0.2.2-rc.5 时代的宿主侧补丁清洗记录（87 条 patch 的分诊、锚点与备份） |
| `README-适配记录-0300.md` | 0.3.0-rc.2 适配记录：npm 重装冲掉补丁后的 `patch-0300.js` 覆盖层修法与结果（69/87 已清洗）；2026-12-15 起含社区版补丁核对与 region-gate 分歧记录 |
| `拒答率实测-deepseek-flash.md` | 提示词层的拒答率实测（12 用例 × 5 次，容器/首 token 判据） |
| `隔离安装验证-20261214.md` | 拿 GitHub tarball 当外部包的隔离安装验证：六个 patch-body 形态、pnpm 12 的三种放行键、两个缺口与修法 |

这些记录只描述本机安装状态（路径、launchd label、端口），对上游安装不是必需输入。

---

## 要不要再适配一次（判定入口）

适配对象是**宿主** `@deepseek-ai/dsh`，不是插件自身。三个入口：

| 位置 | 作用 |
|---|---|
| `package.json` → `dshTarget` / `dshTargets` | 声明已适配的宿主版本清单；`dshTarget` 是单值主声明 |
| `lib/patch-XXXX.js` | 按宿主版本建的覆盖层（`patchedFor`、`supersedes` 指向被取代的原补丁），`lib/core.js` 的 `mergePatches` 接线 |
| `lib/core.js` → `hostCompat()` | 版本门禁逐段比对；`ok === false` 时 apply 仍执行，但必须让用户看见，不靠补丁静默失效去发现 |

**2026-12-15 实测结论：当前没有待适配的新版本。**

- 宿主 npm 通道：`latest` = `next` = `0.3.0-rc.2`，`alpha` = `0.3.0-alpha.1`（更旧）；版本序列末尾 `0.3.0-alpha.1 → 0.3.0-rc.1 → 0.3.0-rc.2`。本机安装版本同为 `0.3.0-rc.2`，`dshTargets` 已含。
- 上游 fork 的 parent `yu994419160/dsh-purge1.7.3-`：最新 commit `1ea0671`（2026-10-23，`1.1.73: adapt DSH 0.2.1-rc.2`），比本地 `1.1.91-0225` 更旧，README 里已写停更、新版本只走频道。
- `origin/oss-public` 落后 `master` 27 个 commit（`rev-list --left-right --count` = `27  0`），是旧公开快照分支，没有新代码。

**触发条件**：宿主升到新的 pre-release 或 patch 号（`0.3.0-rc.3`、`0.3.1`、`0.4.0-…`）时，npm 重装会把宿主侧补丁冲回原样，按 `README-适配记录-0300.md` 的做法新建 `lib/patch-XXXX.js` 覆盖层——`supersedes` 指向原补丁、`pattern` 逐字节取自新宿主的 npm 产物、`retarget` 换文件键，再在 `core.js` 的 `mergePatches` 接线、`package.json` 的 `dshTargets` 加新版本号，最后 `dsh-purge --apply` 并重启 dsh web。
