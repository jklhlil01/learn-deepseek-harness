/**
 * 第 5 章：对话回溯与分叉（基于 d02）
 * ┌────────────────────────────────┐
 * │  【本章新增代码】（约 75 行）     │
 * └────────────────────────────────┘
 *
 * 把聊天记录从“只能一路往下写的数组”升级成“像 Git 一样的对话树”：
 *   1. 每句话只往树上追加、绝不删旧记录；
 *   2. 聊歪了用 /rewind 倒回任意节点，或用 /fork 开一条平行分支做对比。
 */

import { execSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

// ======================== 1. 【本章新增代码】（约 75 行）对话树（像 Git 一样管理聊天记录） ========================

class ChatTree {
  private nodes = new Map<string, ChatNode>();                         // 所有聊过的节点（只增不删）
  private branches = new Map<string, string | null>([['main', null]]); // 每个分支当前指到哪个节点
  private current = 'main';
  private seq = 0;

  branch(): string { return this.current; }
  head(): string | null { return this.branches.get(this.current) ?? null; }

  // 往当前分支末尾挂一条新消息
  append(message: Message): ChatNode {
    const id = `e${++this.seq}`;
    const node: ChatNode = { id, parentId: this.head(), message };
    this.nodes.set(id, node);
    this.branches.set(this.current, id);
    return node;
  }

  // 报错时撤回本轮刚加进去的悬空节点，避免 /tree 里留下没回复的废记录
  restore(prevHead: string | null): void {
    let cursor = this.head();
    while (cursor && cursor !== prevHead) {
      const node = this.nodes.get(cursor);
      this.nodes.delete(cursor);
      cursor = node?.parentId ?? null;
    }
    this.branches.set(this.current, prevHead);
  }

  // 从当前分支指针一路往回追溯到起点，拼出要发给大模型的聊天记录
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

  // 无损倒带：只挪指针，旧记录全留在树里
  rewind(targetId: string): string {
    if (!targetId) return '用法：/rewind <节点ID|root>，可先发 /tree 查看';
    if (targetId !== 'root' && !this.nodes.has(targetId)) return red(`找不到节点 "${targetId}"`);
    this.branches.set(this.current, targetId === 'root' ? null : targetId);
    return green(`[会话] 分支 ${this.current} 已倒回到 ${targetId}（旧记录完好保留）`);
  }

  // 开新分支：从指定节点（默认当前位置）分叉并切过去
  fork(name: string, fromId?: string): string {
    if (!name) return '用法：/fork <新分支名> [起点ID|root]';
    if (this.branches.has(name)) return red(`分支 "${name}" 已经存在`);
    let base: string | null = this.head();
    if (fromId === 'root') {
      base = null;
    } else if (fromId) {
      if (!this.nodes.has(fromId)) return red(`找不到起点节点 "${fromId}"`);
      base = fromId;
    }
    this.branches.set(name, base);
    this.current = name;
    return green(`[会话] 已从 ${base ?? 'root'} 分叉出 "${name}" 并切过去`);
  }

  // 切到别的分支继续聊
  checkout(name: string): string {
    if (!name || !this.branches.has(name)) return `用法：/checkout <分支名>，可选：[${[...this.branches.keys()].join(', ')}]`;
    this.current = name;
    return green(`[会话] 已切到分支 "${name}"（当前节点 = ${this.head() ?? 'root'}）`);
  }

  // 把整棵对话树画出来
  tree(): string {
    const tag = (id: string | null) => {
      const names = [...this.branches.entries()].filter(([, h]) => h === id).map(([b]) => (b === this.current ? `*${b}(当前)` : b));
      return names.length ? ` ${green(`◄── [${names.join(', ')}]`)}` : '';
    };
    const brief = (m: Message) =>
      m.tool_calls?.length
        ? `调用工具:${m.tool_calls.map((t) => t.function.name).join(',')}`
        : `${m.role}:${(m.content ?? '').replace(/\s+/g, ' ').slice(0, 26)}`;

    const lines = [`root${tag(null)}`];
    const walk = (pid: string | null, pre: string) => {
      const kids = [...this.nodes.values()].filter((e) => e.parentId === pid);
      kids.forEach((k, i) => {
        const last = i === kids.length - 1;
        lines.push(`${pre}${last ? '└── ' : '├── '}${k.id} [${brief(k.message)}]${tag(k.id)}`);
        walk(k.id, pre + (last ? '    ' : '│   '));
      });
    };
    walk(null, '');
    return lines.join('\n');
  }
}

const session = new ChatTree();

function sessionPlugin(box: PluginBox): void {
  console.log(`  ↳ ${green('+会话树: 支持 /tree /rewind /fork /checkout')}`);
  box.onCleanup(() => console.log(`  ↳ ${purple('-清理会话树插件')}`));
}

// ======================== 2. 主循环与终端入口（读写换成 session） ========================

async function runTurn(userInput: string): Promise<string> {
  session.append({ role: 'user', content: userInput });
  while (true) {
    const systemPrompt = [...ctx.prompts.values()].join('\n');
    const reply = await ctx.llm(session.getHistory(systemPrompt), [...ctx.tools.values()].map((t) => t.definition));
    session.append(reply);
    if (!reply.tool_calls?.length) return reply.content ?? '';
    for (const tc of reply.tool_calls) {
      console.log(yellow(`[工具:${tc.function.name}] ${tc.function.arguments}`));
      let out: string;
      try { out = await ctx.runTool(tc.function.name, JSON.parse(tc.function.arguments || '{}') as Args); } catch { out = '工具参数格式不对（不是合法 JSON），请重试。'; }
      console.log(gray(out.slice(0, 240)));
      session.append({ role: 'tool', tool_call_id: tc.id, content: out });
    }
  }
}

async function main(): Promise<void> {
  ctx.use('session', sessionPlugin);
  const plugins: Record<string, Plugin> = { bash: bashPlugin };
  const unplugs = new Map<string, () => void>();
  const load = (n: string) => { if (!plugins[n]) return console.log(`用法：/load <插件名>，可选：[${Object.keys(plugins).join(', ')}]`); if (!unplugs.has(n)) unplugs.set(n, ctx.use(n, plugins[n])); };
  const unload = (n: string) => { const u = unplugs.get(n); if (!u) return console.log(`用法：/unload <插件名>，当前已装：[${[...unplugs.keys()].join(', ') || '无'}]`); u(); unplugs.delete(n); };
  load('bash');

  const rl = createInterface({ input, output });
  try {
    while (true) {
      const q = (await rl.question(`\n${gray('按 q 退出')}\nd05(${session.branch()}) >> `)).trim();
      if (!q) continue;
      if (q === 'q' || q === 'exit' || q === 'quit') break;
      if (q === '/tree') { console.log(session.tree()); continue; }
      if (q === '/rewind' || q.startsWith('/rewind ')) { console.log(session.rewind(q.slice(7).trim())); continue; }
      if (q === '/fork' || q.startsWith('/fork ')) { const [n, f] = q.slice(5).trim().split(/\s+/); console.log(session.fork(n, f)); continue; }
      if (q === '/checkout' || q.startsWith('/checkout ')) { console.log(session.checkout(q.slice(9).trim())); continue; }
      if (q === '/unload' || q.startsWith('/unload ')) { unload(q.slice(7).trim()); continue; }
      if (q === '/load' || q.startsWith('/load ')) { load(q.slice(5).trim()); continue; }
      if (q.startsWith('/')) { console.log(`不认识指令 "${q}"，可用：/tree、/rewind、/fork、/checkout`); continue; }

      const prevHead = session.head();
      try {
        console.log(`\n${green('[AI 回复]')}\n${await runTurn(q)}`);
      } catch (err) {
        session.restore(prevHead); // 失败就撤回本轮悬空节点，不污染对话树
        console.error(red(`本轮出错：${err instanceof Error ? err.message : err}`));
      }
    }
  } finally {
    rl.close();
  }
}

// ======================== 以下是第 1~2 章学过的固定底座（看懂可直接跳过） ========================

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
    return execSync(cmd, { encoding: 'utf-8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] }).trim().slice(0, 6000) || '（命令执行成功，无输出）';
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
interface ChatNode { id: string; parentId: string | null; message: Message }
interface PluginBox { addPrompt(id: string, text: string): void; addTool(name: string, tool: Tool): void; addGuard(guard: ToolGuard): void; onCleanup(fn: () => void): void }
type Plugin = (box: PluginBox) => void;
