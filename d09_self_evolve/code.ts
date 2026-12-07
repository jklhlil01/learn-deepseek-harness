/**
 * 第 9 章：自我进化（热重载，基于 d02）
 * ┌────────────────────────────────┐
 * │  【本章新增代码】（约 45 行）     │
 * └────────────────────────────────┘
 *
 * 新插一个“造插件”的插件（creatorPlugin）：
 *   1. AI 可以现场给自己写一个 .mjs 插件文件，存进 d09_self_evolve/plugins/ 目录；
 *   2. 写完不用重启，立刻热插进当前插件盒，下一秒就能直接调用自己刚造的新工具！
 */

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// ======================== 1. 【本章新增代码】（约 45 行）creatorPlugin（AI 自己写插件并热插进来） ========================

const PLUGINS_DIR = resolve(fileURLToPath(import.meta.url), '..', 'plugins');
const customUnplugs = new Map<string, () => void>(); // 记录 AI 自创插件的“拔掉开关”

/** 热加载（或热更新）一个插件文件：有旧版先拔掉，再用 ?t=时间戳 绕过缓存加载新版 */
async function hotLoadPlugin(name: string, filePath: string): Promise<string> {
  const mod = (await import(`${pathToFileURL(filePath).href}?t=${Date.now()}`)) as { default?: Plugin };
  if (typeof mod.default !== 'function') {
    throw new Error('插件文件必须导出一个默认函数：export default function (box) { ... }');
  }
  if (customUnplugs.has(name)) {
    console.log(cyan(`[热重载] 发现同名插件 "${name}"，先拔掉旧版本...`));
    customUnplugs.get(name)!();
  }
  customUnplugs.set(name, ctx.use(`custom:${name}`, mod.default));
  return `插件 "${name}" 热加载成功！当前可用工具：[${[...ctx.tools.keys()].join(', ')}]`;
}

const PLUGIN_GUIDE = `你可以调用 create_plugin 工具给自己写新插件并立刻加载。
插件必须是纯 JavaScript（ESM）代码，照下面模板写就行：
export default function (box) {
  box.addPrompt('插件名', '一句使用说明');
  box.addTool('工具名', {
    definition: {
      type: 'function',
      function: { name: '工具名', description: '功能说明', parameters: { type: 'object', properties: { ... }, required: [...] } }
    },
    execute(args) { return '返回字符串结果'; }
  });
}`;

function creatorPlugin(box: PluginBox): void {
  box.addPrompt('creator', PLUGIN_GUIDE);
  box.addTool('create_plugin', makeTool(
    'create_plugin',
    '编写并立即热加载一个新插件（或热更新已有同名插件）。',
    { name: '插件英文名（仅字母数字下划线，如 calc）', code: '完整 ESM 插件源码（含 export default function (box)）' },
    async (args) => {
      const name = String(args.name ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
      const code = String(args.code ?? '');
      if (!name || !code) return '错误：必须提供合法的 name 和 code。';
      mkdirSync(PLUGINS_DIR, { recursive: true });
      const filePath = resolve(PLUGINS_DIR, `${name}.mjs`);
      writeFileSync(filePath, code, 'utf-8');
      console.log(cyan(`[自我进化] 已写好插件文件: d09_self_evolve/plugins/${name}.mjs`));
      try {
        return await hotLoadPlugin(name, filePath);
      } catch (err: unknown) {
        return `插件加载失败（请修一下代码再调 create_plugin）：${err instanceof Error ? err.message : String(err)}`;
      }
    },
  ));
}

// ======================== 2. 终端聊天入口 ========================

async function main(): Promise<void> {
  ctx.use('bash', bashPlugin);
  ctx.use('creator', creatorPlugin);

  const messages: Message[] = [{ role: 'system', content: '' }];
  const rl = createInterface({ input, output });
  try {
    while (true) {
      const q = (await rl.question(`\n${gray('按 q 退出')}\nd09 >> `)).trim();
      if (!q) continue;
      if (q === 'q' || q === 'exit' || q === 'quit') break;
      if (q === '/plugins') {
        console.log(`当前工具：[${[...ctx.tools.keys()].join(', ')}] | AI 自创插件：[${[...customUnplugs.keys()].join(', ') || '无'}]`);
        continue;
      }
      if (q === '/unload' || q.startsWith('/unload ')) {
        const name = q.slice(7).trim();
        const unplug = customUnplugs.get(name);
        if (!unplug) console.log(`用法：/unload <插件名>，当前自创插件：[${[...customUnplugs.keys()].join(', ') || '无'}]`);
        else { unplug(); customUnplugs.delete(name); }
        continue;
      }
      if (q.startsWith('/')) { console.log(`不认识指令 "${q}"，可用：/plugins、/unload <插件名>`); continue; }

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
interface PluginBox { addPrompt(id: string, text: string): void; addTool(name: string, tool: Tool): void; addGuard(guard: ToolGuard): void; onCleanup(fn: () => void): void }
type Plugin = (box: PluginBox) => void;
