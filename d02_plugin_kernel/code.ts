/**
 * 第 2 章：插件内核（最核心！）学完这章，就学会了 DeepSeek Harness 70%。
 * ┌────────────────────────────────┐
 * │  【本章新增代码】（约 35 行）     │
 * └────────────────────────────────┘
 *
 * 把ctx对象升级成“能随时插拔的插件盒”：
 *   1. 插上插件（ctx.use）：插件往里加提示词、工具、门卫
 *   2. 拔掉插件（unplug） ：自动清除拔掉，不留垃圾
 *   3. 工具门卫（addGuard）：跑工具前先过一遍安检
 *
 * 从本章起，这套插件底座彻底定型，后面所有章节都不再改动！
 */

import { execSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

// ======================== 1. 读取 .env 并调用大模型（与 d01 一字不改） ========================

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

// ======================== 2. 第一个工具：bash（与 d01 一字不改） ========================

const SHELL_HINT = process.platform === 'win32' ? 'Windows cmd（如 dir /b）' : '终端（如 ls）';
const bashTool: Tool = {
  definition: {
    type: 'function',
    function: {
      name: 'bash',
      description: '在当前目录执行终端命令并返回结果。',
      parameters: {
        type: 'object',
        properties: { command: { type: 'string', description: '要执行的命令' } },
        required: ['command'],
      },
    },
  },
  execute(args) {
    const cmd = String(args.command ?? '');
    if (['rm -rf /', 'shutdown', 'reboot', 'format '].some((d) => cmd.toLowerCase().includes(d))) {
      return '已拦截：太危险的系统命令不能执行。';
    }
    try {
      return execSync(cmd, { encoding: 'utf-8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] }).trim().slice(0, 6000) || '（命令执行成功，无输出）';
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      return `命令执行失败：${`${e.stdout ?? ''}\n${e.stderr ?? ''}`.trim() || e.message}`;
    }
  },
};

// ======================== 3. 【本章新增代码】（约 35 行）把 ctx 升级成“能随时插拔的插件盒” ========================

const ctx = {
  prompts: new Map<string, string>([['base', `你是运行在 ${process.cwd()} 的编程助手，请用中文简洁作答。`]]),
  tools: new Map<string, Tool>(),
  guards: new Set<ToolGuard>(), // 门卫：调用工具前，先执行函数
  llm: callLLM,

  use(name: string, plugin: Plugin): () => void {
    const cleanups: Array<() => void> = []; // 清理插件
    console.log(cyan(`[插件盒] 装上插件: ${name}`));

    // 插件的几个方法
    plugin({
      addPrompt: (id, text) => {
        this.prompts.set(id, text);
        console.log(`  ↳ ${green(`+提示词: ${id}`)}`);
        cleanups.push(() => { this.prompts.delete(id); console.log(`  ↳ ${purple(`-清理提示词: ${id}`)}`); });
      },
      addTool: (toolName, tool) => {
        this.tools.set(toolName, tool);
        console.log(`  ↳ ${green(`+工具: ${toolName}`)}`);
        cleanups.push(() => { this.tools.delete(toolName); console.log(`  ↳ ${purple(`-清理工具: ${toolName}`)}`); });
      },
      addGuard: (guard) => {
        this.guards.add(guard);
        console.log(`  ↳ ${green('+门卫: 工具前置安检')}`);
        cleanups.push(() => { this.guards.delete(guard); console.log(`  ↳ ${purple('-清理门卫')}`); });
      },
      onCleanup: (fn) => cleanups.push(fn), 
    });

    // 返回清理插件的函数
    return () => {
      console.log(purple(`[插件盒] 拔掉插件: ${name}`));
      while (cleanups.length) cleanups.pop()?.();
    };
  },

  async runTool(name: string, args: Args): Promise<string> {
    // 跑工具前，先让所有门卫检查一遍
    for (const guard of this.guards) {
      const blocked = await guard(name, args);
      if (blocked !== null) return blocked;
    }
    const tool = this.tools.get(name);
    return tool ? tool.execute(args) : `找不到工具 "${name}"。`;
  },
};

// ======================== 4. Agent 主循环（与 d01 一字不改） ========================

async function runTurn(messages: Message[]): Promise<string> {
  messages[0] = { role: 'system', content: [...ctx.prompts.values()].join('\n') };

  while (true) {
    const toolDefs = [...ctx.tools.values()].map((t) => t.definition);
    const reply = await ctx.llm(messages, toolDefs);
    messages.push(reply);

    if (!reply.tool_calls?.length) return reply.content ?? '';

    for (const tc of reply.tool_calls) {
      console.log(yellow(`[工具:${tc.function.name}] ${tc.function.arguments}`));
      let out: string;
      try {
        const args = JSON.parse(tc.function.arguments || '{}') as Args;
        out = await ctx.runTool(tc.function.name, args);
      } catch {
        out = '工具参数格式不对（不是合法 JSON），请重试。';
      }
      console.log(gray(out.slice(0, 240)));
      messages.push({ role: 'tool', tool_call_id: tc.id, content: out });
    }
  }
}

// ======================== 5. 本章插件：把 d01 的 bash 变成可插拔插件 ========================

function bashPlugin(box: PluginBox): void {
  box.addPrompt('bash', `你可以使用 bash 工具执行 ${SHELL_HINT} 命令。`);
  box.addTool('bash', bashTool);
}

// ======================== 6. 终端聊天入口（支持 /unload 与 /load） ========================

async function main(): Promise<void> {
  const plugins: Record<string, Plugin> = { bash: bashPlugin }; // 所有可用插件
  const unplugs = new Map<string, () => void>();                // 已装插件对应的“拔掉开关”

  const load = (name: string) => {
    if (!plugins[name]) return console.log(`用法：/load <插件名>，可选：[${Object.keys(plugins).join(', ')}]`);
    if (unplugs.has(name)) return console.log(`插件 "${name}" 已经装上了。`);
    unplugs.set(name, ctx.use(name, plugins[name]));
  };
  const unload = (name: string) => {
    const unplug = unplugs.get(name);
    if (!unplug) return console.log(`用法：/unload <插件名>，当前已装：[${[...unplugs.keys()].join(', ') || '无'}]`);
    unplug();
    unplugs.delete(name);
  };

  load('bash'); // 启动时默认插上 bash 插件

  const messages: Message[] = [{ role: 'system', content: '' }];
  const rl = createInterface({ input, output });
  try {
    while (true) {
      const q = (await rl.question(`\n${gray('按 q 退出')}\nd02 >> `)).trim();
      if (!q) continue;
      if (q === 'q' || q === 'exit' || q === 'quit') break;
      if (q === '/plugins') { console.log(`已装插件：[${[...unplugs.keys()].join(', ')}] | 当前工具：[${[...ctx.tools.keys()].join(', ')}]`); continue; }
      if (q === '/prompt') { console.log(gray([...ctx.prompts.values()].join('\n'))); continue; }
      if (q === '/unload' || q.startsWith('/unload ')) { unload(q.slice(7).trim()); continue; }
      if (q === '/load' || q.startsWith('/load ')) { load(q.slice(5).trim()); continue; }
      if (q.startsWith('/')) { console.log(`不认识指令 "${q}"，可用：/plugins、/prompt、/unload、/load`); continue; }

      const prevLen = messages.length;
      messages.push({ role: 'user', content: q });
      try {
        console.log(`\n${green('[AI 回复]')}\n${await runTurn(messages)}`);
      } catch (err) {
        messages.length = prevLen;
        console.error(red(`本轮出错：${err instanceof Error ? err.message : err}`));
      }
    }
  } finally {
    rl.close();
  }
}

main().catch((e) => console.error(red(`运行出错：${e instanceof Error ? e.message : e}`)));

// ======================== 附录：小工具与类型说明（新手可先跳过） ========================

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
interface PluginBox { addPrompt(id: string, text: string): void; addTool(name: string, tool: Tool): void; addGuard(guard: ToolGuard): void; onCleanup(fn: () => void): void }
type Plugin = (box: PluginBox) => void;
