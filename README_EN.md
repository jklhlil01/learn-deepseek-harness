<div align="center">

# Learn DeepSeek Harness — Build a Production AI Agent Kernel from Scratch

[简体中文](./README.md) · **English**

[![Live Terminal Simulator](https://img.shields.io/badge/💻_Live_Terminal_Simulator-Zero_API_Key_Needed-10b981?style=for-the-badge)](https://jklhlil01.github.io/learn-deepseek-harness/)
[![Interactive Architecture Lab](https://img.shields.io/badge/🎨_Interactive_Visual_Guide-Plugin_Box_&_ChatTree_&_Diff-38bdf8?style=for-the-badge)](https://jklhlil01.github.io/learn-deepseek-harness/guide/)

[![GitHub Stars](https://img.shields.io/github/stars/jklhlil01/learn-deepseek-harness?style=flat-square&logo=github&color=fbbf24)](https://github.com/jklhlil01/learn-deepseek-harness/stargazers)
[![Live Deploy](https://img.shields.io/github/actions/workflow/status/jklhlil01/learn-deepseek-harness/pages.yml?style=flat-square&label=Pages_Deploy)](https://jklhlil01.github.io/learn-deepseek-harness/)
[![Release](https://img.shields.io/github/v/release/jklhlil01/learn-deepseek-harness?style=flat-square&color=10b981)](https://github.com/jklhlil01/learn-deepseek-harness/releases)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)](./tsconfig.json)
[![Node.js](https://img.shields.io/badge/Node.js-22.6+-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Official Mapped](https://img.shields.io/badge/Official_Source-deepseek--harness_1:1-6366f1?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square)](./LICENSE)

<p>
  <strong>The LLM is the brain. The Harness is its body and hands.</strong><br/>
  10 progressive TypeScript chapters (~15–85 new lines each), distilled 1:1 from the official <a href="https://github.com/deepseek-ai/deepseek-harness"><code>deepseek-ai/deepseek-harness</code></a> source code. Zero frameworks. Fully runnable.
</p>

</div>

---

## Try It Live in Your Browser (Zero Setup, Zero API Key)

Experience the entire 10-chapter curriculum before cloning a single file:

| Live Interactive Demo | What You Can Explore | Preview |
| --- | --- | --- |
| **💻 [Win11 Terminal Launcher Simulator (Primary)](https://jklhlil01.github.io/learn-deepseek-harness/)** | Pixel-faithful browser terminal simulating all 10 chapters: plugin hot-swapping, `y/n` approval hooks, branching `ChatTree`, read-only sandbox, MCP tools, and self-evolving plugins | <img src="./docs/assets/preview-terminal.png" alt="Live Terminal Simulator" width="460" /> |
| **🎨 [Interactive Visual Architecture Guide](https://jklhlil01.github.io/learn-deepseek-harness/guide/)** | 4 visual labs: **Plugin Box Hot-Swap + Live Test**, **Multi-Branch ChatTree & `/compact` Visualizer**, **Step-by-Step Agent Loop Inspector**, and **Auto Chapter Code Diff** | <img src="./docs/assets/preview-guide.png" alt="Interactive Architecture Guide" width="460" /> |

<details>
<summary>📸 Preview More Interactive Labs (Plugin Box Hot-Swap & Multi-Branch ChatTree)</summary>
<br/>
<table>
  <tr>
    <td><img src="./docs/assets/preview-pluginbox.png" alt="Plugin Box Hot-Swap Lab" /></td>
    <td><img src="./docs/assets/preview-chattree.png" alt="Multi-Branch ChatTree Lab" /></td>
  </tr>
  <tr>
    <td align="center"><b>Lab 01: Hot-Swappable <code>ctx</code> Plugin Box & LIFO Cleanup Ledger</b></td>
    <td align="center"><b>Lab 02: Git-Like ChatTree, Disk Spill & 80% Token Compaction</b></td>
  </tr>
</table>
</details>

---

## Why Learn Agent Engineering with DeepSeek Harness?

> **Agency comes from model training — but a real, reliable AI Agent product = Model + Harness.**
>
> **The LLM is the brain. The Harness is its body and hands.**

Whether you inspect Claude Code, Codex, or DeepSeek's official open-source **[`deepseek-ai/deepseek-harness`](https://github.com/deepseek-ai/deepseek-harness)**, production coding agents are **not** fragile drag-and-drop flowcharts or bloated prompt wrappers. They share one clean engineering foundation:

```text
Production AI Agent Harness =
    1. Minimal Tool-Calling Agent Loop       (model decides when to act & when to stop)
  + 2. Hot-Pluggable Plugin Kernel (ctx)     (mount cleanly, unplug in LIFO order with zero leaks)
  + 3. Multi-Tool & Dynamic System Prompts   (tools & instructions stay 100% synchronized)
  + 4. Permission Guards & Human Approval    (intercept risky actions for y/n without touching the loop)
  + 5. Git-Like Append-Only Session Tree     (rewind mistakes & fork parallel branches safely)
  + 6. Oversized Output Spill & Compaction   (disk spill + non-destructive summary cutoffs)
  + 7. Capability Seam & Sandbox Hot-Switch  (swap local vs read-only sandbox at runtime)
  + 8. On-Demand Skills & External MCP       (progressive Markdown skills + stdio JSON-RPC servers)
  + 9. Self-Evolving Hot Reload              (agent writes .mjs plugins & loads them live with 0 restart)
  + 10. Profile-Driven Assembly              (compose full / safe / minimal agents from one kernel)
```

Instead of drowning in 55 monorepo packages on day one, each chapter in **Learn DeepSeek Harness** isolates **one architectural pillar in 15–85 lines of readable TypeScript** and maps directly back to the official `deepseek-harness` packages.

---

## 10-Chapter Progressive Curriculum (1:1 Official Source Mapping)

> Note: Code comments and chapter walkthroughs (`d01`–`d10`) are written in clear Chinese with standard TypeScript identifiers, and the online visual guide includes live diffs and official GitHub package links for every chapter.

| Chapter | Focus | Source | New Lines | Based On | Official `deepseek-harness` Packages |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **d01** | Minimal Conversational Agent | [code.ts](./d01_minimal_agent/code.ts) | ~85 | Start | `packages/core/agent-loop/`, `packages/llm/llm/`, `packages/shell/tool-bash/` |
| **d02** | **Hot-Pluggable Plugin Kernel (Core!)** | [code.ts](./d02_plugin_kernel/code.ts) | ~35 | `d01` | Cordis + `packages/core/scope/`, `packages/core/tools/`, `packages/core/system-prompt/` |
| **d03** | Multi-Tool & Dynamic Prompts | [code.ts](./d03_multi_tools/code.ts) | ~15 | `d02` | `packages/fs/tool-fs/`, `packages/fs/fs-local/`, `packages/core/system-prompt/` |
| **d04** | Permission Guards & Approval (`y/n`) | [code.ts](./d04_permission_hooks/code.ts) | ~22 | `d02` | `packages/interaction/user-approval/`, `packages/interaction/permission-presets/` |
| **d05** | Session Tree: `/rewind` & `/fork` | [code.ts](./d05_session_branch/code.ts) | ~75 | `d02` | `packages/core/session/`, `packages/session/session-persistence-jsonl/` |
| **d06** | Disk Spill & Context `/compact` | [code.ts](./d06_context_compact/code.ts) | ~50 | **`d05`** | `packages/spill/spill-policy/`, `packages/spill/spill-local/`, `packages/compaction/compaction-basic/` |
| **d07** | Read-Only Sandbox Hot-Switch | [code.ts](./d07_sandbox_switch/code.ts) | ~45 | `d02` | `packages/shell/shell/`, `packages/shell/bash-local/`, `packages/shell/bash-sandbox/`, `packages/sandbox/sandbox-policy/` |
| **d08** | On-Demand Skills & Stdio MCP | [code.ts](./d08_skills_and_mcp/code.ts) | ~65 | `d02` | `packages/skill/skill-filesystem/`, `packages/skill/tool-skill/`, `packages/mcp/mcp-client/`, `packages/mcp/mcp-manager/` |
| **d09** | Self-Evolving Plugin Hot Reload | [code.ts](./d09_self_evolve/code.ts) | ~45 | `d02` | `packages/extensions/cordis-host-runner/`, `packages/extensions/tool-cordis/`, `packages/boot/hmr/` |
| **d10** | Full Integrated Harness + Profiles | [code.ts](./d10_integrated_harness/code.ts) | ~40 | All | `packages/boot/app-boot/`, `packages/bundle/base/`, `packages/preset/agent-preset-registry/` |

---

## Quickstart (Run Locally in 3 Minutes)

**Prerequisites**: [Node.js 22.6+](https://nodejs.org/) and a DeepSeek API key (or any OpenAI-compatible API key).

```bash
git clone https://github.com/jklhlil01/learn-deepseek-harness.git
cd learn-deepseek-harness
npm install

# Launch the interactive menu (guides you through .env setup automatically)
npm start
```

Or run any chapter directly:

```bash
cp .env.example .env   # Fill in DEEPSEEK_API_KEY
npm run d01            # Chapter 1: Minimal Agent Loop
npm run d02            # Chapter 2: Hot-Pluggable ctx Plugin Box
npm run d10            # Chapter 10: Full Integrated Harness
npm run d10:safe       # Chapter 10: Read-Only Sandbox Profile
npm run d10:minimal    # Chapter 10: Minimal Evaluation Profile
```

---

## FAQ & AI Agent Engineering Interview Prep

- **How is this different from `learn-claude-code` or LangChain?**
  - Unlike framework tutorials that hide mechanics behind abstractions, every chapter here is **zero-runtime-dependency TypeScript** running against real LLMs. Inspired by `learn-claude-code`'s progressive structure, it specifically unpacks **DeepSeek Harness's Cordis-style hot-pluggable plugin kernel, LIFO resource cleanup, Git-like event-tree sessions, disk spill & compaction, capability-seam sandbox switching, stdio MCP, and live self-evolving plugins**.
- **Is this useful for AI Agent Engineer interviews and portfolios?**
  - Yes — see our dedicated **[AI Agent Engineering Interview Guide (EN)](./docs/INTERVIEW_GUIDE_EN.md)** ([中文版](./docs/INTERVIEW_GUIDE.md)) and **[Official 55-Package Source Map](./docs/ARCHITECTURE_MAP.md)**. Every chapter directly answers a core production interview topic: Tool Calling Loops (`d01`), Plugin Scope & Dynamic Context (`d02`–`d03`), Human-in-the-Loop Safety & Sandboxing (`d04`, `d07`), Context Engineering / Compaction / Spill (`d05`–`d06`), MCP & Progressive Skills (`d08`), and Runtime Hot-Reloading (`d09`–`d10`).
- **Can I explore everything without an API key?**
  - Yes! Open the **[Live Terminal Simulator](https://jklhlil01.github.io/learn-deepseek-harness/)** or the **[Interactive Visual Architecture Guide](https://jklhlil01.github.io/learn-deepseek-harness/guide/)** right in your browser.

---

If this tutorial helped you demystify AI Agents and DeepSeek Harness, please consider giving it a **⭐ Star**!
