/**
 * 第 6 章：上下文压缩（基于 d05）
 * ┌────────────────────────────────┐
 * │  【本章新增代码】（约 50 行）     │
 * └────────────────────────────────┘
 *
 * 新插一个压缩插件（compactPlugin），专治“聊久了撑爆上下文”：
 *   1. 工具输出太长（超过 1500 字）自动存进本章节 spill 文件夹，只把预览和文件名给 AI；
 *   2. 聊天太长（超过 10 条或手动 /compact）时，往对话树里插一条“摘要节点”，旧记录一条不丢。
 */

import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';

// ======================== 1. 【本章新增代码】（约 50 行）compactPlugin（超长存文件 + 历史做摘要） ========================

const SPILL_LIMIT = 1500; // 工具输出超过 1500 字自动存盘
const COMPACT_LIMIT = 10; // 对话超过 10 条自动做摘要
const SPILL_DIR = resolve(fileURLToPath(import.meta.url), '..', 'spill');
let spillSeq = 0;
let compactEnabled = false;

/** 超长结果转存文件，只把前 300 字和文件名交给模型 */
function spillOutput(toolName: string, text: string): string {
  if (!compactEnabled || text.length <= SPILL_LIMIT) return text;
  mkdirSync(SPILL_DIR, { recursive: true });
  const file = `out_${++spillSeq}_${toolName}.txt`;
  writeFileSync(resolve(SPILL_DIR, file), text, 'utf-8');
  console.log(cyan(`[压缩] 工具输出太长 (${text.length} 字)，已存进 d06_context_compact/spill/${file}`));
  return `（输出共 ${text.length} 字，已存到 d06_context_compact/spill/${file}。想看细节请调用 read_spill 工具。）\n前 300 字预览：\n${text.slice(0, 300)}...`;
}

/** 让模型总结前面的对话，并作为“压缩摘要节点”追加进对话树 */
async function compactHistory(force = false): Promise<string | null> {
  if (!compactEnabled) return null;
  const msgs = session.getHistory('');
  if (!force && msgs.length <= COMPACT_LIMIT) return null;
  if (msgs.length <= 2) return '当前对话太短，不需要压缩。';

  console.log(cyan(`[压缩] 正在把 ${msgs.length - 1} 条记录浓缩成摘要...`));
  const summaryReply = await ctx.llm(
    [
      { role: 'system', content: '请把下面的对话浓缩成一段简洁中文摘要，保留关键结论、文件路径和未完成事项。' },
      { role: 'user', content: JSON.stringify(msgs.slice(1)) },
    ],
    [],
  );
  const summary = summaryReply.content?.trim() || '（空摘要）';
  const node = session.append({ role: 'user', content: `【历史对话压缩摘要】\n${summary}` }, true);
  console.log(green(`[压缩] 已记入摘要节点 ${node.id}，旧历史在 /tree 里一条没少。`));
  return `已生成摘要节点 ${node.id}：\n${summary}`;
}

function compactPlugin(box: PluginBox): void {
  compactEnabled = true;
  box.onCleanup(() => { compactEnabled = false; console.log(`  ↳ ${purple('-清理压缩插件: 已关闭自动存盘与摘要')}`); });
  box.addPrompt('compact', '当工具输出过长被转存到 d06_context_compact/spill/ 目录时，可调用 read_spill 分段查看。');
  box.addTool('read_spill', makeTool(
    'read_spill',
    '按起始位置分段读取 d06_context_compact/spill 目录里存下来的长输出文件。',
    { file: '文件名，如 out_1_bash.txt', 'offset?': '起始字符位置（数字，默认 0）' },
    (args) => {
      const file = String(args.file ?? '').replace(/^.*[\\/]/, '');
      const offset = Number(args.offset ?? 0);
      const full = resolve(SPILL_DIR, file);
      if (!existsSync(full)) return `找不到转存文件：${file}`;
      const raw = readFileSync(full, 'utf-8');
      return `[${file} 字符 ${offset}~${offset + 1200} / 共 ${raw.length} 字]\n${raw.slice(offset, offset + 1200)}`;
    },
  ));
}

// ======================== 2. 终端聊天入口 ========================

async function main(): Promise<void> {
  const plugins: Record<string, Plugin> = { bash: bashPlugin, compact: compactPlugin };
  const unplugs = new Map<string, () => void>();
  const load = (n: string) => { if (!plugins[n]) return console.log(`用法：/load <插件名>，可选：[${Object.keys(plugins).join(', ')}]`); if (!unplugs.has(n)) unplugs.set(n, ctx.use(n, plugins[n])); };
  const unload = (n: string) => { const u = unplugs.get(n); if (!u) return console.log(`用法：/unload <插件名>，当前已装：[${[...unplugs.keys()].join(', ') || '无'}]`); u(); unplugs.delete(n); };
  load('bash');
  load('compact');

  const rl = createInterface({ input, output });
  try {
    while (true) {
      const q = (await rl.question(`\n${gray('按 q 退出')}\nd06(${session.branch()}) >> `)).trim();
      if (!q) continue;
      if (q === 'q' || q === 'exit' || q === 'quit') break;
      if (q === '/compact') { console.log((await compactHistory(true)) ?? '压缩插件还没装'); continue; }
      if (q === '/tree') { console.log(session.tree()); continue; }
      if (q === '/rewind' || q.startsWith('/rewind ')) { console.log(session.rewind(q.slice(7).trim())); continue; }
      if (q === '/fork' || q.startsWith('/fork ')) { const [n, f] = q.slice(5).trim().split(/\s+/); console.log(session.fork(n, f)); continue; }
      if (q === '/checkout' || q.startsWith('/checkout ')) { console.log(session.checkout(q.slice(9).trim())); continue; }
      if (q === '/unload' || q.startsWith('/unload ')) { unload(q.slice(7).trim()); continue; }
      if (q === '/load' || q.startsWith('/load ')) { load(q.slice(5).trim()); continue; }
      if (q.startsWith('/')) { console.log(`不认识指令 "${q}"，可用：/compact、/tree、/rewind、/fork、/checkout`); continue; }

      const prevHead = session.head();
      try {
        console.log(`\n${green('[AI 回复]')}\n${await runTurn(q)}`);
      } catch (err) {
        session.restore(prevHead);
        console.error(red(`本轮出错：${err instanceof Error ? err.message : err}`));
      }
    }
  } finally {
    rl.close();
  }
}

// ======================== 以下是前几章学过的固定底座（看懂可直接跳过） ========================

try { process.loadEnvFile?.(); } catch {}
const API_KEY = process.env.DEEPSEEK_API_KEY ?? '';
const BASE_URL = (process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com').replace(/\/$/, '');
const MODEL = process.env.MODEL_ID ?? 'deepseek-chat';

async function callLLM(messages: Message[], tools: ToolDef[]): Promise<Message> {
  if (!API_KEY) throw new Error('还没填 DEEPSEEK_API_KEY，请先在 .env 里填好密钥。');
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` },
    body: JSON.stringify({ model: MODEL, messages, tools: tools.length ? tools : undefined }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`模型接口报错 (${res.status}): ${await res.text()}`);
  const data = (await res.json()) as { choices: Array<{ message: Message }> };
  return data.choices[0].message;
}

const SHELL_HINT = process.platform === 'win32' ? 'Windows cmd（如 dir /b）' : '终端（如 ls）';
const bashTool = makeTool('bash', '在当前目录执行终端命令并返回结果。', { command: '要执行的命令' }, (args) => {
  const cmd = String(args.command ?? '');
  if (['rm -rf /', 'shutdown', 'reboot', 'format '].some((d) => cmd.toLowerCase().includes(d))) return '已拦截：太危险的系统命令不能执行。';
  try {
    return execSync(cmd, { encoding: 'utf-8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] }).trim().slice(0, 20_000) || '（命令执行成功，无输出）';
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    return `命令执行失败：${`${e.stdout ?? ''}\n${e.stderr ?? ''}`.trim() || e.message}`;
  }
});

const ctx = {
  prompts: new Map<string, string>([['base', `你是运行在 ${process.cwd()} 的编程助手，请用中文简洁作答。`]]),
  tools: new Map<string, Tool>(),
  guards: new Set<ToolGuard>(),
  llm: callLLM,
  use(name: string, plugin: Plugin): () => void {
    const cleanups: Array<() => void> = [];
    console.log(cyan(`[插件盒] 装上插件: ${name}`));
    plugin({
      addPrompt: (id, text) => { this.prompts.set(id, text); console.log(`  ↳ ${green(`+提示词: ${id}`)}`); cleanups.push(() => { this.prompts.delete(id); console.log(`  ↳ ${purple(`-清理提示词: ${id}`)}`); }); },
      addTool: (toolName, tool) => { this.tools.set(toolName, tool); console.log(`  ↳ ${green(`+工具: ${toolName}`)}`); cleanups.push(() => { this.tools.delete(toolName); console.log(`  ↳ ${purple(`-清理工具: ${toolName}`)}`); }); },
      addGuard: (guard) => { this.guards.add(guard); console.log(`  ↳ ${green('+门卫: 工具前置安检')}`); cleanups.push(() => { this.guards.delete(guard); console.log(`  ↳ ${purple('-清理门卫')}`); }); },
      onCleanup: (fn) => cleanups.push(fn),
    });
    return () => { console.log(purple(`[插件盒] 拔掉插件: ${name}`)); while (cleanups.length) cleanups.pop()?.(); };
  },
  async runTool(name: string, args: Args): Promise<string> {
    for (const guard of this.guards) { const blocked = await guard(name, args); if (blocked !== null) return blocked; }
    const tool = this.tools.get(name);
    return tool ? tool.execute(args) : `找不到工具 "${name}"。`;
  },
};

function bashPlugin(box: PluginBox): void {
  box.addPrompt('bash', `你可以使用 bash 工具执行 ${SHELL_HINT} 命令。`);
  box.addTool('bash', bashTool);
}

class ChatTree {
  private nodes = new Map<string, ChatNode>();
  private branches = new Map<string, string | null>([['main', null]]);
  private current = 'main';
  private seq = 0;

  branch(): string { return this.current; }
  head(): string | null { return this.branches.get(this.current) ?? null; }

  append(message: Message, isCompact = false): ChatNode {
    const id = `e${++this.seq}`;
    const node: ChatNode = { id, parentId: this.head(), message, isCompact };
    this.nodes.set(id, node);
    this.branches.set(this.current, id);
    return node;
  }

  restore(prevHead: string | null): void {
    let cursor = this.head();
    while (cursor && cursor !== prevHead) {
      const node = this.nodes.get(cursor);
      this.nodes.delete(cursor);
      cursor = node?.parentId ?? null;
    }
    this.branches.set(this.current, prevHead);
  }

  // 遇到 ★压缩摘要 就停下，省掉更早的废话（旧记录仍完好留在树里）
  getHistory(systemPrompt: string): Message[] {
    const chain: Message[] = [];
    let cursor = this.head();
    while (cursor && this.nodes.has(cursor)) {
      const node = this.nodes.get(cursor)!;
      chain.push(node.message);
      if (node.isCompact) break;
      cursor = node.parentId;
    }
    return [{ role: 'system', content: systemPrompt }, ...chain.reverse()];
  }

  rewind(targetId: string): string {
    if (!targetId) return '用法：/rewind <节点ID|root>，可先发 /tree 查看';
    if (targetId !== 'root' && !this.nodes.has(targetId)) return red(`找不到节点 "${targetId}"`);
    this.branches.set(this.current, targetId === 'root' ? null : targetId);
    return green(`[会话] 分支 ${this.current} 已倒回到 ${targetId}`);
  }

  fork(name: string, fromId?: string): string {
    if (!name) return '用法：/fork <新分支名> [起点ID|root]';
    if (this.branches.has(name)) return red(`分支 "${name}" 已经存在`);
    let base: string | null = this.head();
    if (fromId === 'root') base = null;
    else if (fromId) {
      if (!this.nodes.has(fromId)) return red(`找不到起点节点 "${fromId}"`);
      base = fromId;
    }
    this.branches.set(name, base);
    this.current = name;
    return green(`[会话] 已从 ${base ?? 'root'} 分叉出 "${name}"`);
  }

  checkout(name: string): string {
    if (!name || !this.branches.has(name)) return `用法：/checkout <分支名>，可选：[${[...this.branches.keys()].join(', ')}]`;
    this.current = name;
    return green(`[会话] 已切到分支 "${name}"`);
  }

  tree(): string {
    const tag = (id: string | null) => {
      const names = [...this.branches.entries()].filter(([, h]) => h === id).map(([b]) => (b === this.current ? `*${b}(当前)` : b));
      return names.length ? ` ${green(`◄── [${names.join(', ')}]`)}` : '';
    };
    const brief = (ev: ChatNode) => {
      if (ev.isCompact) return `${cyan('★压缩摘要')}:${(ev.message.content ?? '').replace(/\s+/g, ' ').slice(0, 24)}`;
      if (ev.message.tool_calls?.length) return `调用:${ev.message.tool_calls.map((t) => t.function.name).join(',')}`;
      return `${ev.message.role}:${(ev.message.content ?? '').replace(/\s+/g, ' ').slice(0, 24)}`;
    };
    const lines = [`root${tag(null)}`];
    const walk = (pid: string | null, pre: string) => {
      const kids = [...this.nodes.values()].filter((e) => e.parentId === pid);
      kids.forEach((k, i) => {
        const last = i === kids.length - 1;
        lines.push(`${pre}${last ? '└── ' : '├── '}${k.id} [${brief(k)}]${tag(k.id)}`);
        walk(k.id, pre + (last ? '    ' : '│   '));
      });
    };
    walk(null, '');
    return lines.join('\n');
  }
}

const session = new ChatTree();

async function runTurn(userInput: string): Promise<string> {
  await compactHistory(false); // 每轮先检查对话是不是太长了
  session.append({ role: 'user', content: userInput });
  while (true) {
    const reply = await ctx.llm(session.getHistory([...ctx.prompts.values()].join('\n')), [...ctx.tools.values()].map((t) => t.definition));
    session.append(reply);
    if (!reply.tool_calls?.length) return reply.content ?? '';
    for (const tc of reply.tool_calls) {
      console.log(yellow(`[工具:${tc.function.name}] ${tc.function.arguments}`));
      let rawOut: string;
      try { rawOut = await ctx.runTool(tc.function.name, JSON.parse(tc.function.arguments || '{}') as Args); } catch { rawOut = '工具参数格式不对（不是合法 JSON），请重试。'; }
      const out = tc.function.name === 'read_spill' ? rawOut : spillOutput(tc.function.name, rawOut);
      console.log(gray(out.slice(0, 240)));
      session.append({ role: 'tool', tool_call_id: tc.id, content: out });
    }
  }
}

main().catch((e) => console.error(red(`运行出错：${e instanceof Error ? e.message : e}`)));

// ======================== 附录：小工具与类型说明（新手可先跳过） ========================

function makeTool(name: string, description: string, params: Record<string, string>, execute: (args: Args) => string | Promise<string>): Tool {
  const properties: Record<string, { type: string; description: string }> = {};
  const required: string[] = [];
  for (const [rawKey, desc] of Object.entries(params)) {
    const optional = rawKey.endsWith('?');
    const key = optional ? rawKey.slice(0, -1) : rawKey;
    properties[key] = { type: desc.includes('数字') ? 'number' : 'string', description: desc };
    if (!optional) required.push(key);
  }
  return { definition: { type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } }, execute };
}

function red(s: string): string { return `\x1b[31m${s}\x1b[0m`; }
function green(s: string): string { return `\x1b[32m${s}\x1b[0m`; }
function yellow(s: string): string { return `\x1b[33m${s}\x1b[0m`; }
function purple(s: string): string { return `\x1b[35m${s}\x1b[0m`; }
function cyan(s: string): string { return `\x1b[36m${s}\x1b[0m`; }
function gray(s: string): string { return `\x1b[90m${s}\x1b[0m`; }

type Args = Record<string, unknown>;
interface ToolDef { type: 'function'; function: { name: string; description: string; parameters: Args } }
interface ToolCall { id: string; type: 'function'; function: { name: string; arguments: string } }
interface Message { role: 'system' | 'user' | 'assistant' | 'tool'; content: string | null; tool_calls?: ToolCall[]; tool_call_id?: string }
interface Tool { definition: ToolDef; execute(args: Args): string | Promise<string> }
type ToolGuard = (name: string, args: Args) => string | null | Promise<string | null>;
interface ChatNode { id: string; parentId: string | null; message: Message; isCompact?: boolean }
interface PluginBox { addPrompt(id: string, text: string): void; addTool(name: string, tool: Tool): void; addGuard(guard: ToolGuard): void; onCleanup(fn: () => void): void }
type Plugin = (box: PluginBox) => void;
