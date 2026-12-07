# d04 · 权限与审批

[d01](../d01_minimal_agent/README.md) → [d02](../d02_plugin_kernel/README.md) → [d03](../d03_multi_tools/README.md) → **d04** → [d05](../d05_session_branch/README.md) → [d06](../d06_context_compact/README.md) → [d07](../d07_sandbox_switch/README.md) → [d08](../d08_skills_and_mcp/README.md) → [d09](../d09_self_evolve/README.md) → [d10](../d10_integrated_harness/README.md)

> **【本章新增代码】（约 22 行）** · 基于 `d02`  
> **对应官方源码**：`packages/interaction/user-approval/`（`ctx.approval`）+ `packages/core/tools/`（`tools/pre-execute` 管线）+ `packages/interaction/permission-presets/`  
> **对应官方文档**：`docs/subsystems/approval.zh.md`、`docs/tool-execution-pipeline.zh.md`

---

## 怎么运行？

- **一键启动（推荐）**：Windows 双击 [一键启动_Windows.cmd](../一键启动_Windows.cmd)（macOS 双击 [一键启动_MacOS.command](../一键启动_MacOS.command)）；
- **或者 在终端输入**：
  ```bash
  npm run d04
  ```
- **内置指令**：`/plugins` | `/unload approval` | `/load approval`

推荐试问（体验“敏感命令拦下问你、普通查询直接放行”）：
1. `在 d04_permission_hooks 下创建临时目录 tmp_test` — 触发 `y/n` 审批，可输 `n` 拒绝
2. `列出当前目录` — 普通查询直接放行，不弹窗

---

## 为什么要加权限审批？

给 AI 装上 `bash` 后，它既能查目录，也能删文件、建目录、改名甚至 `git push`。如果所有命令都盲目自动执行，AI 一旦理解偏差就可能误伤你的本地项目文件。

如果在 `bashTool` 里硬编码 `if (confirm)`，安全策略和工具代码就会死死耦合在一起。官方 DeepSeek Harness 的做法是把审批做成**独立插件**，挂在工具执行前的拦截管线上——既不用改 `bash`，也不用改主循环，而且随时能热卸载。

---

## 核心思路与关键代码

```text
AI 决定调用 bash ──► ctx.runTool() ──► approvalPlugin 门卫安检
                                         ├─ 普通查询（如 dir / ls）──► 返回 null（直接放行）
                                         └─ 命中 DANGER_CMDS ──────► 暂停问你 (y/n)
                                                                       ├─ y ──► 返回 null（放行执行）
                                                                       └─ n ──► 返回拒绝原因给 AI（拦截）
```

打开 [code.ts](./code.ts)，最上面第 1 块就是本章新增的 `createApprovalPlugin`（用明文数组 `DANGER_CMDS` 列出需要人工点头的命令，想增删随时改）：

```ts
const DANGER_CMDS = ['rm', 'del', 'rmdir', 'mv', 'ren', 'mkdir', 'sudo', 'git push', 'curl', 'powershell', 'cmd'];
const dangerPattern = new RegExp(`(?:^|[&|;])\\s*(?:${DANGER_CMDS.map((c) => c.replace(/\s+/g, '\\s+')).join('|')})\\b|>`, 'i');

function createApprovalPlugin(ask: (prompt: string) => Promise<string>): Plugin {
  return function approvalPlugin(box: PluginBox): void {
    box.addGuard(async (name, args) => {
      if (name !== 'bash') return null;
      const cmd = String(args.command ?? '');
      if (!dangerPattern.test(cmd.replace(/2>\s*(?:nul|\/dev\/null)\b/gi, ''))) return null;
      const ans = (await ask(yellow(`[权限审批] 检测到敏感命令 "${cmd}"，允许执行吗？(y/n): `))).trim().toLowerCase();
      return ans === 'y' || ans === 'yes' ? null : `操作被用户拒绝：不允许执行敏感命令 "${cmd}"。请尊重用户决定，不要强行重试。`;
    });
  };
}
```

> **官方源码对照**：官方 `packages/core/tools/` 的工具执行管线为 `tools/pre-execute → tools/execute → tools/post-execute`，审批策略通过 `packages/interaction/user-approval/`（`ctx.approval`）派发 `approval/request` 瀑布事件征询用户决策。本章用 `d02` 预留的 `box.addGuard()` 精准复现了这一前置拦截机制。

---

下一章：[d05 · 对话回溯与分叉](../d05_session_branch/README.md) — 把聊天记录做成“像 Git 一样的对话树”，随时倒带与分叉
