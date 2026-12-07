/**
 * 第 10 章：全功能集成 Harness（终极合体）
 * ┌────────────────────────────────┐
 * │  【本章新增代码】（约 40 行）     │
 * └────────────────────────────────┘
 *
 * 把前 9 章的插件盒 + 对话树 + 全部 8 个功能插件合体，并新增一份“预设套餐表”（PROFILES）：
 *   full    ：全功能编程 + 自我进化（默认）
 *   safe    ：只读安全沙箱模式（启动加 --profile safe）
 *   minimal ：极简模式（启动加 --profile minimal）
 */

import { execSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// ======================== 1. 【本章新增代码】（约 40 行）PROFILES 预设套餐表与总控制台 ========================

const PROFILES: Record<string, ProfileConfig> = {
  full: { shell: 'local', plugins: ['bash', 'read_file', 'approval', 'compact', 'skills', 'mcp', 'creator'], desc: '全功能编程 + 自我进化' },
  safe: { shell: 'sandbox', plugins: ['bash', 'read_file', 'compact', 'skills'], desc: '只读安全沙箱模式' },
  minimal: { shell: 'local', plugins: ['bash'], desc: '极简评估模式' },
};

async function main(): Promise<void> {
  const idx = process.argv.indexOf('--profile');
  const profileName = idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : 'full';
  const profile = PROFILES[profileName];
  if (!profile) throw new Error(`没有叫 "${profileName}" 的预设，可选：[${Object.keys(PROFILES).join(', ')}]`);

  let rl: ReturnType<typeof createInterface> | null = null;
  const mcpScript = resolve(CHAPTER_DIR, '..', 'd08_skills_and_mcp', 'mcp_server.mjs');
  const unplugs = new Map<string, () => void>();
  let unplugShell: (() => void) | null = null;

  const switchShell = (target: string) => {
    if (target !== 'local' && target !== 'sandbox') return console.log('用法：/switch <local|sandbox>');
    unplugShell?.();
    unplugShell = ctx.use(`shell:${target}`, target === 'local' ? localShellPlugin : sandboxShellPlugin);
  };

  const load = async (name: string) => {
    if (unplugs.has(name)) return console.log(`插件 "${name}" 已经装上了。`);
    const factories: Record<string, () => Promise<Plugin> | Plugin> = {
      bash: () => bashPlugin,
      read_file: () => readFilePlugin,
      approval: () => createApprovalPlugin((p) => rl!.question(p)),
      compact: () => compactPlugin,
      skills: () => skillPlugin,
      mcp: () => startMcpPlugin(mcpScript),
      creator: () => creatorPlugin,
    };
    if (!factories[name]) return console.log(`用法：/load <插件名>，可选：[${Object.keys(factories).join(', ')}]`);
    unplugs.set(name, ctx.use(name, await factories[name]()));
  };

  const unload = (name: string) => {
    const unplug = unplugs.get(name) ?? customUnplugs.get(name);
    if (!unplug) return console.log(`用法：/unload <插件名>，当前已装：[${[...unplugs.keys()].join(', ') || '无'}]`);
    unplug();
    unplugs.delete(name);
    customUnplugs.delete(name);
  };

  console.log(cyan(`--- 正在按预设 [${profileName}]（${profile.desc}）装配插件 ---`));
  switchShell(profile.shell);
  for (const name of profile.plugins) await load(name);

  rl = createInterface({ input, output });
  rl.once('close', () => { if (unplugs.has('mcp')) unload('mcp'); });
  const helpText = '指令: /plugins | /prompt | /switch <local|sandbox> | /unload <名> | /load <名> | /tree | /rewind <id> | /fork <名> | /checkout <名> | /compact | /help | q 退出';

  try {
    while (true) {
      const q = (await rl.question(`\n${gray('按 q 退出')}\nd10(${profileName}|${activeShell?.mode ?? 'none'}|${session.branch()}) >> `)).trim();
      if (!q) continue;
      if (q === 'q' || q === 'exit' || q === 'quit') break;
      if (q === '/help') { console.log(helpText); continue; }
      if (q === '/plugins') {
        console.log(`内置插件：[${[...unplugs.keys()].join(', ')}] | 自创插件：[${[...customUnplugs.keys()].join(', ') || '无'}]`);
        console.log(`当前工具：[${[...ctx.tools.keys()].join(', ')}] | 门卫数：${ctx.guards.size} | 底座：${activeShell?.mode ?? '无'}`);
        continue;
      }
      if (q === '/prompt') { console.log(gray([...ctx.prompts.values()].join('\n'))); continue; }
      if (q === '/switch' || q.startsWith('/switch ')) { switchShell(q.slice(7).trim()); continue; }
      if (q === '/unload' || q.startsWith('/unload ')) { unload(q.slice(7).trim()); continue; }
      if (q === '/load' || q.startsWith('/load ')) { await load(q.slice(5).trim()); continue; }
      if (q === '/tree') { console.log(session.tree()); continue; }
      if (q === '/rewind' || q.startsWith('/rewind ')) { console.log(session.rewind(q.slice(7).trim())); continue; }
      if (q === '/fork' || q.startsWith('/fork ')) { const [n, f] = q.slice(5).trim().split(/\s+/); console.log(session.fork(n, f)); continue; }
      if (q === '/checkout' || q.startsWith('/checkout ')) { console.log(session.checkout(q.slice(9).trim())); continue; }
      if (q === '/compact') { console.log((await compactHistory(true)) ?? '压缩插件还没装'); continue; }
      if (q.startsWith('/')) { console.log(`不认识指令 "${q}"，发 /help 查看所有指令。`); continue; }

      const prevHead = session.head();
      try {
        console.log(`\n${green('[AI 回复]')}\n${await runTurn(q)}`);
      } catch (err) {
        session.restore(prevHead);
        console.error(red(`本轮出错：${err instanceof Error ? err.message : err}`));
      }
    }
  } finally {
    if (unplugs.has('mcp')) unload('mcp');
    rl.close();
  }
}

// ======================== 以下是前 9 章学过的全部插件与固定底座（看懂可直接跳过） ========================

try { process.loadEnvFile?.(); } catch {}
const API_KEY = process.env.DEEPSEEK_API_KEY ?? '';
const BASE_URL = (process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com').replace(/\/$/, '');
const MODEL = process.env.MODEL_ID ?? 'deepseek-chat';
const CHAPTER_DIR = resolve(fileURLToPath(import.meta.url), '..');
const SHELL_HINT = process.platform === 'win32' ? 'Windows cmd（如 dir /b）' : '终端（如 ls）';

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

// --- 插件盒 ctx（来自 d02） ---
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

// --- 对话树（来自 d05 + d06） ---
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

  rewind(id: string): string {
    if (!id) return '用法：/rewind <节点ID|root>，可先发 /tree 查看';
    if (id !== 'root' && !this.nodes.has(id)) return red(`找不到节点 "${id}"`);
    this.branches.set(this.current, id === 'root' ? null : id);
    return green(`[会话] 分支 ${this.current} 已倒回到 ${id}`);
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
      if (ev.isCompact) return `${cyan('★压缩摘要')}:${(ev.message.content ?? '').replace(/\s+/g, ' ').slice(0, 22)}`;
      if (ev.message.tool_calls?.length) return `调用:${ev.message.tool_calls.map((t) => t.function.name).join(',')}`;
      return `${ev.message.role}:${(ev.message.content ?? '').replace(/\s+/g, ' ').slice(0, 22)}`;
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

// --- 执行底座：本机 vs 只读沙箱（来自 d07） ---
let activeShell: ShellProvider | null = null;

function rawExec(cmd: string): string {
  try {
    return execSync(cmd, { encoding: 'utf-8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] }).trim().slice(0, 20_000) || '（命令执行成功，无输出）';
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    return `命令执行失败：${`${e.stdout ?? ''}\n${e.stderr ?? ''}`.trim() || e.message}`;
  }
}

function localShellPlugin(box: PluginBox): void {
  const provider: ShellProvider = {
    mode: 'local',
    exec(cmd) {
      if (['rm -rf /', 'shutdown', 'reboot', 'format '].some((d) => cmd.toLowerCase().includes(d))) return '已拦截：太危险的系统命令不能执行。';
      return rawExec(cmd);
    },
  };
  activeShell = provider;
  box.addPrompt('shell_mode', '当前终端运行在【本机模式】，可执行常规命令。');
  box.onCleanup(() => { if (activeShell === provider) activeShell = null; });
}

const SANDBOX_ALLOW = new Set(['dir', 'ls', 'pwd', 'cd', 'echo', 'type', 'cat', 'head', 'tail', 'findstr', 'grep', 'node', 'git']);
const SANDBOX_FORBID = /(>|<|&&|\|\||;|\brm\b|\bdel\b|\bmkdir\b|\brmdir\b|\bmv\b|\bren\b|\bcp\b|\bcopy\b|\bpush\b|\bcommit\b|\.\.)/i;

function sandboxShellPlugin(box: PluginBox): void {
  const provider: ShellProvider = {
    mode: 'sandbox',
    exec(cmd) {
      const head = cmd.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
      if (!SANDBOX_ALLOW.has(head) || SANDBOX_FORBID.test(cmd)) {
        console.log(red(`[沙箱拦截] 拒绝越权命令: ${cmd}`));
        return `【只读沙箱拦截】禁止写操作、删除或越界命令："${cmd}"。`;
      }
      return rawExec(cmd);
    },
  };
  activeShell = provider;
  box.addPrompt('shell_mode', '当前终端运行在【只读安全沙箱】，只允许查询类命令，禁止写文件或删除操作。');
  box.onCleanup(() => { if (activeShell === provider) activeShell = null; });
}

// --- 工具插件：bash & read_file（来自 d02/d03/d07） ---
function bashPlugin(box: PluginBox): void {
  box.addPrompt('bash', `你可以使用 bash 工具执行 ${SHELL_HINT} 命令。`);
  box.addTool('bash', makeTool('bash', '在当前目录执行终端命令。', { command: '要执行的命令' }, (args) => {
    return activeShell ? activeShell.exec(String(args.command ?? '')) : '错误：还没接入命令执行底座。';
  }));
}

function readFilePlugin(box: PluginBox): void {
  box.addPrompt('read_file', '读取文件内容时优先使用 read_file 工具。');
  box.addTool('read_file', makeTool('read_file', '读取当前项目内的文本文件。', { path: '相对文件路径' }, (args) => {
    const rel = String(args.path ?? '');
    const full = resolve(process.cwd(), rel);
    if (!full.startsWith(resolve(process.cwd()))) return '已拦截：不能读取当前项目以外的文件。';
    return existsSync(full) ? readFileSync(full, 'utf-8').slice(0, 6000) : `找不到文件：${rel}`;
  }));
}

// --- 权限审批门卫（来自 d04） ---
const DANGER_CMDS = ['rm', 'del', 'rmdir', 'mv', 'ren', 'mkdir', 'sudo', 'git push', 'curl', 'powershell', 'cmd'];
const dangerPattern = new RegExp(`(?:^|[&|;])\\s*(?:${DANGER_CMDS.map((c) => c.replace(/\s+/g, '\\s+')).join('|')})\\b|>`, 'i');

function createApprovalPlugin(ask: (p: string) => Promise<string>): Plugin {
  return function approvalPlugin(box: PluginBox): void {
    box.addGuard(async (name, args) => {
      if (name !== 'bash') return null;
      const cmd = String(args.command ?? '');
      if (!dangerPattern.test(cmd.replace(/2>\s*(?:nul|\/dev\/null)\b/gi, ''))) return null;
      const ans = (await ask(yellow(`[权限审批] 允许执行敏感命令 "${cmd}"？(y/n): `))).trim().toLowerCase();
      if (ans === 'y' || ans === 'yes') return null;
      console.log(red('[权限审批] 你已拒绝，已拦下这条命令。'));
      return `操作被用户拒绝：不允许执行 "${cmd}"。`;
    });
  };
}

// --- 上下文压缩与存盘插件（来自 d06） ---
const SPILL_DIR = resolve(CHAPTER_DIR, 'spill');
let spillSeq = 0;
let compactEnabled = false;

function spillOutput(toolName: string, text: string): string {
  if (!compactEnabled || text.length <= 1500) return text;
  mkdirSync(SPILL_DIR, { recursive: true });
  const file = `out_${++spillSeq}_${toolName}.txt`;
  writeFileSync(resolve(SPILL_DIR, file), text, 'utf-8');
  console.log(cyan(`[压缩] 输出太长 (${text.length} 字)，已存至 d10_integrated_harness/spill/${file}`));
  return `（输出共 ${text.length} 字，已存到 d10_integrated_harness/spill/${file}，可用 read_spill 分段查看。）\n前 300 字预览：\n${text.slice(0, 300)}...`;
}

async function compactHistory(force = false): Promise<string | null> {
  if (!compactEnabled) return null;
  const msgs = session.getHistory('');
  if (!force && msgs.length <= 12) return null;
  if (msgs.length <= 2) return '当前对话太短，不需要压缩。';
  console.log(cyan(`[压缩] 正在为 ${msgs.length - 1} 条记录生成摘要节点...`));
  const r = await ctx.llm([{ role: 'system', content: '把下面对话浓缩为简洁中文摘要，保留关键结论和文件路径。' }, { role: 'user', content: JSON.stringify(msgs.slice(1)) }], []);
  const summary = r.content?.trim() || '（空摘要）';
  const node = session.append({ role: 'user', content: `【历史对话压缩摘要】\n${summary}` }, true);
  return `${green(`[压缩] 已记入摘要节点 ${node.id}（旧记录在 /tree 里完好保留）`)}\n${summary}`;
}

function compactPlugin(box: PluginBox): void {
  compactEnabled = true;
  box.onCleanup(() => { compactEnabled = false; });
  box.addPrompt('compact', '当工具输出过长转存至 d10_integrated_harness/spill/ 时，可用 read_spill 分段查看。');
  box.addTool('read_spill', makeTool('read_spill', '读取 d10_integrated_harness/spill 转存文件片段。', { file: '文件名', 'offset?': '起始位置（数字）' }, (args) => {
    const file = String(args.file ?? '').replace(/^.*[\\/]/, '');
    const offset = Number(args.offset ?? 0);
    const full = resolve(SPILL_DIR, file);
    if (!existsSync(full)) return `找不到转存文件：${file}`;
    const raw = readFileSync(full, 'utf-8');
    return `[${file} ${offset}~${offset + 1200}/${raw.length}]\n${raw.slice(offset, offset + 1200)}`;
  }));
}

// --- Skills 与 MCP 插件（来自 d08） ---
function skillPlugin(box: PluginBox): void {
  const dir = existsSync(resolve(CHAPTER_DIR, 'skills')) ? resolve(CHAPTER_DIR, 'skills') : resolve(CHAPTER_DIR, '..', 'd08_skills_and_mcp', 'skills');
  const index = new Map<string, { summary: string; file: string }>();
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
      const full = resolve(dir, f);
      index.set(basename(f, '.md'), { summary: readFileSync(full, 'utf-8').split(/\r?\n/)[0]?.replace(/^#\s*/, '') || f, file: full });
    }
  }
  const catalog = [...index.entries()].map(([k, v]) => `- ${k}: ${v.summary}`).join('\n');
  box.addPrompt('skills', `可用技能目录（遇到相关任务先用 load_skill 读取全文）：\n${catalog}`);
  box.addTool('load_skill', makeTool('load_skill', '按名称读取 Markdown 技能手册。', { name: '技能名称' }, (args) => {
    const item = index.get(String(args.name ?? ''));
    return item ? readFileSync(item.file, 'utf-8') : `找不到技能，可选：[${[...index.keys()].join(', ')}]`;
  }));
}

async function startMcpPlugin(serverScript: string): Promise<Plugin> {
  const proc = spawn(process.execPath, [serverScript], { stdio: ['pipe', 'pipe', 'inherit'] });
  const pending = new Map<number, (r: unknown) => void>();
  let rpcId = 0, buf = '';
  proc.stdout.on('data', (chunk: Buffer) => {
    buf += chunk.toString('utf-8');
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      const msg = JSON.parse(line) as { id?: number; result?: unknown };
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)!(msg.result); pending.delete(msg.id); }
    }
  });
  const rpc = (method: string, params: Args = {}) =>
    new Promise<unknown>((ok) => { const id = ++rpcId; pending.set(id, ok); proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`); });
  const listRes = (await rpc('tools/list')) as { tools: McpRemoteTool[] };

  return function mcpPlugin(box: PluginBox): void {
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

// --- 自我进化热重载插件（来自 d09） ---
const CUSTOM_DIR = resolve(CHAPTER_DIR, 'plugins');
const customUnplugs = new Map<string, () => void>();

function creatorPlugin(box: PluginBox): void {
  box.addPrompt('creator', '可调用 create_plugin(name, code) 为自己编写纯 JS ESM 插件（export default function(box){ box.addTool(...); }）并立即热加载。');
  box.addTool('create_plugin', makeTool('create_plugin', '编写并热加载新插件。', { name: '插件英文名', code: '完整 ESM 源码' }, async (args) => {
    const name = String(args.name ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
    const code = String(args.code ?? '');
    if (!name || !code) return '错误：必须提供合法的 name 和 code。';
    mkdirSync(CUSTOM_DIR, { recursive: true });
    const file = resolve(CUSTOM_DIR, `${name}.mjs`);
    writeFileSync(file, code, 'utf-8');
    try {
      const mod = (await import(`${pathToFileURL(file).href}?t=${Date.now()}`)) as { default?: Plugin };
      if (typeof mod.default !== 'function') return '错误：必须 export default 一个函数。';
      customUnplugs.get(name)?.();
      customUnplugs.set(name, ctx.use(`custom:${name}`, mod.default));
      return `插件 "${name}" 已热加载！当前工具：[${[...ctx.tools.keys()].join(', ')}]`;
    } catch (err: unknown) {
      return `加载失败：${err instanceof Error ? err.message : String(err)}`;
    }
  }));
}

// --- Agent 主循环 ---
async function runTurn(userInput: string): Promise<string> {
  await compactHistory(false);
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
interface ShellProvider { readonly mode: string; exec(cmd: string): string }
interface McpRemoteTool { name: string; description: string; inputSchema: Args }
interface ProfileConfig { shell: 'local' | 'sandbox'; plugins: string[]; desc: string }
interface PluginBox { addPrompt(id: string, text: string): void; addTool(name: string, tool: Tool): void; addGuard(guard: ToolGuard): void; onCleanup(fn: () => void): void }
type Plugin = (box: PluginBox) => void;
