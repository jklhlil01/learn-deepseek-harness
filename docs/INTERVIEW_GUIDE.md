# AI Agent 工程师高频面试题 & 源码级回答指南（基于 DeepSeek Harness 10 章实战）

> **模型是大脑，Harness 是躯体与手脚。**
> 这份指南面向正在准备 **AI Agent 开发 / 大模型应用工程师 / Coding Agent 架构岗位** 面试的开发者。每一道高频面试题都直接对应本仓库可实跑的 TypeScript 源码与官方 [`deepseek-ai/deepseek-harness`](https://github.com/deepseek-ai/deepseek-harness) 真实设计。
>
> - 💻 **免 API Key 在线模拟终端**：[https://jklhlil01.github.io/learn-deepseek-harness/](https://jklhlil01.github.io/learn-deepseek-harness/)
> - 🎨 **交互式架构可视化图解站**：[https://jklhlil01.github.io/learn-deepseek-harness/guide/](https://jklhlil01.github.io/learn-deepseek-harness/guide/)

---

## 面试题 1：真正的 AI Agent 和普通 Workflow（如 Dify / 固定流程图）本质区别是什么？

- **直击本质的回答**：
  - 固定工作流是“人类用代码把每一步分支写死”，模型只是其中一个填空节点；
  - 真正的 Coding Agent（如 DeepSeek Harness、Claude Code、Codex）遵循 **Model + Harness** 分层：人类不硬写“智能”，只提供一个极简的 **`while (true)` 工具调用主循环**，让模型自己决定何时调工具、调哪个工具、读到报错后如何自修正、何时结束。
- **本仓库源码佐证**：[d01_minimal_agent/code.ts](../d01_minimal_agent/code.ts)（仅 ~85 行核心代码跑通 OpenAI 协议 `tool_calls` 闭环 + 异常回滚）。

---

## 面试题 2：当 Agent 的工具、Prompt、钩子越来越多，如何避免代码耦合和内存/进程泄漏？

- **直击本质的回答**：
  - DeepSeek Harness 底层采用 **Cordis 风格的插件作用域（Plugin Scope）**：任何能力（工具、提示词段、审批门卫、外部 MCP 子进程）都通过 `ctx.use(name, plugin)` 挂载。
  - 每个插件挂载时都会自动记录一份 **LIFO（后进先出）清理账本** 并返回一个 `unplug()` 开关。对话中途卸载某个插件时，系统按**倒序**自动回收它的子进程、门卫、工具和对应的 System Prompt 段落——保证“不改主循环一行代码、拔掉不留任何垃圾”。
- **本仓库源码佐证**：[d02_plugin_kernel/code.ts](../d02_plugin_kernel/code.ts)（35 行核心插件盒）、[d03_multi_tools/code.ts](../d03_multi_tools/code.ts)（动态 System Prompt 同步拼接）。
- **交互演示**：打开 [插件盒热插拔实验室](https://jklhlil01.github.io/learn-deepseek-harness/guide/#plugin-box) 直观演示 LIFO 倒序回收。

---

## 面试题 3：如何防止 Agent 误删生产文件或执行高危命令？（Agent 安全性设计）

- **直击本质的回答（双层防线）**：
  1. **逻辑层（Human-in-the-Loop 前置审批门卫）**：在工具执行管线（`pre-execute`）插入拦截门卫，命中高危规则（如 `rm` / `del` / `mkdir` / `git push`）时暂停循环向人类请求 `y/n` 确认；人类拒绝时把拒绝原因作为 `role: "tool"` 喂回模型，让模型改用安全方案。
  2. **执行层（能力 Seam 解耦 + 安全沙箱隔离）**：把上层 `bash` 工具与底层执行器（`shell:local` vs `shell:sandbox`）通过接口解耦。切换到只读沙箱后，上层 `bash` 代码一字不改，但所有写/删/越界命令在底层一律被拦截。
- **本仓库源码佐证**：[d04_permission_hooks/code.ts](../d04_permission_hooks/code.ts)、[d07_sandbox_switch/code.ts](../d07_sandbox_switch/code.ts)。

---

## 面试题 4：为什么生产级 Agent 不用普通数组存历史，而是用「事件树（Session Tree）」？

- **直击本质的回答**：
  - 线性数组一旦 AI 改错方向或上下文被污染，你只能删记录重来，丢失探索过程；
  - 用 **Append-Only（只追加不删改）的树结构 `ChatTree`** 管理每条消息，就像 Git 一样：
    - `/rewind <nodeId>`：把当前分支的 `HEAD` 指针拉回历史节点，跳过走偏的路径，同时保留原记录备查；
    - `/fork <branch> <nodeId>`：从任意历史节点长出平行分支对比多套方案，各分支上下文互不污染。
- **本仓库源码佐证**：[d05_session_branch/code.ts](../d05_session_branch/code.ts)。
- **交互演示**：打开 [多分支对话树交互图](https://jklhlil01.github.io/learn-deepseek-harness/guide/#chat-tree)。

---

## 面试题 5：长对话和超大工具输出撑爆上下文窗口（Context Window）怎么办？（Context Engineering 高频必考！）

- **直击本质的回答（Spill + Compaction 组合拳）**：
  1. **工具输出溢出落盘（Spill / `ctx.spillStore`）**：当单次工具输出超过阈值（如 1500～2000 字），不直接塞进 `messages[]`，而是自动写入磁盘文件（如 `spill/out_1_bash.txt`），只把前 300 字预览和文件名给模型；模型需要细节时再调 `read_spill(file, offset)` 分段翻看。
  2. **非破坏性上下文压缩（Compaction / `/compact`）**：在 `ChatTree` 上追加一个 **`★ 压缩摘要` 节点**。下次调用 `getHistory()` 时，从 `HEAD` 往回走到最近的摘要节点就截断发送——**既立省 70%～85% Token，又保证树上旧历史一条不丢**！
- **本仓库源码佐证**：[d06_context_compact/code.ts](../d06_context_compact/code.ts)。

---

## 面试题 6：Skills 和 MCP（Model Context Protocol）有什么区别？分别解决什么问题？

- **直击本质的回答**：
  - **Skills（渐进式技能披露）**：解决“团队规范/SOP 太长、全塞进 System Prompt 既贵又干扰注意力”的问题。启动时只把几行技能目录放进 Prompt，模型遇到对应任务再按需调用 `load_skill` 读取完整 Markdown 规范。
  - **MCP（Model Context Protocol）**：解决“工具生态跨语言、跨进程解耦”的问题。通过标准 **stdio JSON-RPC** 协议连接外部独立进程（Python / Go / Node.js 均可），动态发现工具列表并在插件卸载时由清理账本自动终止子进程。
- **本仓库源码佐证**：[d08_skills_and_mcp/code.ts](../d08_skills_and_mcp/code.ts)、[d08_skills_and_mcp/mcp_server.mjs](../d08_skills_and_mcp/mcp_server.mjs)。

---

## 面试题 7：Agent 如何实现「自我进化（Self-Evolving）」与多环境 Profile 装配？

- **直击本质的回答**：
  - **运行时自我进化**：给模型提供 `create_plugin` 工具，允许它编写符合接口的 `.mjs` 插件落盘，并通过 ESM 动态 `import()` 热加载进 `ctx.use()`。因为主循环每轮动态读取 `ctx.tools`，AI 无需重启进程就能在同一轮对话里调用自己刚造好的新工具，且同样支持 `/unload` 干净卸载。
  - **Profile 声明式装配**：同一套插件底座，通过一份声明式预设表（`full` / `safe` / `minimal`）即可按场景拼出全功能研发助手、只读审计沙箱或极简评测 Agent。
- **本仓库源码佐证**：[d09_self_evolve/code.ts](../d09_self_evolve/code.ts)、[d10_integrated_harness/code.ts](../d10_integrated_harness/code.ts)。

---

## 简历项目写法模板（可直接参考）

> **基于 DeepSeek Harness 架构的模块化 TypeScript AI Coding Agent 内核**
> - 设计并实现零外部框架依赖的 **Plugin Scope 插件内核（`ctx.use` + LIFO 清理账本）**，实现工具池、动态 System Prompt、前置审批钩子与外部子进程的运行时热插拔与零泄漏回收。
> - 实现 **Append-Only 对话事件树（`ChatTree`）** 及 **Spill 落盘 + 非破坏性 `/compact` 摘要压缩**机制，支持 `/rewind` 回溯与 `/fork` 多分支探索，将长上下文 Token 消耗降低 70%+。
> - 通过 **Capability Seam** 解耦 Shell 执行层，实现本机模式与只读安全沙箱一键热切；接入 **Progressive Skills**、**stdio JSON-RPC MCP** 与动态 `import()` **自进化插件热重载**。

---

👉 返回 [中文首页 README.md](../README.md) · [English README_EN.md](../README_EN.md) · [官方源码包对照地图 ARCHITECTURE_MAP.md](./ARCHITECTURE_MAP.md)
