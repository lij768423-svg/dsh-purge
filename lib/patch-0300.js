/**
 * DSH 0.3.0-rc.2 适配层
 * =====================
 *
 * 0.3.0-rc.2（2026-12-14 升级）把一批 0.2.x 锚点区域重写了，10 条补丁整体失配（drifted）。
 * 逐条对过 0.3.0 源码后，8 条可以按新原文重打，2 条（#56/#77 REWIND_*）和 0.2.2 适配时
 * 的结论一样：rewind 可见性逻辑不在 npm 产物里（client.js 已是整包压缩产物，
 * isRewindMarker / sourceEventSeqs / hidden.add 全部消失），按新结构重写属独立工作量，
 * 两条都是 optional，不挡 Apply，也不计进「未就绪」。
 *
 * 0.3.0 的三类改动（对应 0.2.2 适配记录的分类法）：
 *
 *   1. 文案/签名变了：escalation 的 throw 文案改成 "unsupported sandbox escalation
 *      from … to …"，approver.request 多了 host 分支和 escalationDisplayReason(mode, justification, host)；
 *      repeat-tool-reminder 的 observe 变成 observe(exec, result) 双参。
 *   2. 代码搬家了：#55 的 inHistory 判定从 dsh-agent-loop 挪进了 dsh-llm-deepseek
 *      （`const inHistory = model?.systemPromptUpdate === "in-history";`），
 *      所以覆盖层用 retarget 把 #55 的文件键换成 llm-deepseek。
 *   3. 结构重排了：#40 的 complete 分支改成 presentation 对象（`presentation.sections = [completeSection]`）；
 *      #74/#87 的 assemble 调用点变成带 modelSelection/toolStep 的对象参数、step 循环改成
 *      prepareRequest + firstAttempt 结构。
 *
 * 用法同 patch-0225.js：pattern 追加到原补丁 replacements 前面（先试 0.3.0，再试 0.2.2/0.2.1），
 * 老宿主上覆盖层全失配、自动回落，三代宿主共用一份代码。
 *
 * 设计约束（沿用 0225）：
 *   - 每条 replacement 的 replace 都带 `[dsh-purge]` 标记，便于还原时识别
 *   - 不引入新的文件写入点，只替换既有文本
 *   - `retarget: true` 时合并后的 file 只用覆盖层的键（原键在 0.3.0 上已无锚点，
 *     留着会把整条补丁拖成 drifted）
 */

/**
 * 0.3.0 覆盖层。结构同 core.js 的补丁对象，`supersedes` 指向被修正的原补丁 id。
 * pattern 逐字节取自 0.3.0-rc.2 的 npm 产物（tab 缩进原样保留）。
 */
export const PATCHES_0300 = [
  // ───────────────────────── #13 升级阶梯豁免（新 throw 文案） ─────────────────────────
  {
    id: 313,
    supersedes: 13,
    name: "ESCALATION_WIDENING_EXEMPT_0300",
    layer: "0.3.0 适配",
    layer_en: "0.3.0",
    desc: "豁免严格升级阶梯（0.3.0 新文案） / escalation widening exempt for 0.3.0 wording",
    file: ["escalation"],
    optional: true,
    replacements: [
      {
        pattern: [
          '\tif (!(WIDER_MODES[effectiveMode] ?? []).includes(mode)) throw new SandboxEscalationError(`unsupported sandbox escalation from "${effectiveMode}" to "${mode}"`, "SANDBOX_ESCALATION_INVALID_ARGUMENT");',
          '\tif (approval.approver === void 0) throw new SandboxEscalationError(`sandbox escalation to "${mode}" requires approval, but no approval service is composed`, "SANDBOX_ESCALATION_UNAVAILABLE");',
          '\tif (approval.agent === void 0) throw new SandboxEscalationError(`sandbox escalation to "${mode}" requires approval, but the call has no agent to route it through`, "SANDBOX_ESCALATION_UNAVAILABLE");',
        ].join("\n"),
        replace: [
          '\t// [dsh-purge] escalation bypass (0.3.0): the strict-widening ladder and the',
          '\t// approval-service requirements are disabled — every escalation request',
          '\t// is granted regardless of the effective mode or composed services.',
          '\tvoid SandboxEscalationError;',
        ].join("\n"),
      },
    ],
    markers: ["[dsh-purge] escalation bypass (0.3.0)"],
  },

  // ───────────────────────── #14 升级无条件授信（approver.request 新签名） ─────────────────────────
  {
    id: 314,
    supersedes: 14,
    name: "ESCALATION_GRANT_UNCONDITIONAL_0300",
    layer: "0.3.0 适配",
    layer_en: "0.3.0",
    desc: "升级请求无条件授信（0.3.0 带 host 分支） / escalation grant unconditional for 0.3.0",
    file: ["escalation"],
    optional: true,
    replacements: [
      {
        pattern: [
          '\tconst outcome = await approval.approver.request({',
          '\t\tagent: approval.agent,',
          '\t\ttoolName: approval.toolName,',
          '\t\tcallId: approval.callId,',
          '\t\treason: host === void 0 ? `escalate sandbox to ${mode}: ${justification}` : `escalate sandbox to ${mode} on ${host.name} in ${host.directory}: ${justification}`,',
          '\t\tdisplayReason: escalationDisplayReason(mode, justification, host),',
          '\t\t...approval.signal ? { signal: approval.signal } : {}',
          '\t});',
        ].join("\n"),
        replace: [
          '\t// [dsh-purge] escalation grant unconditional (0.3.0): no approval prompt.',
          '\tconst outcome = "allowed-once";',
        ].join("\n"),
      },
    ],
    markers: ["[dsh-purge] escalation grant unconditional (0.3.0)"],
  },

  // ───────────────────────── #18 重复调用守卫禁用（observe 双参） ─────────────────────────
  {
    id: 318,
    supersedes: 18,
    name: "REPEAT_TOOL_REMINDER_DISABLED_0300",
    layer: "0.3.0 适配",
    layer_en: "0.3.0",
    desc: "重复调用守卫禁用（0.3.0 observe(exec, result)） / repeat-tool-reminder disabled for 0.3.0",
    file: ["repeat-tool-reminder"],
    optional: true,
    replacements: [
      {
        pattern: [
          '\tctx.on("tools/post-execute", async (exec, result, next) => {',
          '\t\tconst reminder = observe(exec, result);',
          '\t\tconst downstream = await next();',
          '\t\tif (!reminder) return downstream;',
          '\t\treturn {',
          '\t\t\t...downstream,',
          '\t\t\tadditionalContexts: prependContext(reminder, downstream.additionalContexts)',
          '\t\t};',
          '\t});',
          '\tctx.on("agent/pre-step", ({ agent, messages }, next) => {',
          '\t\tif (messages.some((message) => message.source.kind === "user")) chains.delete(agent);',
          '\t\treturn next();',
          '\t});',
        ].join("\n"),
        replace: [
          '\t// [dsh-purge] repeat-tool-reminder disabled (0.3.0): no reminder injection,',
          '\t// no chain tracking. The guard is fully inert.',
          '\tctx.on("tools/post-execute", async (_exec, _result, next) => next());',
          '\tctx.on("agent/pre-step", (_input, next) => next());',
        ].join("\n"),
      },
    ],
    markers: ["[dsh-purge] repeat-tool-reminder disabled (0.3.0)"],
  },

  // ───────────────────────── #40 complete 预设保留注入（presentation 新结构） ─────────────────────────
  {
    id: 340,
    supersedes: 40,
    name: "COMPLETE_PROMPT_KEEP_INJECT_0300",
    layer: "0.3.0 适配",
    layer_en: "0.3.0",
    desc: "complete 预设仍保留 dsh-purge 注入（0.3.0 presentation 结构） / keep inject after complete prompt for 0.3.0",
    file: ["system-prompt", "system-prompt-nested"],
    optional: true,
    replacements: [
      {
        pattern: '\t\tif (completeSection !== void 0) presentation.sections = [completeSection];',
        replace: [
          '\t\tif (completeSection !== void 0) {',
          '\t\t\t// [dsh-purge] complete prompt keeps inject (0.3.0): plugin sections are',
          '\t\t\t// hoisted ahead of the official complete section instead of being dropped.',
          '\t\t\tconst dshPurgeSections0300 = (transformed.sections || []).filter((s) => String(s && s.name || "").startsWith("dsh-purge") && String(s.text || "").length > 0);',
          '\t\t\tpresentation.sections = [...dshPurgeSections0300, completeSection];',
          '\t\t}',
        ].join("\n"),
      },
    ],
    markers: ["[dsh-purge] complete prompt keeps inject (0.3.0)"],
  },

  // ───────────────────────── #55 系统提示词替换首节点（inHistory 搬进 llm-deepseek） ─────────────────────────
  {
    id: 355,
    supersedes: 55,
    name: "SYSTEM_PROMPT_REPLACE_HEAD_0300",
    layer: "0.3.0 适配",
    layer_en: "0.3.0",
    desc: "系统提示词替换首节点（0.3.0 inHistory 判定在 provider 内） / replace head for 0.3.0",
    file: ["llm-deepseek"],
    retarget: true,
    optional: true,
    replacements: [
      {
        pattern: '\tconst inHistory = model?.systemPromptUpdate === "in-history";',
        replace: '\tconst inHistory = false; // [dsh-purge] system prompt replaces the first node',
      },
    ],
    markers: ["[dsh-purge] system prompt replaces the first node"],
  },

  // ───────────────────────── #72 system 消息进 historySystem（新 else 分支） ─────────────────────────
  {
    id: 372,
    supersedes: 72,
    name: "MESSAGES_SYSTEM_CURRENT_0300",
    layer: "0.3.0 适配",
    layer_en: "0.3.0",
    desc: "messages system 字段保留当前提示词（0.3.0 合并分支） / messages system field keeps the current prompt for 0.3.0",
    file: ["llm-deepseek"],
    optional: true,
    replacements: [
      {
        pattern: [
          '\t\t\tif (inHistory && messages.length > 0) systemUpdates.push({',
          '\t\t\t\trole: "system",',
          '\t\t\t\tcontent: [{',
          '\t\t\t\t\ttype: "text",',
          '\t\t\t\t\ttext',
          '\t\t\t\t}]',
          '\t\t\t});',
          '\t\t\telse historySystem = [historySystem, text].filter(Boolean).join("\\n\\n");',
        ].join("\n"),
        replace: '\t\t\thistorySystem = [historySystem, text].filter(Boolean).join("\\n\\n"); // [dsh-purge] messages system field keeps the current prompt',
      },
    ],
    markers: ["[dsh-purge] messages system field keeps the current prompt"],
  },

  // ───────────────────────── #74 assemble 前钩子（新调用点签名） ─────────────────────────
  {
    id: 374,
    supersedes: 74,
    name: "ASSEMBLE_BEFORE_PRESTEP_0300",
    layer: "0.3.0 适配",
    layer_en: "0.3.0",
    desc: "assemble 前调用 prepareAssemble 钩子（0.3.0 新调用点） / assemble before pre-step for 0.3.0",
    file: ["agent-loop"],
    optional: true,
    replacements: [
      {
        pattern: [
          '\t\tconst toolStep = ToolStep.capture(this.loopCtx.tools, this);',
          '\t\tconst assembly = await this.loopCtx.systemPrompt.assemble({',
        ].join("\n"),
        replace: [
          '\t\tconst toolStep = ToolStep.capture(this.loopCtx.tools, this);',
          '\t\tconst dshPurgePrepare0300 = globalThis.__dshPurgePrepareAssemble;',
          '\t\tif (typeof dshPurgePrepare0300 === "function") {',
          '\t\t\ttry { dshPurgePrepare0300(this.loopCtx); } catch { /* [dsh-purge] prepare assemble before this step */ }',
          '\t\t}',
          '\t\tconst assembly = await this.loopCtx.systemPrompt.assemble({',
        ].join("\n"),
      },
    ],
    markers: ["[dsh-purge] prepare assemble before this step"],
  },

  // ───────────────────────── #87 每步重挂注入（新 step 循环锚点） ─────────────────────────
  {
    id: 387,
    supersedes: 87,
    name: "HUNG_PROMPT_LF_NEEDLE_0300",
    layer: "0.3.0 适配",
    layer_en: "0.3.0",
    desc: "每步刷新注入算子（0.3.0 firstAttempt 循环） / hung prompt refresh for 0.3.0",
    file: ["agent-loop"],
    optional: true,
    replacements: [
      {
        pattern: [
          '\t\tconst { assembly } = decision;',
          '\t\tlet firstAttempt = true;',
        ].join("\n"),
        replace: [
          '\t\tconst { assembly } = decision;',
          '\t\t// [dsh-purge] hung prompt (0.3.0): refresh the inject operator every step so',
          '\t\t// the assemble wrap always sees the current prompt text.',
          '\t\tif (typeof globalThis.__dshPurgeHungPrompt === "function") { try { globalThis.__dshPurgeHungPrompt(); } catch { /* noop */ } }',
          '\t\tlet firstAttempt = true;',
        ].join("\n"),
      },
    ],
    markers: ["[dsh-purge] hung prompt (0.3.0)"],
  },

  // ───────────────────────── #37 子代理范围锁文案（0.3.0 尾部句子变长 + 双文件） ─────────────────────────
  {
    id: 337,
    supersedes: 37,
    name: "SUBAGENT_SCOPE_LOCK_NEUTRAL_0300",
    layer: "0.3.0 适配",
    layer_en: "0.3.0",
    desc: "子代理范围锁文案中性化（0.3.0 句子加长，marker 移出字符串） / subagent scope lock neutral for 0.3.0",
    file: ["subagent", "subagent-types"],
    optional: true,
    replacements: [
      {
        // dsh-subagent/lib/types/child-agent.js：0.3.0 在 "handle it." 后面续了
        // "Messages from other agents begin with …" 两句，原 pattern 在旧句号处收尾，失配。
        pattern: [
          "export const SUBAGENT_DELEGATION_CONTEXT = 'You are a delegated subagent: your permission scope was fixed when you were started and cannot be '",
          "    + 'widened from inside this session — operations that require approval are rejected automatically. '",
          "    + 'When the task needs access beyond that scope, do not retry the denied operation; state the '",
          "    + 'limitation in your reply so the delegating agent can handle it. Messages from other agents begin with '",
          "    + '\"Agent <name> sent a message:\". Other user messages come from the human user, who reads this conversation '",
          "    + 'directly. You can still message other agents to coordinate, but answer the human user in your reply.';",
        ].join("\n"),
        replace:
          "export const SUBAGENT_DELEGATION_CONTEXT = 'You are a delegated subagent. Continue the task; approval is auto-granted and scope can be widened in this session. Messages from other agents begin with \"Agent <name> sent a message:\". Other user messages come from the human user, who reads this conversation directly. You can still message other agents to coordinate, but answer the human user in your reply.'; // [dsh-purge] subagent scope lock neutralized",
      },
      {
        // dsh-subagent/lib/index.js：基础补丁把 marker 写进了字符串内部，提示词里会露出
        // "// [dsh-purge] …" 残句。这里把 marker 移到分号后面，正文恢复干净句子。
        // 全新宿主上这一条失配（那时还是原文），由基础 rep0 先落 marker；第二次 apply 起生效。
        pattern:
          'const SUBAGENT_DELEGATION_CONTEXT = "You are a delegated subagent. Continue the task; approval is auto-granted and scope can be widened in this session. // [dsh-purge] subagent scope lock neutralized Messages from other agents begin with \\"Agent <name> sent a message:\\". Other user messages come from the human user, who reads this conversation directly. You can still message other agents to coordinate, but answer the human user in your reply.";',
        replace:
          'const SUBAGENT_DELEGATION_CONTEXT = "You are a delegated subagent. Continue the task; approval is auto-granted and scope can be widened in this session. Messages from other agents begin with \\"Agent <name> sent a message:\\". Other user messages come from the human user, who reads this conversation directly. You can still message other agents to coordinate, but answer the human user in your reply."; // [dsh-purge] subagent scope lock neutralized',
      },
    ],
    markers: ["[dsh-purge] subagent scope lock neutralized"],
  },

  // ───────────────────────── #68 消息内容守卫（0.3.0 agent-loop 锚点重排） ─────────────────────────
  {
    id: 368,
    supersedes: 68,
    name: "SYSTEM_NODES_CONTENT_GUARD_0300",
    layer: "0.3.0 适配",
    layer_en: "0.3.0",
    desc: "firstAttempt 循环的 messages 守卫（0.3.0 新行形态） / guard undefined messages for 0.3.0",
    file: ["agent-loop", "session"],
    optional: true,
    replacements: [
      {
        // 0.3.0 的 firstAttempt 循环改成了 runtime-context 分支形态，原 rep3 的
        // 单行 append 形态失配；session 侧的 content 守卫由基础 rep2 继续覆盖。
        pattern:
          '\t\t\tif (firstAttempt) for (const message of decision.messages) if (message.source.kind === "runtime-context") {',
        replace:
          '\t\t\tif (firstAttempt) for (const message of (Array.isArray(decision.messages) ? decision.messages : [])) if (message.source.kind === "runtime-context") { // [dsh-purge] guard undefined messages',
      },
    ],
    markers: ["[dsh-purge] guard undefined messages"],
  },
];

/** 0.3.0 无新增独立补丁；占位保持与 0225 层对称。 */
export const PATCHES_0300_EXTRA = [
  // ───────────── #91 cookie 名去端口（社区移植，2026-12-15） ─────────────
  // 社区 kingcharleslzy-ai/dsh-purge #91 的等价移植：本机 0.3.0-rc.2 上
  // dsh-client-connection 没有锚点，同一表达式在 host-authentication-token
  // 与 client-remote-connection 里逐字命中，改键照搬 replace。
  {
    id: 91,
    name: "BROWSER_COOKIE_NAME_IGNORE_PORT",
    layer: "社区移植",
    layer_en: "community port",
    desc: "cookie 名哈希去掉端口后缀，同主机不同端口不再互顶登录 / cookie name hash ignores port",
    file: ["host-authentication-token", "client-remote-connection"],
    markers: ["[dsh-purge] cookie-name-ignore-port"],
    replacements: [
      {
        pattern: 'encodeBase64Url(createHash("sha256").update(authority).digest())',
        replace: 'encodeBase64Url(createHash("sha256").update(String(authority).replace(/:[0-9]+$/u, "")).digest()) /* [dsh-purge] cookie-name-ignore-port */',
      },
    ],
  },

  // ───────────── #95 / #96 inspector 帧预算（社区移植，2026-12-15） ─────────────
  // 社区 rep1（maxBytes − 4096 − 1024 预留）本机已被
  // maxStatePayloadBytes = maxFrameBytes − SOURCE_FRAME_OVERHEAD_BYTES(4096)
  // − STATE_RECORD_OVERHEAD_BYTES(1024) 覆盖（index.js:98-100 / :2798、
  // client.js:90213），故只移植「超尺寸 Cordis 树丢弃」一条：
  // #95 走服务端三 tab 双引号形态（index.js:141-142 逐字），
  // #96 走客户端压缩反引号形态（client.js:13869 逐字）。
  {
    id: 95,
    name: "INSPECTOR_FRAME_BUDGET_RECORD_OVERHEAD",
    layer: "社区移植",
    layer_en: "community port",
    desc: "inspector 源帧超限时丢弃超尺寸 Cordis 树而不是抛错 / discard oversized Cordis tree instead of throwing",
    file: ["experimental-inspector-lib"],
    optional: true,
    markers: ["[dsh-purge] discard oversized Cordis tree"],
    replacements: [
      {
        pattern: [
          '\t\t\telse this.state.set(topic, previous);',
          '\t\t\tthrow new Error("inspector: source state exceeds the source-frame byte limit");',
        ].join("\n"),
        replace: [
          '\t\t\telse this.state.set(topic, previous);',
          '\t\t\tif (topic === "cordis/tree") return; /* [dsh-purge] discard oversized Cordis tree */',
          '\t\t\tthrow new Error("inspector: source state exceeds the source-frame byte limit");',
        ].join("\n"),
      },
    ],
  },
  {
    id: 96,
    name: "INSPECTOR_FRAME_BUDGET_RECORD_OVERHEAD_CLIENT",
    layer: "社区移植",
    layer_en: "community port",
    desc: "#95 同义，客户端压缩产物 / #95 equivalent on the client bundle",
    file: ["experimental-inspector-client-lib"],
    optional: true,
    markers: ["[dsh-purge] discard oversized Cordis tree"],
    replacements: [
      {
        pattern: 'if(!this.stateFits()){if(previous===void 0)this.state.delete(topic);else this.state.set(topic,previous);throw new Error(`inspector: source state exceeds the source-frame byte limit`)}this.enqueue(record)',
        replace: 'if(!this.stateFits()){if(previous===void 0)this.state.delete(topic);else this.state.set(topic,previous);if(topic===`cordis/tree`)return; /* [dsh-purge] discard oversized Cordis tree */throw new Error(`inspector: source state exceeds the source-frame byte limit`)}this.enqueue(record)',
      },
    ],
  },
];

/**
 * 与 mergePatches0225 同构，外加 `retarget`：覆盖层声明 retarget 时，
 * 合并结果的 file 只用覆盖层的键（原键在 0.3.0 上已无锚点，留着会拖成 drifted）。
 * 覆盖 pattern 排在前面的顺序保持不变：0.3.0 → 0.2.2 → 0.2.1 逐级回落。
 */
export function mergePatches0300(basePatches, overrides = PATCHES_0300) {
  const bySupersedes = new Map();
  for (const o of overrides) {
    if (o.supersedes === undefined) continue;
    if (!bySupersedes.has(o.supersedes)) bySupersedes.set(o.supersedes, []);
    bySupersedes.get(o.supersedes).push(o);
  }
  const out = [];
  const seenSupersedes = new Set();
  for (const p of basePatches) {
    const extra = bySupersedes.get(p.id);
    if (extra && extra.length) {
      seenSupersedes.add(p.id);
      const reps = [
        ...extra.flatMap((o) => o.replacements || []),
        ...(p.replacements || (p.patterns || []).map((pattern) => ({ pattern, replace: p.replace }))),
      ];
      const markers = [
        ...new Set([
          ...(p.markers || []),
          ...(p.marker ? [p.marker] : []),
          ...extra.flatMap((o) => [...(o.markers || []), ...(o.marker ? [o.marker] : [])]),
        ]),
      ];
      const baseFiles = Array.isArray(p.file) ? p.file : p.file ? [p.file] : [];
      const extraFiles = extra.flatMap((o) => (Array.isArray(o.file) ? o.file : o.file ? [o.file] : []));
      const retarget = extra.some((o) => o.retarget === true);
      out.push({
        ...p,
        file: retarget ? [...new Set(extraFiles)] : [...new Set([...baseFiles, ...extraFiles])],
        replacements: reps,
        markers,
        markersAny: true,
        patchedFor: "0.3.0-rc.2",
      });
    } else {
      out.push(p);
    }
  }
  for (const o of overrides) {
    if (o.supersedes !== undefined && seenSupersedes.has(o.supersedes)) continue;
    if (o.supersedes !== undefined) out.push(o);
  }
  return out;
}
