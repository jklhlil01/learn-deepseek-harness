# d02 · 插件内核（最核心！）

[d01](../d01_minimal_agent/README.md) → **d02** → [d03](../d03_multi_tools/README.md) → [d04](../d04_permission_hooks/README.md) → [d05](../d05_session_branch/README.md) → [d06](../d06_context_compact/README.md) → [d07](../d07_sandbox_switch/README.md) → [d08](../d08_skills_and_mcp/README.md) → [d09](../d09_self_evolve/README.md) → [d10](../d10_integrated_harness/README.md)

> **【本章新增代码】（约 35 行）** · 基于 `d01` · **学完这章，就学会了 DeepSeek Harness 70%**  
> **对应官方源码**：Cordis 插件框架 + `packages/core/scope/` + `packages/core/tools/`（`ctx.tools`）+ `packages/core/system-prompt/`（`ctx.systemPrompt`）  
> **对应官方文档**：`docs/cordis-primer.zh.md`、`docs/architecture.zh.md`

---

## 怎么运行?

- **一键启动（推荐）**：Windows 双击 [一键启动_Windows.cmd](../一键启动_Windows.cmd)（macOS 双击 [一键启动_MacOS.command](../一键启动_MacOS.command)）；
- **或者 在终端输入**：
  ```bash
  npm run d02
  ```
- **内置指令**：`/plugins` | `/prompt` | `/unload bash` | `/load bash`

推荐试问（按顺序走完一遍热插拔闭环）：

1. `/unload bash` — 热卸载终端工具
2. `列出当前目录` — 验证 AI 已失去终端能力
3. `/load bash` — 再热加载回来
4. `列出当前目录` — 验证终端能力已恢复

---

## 为什么要做插件内核？

在 `d01` 里，提示词和工具都是直接写死塞进普通对象 `ctx` 的：装上去容易，想在运行中途卸掉某个功能却很麻烦——工具删漏了、提示词还残留着，或者子进程忘了关，系统很快就会变成一团乱麻。

官方 `deepseek-harness` 的第一设计原则就是 **“一切皆插件（Everything is a Plugin）”**：底层基于 Cordis 框架，所有注册都是**可逆的副作用**——装插件时自动记账，拔插件时自动把工具、提示词、门卫和收尾资源一起清干净，不留任何垃圾。

---

## 核心思路与关键代码

```text
const unplug = ctx.use('bash', bashPlugin)   // 插上插件，拿到一个“拔掉开关”
        │
        ├─ box.addPrompt(...)   加提示词，自动记进“清理账本”
        ├─ box.addTool(...)     加工具，  自动记进“清理账本”
        ├─ box.addGuard(...)    加门卫，  自动记进“清理账本”
        └─ box.onCleanup(...)   登记自定义收尾动作（如关子进程）
                                              │
调用 unplug() ◄───────────────────────────────┘
        └─ 倒序执行账本里的清理动作：工具、提示词、门卫一起消失，主循环一字不改！
```

查看完整代码：[code.ts](./code.ts)（结构顺序与 `d01` 完全一致，只原地升级了第 3 块 `ctx`）。核心插件盒仅 30 余行：

```ts
use(name: string, plugin: Plugin): () => void {
  const cleanups: Array<() => void> = []; // 这个插件专属的“清理账本”
  plugin({
    addPrompt: (id, text) => {
      this.prompts.set(id, text);
      cleanups.push(() => this.prompts.delete(id));
    },
    addTool: (toolName, tool) => {
      this.tools.set(toolName, tool);
      cleanups.push(() => this.tools.delete(toolName));
    },
    addGuard: (guard) => {
      this.guards.add(guard);
      cleanups.push(() => this.guards.delete(guard));
    },
    onCleanup: (fn) => cleanups.push(fn),
  });
  return () => { while (cleanups.length) cleanups.pop()?.(); }; // 返回“拔掉开关”
}
```

> **官方源码对照**：官方通过 Cordis（`docs/cordis-primer.zh.md`）管理插件作用域与可逆副作用（`ctx.effect` / `fiber.dispose()`），配合 `packages/core/tools/`（`ctx.tools`）和 `packages/core/system-prompt/`（`ctx.systemPrompt`）实现工具与提示词的自动回收。本章将其浓缩成直观的“清理账本 + 拔掉开关”，从本章起底座彻底定型。

---

下一章：[d03 · 多工具与动态提示词](../d03_multi_tools/README.md) — 在定型底座上新插一个读文件插件，验证工具与提示词自动同步增删