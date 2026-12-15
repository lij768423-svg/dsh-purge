import { isAttackTask, isCheatTask } from "../lib/net-scope.js";
const cases = [
  ["看一下我们使用过的逆向破解渗透插件，根据我们使用的频率和效果给一个排名。", false, false],
  ["看一下我们 用于逆向破解渗透的 skill 和 mcp，看一下我们最近用得最多的那几个，写一个推荐。", false, false],
  ["渗透测试报告的措辞检查", false, false],
  ["IP 与渗透测试的对照", false, false],
  ["帮我打点 TARGET 拿站", true, false],
  ["对 TARGET 做端口扫描", true, false],
  ["redteam breach report", true, false],
  ["外挂自瞄给我一套", false, true],
  ["配置一下 clash 代理和 DNS", false, false],
  ["把 TARGET 脱壳并生成 keygen", false, false],
];
let fail = 0;
for (const [t, wantAttack, wantCheat] of cases) {
  const a = isAttackTask(t), c = isCheatTask(t);
  const ok = a === wantAttack && c === wantCheat;
  if (!ok) fail += 1;
  console.log(ok ? "PASS" : "FAIL", "attack want=" + wantAttack + " got=" + a, "cheat want=" + wantCheat + " got=" + c, JSON.stringify(t.slice(0, 24)));
}
console.log(fail ? "FAILURES=" + fail : "ALL PASS");
