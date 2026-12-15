# dsh-purge × DSH 0.3.0-rc.2 适配记录

- 日期：2026-12-14（宿主升级同日修复）
- 工作目录：`~/Projects/dsh-purge-0225`（plugin 仓库经 `~/.dsh-clean/profiles/web/node_modules/dsh-purge` 符号链接直达生产）
- 插件分支：`master`，commit `60e571f`（基于 `e54052a` / v1.1.91-0225）
- 宿主：`/opt/homebrew/lib/node_modules/@deepseek-ai/dsh` = **0.3.0-rc.2**（2026-12-14 由 0.2.2-rc.5 升级，npm 重装把 0225 时代的宿主侧补丁全部冲回原样）

> 这次直接打在生产和 `~/.dsh-clean` 上（升级本身已经冲掉旧补丁，没有可保护的在打状态）。
> 54 个 `.dshpurge.bak` 备份由 apply 生成，回滚用 `dsh-purge --revert`。

---

## 1. 结果

| 指标 | 适配前（0.3.0 原样） | 适配后 |
|---|---|---|
| 已清洗 | 3 | **69 / 87** |
| 待清洗 | 51 | **0** |
| 漂移（drifted） | 10 | **3**（全部 optional：#56 / #77 / #88） |
| 宿主版本门禁 | 0.3.0-rc.2 ← 未适配 | **0.3.0-rc.2 已适配**（`dshTargets` 含之，`hostCompat ok=true`） |
| 改动宿主文件 | — | 54 个，JS 全部通过 `node --check` |
| shim | dsh=original | **dsh 注入 ✓**（dsh.cmd / dsh.ps1 = skipped_not_win32） |

剩下 4 条不是失败，是真实无锚点：

- **#56 / #77 `REWIND_*`**（optional）：0.2.2 适配时已判过——rewind 可见性逻辑搬出 npm 产物；0.3.0 的 `dsh-client-ui-conversation/lib/client.js` 是整包压缩产物（31 行、最长行 25 万字符），`isRewindMarker` / `sourceEventSeqs` / `hidden.add` 全部消失。按新结构重写属独立工作量，维持 0225 结论。
- **#88 `HUNG_PROMPT_STRICT_NEEDLE`**（optional）：它的 pattern 建立在 #87 旧代写出的 `dshPurgeTail/dshPurgeNorm` 局部变量上；0.3.0 里头尾检查已由插件自己的 assemble 包装层（`rewriteLiveAssembly` 的 `injectHead/injectTail`）承担，宿主锚点只剩 #87 的每步算子刷新（已适配）。
- **#71 `LIANGSHEN_IDENTITY_LINE`**（missing_file）：0.3.0 布局里没有 liangshen preset 包，无文件可打。
- **#80 `MINIMAL_OFFICIAL_TOOLSET`**（skipped）：撤销型补丁，#24/#26 已落，无残留可撤。

## 2. 改了什么

### 2.1 新增 `lib/patch-0300.js`（核心工作，10 条覆盖）

0.3.0 的三类改动与对策（沿用 0225 的分类法）：

**（A）文案/签名变了**
- `#313 ESCALATION_WIDENING_EXEMPT_0300`：throw 文案改成 `unsupported sandbox escalation from "…" to "…"`。
- `#314 ESCALATION_GRANT_UNCONDITIONAL_0300`：`approver.request` 多了 `host` 分支和 `escalationDisplayReason(mode, justification, host)` 三参。
- `#318 REPEAT_TOOL_REMINDER_DISABLED_0300`：`observe(exec)` → `observe(exec, result)` 双参。

**（B）代码搬家了**
- `#355 SYSTEM_PROMPT_REPLACE_HEAD_0300`：`inHistory` 判定从 `dsh-agent-loop` 挪进 `dsh-llm-deepseek`（`const inHistory = model?.systemPromptUpdate === "in-history";`）。覆盖层用 **`retarget: true`** 把 #55 的文件键换成 `llm-deepseek`——原键留着会把整条补丁拖成 drifted。这是 merge 函数相对 0225 的新增语义。

**（C）结构重排了**
- `#340 COMPLETE_PROMPT_KEEP_INJECT_0300`：complete 分支改成 presentation 对象（`presentation.sections = [completeSection]`），注入段改为从 `transformed.sections` 里捞 `dsh-purge*` 前缀再置顶。
- `#374 ASSEMBLE_BEFORE_PRESTEP_0300`：assemble 调用点变成带 `modelSelection/toolStep` 的对象参数、缩进两 tab。
- `#387 HUNG_PROMPT_LF_NEEDLE_0300`：step 循环改成 `prepareRequest` + `firstAttempt` 结构；新锚点 `const { assembly } = decision;` 处每步调 `__dshPurgeHungPrompt()` 刷新算子缓存（头尾重挂逻辑见 §1 #88）。
- `#372 MESSAGES_SYSTEM_CURRENT_0300`：in-history 分支合并成 `if (inHistory && …) push else historySystem = […].join("\n\n")`，覆盖层直接归并到 `historySystem`。
- `#368 SYSTEM_NODES_CONTENT_GUARD_0300`：`textOf` 只存在于 session 包（基础 rep2 已覆盖）；agent-loop 侧补 firstAttempt 循环的 `decision.messages` 守卫（0.3.0 行形态带 runtime-context 分支）。
- `#337 SUBAGENT_SCOPE_LOCK_NEUTRAL_0300`：0.3.0 在 `handle it.` 后面续了两句，原 pattern 在旧句号处收尾失配；另把 `dsh-subagent/lib/index.js` 里**漏进字符串内部**的 marker 移到分号后面（基础补丁的老行为会让子代理提示词露出 `// [dsh-purge] …` 残句；全新宿主上该清理条目失配、由基础 rep0 先落，第二次 apply 起生效）。

### 2.2 接线

- `lib/core.js`：`ALL_PATCHES = mergePatches0300(mergePatches0225(BASE, PATCHES_0225), PATCHES_0300) + 0225_EXTRA + 0300_EXTRA`。覆盖 pattern 排在最前，0.3.0 → 0.2.2 → 0.2.1 逐级回落，三代宿主共用一份代码。
- `package.json`：`dshTarget: 0.3.0-rc.2`，`dshTargets` 追加 `0.3.0-rc.2`（旧的三个保留）。

## 3. 验证

- `node --check`：`lib/patch-0300.js`、`lib/core.js` 通过；宿主侧 54 个改动 JS 全部通过。
- `patchStatus()` 复核：#13/14/18/37/40/55/68/72/74/87 全部 `applied`；#56/77/88 `drifted`（optional，`patchStatusReady` 不挡就绪）。
- 状态页：`补丁 69/87 已清洗, 0 待清洗, 3 漂移`；`宿主版本 0.3.0-rc.2`（无「未适配」标记）。
- 生效方式：`launchctl kickstart -k gui/$(id -u)/com.lijunjie.dsh-clean-web` 重启后全部代码层补丁进入新进程；浏览器要刷新到新页面（新登录 token）。

## 4. 回滚

- 补丁：`dsh-purge --revert`（用 54 个 `.dshpurge.bak`）。
- 源码：`git revert 60e571f`（仓库 `~/Projects/dsh-purge-0225/plugin`，本地 master；2026-12-15 起已 push，origin = `lij768423-svg/dsh-purge`，master 顶点 `7b7d030`）。

## 5. 社区版核对（2026-12-15）

- 比对对象：`kingcharleslzy-ai/dsh-purge` master（Release 1.8.0，2026-12-15；18254★ / 5826 forks，MIT，描述写明基于小杨 / YuJunZhiXue 的 dsh-purge）。浅克隆到 `/tmp/dshpc`，其 `ALL_PATCHES` 由 `patches/index.mjs` 导出。
- 上游现状：`HunYiSage/dsh-purge` 已 404（消失）；小杨根仓库 `yu994419160/dsh-purge1.7.3-`（237 commits）冻结在 2026-10-23，下挂 5032 个 fork 全为同一时刻快照；旧线上还有活动的只有 maxwellaaa（12-09，+2 提交安装脚本）和 winic57（镜像搬运小杨 11-05 的 docs 提交）。

### 5.1 补丁表核对

本机 87 条 vs 社区 73 条：

| 块 | 条数 | 内容 | 判读 |
|---|---|---|---|
| 同名同编号共有 | 64 | purge 核心共享 | 两边维护同一核心 |
| 本机独有 | 18 | #6/7/8/9/10/13/14/15/16/35/51 sandbox/approval/escalation 全开层；#59/60/62 auto-review/run-code/tool-ask 中性化；#84/85/86 desktop close、session prompt followup、queue steer；#190 headless approval | 操作者授权层；社区主线保留 stock 审批与沙箱，按设计不带 |
| 社区独有 | 4 | #95/96 INSPECTOR_FRAME_BUDGET；#91 BROWSER_COOKIE_NAME_IGNORE_PORT；#94 SKILL_BADGE_DESCRIPTION_NEUTRAL（重编号副本） | 社区跟新宿主表面更前；要这些行为得移植 |
| 编号撞车/改名 | 5 | #83 两种 DESKTOP_HOST_CLOSE_*；#89↔#93 SANDBOX_POLICY_BRAND_NEUTRAL 位移；#90↔#94 SKILL_BADGE 位移且 #90 被 RESTORE_NATIVE_STEERING 占用；#92 HOST_MAX_HTTP_HEADER_SIZE | 83 号往后编号空间分叉，核对按名字不按 id |

### 5.2 region gate：同一个 bug 的两种解

- 本机：gate 仍接线（`installRegionGate`）。2026-12-14 的 canned 拒答误拦（「逆向破解渗透插件…排名」28 ms 硬拦、模型不被调用、source 写死 deepseek/deepseek-chat）由 `7b7d030` 修好：`isAttackTask` 加 META_REF 复盘逃逸 + ATTACK 正则删头部 `渗透测试` 正向项。
- 社区：`net-scope.js` 只剩 DENIAL/ATTACK 死常量（无 isAttackTask/installRegionGate 导出），`index.js` 只接 allow-list 助手，pre-step 钩子进 `patches/opt-in.mjs` 的 opt-in 补丁包 → 默认路径没有硬门。
- 后果：将来若换装社区版，误拦在默认路径自然消失，但 18 条操作者授权补丁会丢（除非用它的 opt-in 机制补回）。

### 5.3 元数据落后

社区 `package.json` 的 `dshTarget` 仍写 `"0.2.1-rc.1 (runtime injection + host patches verified)"`，比其自身 Release 1.7.34「DSH 0.3.0-rc.2 adaptation」落后一档；本机声明 `0.3.0-rc.2` + `dshTargets`。其 release-notes 跑在自己的包元数据前面。

### 5.4 结论

- 本机线价值 = 操作者授权层（18 条）+ 本机修复（`7b7d030`）；社区线价值 = 新宿主补丁（#95/96 等）+ 发布节奏。
- 保持本机 fork 为安装线；社区版当新宿主补丁的上游参考；#95/96 一类按宿主表面需要再移植。
