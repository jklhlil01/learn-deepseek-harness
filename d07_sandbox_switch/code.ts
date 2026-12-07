/**
 * 第 7 章：安全沙箱（一键切换，基于 d02）
 * ┌────────────────────────────────┐
 * │  【本章新增代码】（约 45 行）     │
 * └────────────────────────────────┘
 *
 * 把“给 AI 用的 bash 工具”和“底层怎么执行命令”拆成两层：
 *   1. 本机底座（localShellPlugin）  ：允许常规本地命令；
 *   2. 沙箱底座（sandboxShellPlugin）：白名单只读模式，写文件、删文件、越界访问一律拦下；
 *   3. 用 /switch sandbox 一键切换底座，bash 工具和主循环一行代码都不用改！
 */

import { execSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

// ======================== 1. 【本章新增代码】（约 45 行）可热切换的执行底座（本机 vs 只读沙箱） ========================

let activeShell: ShellProvider | null = null; // 当前正在干活的执行底座

function rawExec(cmd: string): string {
  try {
    return execSync(cmd, { encoding: 'utf-8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] }).trim().slice(0, 6000) || '（命令执行成功，无输出）';
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    return `命令执行失败：${`${e.stdout ?? ''}\n${e.stderr ?? ''}`.trim() || e.message}`;
  }
}

/** 底座 A：本机执行（正常读写当前项目，只拦极端危险命令） */
function localShellPlugin(box: PluginBox): void {
  const provider: ShellProvider = {
    mode: 'local',
    exec(cmd) {
      if (['rm -rf /', 'shutdown', 'reboot', 'format '].some((d) => cmd.toLowerCase().includes(d))) return '已拦截：太危险的系统命令不能执行。';
      return rawExec(cmd);
    },
  };
  activeShell = provider;
  console.log(`  ↳ ${green('+执行底座: 本机模式（可正常读写）')}`);
  box.addPrompt('shell_mode', '当前终端运行在【本机模式】，可执行常规命令。');
  box.onCleanup(() => { if (activeShell === provider) activeShell = null; console.log(`  ↳ ${purple('-清理底座: 已断开本机模式')}`); });
}

/** 底座 B：只读安全沙箱（白名单查询放行，写/删/重定向/越界一律拒绝） */
const SANDBOX_ALLOW = new Set(['dir', 'ls', 'pwd', 'cd', 'echo', 'type', 'cat', 'head', 'tail', 'findstr', 'grep', 'node', 'git']);
const SANDBOX_FORBID = /(>|<|&&|\|\||;|\brm\b|\bdel\b|\bmkdir\b|\brmdir\b|\bmv\b|\bren\b|\bcp\b|\bcopy\b|\bpush\b|\bcommit\b|\.\.)/i;

function sandboxShellPlugin(box: PluginBox): void {
  const provider: ShellProvider = {
    mode: 'sandbox',
    exec(cmd) {
      const head = cmd.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
      if (!SANDBOX_ALLOW.has(head) || SANDBOX_FORBID.test(cmd)) {
        console.log(red(`[沙箱拦截] 拒绝越权命令: ${cmd}`));
        return `【只读沙箱拦截】禁止执行写操作、删除、重定向或越界命令："${cmd}"。当前仅允许只读查询。`;
      }
      return rawExec(cmd);
    },
  };
  activeShell = provider;
  console.log(`  ↳ ${green('+执行底座: 只读安全沙箱（写/删/越界一律拒绝）')}`);
  box.addPrompt('shell_mode', '当前终端运行在【只读安全沙箱】，只允许查询类命令，禁止写文件或删除操作。');
  box.onCleanup(() => { if (activeShell === provider) activeShell = null; console.log(`  ↳ ${purple('-清理底座: 已断开只读沙箱')}`); });
}

/** bash 工具只管调用 activeShell，底层换成沙箱时它一行代码不用改！ */
const SHELL_HINT = process.platform === 'win32' ? 'Windows cmd（如 dir /b）' : '终端（如 ls）';
function bashPlugin(box: PluginBox): void {
  box.addPrompt('bash', `你可以使用 bash 工具执行 ${SHELL_HINT} 命令。`);
  box.addTool('bash', makeTool('bash', '在当前目录执行终端命令并返回结果。', { command: '要执行的命令' }, (args) => {
    return activeShell ? activeShell.exec(String(args.command ?? '')) : '错误：还没接入任何命令执行底座！';
  }));
}

// ======================== 2. 终端聊天入口（支持 /switch sandbox | /switch local） ========================

async function main(): Promise<void> {
  const shellPlugins: Record<string, Plugin> = { local: localShellPlugin, sandbox: sandboxShellPlugin };
  let unplugShell: (() => void) | null = null;

  const switchShell = (target: string) => {
    if (!shellPlugins[target]) return console.log('用法：/switch <local|sandbox>');
    unplugShell?.(); // 先拔掉旧底座（旧提示词也自动清干净）
    unplugShell = ctx.use(`shell:${target}`, shellPlugins[target]); // 再插上新底座，bash 工具纹丝不动！
  };

  ctx.use('bash', bashPlugin);
  switchShell('local');

  const messages: Message[] = [{ role: 'system', content: '' }];
  const rl = createInterface({ input, output });
  try {
    while (true) {
      const q = (await rl.question(`\n${gray('按 q 退出')}\nd07(${activeShell?.mode ?? 'none'}) >> `)).trim();
      if (!q) continue;
      if (q === 'q' || q === 'exit' || q === 'quit') break;
      if (q === '/prompt') { console.log(gray([...ctx.prompts.values()].join('\n'))); continue; }
      if (q === '/switch' || q.startsWith('/switch ')) { switchShell(q.slice(7).trim()); continue; }
      if (q.startsWith('/')) { console.log(`不认识指令 "${q}"，可用：/switch local、/switch sandbox、/prompt`); continue; }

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
interface ShellProvider { readonly mode: string; exec(command: string): string }
interface PluginBox { addPrompt(id: string, text: string): void; addTool(name: string, tool: Tool): void; addGuard(guard: ToolGuard): void; onCleanup(fn: () => void): void }
type Plugin = (box: PluginBox) => void;
