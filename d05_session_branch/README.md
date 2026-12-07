# d05 · 对话回溯与分叉

[d01](../d01_minimal_agent/README.md) → [d02](../d02_plugin_kernel/README.md) → [d03](../d03_multi_tools/README.md) → [d04](../d04_permission_hooks/README.md) → **d05** → [d06](../d06_context_compact/README.md) → [d07](../d07_sandbox_switch/README.md) → [d08](../d08_skills_and_mcp/README.md) → [d09](../d09_self_evolve/README.md) → [d10](../d10_integrated_harness/README.md)

> **【本章新增代码】（约 75 行）** · 基于 `d02`  
> **对应官方源码**：`packages/core/session/`（`ctx.sessions`）+ `packages/session/session-persistence-jsonl/`  
> **对应官方文档**：`docs/subsystems/session.zh.md`、`docs/architecture.zh.md#会话日志`

---

## 怎么运行？

- **一键启动（推荐）**：Windows 双击 [一键启动_Windows.cmd](../一键启动_Windows.cmd)（macOS 双击 [一键启动_MacOS.command](../一键启动_MacOS.command)）；
- **或者 在终端输入**：
  ```bash
  npm run d05
  ```
- **内置指令**：`/tree` | `/rewind <节点>` | `/fork <分支名> [起点]` | `/checkout <分支名>`

推荐试问（按顺序走完一遍对话分叉与对比）：
1. `看看根目录和 package.json` — 在主线 `main` 聊一轮
2. `/tree` — 查看主线 `main` 当前的对话树
3. `/fork alt root` — 从起点分叉出新分支 `alt`
4. `/tree` — 查看新分支 `alt` 已切到起点 `root`
5. `看看 d02 目录和 tsconfig.json` — 在支线 `alt` 聊另一话题
6. `/tree` — 查看 `main` 和 `alt` 两条分支共存

---

## 为什么要把聊天记录存成“树”？

前面几章的聊天记录都塞在普通数组 `messages[]` 里。一旦聊歪了想倒回两步重问，或者想从同一个起点开两条平行路线试不同方案，直接 `splice` 删除数组不仅会把旧记录永久弄丢，还极易破坏 `tool_call` 和 `tool_result` 的配对关系。

官方 `deepseek-harness` 采用**仅追加事件日志（Append-only Session Log）**：聊过的每一句话、每一次工具调用都只往树上追加、绝不删改；所谓“回溯”和“分叉”，只是移动分支指针，每次发给模型前再从当前指针往回追溯拼出历史。

---

## 核心思路与关键代码

```text
root
├── e1 [user: 看看根目录和 package.json]
│   └── ... ──► e6 [assistant: ...]  ◄── [main]
└── e7 [user: 看看 d02 目录和 tsconfig.json]
    └── ... ──► e12 [assistant: ...] ◄── [*alt(当前)]
```

打开 [code.ts](./code.ts)，最上面第 1 块就是 `ChatTree` 对话树。核心只需 `append()` 追加节点 + `getHistory()` 沿 `parentId` 往回拼消息（出错时还带 `restore()` 撤回悬空节点）：

```ts
append(message: Message): ChatNode {
  const id = `e${++this.seq}`;
  const node: ChatNode = { id, parentId: this.head(), message };
  this.nodes.set(id, node);
  this.branches.set(this.current, id);
  return node;
}

getHistory(systemPrompt: string): Message[] {
  const chain: Message[] = [];
  let cursor = this.head();
  while (cursor && this.nodes.has(cursor)) {
    const node = this.nodes.get(cursor)!;
    chain.push(node.message);
    cursor = node.parentId;
  }
  return [{ role: 'system', content: systemPrompt }, ...chain.reverse()];
}
```

> **官方源码对照**：官方 `packages/core/session/`（`ctx.sessions`）维护仅追加的 `SessionEvent` 日志，并通过 `deriveMessages()` 从日志投影出模型可见历史；分支、恢复、重放和 JSONL 持久化（`packages/session/session-persistence-jsonl/`）都建立在这一不可变事件模型之上。

---

下一章：[d06 · 上下文压缩](../d06_context_compact/README.md) — 直接在对话树上实现“超长输出存文件 + 历史摘要压缩”
