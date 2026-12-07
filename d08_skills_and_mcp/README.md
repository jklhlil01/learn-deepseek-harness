# d08 · Skills 与 MCP

[d01](../d01_minimal_agent/README.md) → [d02](../d02_plugin_kernel/README.md) → [d03](../d03_multi_tools/README.md) → [d04](../d04_permission_hooks/README.md) → [d05](../d05_session_branch/README.md) → [d06](../d06_context_compact/README.md) → [d07](../d07_sandbox_switch/README.md) → **d08** → [d09](../d09_self_evolve/README.md) → [d10](../d10_integrated_harness/README.md)

> **【本章新增代码】（约 65 行）** · 基于 `d02`  
> **对应官方源码**：`packages/skill/skill-filesystem/` + `packages/skill/tool-skill/`（`ctx.skills`）+ `packages/mcp/mcp-client/` + `packages/mcp/mcp-manager/`（`ctx.mcpManager`）  
> **对应官方文档**：`docs/subsystems/skills.zh.md`、`docs/subsystems/mcp.zh.md`

---

## 怎么运行？

- **一键启动（推荐）**：Windows 双击 [一键启动_Windows.cmd](../一键启动_Windows.cmd)（macOS 双击 [一键启动_MacOS.command](../一键启动_MacOS.command)）；
- **或者 在终端输入**：
  ```bash
  npm run d08
  ```
- **内置指令**：`/plugins` | `/prompt` | `/unload <bash|skills|mcp>` | `/load <名>`

推荐试问（实测外部 MCP 工具 + 按需读取技能手册 + 热关子进程）：
1. `现在几点了？` — 调用外部 MCP 工具进程
2. `按 git_commit 规范写一条提交信息：新增启动器` — 按需加载技能手册
3. `/unload mcp` — 关闭外部 MCP 进程并移除工具
4. `/plugins` — 确认 MCP 工具已干净消失

---

## 为什么 Skills 和 MCP 在这里只是两个普通插件？

真实项目里扩展 AI 能力最常遇到两类需求：一是把团队的规范手册（如代码审查、提交规范）教给 AI，但如果把几十份文档全塞进系统提示词，既浪费 Token 又分散注意力；二是接入社区现成的 **MCP（Model Context Protocol）外部工具进程**，不用自己重造轮子。

在 `d02` 的插件盒上，**底座一字不改**，把 Skills 索引和 MCP 客户端各自写成普通插件即可插进来——拔掉 `mcp` 插件时，连带外部子进程也会通过 `box.onCleanup()` 自动关闭，绝不留僵尸进程。

---

## 核心思路与关键代码

本章自带两个零依赖配套演示文件：[skills/](./skills/)（含 `code_review.md`、`git_commit.md`）与 [mcp_server.mjs](./mcp_server.mjs)（通过标准输入输出 JSON-RPC 提供 `mcp_now` 和 `mcp_word_count` 两个外部工具）。

```text
skillPlugin ──► 启动时只把技能标题目录注进提示词 + 注册 load_skill 按需读全文
mcpPlugin   ──► spawn 启动 mcp_server.mjs ──► rpc('tools/list') 自动发现并注册外部工具
                └─ box.onCleanup(() => proc.kill())：/unload mcp 时子进程自动关闭！
```

打开 [code.ts](./code.ts)，最上面第 1 块就是 `skillPlugin` 与 `startMcpPlugin`。MCP 挂载与自动回收的核心不到 15 行：

```ts
const listRes = (await rpc('tools/list')) as { tools: McpRemoteTool[] };

return function mcpPlugin(box: PluginBox): void {
  // 拔掉 MCP 插件时，顺手把外部子进程也一起关掉！
  box.onCleanup(() => { proc.kill(); console.log(`  ↳ ${purple('-清理进程: 已关闭外部 MCP 子进程')}`); });
  for (const rt of listRes.tools) {
    box.addTool(rt.name, {
      definition: { type: 'function', function: { name: rt.name, description: `[MCP] ${rt.description}`, parameters: rt.inputSchema } },
      async execute(args) {
        const res = (await rpc('tools/call', { name: rt.name, arguments: args })) as { content: Array<{ text: string }> };
        return res.content.map((x) => x.text).join('\n');
      },
    });
  }
};
```

> **官方源码对照**：官方 `packages/skill/skill-filesystem/` 扫描本地技能文件注册到 `ctx.skills`，由 `packages/skill/tool-skill/` 渲染精简目录并按需加载全文；外部 MCP 服务由 `packages/mcp/mcp-manager/` 与 `packages/mcp/mcp-client/` 统一拉起、发现工具并在插件卸载时回收连接。

---

下一章：[d09 · 自我进化（热重载）](../d09_self_evolve/README.md) — 让 AI 现场给自己写一个新插件并立刻热加载使用
