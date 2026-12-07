# d01 · 最小可对话 Agent

**d01** → [d02](../d02_plugin_kernel/README.md) → [d03](../d03_multi_tools/README.md) → [d04](../d04_permission_hooks/README.md) → [d05](../d05_session_branch/README.md) → [d06](../d06_context_compact/README.md) → [d07](../d07_sandbox_switch/README.md) → [d08](../d08_skills_and_mcp/README.md) → [d09](../d09_self_evolve/README.md) → [d10](../d10_integrated_harness/README.md)

> **【本章核心代码】（约 85 行）** ·  **学完这章，就学会了 DeepSeek Harness 50%** 。  
>   **对应官方源码**：`packages/core/agent-loop/`（`ctx.agentLoop`）+ `packages/llm/llm/`（`ctx.llm`）+ `packages/shell/tool-bash/` ·  
>   **对应官方文档：**`docs/subsystems/core.zh.md`、`docs/subsystems/llm-streaming.zh.md`

---

## 怎么运行？

### **将"[.env.example](../.env.example)"复制为 .env , 填入你的 API Key。**

- **一键启动（推荐）**：Windows 双击 [一键启动\_Windows.cmd](../一键启动_Windows.cmd)（macOS 双击 [一键启动\_MacOS.command](../一键启动_MacOS.command)）；
- **或者 在终端输入**：
  ```bash
  npm run d01
  ```
- **内置指令**：无（直接打字对话）

推荐试问（直接复制输入）：

1. `列出当前目录有哪些文件` — 看 AI 自动调用 `bash` 命令
2. `看看 package.json 里有哪些脚本` — 继续用命令读取项目信息

---

## 为什么要先写一个最小 Agent？

直接去读官方 `deepseek-harness` 仓库的几十个包很容易迷路，因为真实工程把模型调用、工具执行、会话持久化、UI 通信拆成了很多独立插件。

其实再庞大的智能体框架，最底层的发动机永远只有一件事：**把聊天记录发给大模型 → 模型决定要不要调工具 → 跑完工具把结果塞回聊天记录 → 循环直到给出最终回答。** 本章严格提炼官方 `agent-loop`、`llm` 与 `tool-bash` 的核心主循环，并提前把提示词、工具和模型装进普通盒子 `ctx`，让你下一章几乎不改代码就能无缝升级到插件内核。

---

## 核心思路与关键代码

```text
用户输入 ──► 拼装 messages ──► ctx.llm() 调大模型 ──► 模型要调工具吗？
                                                       ├─ 要 ──► ctx.runTool() 跑 bash ──► 结果塞回 messages（继续循环）
                                                       └─ 不要 ─► 打印 [AI 回复]
```

查看完整代码：[code.ts](./code.ts)（本章刻意保留了 OpenAI 原始工具 JSON 格式，方便你看清底层长相）。核心主循环只有不到 20 行：

```ts
async function runTurn(messages: Message[]): Promise<string> {
  messages[0] = { role: 'system', content: [...ctx.prompts.values()].join('\n') };
  while (true) {
    const toolDefs = [...ctx.tools.values()].map((t) => t.definition);
    const reply = await ctx.llm(messages, toolDefs); // 1. 问大模型下一步干嘛
    messages.push(reply);
    if (!reply.tool_calls?.length) return reply.content ?? ''; // 2. 不用调工具了 -> 直接回答

    for (const tc of reply.tool_calls) { // 3. 执行工具，把结果喂回模型继续循环
      const args = JSON.parse(tc.function.arguments || '{}') as Args;
      const out = await ctx.runTool(tc.function.name, args);
      messages.push({ role: 'tool', tool_call_id: tc.id, content: out });
    }
  }
}
```

> **官方源码对照**：官方 `packages/core/agent-loop/` 通过 `step/start → llm/stream → tool/call → tool/result → step/end` 驱动同一套循环，模型调用经 `packages/llm/llm/`（`ctx.llm`）解耦，终端命令由 `packages/shell/tool-bash/` 提供。本章将其提炼为最直白的单文件骨架，原理完全一致。

---

下一章：[d02 · 插件内核（最核心！）](../d02_plugin_kernel/README.md) — 把普通盒子 `ctx` 原地升级成可随时插拔的插件盒