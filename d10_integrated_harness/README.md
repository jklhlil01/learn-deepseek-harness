# d10 · 全功能集成 Harness

[d01](../d01_minimal_agent/README.md) → [d02](../d02_plugin_kernel/README.md) → [d03](../d03_multi_tools/README.md) → [d04](../d04_permission_hooks/README.md) → [d05](../d05_session_branch/README.md) → [d06](../d06_context_compact/README.md) → [d07](../d07_sandbox_switch/README.md) → [d08](../d08_skills_and_mcp/README.md) → [d09](../d09_self_evolve/README.md) → **d10**

> **【本章新增代码】（约 40 行）** · 全功能合体  
> **对应官方源码**：`packages/boot/app-boot/` + `packages/bundle/base/` + `packages/bundle/sdk-minimal/` + `packages/preset/agent-preset-registry/`  
> **对应官方文档**：`docs/architecture.zh.md#profile-与组合包`、`docs/subsystems/boot.zh.md`

---

## 怎么运行？

- **一键启动（推荐）**：Windows 双击 [一键启动_Windows.cmd](../一键启动_Windows.cmd)（macOS 双击 [一键启动_MacOS.command](../一键启动_MacOS.command)）；
- **或者 在终端输入**：
  ```bash
  npm run d10          # full：全功能编程 + 自我进化（默认）
  npm run d10:safe     # safe：只读安全沙箱模式
  npm run d10:minimal  # minimal：极简评估模式
  ```
- **内置指令**：`/help` | `/plugins` | `/switch sandbox` | `/tree` | `/compact`

推荐试问（体验全部能力同台零冲突联动）：
1. `/plugins` — 查看全部插件、工具与守卫同时在线
2. `现在几点了？` — 测试外部 MCP 工具
3. `/switch sandbox` — 现场切到只读沙箱
4. `/tree` — 查看完整事件树记录

---

## 为什么要引入 `PROFILES` 预设装配？

前面 `d03`～`d09` 每章只插 1～2 个插件；到了真实产品里，不同场景需要的能力完全不同——写代码时想要全套工具 + 审批 + 自我进化，给别人做只读审查时只想开安全沙箱 + 读文件，跑基准评测时只需要一个最极简的 `bash`。

如果每个场景都复制一套代码改来改去，维护成本会瞬间爆炸。官方 `deepseek-harness` 的答案是 **Profile + 组合包**：同一套插件底座和插件库，靠一份简短的预设装配表就能按需拼出 `web`、`headless`、`sdk`、`sdk-minimal` 等多种产品形态。

---

## 核心思路与关键代码

```text
启动参数 --profile <full | safe | minimal>
                 │
                 ▼ 查 PROFILES 预设套餐表
┌──────────────────────────────────────────────────────────┐
│  同一个 ctx 插件盒 + ChatTree 对话树                       │
│  ├─ 执行底座：localShellPlugin / sandboxShellPlugin       │
│  ├─ 安全门卫：approvalPlugin                              │
│  ├─ 能力工具：bash / read_file / compact / skills / mcp   │
│  └─ 自我进化：creatorPlugin（支持热写新插件）              │
└──────────────────────────────────────────────────────────┘
```

打开 [code.ts](./code.ts)，最上面第 1 块就是本章核心新增的 `PROFILES` 预设表与统一装配入口：

```ts
const PROFILES: Record<string, ProfileConfig> = {
  full:    { shell: 'local',   plugins: ['bash', 'read_file', 'approval', 'compact', 'skills', 'mcp', 'creator'], desc: '全功能编程 + 自我进化' },
  safe:    { shell: 'sandbox', plugins: ['bash', 'read_file', 'compact', 'skills'],                               desc: '只读安全沙箱模式' },
  minimal: { shell: 'local',   plugins: ['bash'],                                                                 desc: '极简评估模式' },
};

// 启动时只需按预设选好执行底座，再把列表里的插件依次装进 ctx 插件盒：
switchShell(profile.shell);
for (const name of profile.plugins) await load(name);
```

> **官方源码对照**：官方 `packages/boot/app-boot/` 负责解析具名 `profile` 与组合包层（如 `packages/bundle/base/` 共享核心与 `packages/bundle/sdk-minimal/` 极简组合包），并由 `packages/preset/agent-preset-registry/` 管理按场景组合的 agent preset。本章 40 行装配逻辑完整浓缩了这一设计。

---

恭喜通关全部 10 章！返回项目总览：[README.md](../README.md)
