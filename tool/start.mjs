import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(ROOT);

const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[90m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  white: '\x1b[97m',
};

const CHAPTERS = [
  {
    id: '1',
    name: 'd01 · 最小可对话 Agent',
    file: 'd01_minimal_agent/code.ts',
    args: [],
    goal: '跑通最基础的 AI 助手，能自己调终端命令干活',
    commands: '无（直接打字对话）',
    prompts: [
      { send: '列出当前目录有哪些文件', note: '看 AI 自动调用 bash 命令' },
      { send: '看看 package.json 里有哪些脚本', note: '继续用命令读取项目信息' },
    ],
  },
  {
    id: '2',
    name: 'd02 · 插件内核（最核心！）',
    file: 'd02_plugin_kernel/code.ts',
    args: [],
    goal: '把功能做成可拆装的插件，对话中途能随时关掉或恢复',
    commands: '/plugins | /prompt | /unload bash | /load bash',
    prompts: [
      { send: '/unload bash', note: '热卸载终端工具' },
      { send: '列出当前目录', note: '验证 AI 已失去终端能力' },
      { send: '/load bash', note: '再热加载回来' },
      { send: '列出当前目录', note: '验证终端能力已恢复' },
    ],
  },
  {
    id: '3',
    name: 'd03 · 多工具与动态提示词',
    file: 'd03_multi_tools/code.ts',
    args: [],
    goal: '新增读文件插件，装卸任意插件时，工具和提示词会自动同步增删',
    commands: '/plugins | /prompt | /unload <名> | /load <名>',
    prompts: [
      { send: '/prompt', note: '查看同时包含 bash 和 read_file 的提示词' },
      { send: '/unload bash', note: '只卸掉 bash' },
      { send: '/prompt', note: '验证提示词里 bash 已自动消失' },
      { send: '读一下 package.json，告诉我版本号', note: '验证 read_file 依然正常' },
    ],
  },
  {
    id: '4',
    name: 'd04 · 权限与审批',
    file: 'd04_permission_hooks/code.ts',
    args: [],
    goal: '敏感命令执行前暂停问 y/n，防止 AI 乱改或误删文件',
    commands: '/plugins | /unload approval | /load approval',
    prompts: [
      { send: '在 d04_permission_hooks 下创建临时目录 tmp_test', note: '触发 y/n 审批，可输 n 拒绝' },
      { send: '列出当前目录', note: '普通查询直接放行，不弹窗' },
    ],
  },
  {
    id: '5',
    name: 'd05 · 对话回溯与分叉',
    file: 'd05_session_branch/code.ts',
    args: [],
    goal: '保存完整对话记录，聊歪了可以随时撤回重问，或开新分支对比',
    commands: '/tree | /rewind <节点> | /fork <分支名> [起点] | /checkout <分支名>',
    prompts: [
      { send: '看看根目录和 package.json', note: '在主线 main 聊一轮' },
      { send: '/tree', note: '查看主线 main 当前的对话树' },
      { send: '/fork alt root', note: '从起点分叉出新分支 alt' },
      { send: '/tree', note: '查看新分支 alt 已切到起点 root' },
      { send: '看看 d02 目录和 tsconfig.json', note: '在支线 alt 聊另一话题' },
      { send: '/tree', note: '查看 main 和 alt 两条分支共存' },
    ],
  },
  {
    id: '6',
    name: 'd06 · 上下文压缩',
    file: 'd06_context_compact/code.ts',
    args: [],
    goal: '防止聊天太长撑爆上下文：超长结果自动存文件，长对话自动做摘要',
    commands: '/compact | /tree | /rewind <节点> | /fork <分支名>',
    prompts: [
      { send: '递归列出 node_modules 下所有文件并一句话总结', note: '触发超长输出存进章节 spill 目录' },
      { send: '/compact', note: '生成压缩摘要节点' },
      { send: '/tree', note: '查看 ★压缩摘要，且旧历史一条不丢' },
      { send: '刚才查的目录里有哪些主要包？', note: '验证压缩后依然记得关键结论' },
    ],
  },
  {
    id: '7',
    name: 'd07 · 安全沙箱（一键切换）',
    file: 'd07_sandbox_switch/code.ts',
    args: [],
    goal: '一键把命令执行从本机切到只读沙箱，只准查询、不准写删',
    commands: '/switch sandbox | /switch local | /prompt',
    prompts: [
      { send: '/switch sandbox', note: '切到只读安全沙箱' },
      { send: '在 d07_sandbox_switch 下创建文件夹 tmp_sbx', note: '观察写操作被沙箱拦截' },
      { send: '列出当前目录', note: '只读查询正常放行' },
    ],
  },
  {
    id: '8',
    name: 'd08 · Skills 与 MCP',
    file: 'd08_skills_and_mcp/code.ts',
    args: [],
    goal: '按需读取技能手册（Skills），并接入外部独立工具进程（MCP）',
    commands: '/plugins | /prompt | /unload <bash|skills|mcp> | /load <名>',
    prompts: [
      { send: '现在几点了？', note: '调用外部 MCP 工具进程' },
      { send: '按 git_commit 规范写一条提交信息：新增启动器', note: '按需加载技能手册' },
      { send: '/unload mcp', note: '关闭外部 MCP 进程并移除工具' },
      { send: '/plugins', note: '确认 MCP 工具已干净消失' },
    ],
  },
  {
    id: '9',
    name: 'd09 · 自我进化（热重载）',
    file: 'd09_self_evolve/code.ts',
    args: [],
    goal: '让 AI 自己现场写一个新工具插件，并立刻加载进当前程序使用',
    commands: '/plugins | /unload <插件名>',
    prompts: [
      { send: '写一个叫 calc 的加法插件并立刻加载进来', note: 'AI 自己写文件并热加载' },
      { send: '用 calc 算一下 1234 + 5678', note: '立刻调用刚写的新工具' },
      { send: '/plugins', note: '查看动态自创插件列表' },
    ],
  },
  {
    id: '10',
    name: 'd10 · 全功能集成 Harness',
    file: 'd10_integrated_harness/code.ts',
    args: [],
    goal: '把前面所有功能合体成一个完整助手，支持按需开关任意插件',
    commands: '/help | /plugins | /switch sandbox | /tree | /compact',
    prompts: [
      { send: '/plugins', note: '查看全部插件、工具与守卫同时在线' },
      { send: '现在几点了？', note: '测试外部 MCP 工具' },
      { send: '/switch sandbox', note: '现场切到只读沙箱' },
      { send: '/tree', note: '查看完整事件树记录' },
    ],
  },
];

// ======================== 1. 读取与检测 .env API 配置 ========================

function parseEnvFile() {
  const envPath = path.resolve(process.cwd(), '.env');
  const cfg = { exists: false, key: '', baseUrl: 'https://api.deepseek.com', model: 'deepseek-v4.1-flash' };
  if (!fs.existsSync(envPath)) return cfg;
  cfg.exists = true;
  for (const line of fs.readFileSync(envPath, 'utf-8').split(/\r?\n/)) {
    const m = line.trim().match(/^([^#=]+)=(.*)$/);
    if (!m) continue;
    const k = m[1].trim();
    const v = m[2].trim().replace(/^["']|["']$/g, '');
    if (k === 'DEEPSEEK_API_KEY') cfg.key = v;
    if (k === 'DEEPSEEK_BASE_URL' && v) cfg.baseUrl = v.replace(/\/$/, '');
    if (k === 'MODEL_ID' && v) cfg.model = v;
  }
  return cfg;
}

async function checkApiHealth(cfg) {
  if (!cfg.exists) return { ok: false, msg: '未找到 .env 文件，请输入 w 重新配置' };
  if (!cfg.key || cfg.key.includes('你的密钥')) return { ok: false, msg: '未填写密钥，请打开 .env 填入 DEEPSEEK_API_KEY（或输入 w 重填）' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`${cfg.baseUrl}/models`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${cfg.key}` },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) return { ok: true, msg: `API 连通正常 (${cfg.model})` };
    if (res.status === 401 || res.status === 403) {
      return { ok: false, msg: `API 密钥无效 (HTTP ${res.status})，请检查 .env 里的 DEEPSEEK_API_KEY（或输入 w 重填）` };
    }
    if (res.status === 402) {
      return { ok: false, msg: `API 账户余额不足 (HTTP 402)，请充值或检查 .env 中的密钥` };
    }

    const ping = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.key}` },
      body: JSON.stringify({ model: cfg.model, messages: [{ role: 'user', content: 'hi' }], max_tokens: 1 }),
    });
    if (ping.ok) return { ok: true, msg: `API 连通正常 (${cfg.model})` };
    if (ping.status === 401 || ping.status === 403) {
      return { ok: false, msg: `API 密钥无效 (HTTP ${ping.status})，请检查 .env 里的 DEEPSEEK_API_KEY（或输入 w 重填）` };
    }
    if (ping.status === 400 || ping.status === 404) {
      return { ok: false, msg: `接口地址或模型名有误 (HTTP ${ping.status})，请检查 .env 里的地址和 MODEL_ID` };
    }
    if (ping.status === 402 || ping.status === 429) {
      return { ok: false, msg: `余额不足或请求受限 (HTTP ${ping.status})，请检查账户状态或稍后重试` };
    }
    return { ok: false, msg: `API 返回异常 (HTTP ${ping.status})，请检查 .env 配置或输入 w 重填` };
  } catch (err) {
    clearTimeout(timer);
    const reason = err.name === 'AbortError' ? '连接超时' : err.message;
    return { ok: false, msg: `无法连接服务器（${reason}），请检查网络、代理设置或 .env 里的接口地址` };
  }
}

async function runEnvWizard(ask, isFirstTime = false) {
  console.log(`\n${C.cyan}═══════════════════════════════════════════════════════════════════${C.reset}`);
  console.log(isFirstTime
    ? `  ${C.bold}首次使用：请先填写你的 API 配置${C.reset}`
    : `  ${C.bold}修改 API 配置${C.reset}`);
  console.log(`  ${C.dim}提示：填完会自动存到当前文件夹的 .env 文件${C.reset}`);
  console.log(`${C.cyan}═══════════════════════════════════════════════════════════════════${C.reset}`);
  const cur = parseEnvFile();
  const baseUrl = (await ask('1. 接口地址 DEEPSEEK_BASE_URL（如 https://api.deepseek.com）: ')).trim() || cur.baseUrl;
  const key = (await ask('2. API 密钥 DEEPSEEK_API_KEY（如 sk-xxxx）: ')).trim() || cur.key;
  const model = (await ask('3. 模型名称 MODEL_ID（如 deepseek-v4.1-flash）: ')).trim() || cur.model;
  const content = `# DeepSeek API 配置（也兼容任何 OpenAI 格式的接口）\n\nDEEPSEEK_BASE_URL=${baseUrl}\nDEEPSEEK_API_KEY=${key}\nMODEL_ID=${model}\n`;
  fs.writeFileSync(path.resolve(process.cwd(), '.env'), content, 'utf-8');
  console.log(`${C.green}✅ 配置已保存到 .env 文件${C.reset}`);
}

// ======================== 2. 启动章节 + “思考中”动画 + 接管提示符 ========================

async function runChapter(chapter, extraArgs, rl) {
  console.log(`\n${C.cyan}═══════════════════════════════════════════════════════════════════${C.reset}`);
  console.log(`  ${C.bold}${chapter.name}${C.reset}    ${C.dim}按 q 退出章节${C.reset}`);
  console.log(`${C.dim}-------------------------------------------------------------------${C.reset}`);
  console.log(`  ${C.green}本章目标：${C.reset}${chapter.goal}`);
  console.log(`  ${C.yellow}内置指令：${C.reset}${chapter.commands}`);
  console.log(`  ${C.magenta}推荐试问：${C.reset}`);
  chapter.prompts.forEach((p, idx) => {
    console.log(`    ${C.dim}${idx + 1}.${C.reset} ${C.bold}${C.white}${p.send}${C.reset}   ${C.dim}# ${p.note}${C.reset}`);
  });
  console.log(`${C.cyan}═══════════════════════════════════════════════════════════════════${C.reset}\n`);

  const scriptPath = path.resolve(process.cwd(), chapter.file);
  const child = spawn(process.execPath, [scriptPath, ...chapter.args, ...extraArgs], {
    cwd: process.cwd(),
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let frameIdx = 0;
  let spinnerTimer = null;
  let idleTimer = null;
  let thinkingStart = 0;
  let waitingReply = false;
  let spinnerVisible = false;

  const stopSpinner = () => {
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    if (spinnerTimer) { clearInterval(spinnerTimer); spinnerTimer = null; }
    if (spinnerVisible) {
      process.stdout.write('\r\x1b[2K');
      spinnerVisible = false;
    }
  };

  const startSpinner = () => {
    if (spinnerTimer || !waitingReply) return;
    thinkingStart = thinkingStart || Date.now();
    spinnerTimer = setInterval(() => {
      const sec = ((Date.now() - thinkingStart) / 1000).toFixed(1);
      process.stdout.write(`\r\x1b[2K${C.cyan}${frames[frameIdx++ % frames.length]} 思考中，等待 API 回复... (${sec}s)${C.reset} ${C.dim}[按 Ctrl+C 中止]${C.reset}`);
      spinnerVisible = true;
    }, 100);
  };

  const scheduleSpinner = (delayMs) => {
    if (idleTimer) clearTimeout(idleTimer);
    if (!waitingReply) return;
    idleTimer = setTimeout(() => startSpinner(), delayMs);
  };

  const promptLineRe = /(^|\r?\n)((?:(?:\x1b\[[0-9;]*m)*d\d\d[^\r\n]*>>\s*)|(?:(?:\x1b\[[0-9;]*m)*\[权限审批\][^\r\n]*\(y\/n\):\s*(?:\x1b\[[0-9;]*m)*))$/;

  rl.setPrompt('');

  child.stdout.on('data', (chunk) => {
    stopSpinner();
    const text = chunk.toString('utf-8');
    const m = text.match(promptLineRe);
    if (m) {
      const before = text.slice(0, m.index + m[1].length);
      const promptStr = m[2];
      if (before) process.stdout.write(before);
      waitingReply = false;
      thinkingStart = 0;
      rl.setPrompt(promptStr);
      rl.prompt(true);
    } else {
      process.stdout.write(text);
      if (waitingReply) scheduleSpinner(250);
    }
  });

  child.stderr.on('data', (chunk) => {
    stopSpinner();
    process.stderr.write(chunk);
  });

  const onLine = (line) => {
    const trimmed = line.trim();
    rl.setPrompt('');
    if (!child.killed && child.stdin.writable) {
      const isControl = !trimmed || trimmed === 'q' || trimmed === 'exit' || trimmed === 'quit' || (trimmed.startsWith('/') && trimmed !== '/compact');
      if (!isControl) {
        waitingReply = true;
        thinkingStart = Date.now();
        scheduleSpinner(150);
      }
      child.stdin.write(line + '\n');
    }
  };

  let aborted = false;
  const onSigInt = () => {
    if (aborted) return;
    aborted = true;
    stopSpinner();
    rl.setPrompt('');
    console.log(`\n${C.yellow}[启动器] 已中止当前章节，返回主菜单...${C.reset}`);
    child.kill();
  };

  rl.on('line', onLine);
  rl.on('SIGINT', onSigInt);
  process.on('SIGINT', onSigInt);

  await new Promise((resolve) => {
    child.on('exit', () => {
      stopSpinner();
      rl.setPrompt('');
      rl.off('line', onLine);
      rl.off('SIGINT', onSigInt);
      process.off('SIGINT', onSigInt);
      resolve();
    });
  });
}

// ======================== 3. 主菜单循环 ========================

function getEnvMtime() {
  const envPath = path.resolve(process.cwd(), '.env');
  try { return fs.statSync(envPath).mtimeMs; } catch { return 0; }
}

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: '' });
  const ask = (prompt) => new Promise((resolve) => rl.question(prompt, resolve));

  let cfg = parseEnvFile();
  if (!cfg.exists) {
    await runEnvWizard(ask, true);
    cfg = parseEnvFile();
  }
  let lastEnvMtime = getEnvMtime();
  process.stdout.write(`${C.dim}正在检测 API 配置与连通性...${C.reset}`);
  let health = await checkApiHealth(cfg);
  process.stdout.write('\r\x1b[2K');

  try {
    while (true) {
      // 若用户在外部修改了 .env，回到主菜单时自动重新检测 API 连通性
      const curMtime = getEnvMtime();
      if (curMtime !== lastEnvMtime) {
        lastEnvMtime = curMtime;
        cfg = parseEnvFile();
        process.stdout.write(`${C.dim}检测到 .env 已更新，正在重新检测 API...${C.reset}`);
        health = await checkApiHealth(cfg);
        process.stdout.write('\r\x1b[2K');
      }
      console.log(`\n${C.bold}${C.cyan}================ Learn DeepSeek Harness 一键启动器 ================${C.reset}`);
      const statusBadge = health.ok
        ? `${C.green}● 正常${C.reset}  ${health.msg}`
        : `${C.red}● 异常${C.reset}  ${health.msg}`;
      console.log(`  API 状态：${statusBadge}`);
      console.log(`${C.dim}-------------------------------------------------------------------${C.reset}`);
      for (const ch of CHAPTERS) {
        const num = ch.id.padStart(2, ' ');
        console.log(`  ${C.yellow}[${num}]${C.reset} ${ch.name}`);
      }
      console.log(`${C.dim}-------------------------------------------------------------------${C.reset}`);

      const raw = (await ask(`\n${C.bold}输入数字（1-10）开始学习 >> ${C.reset}`)).trim().toLowerCase();
      if (!raw) continue;
      if (raw === 'q' || raw === '0' || raw === 'exit') {
        console.log(`${C.cyan}再见，祝学习愉快！${C.reset}`);
        break;
      }
      if (raw === 'c') {
        cfg = parseEnvFile();
        process.stdout.write(`${C.dim}正在重新检测 API...${C.reset}`);
        health = await checkApiHealth(cfg);
        process.stdout.write('\r\x1b[2K');
        continue;
      }
      if (raw === 'w') {
        await runEnvWizard(ask);
        cfg = parseEnvFile();
        health = await checkApiHealth(cfg);
        continue;
      }

      let chapterId = raw;
      let extraArgs = [];
      if (raw === '10s') { chapterId = '10'; extraArgs = ['--profile', 'safe']; }
      if (raw === '10m') { chapterId = '10'; extraArgs = ['--profile', 'minimal']; }

      const chapter = CHAPTERS.find((c) => c.id === chapterId);
      if (!chapter) {
        console.log(`${C.red}输入无效 "${raw}"，请输入数字 1～10（输入 q 退出）。${C.reset}`);
        continue;
      }

      await runChapter(chapter, extraArgs, rl);
    }
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error(`${C.red}启动器异常：${err.message}${C.reset}`);
  process.exit(1);
});
