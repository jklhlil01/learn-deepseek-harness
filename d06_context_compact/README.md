# d06 · 上下文压缩

[d01](../d01_minimal_agent/README.md) → [d02](../d02_plugin_kernel/README.md) → [d03](../d03_multi_tools/README.md) → [d04](../d04_permission_hooks/README.md) → [d05](../d05_session_branch/README.md) → **d06** → [d07](../d07_sandbox_switch/README.md) → [d08](../d08_skills_and_mcp/README.md) → [d09](../d09_self_evolve/README.md) → [d10](../d10_integrated_harness/README.md)

> **【本章新增代码】（约 50 行）** · 基于 `d05`  
> **对应官方源码**：`packages/spill/spill-policy/` + `packages/spill/spill-local/`（`ctx.spillStore`）+ `packages/compaction/compaction-basic/`（`ctx.compaction`）  
> **对应官方文档**：`docs/subsystems/spill.zh.md`、`docs/subsystems/compaction.zh.md`

---

## 怎么运行？

- **一键启动（推荐）**：Windows 双击 [一键启动_Windows.cmd](../一键启动_Windows.cmd)（macOS 双击 [一键启动_MacOS.command](../一键启动_MacOS.command)）；
- **或者 在终端输入**：
  ```bash
  npm run d06
  ```
- **内置指令**：`/compact` | `/tree` | `/rewind <节点>` | `/fork <分支名>`

推荐试问（体验“超长结果落盘 + 历史摘要压缩”）：
1. `递归列出 node_modules 下所有文件并一句话总结` — 触发超长输出存进章节 `spill` 目录
2. `/compact` — 生成压缩摘要节点
3. `/tree` — 查看 `★压缩摘要`，且旧历史一条不丢
4. `刚才查的目录里有哪些主要包？` — 验证压缩后依然记得关键结论

---

## 为什么要做上下文压缩？

和 AI 聊久了最容易碰到两个“撑爆窗口”的麻烦：一是某条命令一下吐出几万字（比如列 `node_modules`），瞬间把上下文塞满；二是聊了十几轮后，每次都要把几十条旧消息重发一遍，响应越来越慢、Token 费用飙升。

官方 `deepseek-harness` 把这件事拆成两招：**大结果自动转存磁盘（Spill），只留预览和读取工具；长对话在树尾追加一条压缩摘要（Compaction），旧记录一条不删，既省 Token 又保留完整历史。**

---

## 核心思路与关键代码

```text
1. 工具输出 > 1500 字 ──► 自动存到 d06_context_compact/spill/out_1_bash.txt
                          只给 AI 返回前 300 字预览 + 文件名，需要细节再调 read_spill

2. 对话太长 / 敲 /compact ──► 调一次 LLM 生成摘要，作为 ★压缩摘要 节点追加到树尾：
   root ──► e1 ──► e2 ──► ... ──► e5 [★压缩摘要] ──► e6 ...
                                        ▲
                        getHistory() 往回追溯到这里直接 break！省费用且旧记录都在
```

打开 [code.ts](./code.ts)，最上面第 1 块就是本章新增的 `compactPlugin`（超长存文件 + 历史做摘要）。核心落盘与摘要截断不到 20 行：

```ts
function spillOutput(toolName: string, text: string): string {
  if (!compactEnabled || text.length <= SPILL_LIMIT) return text;
  mkdirSync(SPILL_DIR, { recursive: true });
  const file = `out_${++spillSeq}_${toolName}.txt`;
  writeFileSync(resolve(SPILL_DIR, file), text, 'utf-8');
  return `（输出共 ${text.length} 字，已存到 d06_context_compact/spill/${file}。想看细节请调用 read_spill 工具。）\n前 300 字预览：\n${text.slice(0, 300)}...`;
}

// 对话树 getHistory() 遇到 ★压缩摘要 节点立即停止往前回溯：
while (cursor && this.nodes.has(cursor)) {
  const node = this.nodes.get(cursor)!;
  chain.push(node.message);
  if (node.isCompact) break; // 只把摘要及之后的新消息发给模型
  cursor = node.parentId;
}
```

> **官方源码对照**：官方 `packages/spill/spill-policy/` 监听 `tools/post-execute`，把超大工具输出交给 `packages/spill/spill-local/`（`ctx.spillStore`）落盘；长对话压缩由 `packages/compaction/compaction-basic/`（`ctx.compaction`）追加压缩摘要事件实现，不破坏原始会话日志。

---

下一章：[d07 · 安全沙箱（一键切换）](../d07_sandbox_switch/README.md) — 把“工具”和“底层执行”解耦，一键在本机与只读沙箱间切换
