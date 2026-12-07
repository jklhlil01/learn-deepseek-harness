/**
 * 第 8 章：Skills 与 MCP（基于 d02）
 * ┌────────────────────────────────┐
 * │  【本章新增代码】（约 65 行）     │
 * └────────────────────────────────┘
 *
 * 一次新插两个业界最常见的扩展插件：
 *   1. skillPlugin：平时只给 AI 看技能目录（省 Token），真遇到任务再调 load_skill 翻完整手册；
 *   2. mcpPlugin  ：拉起外部独立子进程（mcp_server.mjs），自动发现它的工具；拔掉插件时顺手关掉子进程。
 */

import { execSync, spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';

// ======================== 1. 【本章新增代码】（约 65 行）skillPlugin + mcpPlugin ========================

const CHAPTER_DIR = resolve(fileURLToPath(import.meta.url), '..');

/** 新增插件 1：按需读技能手册（先只把标题目录放进提示词，用到时 AI 自己调 load_skill 展开） */
function skillPlugin(box: PluginBox): void {
  const skillsDir = resolve(CHAPTER_DIR, 'skills');
  const index = new Map<string, { summary: string; file: string }>();

  if (existsSync(skillsDir)) {
    for (const f of readdirSync(skillsDir).filter((n) => n.endsWith('.md'))) {
      const full = resolve(skillsDir, f);
      const title = readFileSync(full, 'utf-8').split(/\r?\n/)[0]?.replace(/^#\s*/, '') || f;
      index.set(basename(f, '.md'), { summary: title, file: full });
    }
  }

  const catalog = [...index.entries()].map(([k, v]) => `- ${k}: ${v.summary}`).join('\n');
  box.addPrompt('skills', `可用技能目录（遇到相关任务时先用 load_skill 读取完整规范）：\n${catalog}`);
  box.addTool('load_skill', makeTool('load_skill', '按名称读取某个技能的完整 Markdown 手册。', { name: '技能名称' }, (args) => {
    const item = index.get(String(args.name ?? ''));
    return item ? readFileSync(item.file, 'utf-8') : `找不到该技能，可选：[${[...index.keys()].join(', ')}]`;
  }));
}

/** 新增插件 2：极简 MCP 客户端（启动外部工具进程，通过标准输入输出 JSON-RPC 通信） */
async function startMcpPlugin(serverScript: string): Promise<Plugin> {
  const proc = spawn(process.execPath, [serverScript], { stdio: ['pipe', 'pipe', 'inherit'] });
  const pending = new Map<number, (result: unknown) => void>();
  let rpcId = 0;
  let buf = '';

  // 收取子进程一行一行发回来的 JSON 回复
  proc.stdout.on('data', (chunk: Buffer) => {
    buf += chunk.toString('utf-8');
    const lines = buf.split('\n');
    buf = lines.pop() ?? ''; // 最后一段可能还没收完整，留着下次拼
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      const msg = JSON.parse(line) as { id?: number; result?: unknown };
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)!(msg.result);
        pending.delete(msg.id);
      }
    }
  });

  // 给子进程发一条 JSON-RPC 请求并等它回信
  const rpc = (method: string, params: Args = {}) =>
    new Promise<unknown>((ok) => {
      const id = ++rpcId;
      pending.set(id, ok);
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });

  // 问问外部进程都有哪些工具
  const listRes = (await rpc('tools/list')) as { tools: McpRemoteTool[] };

  return function mcpPlugin(box: PluginBox): void {
    // 拔掉 MCP 插件时，顺手把外部子进程也一起关掉！
    box.onCleanup(() => { proc.kill(); console.log(`  ↳ ${purple('-清理进程: 已关闭外部 MCP 子进程')}`); });
    for (const rt of listRes.tools) {
      box.addTool(rt.name, {
        definition: { type: 'function', function: { name: rt.name, description: `[MCP] ${rt.description}`, parameters: rt.inputSchema } },
        async execute(args) {
          const res = (await rpc('tools/call', { name: rt.name, arguments: args })) as { content: Array<{ text: string }> };
          return res.content.map((x) => x.text).join('\n');
        },
      });
    }
  };
}

// ======================== 2. 终端聊天入口 ========================

async function main(): Promise<void> {
  const mcpServerPath = resolve(CHAPTER_DIR, 'mcp_server.mjs');
  const unplugs = new Map<string, () => void>();

  const load = async (name: string) => {
    if (unplugs.has(name)) return console.log(`插件 "${name}" 已经装上了。`);
    if (name === 'bash') unplugs.set(name, ctx.use('bash', bashPlugin));
    else if (name === 'skills') unplugs.set(name, ctx.use('skills', skillPlugin));
    else if (name === 'mcp') unplugs.set(name, ctx.use('mcp', await startMcpPlugin(mcpServerPath)));
    else console.log('用法：/load <插件名>，可选：[bash, skills, mcp]');
  };
  const unload = (name: string) => {
    const unplug = unplugs.get(name);
    if (!unplug) return console.log(`用法：/unload <插件名>，当前已装：[${[...unplugs.keys()].join(', ') || '无'}]`);
    unplug();
    unplugs.delete(name);
  };

  await load('bash');
  await load('skills');
  await load('mcp');

  const messages: Message[] = [{ role: 'system', content: '' }];
  const rl = createInterface({ input, output });
  rl.once('close', () => { if (unplugs.has('mcp')) unload('mcp'); }); // 退出或 Ctrl+C 时自动关掉 MCP 子进程
  try {
    while (true) {
      const q = (await rl.question(`\n${gray('按 q 退出')}\nd08 >> `)).trim();
      if (!q) continue;
      if (q === 'q' || q === 'exit' || q === 'quit') break;
      if (q === '/plugins') { console.log(`已装插件：[${[...unplugs.keys()].join(', ')}] | 当前工具：[${[...ctx.tools.keys()].join(', ')}]`); continue; }
      if (q === '/prompt') { console.log(gray([...ctx.prompts.values()].join('\n'))); continue; }
      if (q === '/unload' || q.startsWith('/unload ')) { unload(q.slice(7).trim()); continue; }
      if (q === '/load' || q.startsWith('/load ')) { await load(q.slice(5).trim()); continue; }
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
    if (unplugs.has('mcp')) unload('mcp');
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

async function runTurn(messages: Message[]): Promise<string> {
  messages[0] = { role: 'system', content: [...ctx.prompts.values()].join('\n') };
  while (true) {
    const reply = await ctx.llm(messages, [...ctx.tools.values()].map((t) => t.definition));
    messages.push(reply);
    if (!reply.tool_calls?.length) return reply.content ?? '';
    for (const tc of reply.tool_calls) {
      console.log(yellow(`[工具:${tc.function.name}] ${tc.function.arguments}`));
      let out: string;
      try { out = await ctx.runTool(tc.function.name, JSON.parse(tc.function.arguments || '{}') as Args); } catch { out = '工具参数格式不对（不是合法 JSON），请重试。'; }
      console.log(gray(out.slice(0, 240)));
      messages.push({ role: 'tool', tool_call_id: tc.id, content: out });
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
interface McpRemoteTool { name: string; description: string; inputSchema: Args }
interface PluginBox { addPrompt(id: string, text: string): void; addTool(name: string, tool: Tool): void; addGuard(guard: ToolGuard): void; onCleanup(fn: () => void): void }
type Plugin = (box: PluginBox) => void;
