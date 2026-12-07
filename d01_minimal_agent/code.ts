/**
 * 第 1 章：最小可对话 Agent。学完这章，就学会了 DeepSeek Harness 50%。
 * ┌────────────────────────────────┐
 * │  【本章核心代码】（约 85 行）     │
 * └────────────────────────────────┘
 * 
 * 目标：跑通一个能干活的 agent。
 *
 * 核心就 3 件事：
 *   1. callLLM ：把聊天记录发给模型，拿到回复
 *   2. ctx     ：装提示词和工具的对象
 *   3. runTurn ：AI 决定要不要用工具，用完把结果塞回聊天记录，直到给出最终回答
 */

import { execSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

// ======================== 1. 读取 .env 并调用大模型 ========================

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
    signal: AbortSignal.timeout(60_000), // 60 秒，防止一直卡住
  });
  if (!res.ok) throw new Error(`模型接口报错 (${res.status}): ${await res.text()}`);
  const data = (await res.json()) as { choices: Array<{ message: Message }> };
  return data.choices[0].message;
}

// ======================== 2. 第一个工具：bash（替你敲终端命令） ========================

const SHELL_HINT = process.platform === 'win32' ? 'Windows cmd（如 dir /b）' : '终端（如 ls）';
// OpenAI 原始工具格式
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
  // 工具函数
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

// ======================== 3. 普通盒子 ctx对象 ========================

const ctx = {
  prompts: new Map<string, string>([['base', `你是运行在 ${process.cwd()} 的编程助手，请用中文简洁作答。`]]),
  tools: new Map<string, Tool>(),
  llm: callLLM,
  async runTool(name: string, args: Args): Promise<string> {
    const tool = this.tools.get(name);
    return tool ? tool.execute(args) : `找不到工具 "${name}"。`;
  },
};

// 直接把 bash 的提示词和工具放进盒子里
ctx.prompts.set('bash', `你可以使用 bash 工具执行 ${SHELL_HINT} 命令。`);
ctx.tools.set('bash', bashTool);

// ======================== 4. Agent 主循环（AI 边想边干活） ========================

async function runTurn(messages: Message[]): Promise<string> {
  // 每轮对话前，把盒子里所有提示词拼成最新的系统提示词
  messages[0] = { role: 'system', content: [...ctx.prompts.values()].join('\n') };

  while (true) {
    const toolDefs = [...ctx.tools.values()].map((t) => t.definition);
    const reply = await ctx.llm(messages, toolDefs); // 1. 问大模型下一步干嘛
    messages.push(reply);

    if (!reply.tool_calls?.length) return reply.content ?? ''; // 2. 不用调工具了 -> 直接回答用户

    // 3. 模型想用工具 -> 逐个执行，把结果塞回聊天记录，再继续问模型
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

// ======================== 5. 终端聊天入口 ========================

async function main(): Promise<void> {
  const messages: Message[] = [{ role: 'system', content: '' }];
  const rl = createInterface({ input, output });
  try {
    while (true) {
      const q = (await rl.question(`\n${gray('按 q 退出')}\nd01 >> `)).trim();
      if (!q) continue;
      if (q === 'q' || q === 'exit' || q === 'quit') break;
      if (q.startsWith('/')) { console.log('本章没有斜杠指令，直接输入问题即可（输入 q 退出）'); continue; }

      const prevLen = messages.length;
      messages.push({ role: 'user', content: q });
      try {
        console.log(`\n${green('[AI 回复]')}\n${await runTurn(messages)}`);
      } catch (err) {
        messages.length = prevLen; // 失败就撤回刚才那句话，不影响后面的对话
        console.error(red(`本轮出错：${err instanceof Error ? err.message : err}`));
      }
    }
  } finally {
    rl.close();
  }
}

main().catch((e) => console.error(red(`运行出错：${e instanceof Error ? e.message : e}`)));

// ======================== 附录：小工具与类型说明（新手可先跳过） ========================

// 终端上色小函数（只是让打印更好看，不影响任何逻辑）
function red(s: string): string { return `\x1b[31m${s}\x1b[0m`; }
function green(s: string): string { return `\x1b[32m${s}\x1b[0m`; }
function yellow(s: string): string { return `\x1b[33m${s}\x1b[0m`; }
function gray(s: string): string { return `\x1b[90m${s}\x1b[0m`; }

type Args = Record<string, unknown>;
interface ToolDef { type: 'function'; function: { name: string; description: string; parameters: Args } }
interface ToolCall { id: string; type: 'function'; function: { name: string; arguments: string } }
interface Message { role: 'system' | 'user' | 'assistant' | 'tool'; content: string | null; tool_calls?: ToolCall[]; tool_call_id?: string }
interface Tool { definition: ToolDef; execute(args: Args): string | Promise<string> }
