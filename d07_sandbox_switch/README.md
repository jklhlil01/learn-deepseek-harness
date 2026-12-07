# d07 · 安全沙箱（一键切换）

[d01](../d01_minimal_agent/README.md) → [d02](../d02_plugin_kernel/README.md) → [d03](../d03_multi_tools/README.md) → [d04](../d04_permission_hooks/README.md) → [d05](../d05_session_branch/README.md) → [d06](../d06_context_compact/README.md) → **d07** → [d08](../d08_skills_and_mcp/README.md) → [d09](../d09_self_evolve/README.md) → [d10](../d10_integrated_harness/README.md)

> **【本章新增代码】（约 45 行）** · 基于 `d02`  
> **对应官方源码**：`packages/shell/shell/`（`ctx.shell`）+ `packages/shell/bash-local/` + `packages/shell/bash-sandbox/` + `packages/sandbox/sandbox-policy/`（`ctx.sandbox`）  
> **对应官方文档**：`docs/capability-seams.zh.md`、`docs/subsystems/shell.zh.md`、`docs/subsystems/sandbox.zh.md`

---

## 怎么运行？

- **一键启动（推荐）**：Windows 双击 [一键启动_Windows.cmd](../一键启动_Windows.cmd)（macOS 双击 [一键启动_MacOS.command](../一键启动_MacOS.command)）；
- **或者 在终端输入**：
  ```bash
  npm run d07
  ```
- **内置指令**：`/switch sandbox` | `/switch local` | `/prompt`

推荐试问（体验现场切到只读沙箱）：
1. `/switch sandbox` — 切到只读安全沙箱
2. `在 d07_sandbox_switch 下创建文件夹 tmp_sbx` — 观察写操作被沙箱拦截
3. `列出当前目录` — 只读查询正常放行

---

## 为什么要把“工具”和“底层执行”拆开？

在 `d02` 里，`bash` 工具内部直接写死了本机 `execSync`。如果今天想让 AI 在本机自由读写，明天想让它进“只读沙箱”只准看代码不准改，后天还想连 SSH 远程服务器跑命令，难道每次都要重写一遍 `bash` 工具？

官方 `deepseek-harness` 用 **能力 Seam（接口 / 提供方 / 消费方三层解耦）** 彻底解决了这个问题：上层 `bash` 工具只依赖统一的 `ShellProvider` 接口，底层本机与沙箱各自做成插件，运行中一键拔旧插新，**上层工具一行代码不用改**。

---

## 核心思路与关键代码

```text
bashPlugin（上层消费方，只调 activeShell.exec(cmd)，一字不改）
      │
      ▼ 依赖统一接口 ShellProvider
┌───────────────────────────────┐
│  localShellPlugin  （本机底座） │  ◄── /switch local / sandbox 一键热切换
│  sandboxShellPlugin（只读沙箱） │      （拔掉旧底座时，旧提示词也自动清干净！）
└───────────────────────────────┘
```

打开 [code.ts](./code.ts)，最上面第 1 块就是两套执行底座插件与热切换逻辑：

```ts
function sandboxShellPlugin(box: PluginBox): void {
  const provider: ShellProvider = {
    mode: 'sandbox',
    exec(cmd) {
      const head = cmd.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
      if (!SANDBOX_ALLOW.has(head) || SANDBOX_FORBID.test(cmd)) {
        return `【只读沙箱拦截】禁止执行写操作、删除、重定向或越界命令："${cmd}"。当前仅允许只读查询。`;
      }
      return rawExec(cmd);
    },
  };
  activeShell = provider;
  box.addPrompt('shell_mode', '当前终端运行在【只读安全沙箱】，只允许查询类命令，禁止写文件或删除操作。');
  box.onCleanup(() => { if (activeShell === provider) activeShell = null; });
}

const switchShell = (target: string) => {
  unplugShell?.(); // 先拔掉旧底座（旧提示词自动清理）
  unplugShell = ctx.use(`shell:${target}`, shellPlugins[target]); // 再插上新底座
};
```

> **官方源码对照**：官方 `packages/shell/shell/` 定义 `ctx.shell` 接口（Service Definition），`packages/shell/bash-local/` 与 `packages/shell/bash-sandbox/`（配合 `packages/sandbox/sandbox-local/` 与 `sandbox-policy`）分别作为可替换提供方（Service Provider），`packages/shell/tool-bash/` 作为消费方（Consumer）完全感知不到底层切换。

---

下一章：[d08 · Skills 与 MCP](../d08_skills_and_mcp/README.md) — 把按需技能手册和外部 MCP 工具进程也做成普通插件
