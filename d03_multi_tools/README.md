# d03 · 多工具与动态提示词

[d01](../d01_minimal_agent/README.md) → [d02](../d02_plugin_kernel/README.md) → **d03** → [d04](../d04_permission_hooks/README.md) → [d05](../d05_session_branch/README.md) → [d06](../d06_context_compact/README.md) → [d07](../d07_sandbox_switch/README.md) → [d08](../d08_skills_and_mcp/README.md) → [d09](../d09_self_evolve/README.md) → [d10](../d10_integrated_harness/README.md)

> **【本章新增代码】（约 15 行）** · 基于 `d02`  
>   **对应官方源码**：`packages/fs/tool-fs/` + `packages/fs/fs-local/`（`ctx.fs`）+ `packages/core/system-prompt/`（`ctx.systemPrompt`）  
>   **对应官方文档**：`docs/subsystems/filesystem.zh.md`、`docs/subsystems/system-prompt.zh.md`

---

## 怎么运行？

- **一键启动（推荐）**：Windows 双击 [一键启动_Windows.cmd](../一键启动_Windows.cmd)（macOS 双击 [一键启动_MacOS.command](../一键启动_MacOS.command)）；
- **或者 在终端输入**：
  ```bash
  npm run d03
  ```
- **内置指令**：`/plugins` | `/prompt` | `/unload <名>` | `/load <名>`

推荐试问（验证工具与提示词自动联动）：
1. `/prompt` — 查看同时包含 `bash` 和 `read_file` 的提示词
2. `/unload bash` — 只卸掉 `bash`
3. `/prompt` — 验证提示词里 `bash` 已自动消失
4. `读一下 package.json，告诉我版本号` — 验证 `read_file` 依然正常

---

## 为什么要加专用文件工具 + 动态提示词？

只靠 `bash` 读文件时，AI 得自己拼 `type` 或 `cat` 命令，既容易受 Windows/macOS 差异和编码乱码影响，也缺乏工作区越界保护。

更重要的是，如果把所有工具说明写死成一大段静态系统提示词，一旦中途关掉某个工具，提示词里还留着它的说明，AI 就会反复尝试调用不存在的工具。让每个插件自己管理“工具 + 对应的说明片段”，插拔时两者自动同步增删，提示词永远和当前能力一致。

---

## 核心思路与关键代码

```text
每轮对话前实时拼接系统提示词：
  systemPrompt = base（基础身份） + bash（bashPlugin 注入） + read_file（readFilePlugin 注入）
                                      ▲
                       /unload bash 时只抽走这一段，read_file 毫发无损！
```

打开 [code.ts](./code.ts)，最上面第 1 块就是本章全部新代码——仅 12 行的 `readFilePlugin`（从本章起用底部 `makeTool` 省掉 OpenAI 原始 JSON Schema 的 4 层嵌套）：

```ts
function readFilePlugin(box: PluginBox): void {
  box.addPrompt('read_file', '读取文件内容时优先使用 read_file 工具，而不是用终端命令打印文件。');
  box.addTool('read_file', makeTool('read_file', '读取当前项目内的文本文件内容。', { path: '相对文件路径' }, (args) => {
    const rel = String(args.path ?? '');
    const full = resolve(process.cwd(), rel);
    if (!full.startsWith(resolve(process.cwd()))) return '已拦截：不能读取当前项目以外的文件。';
    if (!existsSync(full)) return `找不到文件：${rel}`;
    return readFileSync(full, 'utf-8').slice(0, 6000);
  }));
}
```

> **官方源码对照**：官方 `packages/fs/tool-fs/` 通过 `ctx.fs`（默认由 `packages/fs/fs-local/` 实现）提供受工作区边界保护的 `read`/`write`/`edit` 工具，并向 `packages/core/system-prompt/`（`ctx.systemPrompt`）注册作用域提示词片段——插件一卸载，工具与提示词片段自动同步回收。

---

下一章：[d04 · 权限与审批](../d04_permission_hooks/README.md) — 不改主循环和 `bash`，只插一道门卫拦住敏感命令
