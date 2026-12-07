<div align="center">

# Learn DeepSeek Harness — 从零手写一个真正的 AI Agent 内核

**简体中文** · [English](./README_EN.md)

[![Live Terminal Simulator](https://img.shields.io/badge/💻_在线模拟终端-免_API_Key_即开即玩-10b981?style=for-the-badge)](https://jklhlil01.github.io/learn-deepseek-harness/)
[![Interactive Visual Guide](https://img.shields.io/badge/🎨_交互式可视化实验室-插件盒_&_对话树_&_Diff-38bdf8?style=for-the-badge)](https://jklhlil01.github.io/learn-deepseek-harness/guide/)

[![GitHub Stars](https://img.shields.io/github/stars/jklhlil01/learn-deepseek-harness?style=flat-square&logo=github&color=fbbf24)](https://github.com/jklhlil01/learn-deepseek-harness/stargazers)
[![Live Deploy](https://img.shields.io/github/actions/workflow/status/jklhlil01/learn-deepseek-harness/pages.yml?style=flat-square&label=Pages_Deploy)](https://jklhlil01.github.io/learn-deepseek-harness/)
[![Release](https://img.shields.io/github/v/release/jklhlil01/learn-deepseek-harness?style=flat-square&color=10b981)](https://github.com/jklhlil01/learn-deepseek-harness/releases)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)](./tsconfig.json)
[![Node.js](https://img.shields.io/badge/Node.js-22.6+-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Official Mapped](https://img.shields.io/badge/Official_Source-deepseek--harness_1:1-6366f1?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square)](./LICENSE)

<p>
  <strong>模型是大脑，Harness 是躯体与手脚。</strong><br/>
  10 章渐进式 TypeScript 教程 · 每章仅 15～85 行核心代码 · 100% 严格对照 DeepSeek 官方开源项目 <code>deepseek-ai/deepseek-harness</code> 真实源码提炼
</p>

</div>

---

## 免装环境、免 API Key：打开浏览器 3 秒立刻玩！

不用 `git clone`，不用花钱买 Key，直接点下面两个独立在线地址体验全套 10 章流程与底层原理：

| 独立在线体验入口 | 你能玩到什么？ | 预览效果 |
| --- | --- | --- |
| **💻 [在线 Win11 一键启动模拟终端（主站）](https://jklhlil01.github.io/learn-deepseek-harness/)** | 1:1 仿真 Windows 11 Terminal，完整敲一遍 d01～d10 全部命令、审批 `y/n`、对话树、沙箱、MCP 与 AI 自我进化，响应 ≤ 5 秒 | <img src="./docs/assets/preview-terminal.png" alt="Win11 一键启动模拟终端" width="460" /> |
| **🎨 [交互式架构可视化图解站（副站）](https://jklhlil01.github.io/learn-deepseek-harness/guide/)** | 4 大交互实验室：**插件盒热插拔 + 模拟实测**、**多分支对话树 & `/compact` 压缩图**、**Agent 循环步进器**、**10 章真实源码自动 Diff** | <img src="./docs/assets/preview-guide.png" alt="交互式可视化图解站" width="460" /> |

<details>
<summary>📸 点击展开更多交互实验室高清预览（插件盒热插拔 / 多分支对话树 & 上下文压缩）</summary>
<br/>
<table>
  <tr>
    <td><img src="./docs/assets/preview-pluginbox.png" alt="插件盒热插拔实验室" /></td>
    <td><img src="./docs/assets/preview-chattree.png" alt="多分支对话树与压缩交互图" /></td>
  </tr>
  <tr>
    <td align="center"><b>实验室 01：ctx 插件盒热插拔 + 模拟拦截测试</b></td>
    <td align="center"><b>实验室 02：多分支 ChatTree + Spill / Compact 省 80% Token</b></td>
  </tr>
</table>
</details>

---

## 为什么学 Agent，看这一套就够了？

> **智能（Agency）来自模型训练，但真正能干活的 Agent 产品 = 模型 + Harness。**
>
> 模型是大脑，Harness 是躯体与手脚。
> **本仓库用 10 章、每章仅 15～85 行核心大白话 TypeScript，带你从零亲手为大模型造出这副躯体与手脚——严格对照 DeepSeek 官方开源项目 [`deepseek-ai/deepseek-harness`](https://github.com/deepseek-ai/deepseek-harness) 真实源码提炼，零门槛、可实跑、一脉相承。**

过去两年，“Agent（智能体）”这个词几乎被各种拖拽式工作流和脆弱的 Prompt 拼接库用烂了。很多人拉了一堆节点图、写了几十层 `if-else`，结果做出来的依然是一台稍微换个需求就卡死的“伪 Agent”。

无论你看 Anthropic 的 Claude Code、OpenAI 的 Codex，还是 DeepSeek 开源的 **DeepSeek Harness（`dsh`）**，真正改变软件工程的顶级 Agent 产品都遵循同一个铁律：

> **不要试图用代码去硬写“智能”，而是为模型搭建一个它能自由感知、行动、受控、甚至自我进化的世界——这个世界，就是 Harness。**

```text
一个真正能落地的生产级 Agent Harness =
    1. 一个极简 Agent 主循环          （模型决定何时调工具、何时收工）
  + 2. 一切皆插件的热插拔内核         （装得上去，就能不留垃圾地拔下来）
  + 3. 多工具与动态提示词             （工具和说明书永远同步增删）
  + 4. 权限门卫与人工审批             （敏感操作先问 y/n，不改主循环一行代码）
  + 5. 像 Git 一样的对话事件树        （只追加不删改，随时倒带与平行分叉）
  + 6. 超长落盘与上下文压缩           （聊再久也不撑爆窗口，旧记录一条不丢）
  + 7. 能力 Seam 解耦与沙箱一键切换    （本机 / 只读沙箱现场热切，上层工具零改动）
  + 8. Skills 技能手册与 MCP 外部生态 （按需读规范 + 接入外部独立工具进程）
  + 9. 自我进化热重载                 （AI 对话中途自己写插件，不重启立刻能用）
  + 10. Profile 场景预设装配          （一套底座，按需拼出 full / safe / minimal）
```

**这 10 块拼图，就是当今全球最前沿 Agent 工程的全部精髓，也是 DeepSeek Harness 最核心的架构灵魂。**

把这 10 章亲手跑通、读透，你会发现：**不管是 Claude Code、Codex 还是任何自研 Agent 框架，底层的秘密你全都一眼看穿；再回头去翻官方几百个文件的庞大源码，你也再也不会发怵。**

---

## 为什么你一定能学得会？（专为新手打造的 4 大零压力设计）

很多人想学 Agent，一打开官方仓库看到几十个包、几百个文件就直接劝退。这个教程就是为了**彻底消除你的畏难情绪**而设计的：

1. **100% 源自官方真实源码，绝非玩具伪代码**
   - 每一章都严格对应 `deepseek-ai/deepseek-harness` 官方仓库里的真实包目录（`packages/...`）、核心服务（`ctx.*`）与官方架构文档（`docs/subsystems/*.zh.md`），不是拍脑袋编的 Demo，学完可直接对照官方源码进阶深造。
2. **极度克制的代码量，循序渐进无痛递进**
   - **学完第 1 章（约 85 行）**：你就掌握了 DeepSeek Harness **50%**；
   - **学完第 2 章（新增约 35 行）**：底座彻底定型，你就掌握了 DeepSeek Harness **70%**；
   - **第 3～10 章**：每章只聚焦 **1 个核心能力**，**新增代码仅 15～75 行**，并且**直接放在文件最上面第一屏**——打开文件第一眼就是本章重点，学过的固定底座和 TypeScript 类型声明都收在下半区，随时可以跳过！
3. **全程说人话、零外部运行时依赖、全部真 API 实跑**
   - 拒绝晦涩术语和多层类套娃；
   - 没有任何离线假 Mock 代码，不装任何重型框架。
   - 每一章都是真正能连大模型、真敲终端命令干活的活生生的 Agent。
4. **双击一键启动，3 分钟跑起来**
   - 自带图形化命令行启动器：首次打开自动引导填 `.env`、自动体检 API 连通性、每章配好可直接复制的推荐试问、等待回复时实时计时并支持随时 `Ctrl+C` 中止。

---

## 3 分钟快速上手（双击就能玩）

> **前置要求**：安装 [Node.js 22.6+](https://nodejs.org/)（推荐 Node 22 / 24 LTS），准备一个 DeepSeek API Key（或任意 OpenAI 兼容接口密钥）。

### 方式一：一键启动（最推荐）

- **Windows 用户**：直接双击项目根目录的 **[一键启动_Windows.cmd](./一键启动_Windows.cmd)**
- **macOS 用户**：直接双击项目根目录的 **[一键启动_MacOS.command](./一键启动_MacOS.command)**
- **Linux / 终端用户**：运行 `npm start`

首次启动会自动弹出向导，带你填好 `DEEPSEEK_BASE_URL`、`DEEPSEEK_API_KEY` 和 `MODEL_ID` 并保存到 `.env`，检测连通正常后直接输入数字 **`1`～`10`** 就能进入任意章节开聊！

### 方式二：手动配置并在终端单章运行

1. 将 **[.env.example](./.env.example)** 复制为 `.env`，填入你的 API Key。
2. 安装开发工具（仅需 TypeScript / `tsx`，无任何运行时第三方依赖）并启动任意章节：

```bash
npm install

npm run d01          # 第 1 章：最小可对话 Agent（学完掌握 50%）
npm run d02          # 第 2 章：插件内核（最核心！学完掌握 70%）
npm run d03          # 第 3 章：多工具与动态提示词
npm run d04          # 第 4 章：权限与审批
npm run d05          # 第 5 章：对话回溯与分叉
npm run d06          # 第 6 章：上下文压缩
npm run d07          # 第 7 章：安全沙箱（一键切换）
npm run d08          # 第 8 章：Skills 与 MCP
npm run d09          # 第 9 章：自我进化（热重载）
npm run d10          # 第 10 章：全功能集成（full 全功能预设）
npm run d10:safe     # 第 10 章：只读安全沙箱预设
npm run d10:minimal  # 第 10 章：极简评估预设
```

> 提示：在章节内输入 `q` 可随时退出；AI 思考或连续调工具太久时，按 `Ctrl+C` 可立刻中止。

---

## 10 章全景路线图 & 官方源码对照表

```text
  d01（最小 Agent，掌握 50%）
   │
   ▼
  d02（插件内核，掌握 70%，底座彻底定型！）
   │
   ├──► d03 多工具与动态提示词          （+15 行）
   ├──► d04 权限与审批门卫              （+22 行）
   ├──► d05 对话回溯与分叉 ──► d06 上下文压缩（+50 行）
   ├──► d07 安全沙箱一键切换            （+45 行）
   ├──► d08 Skills 与 MCP 外部工具      （+65 行）
   ├──► d09 自我进化（AI 现场写插件）    （+45 行）
   │
   ▼ 全部 8 个插件零冲突合体 + PROFILES 预设套餐表
  d10（全功能集成迷你 DeepSeek Harness）
```

每一章都是独立单文件，点击章节名看图文精讲，点击 `code.ts` 直接读源码：

| 章节 | 教程精讲 | 核心代码 | 新增代码量 | 基于 | 这一章彻底搞懂什么 | 对应官方 `deepseek-harness` 源码目录 |
| :---: | :--- | :---: | :---: | :---: | :--- | :--- |
| **d01** | [最小可对话 Agent](./d01_minimal_agent/README.md) | [code.ts](./d01_minimal_agent/code.ts) | 约 85 行 | 起点 | **掌握 50%**：零框架跑通 LLM + `bash` 主循环，看清 OpenAI 原始工具格式 | `packages/core/agent-loop/` + `packages/llm/llm/` + `packages/shell/tool-bash/` |
| **d02** | [插件内核（最核心！）](./d02_plugin_kernel/README.md) | [code.ts](./d02_plugin_kernel/code.ts) | 约 35 行 | `d01` | **掌握 70%**：`ctx.use` + 清理账本 + 拔掉开关，实现工具/提示词热插拔 | Cordis + `packages/core/scope/` + `packages/core/tools/` + `packages/core/system-prompt/` |
| **d03** | [多工具与动态提示词](./d03_multi_tools/README.md) | [code.ts](./d03_multi_tools/code.ts) | 约 15 行 | `d02` | 新增 `readFilePlugin`，验证装卸任意插件时工具和提示词自动同步增删 | `packages/fs/tool-fs/` + `packages/fs/fs-local/` + `packages/core/system-prompt/` |
| **d04** | [权限与审批](./d04_permission_hooks/README.md) | [code.ts](./d04_permission_hooks/code.ts) | 约 22 行 | `d02` | 新增 `approvalPlugin` 前置门卫：敏感命令问 `y/n`，普通查询直接放行 | `packages/interaction/user-approval/` + `packages/core/tools/` + `packages/interaction/permission-presets/` |
| **d05** | [对话回溯与分叉](./d05_session_branch/README.md) | [code.ts](./d05_session_branch/code.ts) | 约 75 行 | `d02` | 升级为 `ChatTree` 对话树，支持 `/tree` `/rewind` `/fork` `/checkout` | `packages/core/session/` + `packages/session/session-persistence-jsonl/` |
| **d06** | [上下文压缩](./d06_context_compact/README.md) | [code.ts](./d06_context_compact/code.ts) | 约 50 行 | **`d05`** | 超长结果自动落盘 `spill/` + `/compact` 摘要截断，省 Token 且旧记录不丢 | `packages/spill/spill-policy/` + `packages/spill/spill-local/` + `packages/compaction/compaction-basic/` |
| **d07** | [安全沙箱（一键切换）](./d07_sandbox_switch/README.md) | [code.ts](./d07_sandbox_switch/code.ts) | 约 45 行 | `d02` | 能力 Seam 三层解耦：`/switch sandbox` 现场切只读沙箱，`bash` 一行不改 | `packages/shell/shell/` + `packages/shell/bash-local/` + `packages/shell/bash-sandbox/` + `packages/sandbox/sandbox-policy/` |
| **d08** | [Skills 与 MCP](./d08_skills_and_mcp/README.md) | [code.ts](./d08_skills_and_mcp/code.ts) | 约 65 行 | `d02` | 按需读 Markdown 技能手册 + stdio JSON-RPC 接入外部 MCP 子进程并自动回收 | `packages/skill/skill-filesystem/` + `packages/skill/tool-skill/` + `packages/mcp/mcp-client/` + `packages/mcp/mcp-manager/` |
| **d09** | [自我进化（热重载）](./d09_self_evolve/README.md) | [code.ts](./d09_self_evolve/code.ts) | 约 45 行 | `d02` | AI 对话中调用 `create_plugin` 现场写 `.mjs` 插件，不重启热加载立刻能用 | `packages/extensions/cordis-host-runner/` + `packages/extensions/tool-cordis/` + `packages/boot/hmr/` |
| **d10** | [全功能集成 Harness](./d10_integrated_harness/README.md) | [code.ts](./d10_integrated_harness/code.ts) | 约 40 行 | 全合体 | 全部 8 个插件零冲突合体 + `PROFILES` 预设表一键装配 `full`/`safe`/`minimal` | `packages/boot/app-boot/` + `packages/bundle/base/` + `packages/bundle/sdk-minimal/` + `packages/preset/agent-preset-registry/` |

---

## 常见问题 FAQ & AI Agent 工程师面试高频考点

> 💡 **如果你正在搜索这些问题，这个仓库就是为你准备的**：
> *“零基础怎么入门 AI Agent（智能体）开发？”* · *“DeepSeek Harness 是什么、官方源码看不懂怎么学？”* · *“不靠 Dify / LangChain 怎么从零手写 Agent？”* · *“想转行 AI Agent 工程师，做什么项目能写进简历、面试能讲出深度？”* · *“类似 `learn-claude-code` 的 TypeScript / DeepSeek 版本有哪些？”*

### Q1：零基础怎么入门 AI Agent（智能体）开发？想找 Agent 工程师工作，学完这 10 章能写进简历吗？

**完全可以，而且非常抗打。**（👉 查看完整专题：**[AI Agent 工程师高频面试题 & 源码级回答指南](./docs/INTERVIEW_GUIDE.md)** · **[官方 55 个源码包 1:1 导航地图](./docs/ARCHITECTURE_MAP.md)**）相比烂大街的“用 LangChain / Dify 搭个问答机器人”，面试官真正想听的是你**亲手写过 Agent 底层工程（Agent Harness / Context Engineering）**。这 10 章直接覆盖了 2025～2026 年 AI Agent 岗位几乎全部高频面试题：

| 面试官最爱问的高频问题 | 本仓库对应章节 | 你可以直接讲出的工程亮点 |
| --- | :---: | --- |
| **Agent 循环（Tool Calling Loop）底层怎么运转？** | `d01` | 不靠任何框架手写 OpenAI 协议多轮 `tool_calls` 闭环与失败回滚 |
| **工具多了、System Prompt 越来越乱怎么办？** | `d02` / `d03` | `ctx.use` 插件作用域 + LIFO 倒序清理账本，动态组装提示词与工具池 |
| **怎么防止 Agent 误删文件或执行高危命令？** | `d04` / `d07` | 前置拦截门卫（Human-in-the-Loop `y/n`）+ Shell Seam 解耦与只读沙箱热切 |
| **长对话爆上下文窗口 / 大输出撑爆 Token 怎么破？** | `d05` / `d06` | `ChatTree` 追加式事件树 + 超长输出落盘 `spill/` 分段读取 + 非破坏性 `/compact` 摘要截断 |
| **Skills 和 MCP（Model Context Protocol）分别解决什么问题？** | `d08` | Skills 按需渐进披露省 Token；MCP 通过 stdio JSON-RPC 跨进程挂载外部工具并自动回收子进程 |
| **如何实现具备自我扩展能力的 Agent？** | `d09` / `d10` | `create_plugin` 动态写盘 + ESM `import()` 热重载 + `Profile` 多环境预设装配 |

### Q2：这套教程和 `learn-claude-code`、LangChain、Dify 有什么区别？

- **对比 LangChain / Dify / Coze**：那些是“黑盒框架或拖拽平台”，你只知道调 API 却不知道底层原理；本仓库是**零框架纯 TypeScript 手写内核**，让你彻底掌握底层架构，未来换任何框架都能降维打击。
- **对比 `learn-claude-code`**：本仓库致敬了 `learn-claude-code` 的渐进式教学理念，同时完整落地了 **DeepSeek Harness 官方独有的插件热插拔内核（Cordis Scope）、LIFO 清理账本、Seam 沙箱热切、事件树对话管理与 AI 动态热重载**，并且额外配套了**免 API Key 在线仿真 Win11 终端**与**交互式可视化图解站**。

### Q3：没有 API Key 或暂时不想配环境，可以先体验吗？

可以！我们专门做了两个零门槛在线站点（无需登录、无需 API Key）：
- 直接打开 **[Win11 一键启动模拟终端](https://jklhlil01.github.io/learn-deepseek-harness/)**，完整体验双击启动器后的全部 10 章终端命令与 AI 回复；
- 直接打开 **[交互式架构可视化图解站](https://jklhlil01.github.io/learn-deepseek-harness/guide/)**，亲手点开关插拔插件、操作多分支对话树并查看 10 章真实代码 Diff。

---

## 项目目录一览

```text
learn-deepseek-harness/
├── 一键启动_Windows.cmd        # Windows 双击直接开玩
├── 一键启动_MacOS.command      # macOS 双击直接开玩
├── tool/start.mjs              # 统一启动器（API 体检 + 章节菜单 + 推荐试问 + 计时与中断）
├── web/                        # 在线 Win11 模拟终端（部署于 GitHub Pages 主路径 /）
├── site/                       # 交互式架构可视化图解站（部署于 GitHub Pages /guide/）
├── docs/assets/                # 高清预览截图
├── .env.example                # API 配置模板（复制为 .env 即可）
├── d01_minimal_agent/          # 第 1 章：最小可对话 Agent（README.md + code.ts）
├── d02_plugin_kernel/          # 第 2 章：插件内核（最核心！）
├── d03_multi_tools/            # 第 3 章：多工具与动态提示词
├── d04_permission_hooks/       # 第 4 章：权限与审批
├── d05_session_branch/         # 第 5 章：对话回溯与分叉
├── d06_context_compact/        # 第 6 章：上下文压缩
├── d07_sandbox_switch/         # 第 7 章：安全沙箱（一键切换）
├── d08_skills_and_mcp/         # 第 8 章：Skills 与 MCP（自带 skills/ 与 mcp_server.mjs）
├── d09_self_evolve/            # 第 9 章：自我进化（热重载）
└── d10_integrated_harness/     # 第 10 章：全功能集成 Harness
```

---

## 现在就开始吧！

别再把 Agent 教程囤在收藏夹里吃灰了——**3 秒就能在浏览器在线体验，10 分钟就能在自己电脑上跑通第一个真正会干活的 AI Agent。**

- 🌐 **免装环境先玩**：[在线 Win11 模拟终端](https://jklhlil01.github.io/learn-deepseek-harness/) · [交互式可视化图解站](https://jklhlil01.github.io/learn-deepseek-harness/guide/)
- 💻 **本地真机实跑**：双击 [一键启动_Windows.cmd](./一键启动_Windows.cmd)（或打开 [第 1 章：最小可对话 Agent](./d01_minimal_agent/README.md)），输入 **`1`**，正式启程！

如果这套教程帮你真正看懂了 AI Agent 与 DeepSeek Harness，欢迎点一颗 **⭐ Star** 支持一下！
