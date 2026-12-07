# d09 · 自我进化（热重载）

[d01](../d01_minimal_agent/README.md) → [d02](../d02_plugin_kernel/README.md) → [d03](../d03_multi_tools/README.md) → [d04](../d04_permission_hooks/README.md) → [d05](../d05_session_branch/README.md) → [d06](../d06_context_compact/README.md) → [d07](../d07_sandbox_switch/README.md) → [d08](../d08_skills_and_mcp/README.md) → **d09** → [d10](../d10_integrated_harness/README.md)

> **【本章新增代码】（约 45 行）** · 基于 `d02`  
> **对应官方源码**：`packages/extensions/cordis-host-runner/`（`ctx.dynamicCordisRunner`）+ `packages/extensions/tool-cordis/` + `packages/boot/hmr/`（`ctx.hmr`）  
> **对应官方文档**：`docs/subsystems/extensions.zh.md`、`docs/subsystems/boot.zh.md`

---

## 怎么运行？

- **一键启动（推荐）**：Windows 双击 [一键启动_Windows.cmd](../一键启动_Windows.cmd)（macOS 双击 [一键启动_MacOS.command](../一键启动_MacOS.command)）；
- **或者 在终端输入**：
  ```bash
  npm run d09
  ```
- **内置指令**：`/plugins` | `/unload <插件名>`

推荐试问（让 AI 现场给自己造工具并马上调用）：

1. `写一个叫 calc 的加法插件并立刻加载进来` — AI 自己写文件并热加载
2. `用 calc 算一下 1234 + 5678` — 立刻调用刚写的新工具
3. `/plugins` — 查看动态自创插件列表

---

## 为什么前面一直坚持“可插拔 + 自动清账”？ 

传统写死的 Agent 想添一个新工具，必须停掉程序、人工改源码、重新编译启动。如果模型遇到一个顺手就能写成工具的重复任务，却没法自己扩展自己，能力上限就被锁死了。

正因为我们在 `d02` 把底座做成了**随时可插拔、自带清理账本**的插件盒，现在只需加一个 `creatorPlugin`，AI 就能在聊天中途给自己写出 `.mjs` 插件文件并立刻热加载进来——同名改版时自动拔掉旧版、换上新版，**全程零重启，下一秒直接能用！**

---

## 核心思路与关键代码

```text
你说“写一个叫 calc 的加法插件”
   │
   ▼
AI 调用 create_plugin ──► 写入 d09_self_evolve/plugins/calc.mjs
   │
   ▼
若已有同名旧版 ──► 先调用旧的拔掉开关 customUnplugs.get('calc')() 清掉旧工具和提示词
   │
   ▼
import('.../calc.mjs?t=时间戳') 绕过 ESM 缓存 ──► ctx.use('custom:calc', mod.default)
   │
   ▼
下一句立刻调用新造的 calc 工具！
```

打开 [code.ts](./code.ts)，最上面第 1 块就是 `creatorPlugin`。核心热重载逻辑不到 12 行：

```ts
async function hotLoadPlugin(name: string, filePath: string): Promise<string> {
  const mod = (await import(`${pathToFileURL(filePath).href}?t=${Date.now()}`)) as { default?: Plugin };
  if (typeof mod.default !== 'function') {
    throw new Error('插件文件必须导出一个默认函数：export default function (box) { ... }');
  }
  if (customUnplugs.has(name)) {
    console.log(cyan(`[热重载] 发现同名插件 "${name}"，先拔掉旧版本...`));
    customUnplugs.get(name)!(); // 先清理旧版本，防止工具冲突或残留
  }
  customUnplugs.set(name, ctx.use(`custom:${name}`, mod.default));
  return `插件 "${name}" 热加载成功！当前可用工具：[${[...ctx.tools.keys()].join(', ')}]`;
}
```

> **官方源码对照**：官方 `packages/extensions/tool-cordis/` 与 `packages/extensions/cordis-host-runner/`（`ctx.dynamicCordisRunner`）让 Agent 在运行时动态创建、检查并挂载 Cordis 插件，配合 `packages/boot/hmr/`（`ctx.hmr`）实现模块与配置热重载。本章用纯 Node 原生动态 `import()` + `?t=时间戳` 零依赖还原了这一自我进化闭环。

---

终章：[d10 · 全功能集成 Harness](../d10_integrated_harness/README.md) — 把前面所有 8 个插件合体，并用预设表一键装配不同形态的助手