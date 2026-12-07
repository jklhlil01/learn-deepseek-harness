# AI Agent Engineer Interview Questions & Source-Level Answers (DeepSeek Harness Edition)

> **The LLM is the brain. The Harness is its body and hands.**
> Preparing for **AI Agent Engineer / LLM Application Engineer / Coding Agent** interviews? Every high-frequency architectural question below maps directly to runnable, zero-framework TypeScript source code in this repository and official [`deepseek-ai/deepseek-harness`](https://github.com/deepseek-ai/deepseek-harness) packages.
>
> - 💻 **Zero-API-Key Live Terminal Simulator**: https://jklhlil01.github.io/learn-deepseek-harness/
> - 🎨 **Interactive Visual Architecture Labs**: https://jklhlil01.github.io/learn-deepseek-harness/guide/
> - 🇨🇳 **中文面试指南**: [INTERVIEW_GUIDE.md](./INTERVIEW_GUIDE.md)

---

## 1. What is the real difference between an AI Agent Harness and a workflow builder (Dify / Coze / LangChain chains)?

- **Core answer**: Workflow builders hardcode control flow into brittle DAGs where the LLM only fills blanks. A true Coding Agent (DeepSeek Harness, Claude Code, Codex) follows **Model + Harness**: you keep a minimal `while (true)` tool-calling loop and let the model decide which tools to invoke, how to react to errors, and when to stop.
- **Source reference**: [`d01_minimal_agent/code.ts`](../d01_minimal_agent/code.ts) (~85 lines of zero-dependency OpenAI-compatible tool-calling loop with error rollback).

---

## 2. How do you manage growing tools, dynamic prompts, hooks, and child processes without leaks?

- **Core answer**: Use a **scoped plugin container (`ctx.use`) with a LIFO (Last-In-First-Out) cleanup ledger** (modeled after Cordis in `deepseek-harness`). Mounting a plugin registers its prompt fragments, tools, guards, and cleanup callbacks, returning an `unplug()` disposer. Calling `unplug()` tears down child processes, guards, tools, and prompt segments in reverse order—zero edits to the main loop, zero leftover prompt hallucinations, zero zombie processes.
- **Source reference**: [`d02_plugin_kernel/code.ts`](../d02_plugin_kernel/code.ts), [`d03_multi_tools/code.ts`](../d03_multi_tools/code.ts).
- **Try it live**: [Plugin Box Hot-Swap Lab](https://jklhlil01.github.io/learn-deepseek-harness/guide/#plugin-box).

---

## 3. How do you stop a coding agent from deleting files or running destructive commands?

- **Core answer (Defense in Depth)**:
  1. **Logical Layer — Pre-Execution Permission Hooks (Human-in-the-Loop)**: Intercept risky tool calls (`rm`, `del`, `mkdir`, `git push`) before execution and prompt the human for `y/n`. On denial, return a structured refusal as `role: "tool"` so the model adapts cleanly.
  2. **Execution Layer — Capability Seam & Read-Only Sandbox**: Decouple the `bash` tool surface from the shell backend (`shell:local` vs `shell:sandbox`). Switching to `sandbox` mid-session enforces read-only isolation with zero code changes to `bash`.
- **Source reference**: [`d04_permission_hooks/code.ts`](../d04_permission_hooks/code.ts), [`d07_sandbox_switch/code.ts`](../d07_sandbox_switch/code.ts).

---

## 4. Why use an append-only Session Tree (`ChatTree`) instead of a flat `messages[]` array?

- **Core answer**: A flat array forces destructive truncation whenever an agent goes down a dead end. An **append-only event tree** works like Git:
  - `/rewind <id>` moves the active branch `HEAD` back to a clean checkpoint while keeping failed attempts archived for debugging.
  - `/fork <branch> <id>` explores parallel solution paths from any node without polluting the main conversation context.
- **Source reference**: [`d05_session_branch/code.ts`](../d05_session_branch/code.ts).
- **Try it live**: [Multi-Branch ChatTree Lab](https://jklhlil01.github.io/learn-deepseek-harness/guide/#chat-tree).

---

## 5. How do you solve context window overflow from huge tool outputs and long sessions? (Context Engineering)

- **Core answer (Spill + Non-Destructive Compaction)**:
  1. **Disk Spill (`ctx.spillStore` pattern)**: Tool outputs above a size threshold (e.g., 1,500 chars) automatically spill to `spill/out_N_tool.txt`. Only a 300-char preview and filename enter context; the model calls `read_spill(file, offset)` to paginate details on demand.
  2. **Non-Destructive `/compact`**: Appends a `★ Summary` node to `ChatTree`. `getHistory()` walks backward from `HEAD` and stops at the most recent summary node—cutting active prompt tokens by ~70–85% while keeping 100% of raw history intact on disk.
- **Source reference**: [`d06_context_compact/code.ts`](../d06_context_compact/code.ts).

---

## 6. What is the difference between Agent Skills and MCP (Model Context Protocol)?

- **Core answer**:
  - **Progressive Skills (`load_skill`)**: Solves prompt bloat for domain SOPs/conventions. Only a compact catalog sits in the system prompt; full Markdown guidelines load on demand when relevant.
  - **MCP (Model Context Protocol)**: Solves cross-language, cross-process tool integration over standard stdio JSON-RPC. External tool servers run in isolated child processes and are cleanly terminated by the plugin scope's LIFO cleanup ledger on unplug/exit.
- **Source reference**: [`d08_skills_and_mcp/code.ts`](../d08_skills_and_mcp/code.ts), [`d08_skills_and_mcp/mcp_server.mjs`](../d08_skills_and_mcp/mcp_server.mjs).

---

## 7. How can an agent extend itself at runtime (Self-Evolving) and ship multiple safety profiles?

- **Core answer**:
  - **Live Hot-Reloading (`create_plugin`)**: The model writes a `.mjs` plugin file to disk and dynamically loads it via ESM `import()` into `ctx.use()`. Because the agent loop reads `ctx.tools` dynamically every turn, the newly invented tool is callable immediately in the same session with zero restart—and cleanly removable via `/unload`.
  - **Declarative Profile Presets**: One plugin kernel ships `full`, `safe` (read-only sandbox), and `minimal` profiles from a declarative preset map.
- **Source reference**: [`d09_self_evolve/code.ts`](../d09_self_evolve/code.ts), [`d10_integrated_harness/code.ts`](../d10_integrated_harness/code.ts).

---

👉 Back to [English README_EN.md](../README_EN.md) · [Chinese README.md](../README.md) · [Official 55-Package Source Map](./ARCHITECTURE_MAP.md)
