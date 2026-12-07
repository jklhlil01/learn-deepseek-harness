import {
  CHAPTERS,
  FAKE_CWD,
  NODE_MODULES_PREVIEW,
  ROOT_DIR_LIST,
  SKILLS,
  VIRTUAL_FILES,
} from './chapters.js';

// 颜色标签辅助（由 app.js 渲染成真实 Windows Terminal 配色）
const c = {
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
  dim: (s) => `\x1b[90m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  purple: (s) => `\x1b[35m${s}\x1b[0m`,
  cyan: (s) => `\x1b[36m${s}\x1b[0m`,
  white: (s) => `\x1b[97m${s}\x1b[0m`,
};

const DANGER_CMDS = ['rm', 'del', 'rmdir', 'mv', 'ren', 'mkdir', 'sudo', 'git push', 'curl', 'powershell', 'cmd'];
const DANGER_RE = new RegExp(`(?:^|[&|;])\\s*(?:${DANGER_CMDS.map((x) => x.replace(/\s+/g, '\\s+')).join('|')})\\b|>`, 'i');
const SANDBOX_ALLOW = new Set(['dir', 'ls', 'pwd', 'cd', 'echo', 'type', 'cat', 'head', 'tail', 'findstr', 'grep', 'git']);
const SANDBOX_FORBID = /(>|<|&&|\|\||;|\brm\b|\bdel\b|\bmkdir\b|\brmdir\b|\bmv\b|\bren\b|\bcp\b|\bcopy\b|\bpush\b|\bcommit\b|\.\.)/i;

// ======================== 真实对话树（用于 d05 / d06 / d10） ========================

class ChatTree {
  constructor() {
    this.nodes = new Map();
    this.branches = new Map([['main', null]]);
    this.current = 'main';
    this.seq = 0;
  }

  branch() { return this.current; }
  head() { return this.branches.get(this.current) ?? null; }

  append(entry, isCompact = false) {
    const id = `e${++this.seq}`;
    const node = { id, parentId: this.head(), entry, isCompact };
    this.nodes.set(id, node);
    this.branches.set(this.current, id);
    return node;
  }

  getHistory() {
    const chain = [];
    let cursor = this.head();
    while (cursor && this.nodes.has(cursor)) {
      const node = this.nodes.get(cursor);
      chain.push(node);
      if (node.isCompact) break;
      cursor = node.parentId;
    }
    return chain.reverse();
  }

  rewind(targetId) {
    if (!targetId) return '用法：/rewind <节点ID|root>，可先发 /tree 查看';
    if (targetId !== 'root' && !this.nodes.has(targetId)) return c.red(`找不到节点 "${targetId}"`);
    this.branches.set(this.current, targetId === 'root' ? null : targetId);
    return c.green(`[会话] 分支 ${this.current} 已倒回到 ${targetId}（旧记录完好保留）`);
  }

  fork(name, fromId) {
    if (!name) return '用法：/fork <新分支名> [起点ID|root]';
    if (this.branches.has(name)) return c.red(`分支 "${name}" 已经存在`);
    let base = this.head();
    if (fromId === 'root') {
      base = null;
    } else if (fromId) {
      if (!this.nodes.has(fromId)) return c.red(`找不到起点节点 "${fromId}"`);
      base = fromId;
    }
    this.branches.set(name, base);
    this.current = name;
    return c.green(`[会话] 已从 ${base ?? 'root'} 分叉出 "${name}" 并切过去`);
  }

  checkout(name) {
    if (!name || !this.branches.has(name)) {
      return `用法：/checkout <分支名>，可选：[${[...this.branches.keys()].join(', ')}]`;
    }
    this.current = name;
    return c.green(`[会话] 已切到分支 "${name}"（当前节点 = ${this.head() ?? 'root'}）`);
  }

  tree() {
    const tag = (id) => {
      const names = [...this.branches.entries()]
        .filter(([, h]) => h === id)
        .map(([b]) => (b === this.current ? `*${b}(当前)` : b));
      return names.length ? ` ${c.green(`◄── [${names.join(', ')}]`)}` : '';
    };
    const brief = (node) => {
      if (node.isCompact) return `${c.cyan('★压缩摘要')}:${(node.entry.content || '').replace(/\s+/g, ' ').slice(0, 22)}`;
      if (node.entry.toolCalls) return `调用工具:${node.entry.toolCalls.join(',')}`;
      return `${node.entry.role}:${(node.entry.content || '').replace(/\s+/g, ' ').slice(0, 24)}`;
    };
    const lines = [`root${tag(null)}`];
    const walk = (pid, pre) => {
      const kids = [...this.nodes.values()].filter((n) => n.parentId === pid);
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

// ======================== 主模拟器引擎 ========================

export class LauncherSimulator {
  constructor(io) {
    this.io = io; // { print, clear, setPrompt, showInput, hideInput, startSpinner, stopSpinner, setTitle, setQuickChips }
    this.env = {
      exists: true,
      baseUrl: 'https://api.deepseek.com',
      apiKey: 'sk-demo-deepseek-harness',
      model: 'deepseek-v4.1-flash',
    };
    this.health = { ok: true, msg: 'API 连通正常 (deepseek-v4.1-flash)' };
    this.mode = 'BOOT'; // BOOT | MENU | WIZARD | CHAPTER | APPROVAL | SHELL_KEPT
    this.wizardStep = 0;
    this.wizardDraft = {};
    this.chapterState = null;
    this.pendingApproval = null;
    this.abortController = null;
  }

  // 带可中止的模拟等待（严格保证总时长不超过 5 秒）
  wait(ms, withSpinner = false) {
    const safeMs = Math.min(ms, 2600);
    return new Promise((resolve, reject) => {
      const ctrl = new AbortController();
      this.abortController = ctrl;
      if (withSpinner) this.io.startSpinner();
      const timer = setTimeout(() => {
        if (withSpinner) this.io.stopSpinner();
        if (this.abortController === ctrl) this.abortController = null;
        resolve();
      }, safeMs);
      ctrl.signal.addEventListener('abort', () => {
        clearTimeout(timer);
        if (withSpinner) this.io.stopSpinner();
        if (this.abortController === ctrl) this.abortController = null;
        reject(new Error('ABORTED'));
      });
    });
  }

  // 键盘或按钮触发 Ctrl+C
  abort() {
    if (this.abortController) {
      this.abortController.abort();
      if (this.mode === 'CHAPTER' || this.mode === 'APPROVAL') {
        this.pendingApproval = null;
        this.cleanupChapterOnExit(false);
        this.io.print(`\n${c.yellow('[启动器] 已中止当前章节，返回主菜单...')}`);
        this.showMenu();
      }
      return;
    }
    if (this.mode === 'APPROVAL') {
      this.pendingApproval = null;
      this.cleanupChapterOnExit(false);
      this.io.print(`\n${c.yellow('[启动器] 已中止当前章节，返回主菜单...')}`);
      this.showMenu();
      return;
    }
    if (this.mode === 'CHAPTER') {
      this.cleanupChapterOnExit(true);
      this.io.print(`\n${c.yellow('[启动器] 已中止当前章节，返回主菜单...')}`);
      this.showMenu();
      return;
    }
    if (this.mode === 'WIZARD') {
      this.io.print(`\n${c.yellow('已取消配置向导，返回主菜单。')}`);
      this.showMenu();
    }
  }

  async start(simulateFirstTime = false) {
    this.io.clear();
    this.io.hideInput();
    this.io.setTitle('C:\\Windows\\System32\\cmd.exe');

    if (simulateFirstTime) {
      this.env.exists = false;
      this.env.apiKey = '';
      this.startWizard(true);
      return;
    }

    this.env.exists = true;
    this.env.apiKey = 'sk-demo-deepseek-harness';
    this.mode = 'BOOT';
    this.io.print(c.dim('正在检测 API 配置与连通性...'));
    try {
      await this.wait(1100, false);
    } catch {
      return;
    }
    this.io.clear();
    this.health = this.evaluateHealth();
    this.showMenu();
  }

  evaluateHealth() {
    if (!this.env.exists) return { ok: false, msg: '未找到 .env 文件，请输入 w 重新配置' };
    if (!this.env.apiKey || this.env.apiKey.includes('你的密钥')) {
      return { ok: false, msg: '未填写密钥，请打开 .env 填入 DEEPSEEK_API_KEY（或输入 w 重填）' };
    }
    if (!this.env.apiKey.startsWith('sk-')) {
      return { ok: false, msg: 'API 密钥无效 (HTTP 401)，请检查 .env 里的 DEEPSEEK_API_KEY（输入 w 可重填 sk-demo）' };
    }
    return { ok: true, msg: `API 连通正常 (${this.env.model})` };
  }

  showMenu() {
    this.mode = 'MENU';
    this.chapterState = null;
    this.pendingApproval = null;
    this.io.setTitle('C:\\Windows\\System32\\cmd.exe');

    const badge = this.health.ok
      ? `${c.green('● 正常')}  ${this.health.msg}`
      : `${c.red('● 异常')}  ${this.health.msg}`;

    this.io.print(`\n${c.bold(c.cyan('================ Learn DeepSeek Harness 一键启动器 ================'))}`);
    this.io.print(`  API 状态：${badge}`);
    this.io.print(c.dim('-------------------------------------------------------------------'));
    for (const ch of CHAPTERS) {
      const num = ch.id.padStart(2, ' ');
      this.io.print(`  ${c.yellow(`[${num}]`)} ${ch.name}`);
    }
    this.io.print(c.dim('-------------------------------------------------------------------'));
    this.io.print(c.dim('  提示：输入 1~10 进入章节 | 10s 安全沙箱版 | 10m 极简版 | c 体检 | w 改配置 | q 退出'));

    this.io.setQuickChips('选择章节：', [
      ...CHAPTERS.map((ch) => ({ label: `[${ch.id}] ${ch.code}`, value: ch.id })),
    ]);

    this.io.showInput(`\n${c.bold('输入数字（1-10）开始学习 >> ')}`);
  }

  startWizard(isFirstTime) {
    this.mode = 'WIZARD';
    this.wizardStep = 1;
    this.wizardDraft = { ...this.env };
    this.io.print(`\n${c.cyan('═══════════════════════════════════════════════════════════════════')}`);
    this.io.print(isFirstTime
      ? `  ${c.bold('首次使用：请先填写你的 API 配置')}`
      : `  ${c.bold('修改 API 配置')}`);
    this.io.print(`  ${c.dim('提示：本页面为模拟环境，直接回车可沿用默认值（填非 sk- 开头可模拟 401 报错）')}`);
    this.io.print(c.cyan('═══════════════════════════════════════════════════════════════════'));

    this.io.setQuickChips('配置向导快捷填：', [
      { label: '直接回车（用默认）', value: '' },
      { label: 'https://api.deepseek.com', value: 'https://api.deepseek.com', kind: 'cmd' },
      { label: 'sk-demo-123456', value: 'sk-demo-123456', kind: 'cmd' },
      { label: 'bad-key (测401报错)', value: 'bad-key', kind: 'warn' },
      { label: 'deepseek-v4.1-flash', value: 'deepseek-v4.1-flash', kind: 'cmd' },
    ]);

    this.io.showInput('1. 接口地址 DEEPSEEK_BASE_URL（如 https://api.deepseek.com）: ');
  }

  async handleWizardInput(raw) {
    const val = raw.trim();
    if (this.wizardStep === 1) {
      if (val) this.wizardDraft.baseUrl = val.replace(/\/$/, '');
      this.wizardStep = 2;
      this.io.showInput('2. API 密钥 DEEPSEEK_API_KEY（如 sk-xxxx）: ');
      return;
    }
    if (this.wizardStep === 2) {
      this.wizardDraft.apiKey = val || this.env.apiKey || 'sk-demo-deepseek-harness';
      this.wizardStep = 3;
      this.io.showInput('3. 模型名称 MODEL_ID（如 deepseek-v4.1-flash）: ');
      return;
    }
    if (val) this.wizardDraft.model = val;
    this.env = { ...this.wizardDraft, exists: true };
    this.io.print(c.green('✅ 已保存到 .env（以后随时打开当前文件夹里的 .env 就能修改）'));
    this.io.hideInput();
    this.io.print(c.dim('正在检测 API 配置与连通性...'));
    try {
      await this.wait(700, false);
    } catch {
      return;
    }
    this.health = this.evaluateHealth();
    this.showMenu();
  }

  // 处理任意用户输入
  async handleInput(raw) {
    const trimmed = raw.trim();

    if (this.mode === 'WIZARD') {
      await this.handleWizardInput(raw);
      return;
    }

    if (this.mode === 'SHELL_KEPT') {
      if (!trimmed) {
        this.io.showInput(`${FAKE_CWD}>`);
        return;
      }
      if (trimmed === '一键启动_Windows.cmd' || trimmed === 'npm start' || trimmed === 'node tool/start.mjs') {
        await this.start(false);
        return;
      }
      const m = trimmed.match(/^npm run (d\d\d)(?::(safe|minimal))?$/i);
      if (m) {
        const num = String(parseInt(m[1].slice(1), 10));
        const profile = m[2] || 'full';
        const ch = CHAPTERS.find((x) => x.id === num);
        if (ch) {
          await this.enterChapter(ch, profile);
          return;
        }
      }
      this.io.print(`'${trimmed}' 不是可模拟命令。输入 ${c.cyan('一键启动_Windows.cmd')} 或 ${c.cyan('npm start')} 重新打开启动器。`);
      this.io.showInput(`${FAKE_CWD}>`);
      return;
    }

    if (this.mode === 'MENU') {
      await this.handleMenuInput(trimmed.toLowerCase());
      return;
    }

    if (this.mode === 'APPROVAL' && this.pendingApproval) {
      const resolve = this.pendingApproval;
      this.pendingApproval = null;
      this.mode = 'CHAPTER';
      this.io.hideInput();
      resolve(trimmed);
      return;
    }

    if (this.mode === 'CHAPTER') {
      await this.handleChapterInput(trimmed);
    }
  }

  async handleMenuInput(raw) {
    if (!raw) {
      this.io.showInput(`\n${c.bold('输入数字（1-10）开始学习 >> ')}`);
      return;
    }
    if (raw === 'q' || raw === '0' || raw === 'exit') {
      this.io.hideInput();
      this.io.print(c.cyan('再见，祝学习愉快！'));
      try {
        await this.wait(320, false);
      } catch {
        return;
      }
      this.io.print('');
      this.io.print('已退出启动器，当前终端已保留（输入 一键启动_Windows.cmd 或 npm start 可重新打开菜单）。');
      this.mode = 'SHELL_KEPT';
      this.io.setQuickChips('终端已保留：', [
        { label: '一键启动_Windows.cmd', value: '一键启动_Windows.cmd', kind: 'cmd' },
        { label: 'npm start', value: 'npm start', kind: 'cmd' },
        { label: 'npm run d01', value: 'npm run d01' },
        { label: 'npm run d02', value: 'npm run d02' },
      ]);
      this.io.showInput(`\n${FAKE_CWD}>`);
      return;
    }
    if (raw === 'c') {
      this.io.hideInput();
      this.io.print(c.dim('正在重新检测 API...'));
      try {
        await this.wait(700, false);
      } catch {
        return;
      }
      this.health = this.evaluateHealth();
      this.showMenu();
      return;
    }
    if (raw === 'w') {
      this.startWizard(false);
      return;
    }

    let chapterId = raw;
    let profile = 'full';
    if (raw === '10s') { chapterId = '10'; profile = 'safe'; }
    if (raw === '10m') { chapterId = '10'; profile = 'minimal'; }

    const chapter = CHAPTERS.find((x) => x.id === chapterId);
    if (!chapter) {
      this.io.print(c.red(`输入无效 "${raw}"，请输入数字 1～10（输入 q 退出）。`));
      this.io.showInput(`\n${c.bold('输入数字（1-10）开始学习 >> ')}`);
      return;
    }

    await this.enterChapter(chapter, profile);
  }

  // ======================== 进入章节（精确还原启动日志与初始状态） ========================

  async enterChapter(chapter, profile = 'full') {
    this.mode = 'CHAPTER';
    this.io.hideInput();
    this.io.setTitle('C:\\Windows\\System32\\cmd.exe');

    // 打印和 tool/start.mjs 一模一样的章节卡片
    this.io.print(`\n${c.cyan('═══════════════════════════════════════════════════════════════════')}`);
    this.io.print(`  ${c.bold(chapter.name)}    ${c.dim('按 q 退出章节')}`);
    this.io.print(c.dim('-------------------------------------------------------------------'));
    this.io.print(`  ${c.green('本章目标：')}${chapter.goal}`);
    this.io.print(`  ${c.yellow('内置指令：')}${chapter.commands}`);
    this.io.print(`  ${c.purple('推荐试问：')}`);
    chapter.prompts.forEach((p, idx) => {
      this.io.print(`    ${c.dim(`${idx + 1}.`)} ${c.bold(c.white(p.send))}   ${c.dim(`# ${p.note}`)}`);
    });
    this.io.print(`${c.cyan('═══════════════════════════════════════════════════════════════════')}\n`);

    const st = {
      chapter,
      num: Number(chapter.id),
      profile,
      prompts: new Map([['base', `你是运行在 ${FAKE_CWD} 的编程助手，请用中文简洁作答。`]]),
      tools: new Set(),
      plugins: new Set(),
      customPlugins: new Map(), // name -> { toolName, promptText }
      guards: 0,
      shellMode: 'local', // local | sandbox
      tree: (chapter.id === '5' || chapter.id === '6' || chapter.id === '10') ? new ChatTree() : null,
      spillSeq: 0,
      spillFiles: new Map(),
      hasSpilledNodeModules: false,
      hasCompacted: false,
    };
    this.chapterState = st;

    // 模拟真实 Windows 下 spawn('node', ['d0X/code.ts']) 的子进程启动耗时（避免瞬间闪切）
    try {
      await this.wait(780, false);
    } catch {
      return;
    }

    const mountWithBeat = async (names) => {
      for (let i = 0; i < names.length; i++) {
        const name = names[i];
        if (name === 'mcp') {
          await this.wait(280, false);
        } else if (i > 0) {
          await this.wait(120, false);
        }
        this.mountPlugin(name);
      }
    };

    // 按章节装配插件并打印真实启动日志
    try {
      if (st.num === 1) {
        st.prompts.set('bash', '你可以使用 bash 工具执行 Windows cmd（如 dir /b） 命令。');
        st.tools.add('bash');
      } else if (st.num === 2) {
        await mountWithBeat(['bash']);
      } else if (st.num === 3) {
        await mountWithBeat(['bash', 'read_file']);
      } else if (st.num === 4) {
        await mountWithBeat(['bash', 'approval']);
      } else if (st.num === 5) {
        this.io.print(c.cyan('[插件盒] 装上插件: session'));
        this.io.print(`  ↳ ${c.green('+会话树: 支持 /tree /rewind /fork /checkout')}`);
        await this.wait(120, false);
        this.mountPlugin('bash');
      } else if (st.num === 6) {
        await mountWithBeat(['bash', 'compact']);
      } else if (st.num === 7) {
        this.mountPlugin('bash');
        await this.wait(120, false);
        this.switchShell('local', true);
      } else if (st.num === 8) {
        await mountWithBeat(['bash', 'skills', 'mcp']);
      } else if (st.num === 9) {
        await mountWithBeat(['bash', 'creator']);
      } else if (st.num === 10) {
        const profiles = {
          full: { shell: 'local', plugins: ['bash', 'read_file', 'approval', 'compact', 'skills', 'mcp', 'creator'], desc: '全功能编程 + 自我进化' },
          safe: { shell: 'sandbox', plugins: ['bash', 'read_file', 'compact', 'skills'], desc: '只读安全沙箱模式' },
          minimal: { shell: 'local', plugins: ['bash'], desc: '极简评估模式' },
        };
        const p = profiles[profile] || profiles.full;
        this.io.print(c.cyan(`--- 正在按预设 [${profile}]（${p.desc}）装配插件 ---`));
        await this.wait(140, false);
        this.switchShell(p.shell, true);
        await this.wait(120, false);
        await mountWithBeat(p.plugins);
      }

      await this.wait(180, false);
    } catch {
      return;
    }

    this.refreshChapterQuickChips();
    this.promptChapter();
  }

  availablePluginsForChapter() {
    const n = this.chapterState.num;
    if (n === 2 || n === 5) return ['bash'];
    if (n === 3) return ['bash', 'read_file'];
    if (n === 4) return ['bash', 'approval'];
    if (n === 6) return ['bash', 'compact'];
    if (n === 8) return ['bash', 'skills', 'mcp'];
    if (n === 10) return ['bash', 'read_file', 'approval', 'compact', 'skills', 'mcp', 'creator'];
    return [];
  }

  mountPlugin(name) {
    const st = this.chapterState;
    st.plugins.add(name);
    this.io.print(c.cyan(`[插件盒] 装上插件: ${name}`));
    if (name === 'bash') {
      st.prompts.set('bash', '你可以使用 bash 工具执行 Windows cmd（如 dir /b） 命令。');
      st.tools.add('bash');
      this.io.print(`  ↳ ${c.green('+提示词: bash')}`);
      this.io.print(`  ↳ ${c.green('+工具: bash')}`);
    } else if (name === 'read_file') {
      st.prompts.set('read_file', '读取文件内容时优先使用 read_file 工具，而不是用终端命令打印文件。');
      st.tools.add('read_file');
      this.io.print(`  ↳ ${c.green('+提示词: read_file')}`);
      this.io.print(`  ↳ ${c.green('+工具: read_file')}`);
    } else if (name === 'approval') {
      st.guards += 1;
      this.io.print(`  ↳ ${c.green('+门卫: 工具前置安检')}`);
    } else if (name === 'compact') {
      const dir = st.num === 10 ? 'd10_integrated_harness' : 'd06_context_compact';
      st.prompts.set('compact', `当工具输出过长被转存到 ${dir}/spill/ 目录时，可调用 read_spill 分段查看。`);
      st.tools.add('read_spill');
      this.io.print(`  ↳ ${c.green('+提示词: compact')}`);
      this.io.print(`  ↳ ${c.green('+工具: read_spill')}`);
    } else if (name === 'skills') {
      const catalog = Object.entries(SKILLS).map(([k, v]) => `- ${k}: ${v.summary}`).join('\n');
      st.prompts.set('skills', `可用技能目录（遇到相关任务时先用 load_skill 读取完整规范）：\n${catalog}`);
      st.tools.add('load_skill');
      this.io.print(`  ↳ ${c.green('+提示词: skills')}`);
      this.io.print(`  ↳ ${c.green('+工具: load_skill')}`);
    } else if (name === 'mcp') {
      st.tools.add('mcp_now');
      st.tools.add('mcp_word_count');
      this.io.print(`  ↳ ${c.green('+工具: mcp_now')}`);
      this.io.print(`  ↳ ${c.green('+工具: mcp_word_count')}`);
    } else if (name === 'creator') {
      st.prompts.set('creator', '你可以调用 create_plugin 工具给自己写新插件并立刻加载。');
      st.tools.add('create_plugin');
      this.io.print(`  ↳ ${c.green('+提示词: creator')}`);
      this.io.print(`  ↳ ${c.green('+工具: create_plugin')}`);
    }
  }

  unmountPlugin(name) {
    const st = this.chapterState;
    if (st.customPlugins.has(name)) {
      const info = st.customPlugins.get(name);
      this.io.print(c.purple(`[插件盒] 拔掉插件: custom:${name}`));
      st.tools.delete(info.toolName);
      st.prompts.delete(name);
      st.customPlugins.delete(name);
      this.io.print(`  ↳ ${c.purple(`-清理工具: ${info.toolName}`)}`);
      this.io.print(`  ↳ ${c.purple(`-清理提示词: ${name}`)}`);
      return true;
    }
    if (!st.plugins.has(name)) return false;
    st.plugins.delete(name);
    this.io.print(c.purple(`[插件盒] 拔掉插件: ${name}`));
    if (name === 'bash') {
      st.tools.delete('bash');
      st.prompts.delete('bash');
      this.io.print(`  ↳ ${c.purple('-清理工具: bash')}`);
      this.io.print(`  ↳ ${c.purple('-清理提示词: bash')}`);
    } else if (name === 'read_file') {
      st.tools.delete('read_file');
      st.prompts.delete('read_file');
      this.io.print(`  ↳ ${c.purple('-清理工具: read_file')}`);
      this.io.print(`  ↳ ${c.purple('-清理提示词: read_file')}`);
    } else if (name === 'approval') {
      st.guards = Math.max(0, st.guards - 1);
      this.io.print(`  ↳ ${c.purple('-清理门卫')}`);
    } else if (name === 'compact') {
      st.tools.delete('read_spill');
      st.prompts.delete('compact');
      this.io.print(`  ↳ ${c.purple('-清理工具: read_spill')}`);
      this.io.print(`  ↳ ${c.purple('-清理提示词: compact')}`);
      this.io.print(`  ↳ ${c.purple('-清理压缩插件: 已关闭自动存盘与摘要')}`);
    } else if (name === 'skills') {
      st.tools.delete('load_skill');
      st.prompts.delete('skills');
      this.io.print(`  ↳ ${c.purple('-清理工具: load_skill')}`);
      this.io.print(`  ↳ ${c.purple('-清理提示词: skills')}`);
    } else if (name === 'mcp') {
      st.tools.delete('mcp_word_count');
      st.tools.delete('mcp_now');
      this.io.print(`  ↳ ${c.purple('-清理工具: mcp_word_count')}`);
      this.io.print(`  ↳ ${c.purple('-清理工具: mcp_now')}`);
      this.io.print(`  ↳ ${c.purple('-清理进程: 已关闭外部 MCP 子进程')}`);
    } else if (name === 'creator') {
      st.tools.delete('create_plugin');
      st.prompts.delete('creator');
      this.io.print(`  ↳ ${c.purple('-清理工具: create_plugin')}`);
      this.io.print(`  ↳ ${c.purple('-清理提示词: creator')}`);
    }
    return true;
  }

  switchShell(target, isInit = false) {
    const st = this.chapterState;
    if (target !== 'local' && target !== 'sandbox') {
      this.io.print('用法：/switch <local|sandbox>');
      return;
    }
    if (!isInit) {
      const old = st.shellMode;
      this.io.print(c.purple(`[插件盒] 拔掉插件: shell:${old}`));
      if (st.num === 7) {
        this.io.print(`  ↳ ${c.purple(old === 'local' ? '-清理底座: 已断开本机模式' : '-清理底座: 已断开只读沙箱')}`);
      }
      this.io.print(`  ↳ ${c.purple('-清理提示词: shell_mode')}`);
    }
    st.shellMode = target;
    this.io.print(c.cyan(`[插件盒] 装上插件: shell:${target}`));
    if (st.num === 7) {
      this.io.print(`  ↳ ${c.green(target === 'local' ? '+执行底座: 本机模式（可正常读写）' : '+执行底座: 只读安全沙箱（写/删/越界一律拒绝）')}`);
    }
    st.prompts.set(
      'shell_mode',
      target === 'local'
        ? '当前终端运行在【本机模式】，可执行常规命令。'
        : '当前终端运行在【只读安全沙箱】，只允许查询类命令，禁止写文件或删除操作。',
    );
    this.io.print(`  ↳ ${c.green('+提示词: shell_mode')}`);
  }

  cleanupChapterOnExit(printMcp = true) {
    const st = this.chapterState;
    if (printMcp && st && st.plugins.has('mcp')) {
      this.unmountPlugin('mcp');
    }
  }

  chapterPromptString() {
    const st = this.chapterState;
    if (st.num === 5) return `d05(${st.tree.branch()}) >> `;
    if (st.num === 6) return `d06(${st.tree.branch()}) >> `;
    if (st.num === 7) return `d07(${st.shellMode}) >> `;
    if (st.num === 10) return `d10(${st.profile}|${st.shellMode}|${st.tree.branch()}) >> `;
    return `${st.chapter.code} >> `;
  }

  promptChapter() {
    this.io.print(`\n${c.dim('按 q 退出')}`);
    this.io.showInput(this.chapterPromptString());
  }

  refreshChapterQuickChips() {
    const st = this.chapterState;
    const chips = st.chapter.prompts.map((p, i) => ({
      label: `${i + 1}. ${p.send}`,
      value: p.send,
      kind: p.send.startsWith('/') ? 'cmd' : 'prompt',
    }));
    if (st.num === 9) {
      chips.push({ label: '/unload calc', value: '/unload calc', kind: 'cmd' });
    }
    if (st.num === 10) {
      chips.push({ label: '/help', value: '/help', kind: 'cmd' });
      chips.push({ label: '/compact', value: '/compact', kind: 'cmd' });
    }
    chips.push({ label: 'q 返回菜单', value: 'q', kind: 'warn' });
    this.io.setQuickChips(`${st.chapter.code} 推荐试问：`, chips);
  }

  // ======================== 章节指令与对话处理 ========================

  async handleChapterInput(q) {
    const st = this.chapterState;
    if (!q) {
      this.promptChapter();
      return;
    }
    if (q === 'q' || q === 'exit' || q === 'quit') {
      this.io.hideInput();
      try {
        await this.wait(220, false);
        this.cleanupChapterOnExit(true);
        await this.wait(420, false);
      } catch {
        return;
      }
      this.showMenu();
      return;
    }

    // 处理内置斜杠指令
    if (q.startsWith('/')) {
      if (q !== '/compact') {
        this.io.hideInput();
        try {
          await this.wait(q.startsWith('/load mcp') ? 340 : 180, false);
        } catch {
          return;
        }
      }
      await this.handleSlashCommand(q);
      return;
    }

    // 检查 API 配置（如果用户故意用 w 填了坏密钥，模拟真实报错！）
    if (!this.health.ok) {
      this.io.hideInput();
      try {
        await this.wait(600, true);
      } catch {
        return;
      }
      this.io.print(c.red(`本轮出错：模型接口报错 (401): Invalid API key，请按 q 返回菜单输入 w 重新配置。`));
      this.promptChapter();
      return;
    }

    this.io.hideInput();
    try {
      await this.simulateAgentTurn(q);
    } catch (err) {
      if (err && err.message === 'ABORTED') return;
      this.io.print(c.red(`本轮出错：${err instanceof Error ? err.message : String(err)}`));
    }
    this.promptChapter();
  }

  async handleSlashCommand(q) {
    const st = this.chapterState;
    const n = st.num;

    if (n === 1) {
      this.io.print('本章没有斜杠指令，直接输入问题即可（输入 q 退出）');
      this.promptChapter();
      return;
    }

    if (q === '/help' && n === 10) {
      this.io.print('指令: /plugins | /prompt | /switch <local|sandbox> | /unload <名> | /load <名> | /tree | /rewind <id> | /fork <名> | /checkout <名> | /compact | /help | q 退出');
      this.promptChapter();
      return;
    }

    if (q === '/plugins' && [2, 3, 4, 8, 9, 10].includes(n)) {
      if (n === 4) {
        this.io.print(`已装插件：[${[...st.plugins].join(', ')}] | 当前工具：[${[...st.tools].join(', ')}] | 门卫数：${st.guards}`);
      } else if (n === 9) {
        this.io.print(`当前工具：[${[...st.tools].join(', ')}] | AI 自创插件：[${[...st.customPlugins.keys()].join(', ') || '无'}]`);
      } else if (n === 10) {
        this.io.print(`内置插件：[${[...st.plugins].join(', ')}] | 自创插件：[${[...st.customPlugins.keys()].join(', ') || '无'}]`);
        this.io.print(`当前工具：[${[...st.tools].join(', ')}] | 门卫数：${st.guards} | 底座：${st.shellMode}`);
      } else {
        this.io.print(`已装插件：[${[...st.plugins].join(', ')}] | 当前工具：[${[...st.tools].join(', ')}]`);
      }
      this.promptChapter();
      return;
    }

    if (q === '/prompt' && [2, 3, 4, 7, 8, 10].includes(n)) {
      this.io.print(c.dim([...st.prompts.values()].join('\n')));
      this.promptChapter();
      return;
    }

    if ((q === '/switch' || q.startsWith('/switch ')) && (n === 7 || n === 10)) {
      this.switchShell(q.slice(7).trim(), false);
      this.promptChapter();
      return;
    }

    if ((q === '/load' || q.startsWith('/load ')) && [2, 3, 4, 5, 6, 8, 10].includes(n)) {
      const name = q.slice(5).trim();
      const avail = this.availablePluginsForChapter();
      if (!avail.includes(name)) {
        this.io.print(`用法：/load <插件名>，可选：[${avail.join(', ')}]`);
      } else if (st.plugins.has(name)) {
        this.io.print(`插件 "${name}" 已经装上了。`);
      } else {
        this.mountPlugin(name);
      }
      this.promptChapter();
      return;
    }

    if ((q === '/unload' || q.startsWith('/unload ')) && [2, 3, 4, 5, 6, 8, 9, 10].includes(n)) {
      const name = q.slice(7).trim();
      if (n === 9) {
        if (!name || !st.customPlugins.has(name)) {
          this.io.print(`用法：/unload <插件名>，当前自创插件：[${[...st.customPlugins.keys()].join(', ') || '无'}]`);
        } else {
          this.unmountPlugin(name);
        }
      } else {
        if (!name || (!st.plugins.has(name) && !st.customPlugins.has(name))) {
          this.io.print(`用法：/unload <插件名>，当前已装：[${[...st.plugins, ...st.customPlugins.keys()].join(', ') || '无'}]`);
        } else {
          this.unmountPlugin(name);
        }
      }
      this.promptChapter();
      return;
    }

    if (st.tree) {
      if (q === '/tree') {
        this.io.print(st.tree.tree());
        this.promptChapter();
        return;
      }
      if (q === '/rewind' || q.startsWith('/rewind ')) {
        this.io.print(st.tree.rewind(q.slice(7).trim()));
        this.promptChapter();
        return;
      }
      if (q === '/fork' || q.startsWith('/fork ')) {
        const [name, fromId] = q.slice(5).trim().split(/\s+/);
        this.io.print(st.tree.fork(name, fromId));
        this.promptChapter();
        return;
      }
      if (q === '/checkout' || q.startsWith('/checkout ')) {
        this.io.print(st.tree.checkout(q.slice(9).trim()));
        this.promptChapter();
        return;
      }
    }

    if (q === '/compact' && (n === 6 || n === 10)) {
      if (!st.plugins.has('compact')) {
        this.io.print('压缩插件还没装');
        this.promptChapter();
        return;
      }
      const hist = st.tree.getHistory();
      if (hist.length < 2) {
        this.io.print('当前对话太短，不需要压缩。');
        this.promptChapter();
        return;
      }
      this.io.hideInput();
      this.io.print(c.cyan(`[压缩] 正在把 ${hist.length} 条记录浓缩成摘要...`));
      try {
        await this.wait(1900, true);
      } catch {
        return;
      }
      const summary = st.hasSpilledNodeModules
        ? '已递归检查 node_modules 目录，主要开发依赖包为 typescript、tsx、esbuild 与 @types/node，超长文件列表已转存至 spill/out_1_bash.txt。'
        : `已总结当前分支 ${st.tree.branch()} 共 ${hist.length} 条对话记录的关键结论与文件检查结果。`;
      const node = st.tree.append({ role: 'user', content: `【历史对话压缩摘要】\n${summary}` }, true);
      st.hasCompacted = true;
      this.io.print(c.green(`[压缩] 已记入摘要节点 ${node.id}，旧历史在 /tree 里一条没少。`));
      this.io.print(`已生成摘要节点 ${node.id}：\n${summary}`);
      this.promptChapter();
      return;
    }

    this.io.print(`不认识指令 "${q}"，请检查拼写（本章可用：${st.chapter.commands}）。`);
    this.promptChapter();
  }

  // ======================== 执行模拟工具（含门卫审批 + 沙箱拦截 + 落盘） ========================

  async runSimulatedTool(toolName, args, rawResult) {
    const st = this.chapterState;
    this.io.print(c.yellow(`[工具:${toolName}] ${JSON.stringify(args)}`));

    // 1. 门卫审批检查（d04 / d10）
    if (st.guards > 0 && toolName === 'bash') {
      const cmd = String(args.command ?? '');
      if (DANGER_RE.test(cmd.replace(/2>\s*(?:nul|\/dev\/null)\b/gi, ''))) {
        this.mode = 'APPROVAL';
        const ans = await new Promise((resolve) => {
          this.pendingApproval = resolve;
          this.io.setQuickChips('权限审批决定：', [
            { label: 'n (拒绝拦截)', value: 'n', kind: 'warn' },
            { label: 'y (允许执行)', value: 'y', kind: 'cmd' },
          ]);
          this.io.showInput(c.yellow(`[权限审批] 检测到敏感命令 "${cmd}"，允许执行吗？(y/n): `));
        });
        this.refreshChapterQuickChips();
        const norm = ans.trim().toLowerCase();
        if (norm === 'y' || norm === 'yes') {
          this.io.print(c.green('[权限审批] 你已同意执行。'));
        } else {
          this.io.print(c.red('[权限审批] 你已拒绝，已拦下这条命令！'));
          const blocked = `操作被用户拒绝：不允许执行敏感命令 "${cmd}"。请尊重用户决定，不要强行重试。`;
          this.io.print(c.dim(blocked.slice(0, 240)));
          return { out: blocked, blocked: true };
        }
      }
    }

    // 2. 只读沙箱检查（d07 / d10）
    if ((st.num === 7 || st.num === 10) && toolName === 'bash' && st.shellMode === 'sandbox') {
      const cmd = String(args.command ?? '');
      const head = cmd.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
      if (!SANDBOX_ALLOW.has(head) || SANDBOX_FORBID.test(cmd)) {
        this.io.print(c.red(`[沙箱拦截] 拒绝越权命令: ${cmd}`));
        const msg = `【只读沙箱拦截】禁止执行写操作、删除、重定向或越界命令："${cmd}"。当前仅允许只读查询。`;
        this.io.print(c.dim(msg.slice(0, 240)));
        return { out: msg, blocked: true };
      }
    }

    // 3. 超长输出自动落盘（d06 / d10）
    let out = rawResult;
    if (st.plugins.has('compact') && toolName !== 'read_spill' && out.length > 1500) {
      const dir = st.num === 10 ? 'd10_integrated_harness' : 'd06_context_compact';
      const file = `out_${++st.spillSeq}_${toolName}.txt`;
      st.spillFiles.set(file, out);
      this.io.print(c.cyan(`[压缩] 工具输出太长 (${out.length} 字)，已存进 ${dir}/spill/${file}`));
      out = `（输出共 ${out.length} 字，已存到 ${dir}/spill/${file}。想看细节请调用 read_spill 工具。）\n前 300 字预览：\n${out.slice(0, 300)}...`;
    }

    this.io.print(c.dim(out.slice(0, 240)));
    return { out, blocked: false };
  }

  // ======================== 核心智能路由：覆盖所有推荐试问 + 任意自由提问 ========================

  async simulateAgentTurn(q) {
    const st = this.chapterState;
    const recordUser = () => st.tree?.append({ role: 'user', content: q });
    const recordTool = (name, out) => {
      st.tree?.append({ role: 'assistant', toolCalls: [name], content: null });
      st.tree?.append({ role: 'tool', content: out });
    };
    const finish = (reply) => {
      st.tree?.append({ role: 'assistant', content: reply });
      this.io.print(`\n${c.green('[AI 回复]')}\n${reply}`);
    };

    recordUser();

    // 1) MCP 查时间（d08 / d10）
    if (/几点|时间|日期|now/i.test(q)) {
      await this.wait(1050, true);
      if (st.tools.has('mcp_now')) {
        const now = `当前时间：${new Date().toLocaleString('zh-CN', { hour12: false })}`;
        const { out } = await this.runSimulatedTool('mcp_now', {}, now);
        recordTool('mcp_now', out);
        await this.wait(900, true);
        finish(`现在是 **${now.replace('当前时间：', '')}**（由外部 MCP 进程工具 \`mcp_now\` 实时返回）。`);
      } else {
        finish('当前没有挂载外部 MCP 时间工具（可能已被 `/unload mcp` 卸载），无法直接查询本机实时时钟。你可以输入 `/load mcp` 把它热加载回来。');
      }
      return;
    }

    // 2) MCP 统计字数
    if (/统计字数|几个字|word_count/i.test(q) && st.tools.has('mcp_word_count')) {
      await this.wait(950, true);
      const sample = q.replace(/.*(?:统计字数|几个字|word_count)[：:\s]*/i, '') || q;
      const res = `统计结果：共 ${sample.length} 个字符，${sample.split(/\r?\n/).length} 行。`;
      const { out } = await this.runSimulatedTool('mcp_word_count', { text: sample }, res);
      recordTool('mcp_word_count', out);
      await this.wait(850, true);
      finish(`已通过外部 MCP 工具 \`mcp_word_count\` 统计完成：${res}`);
      return;
    }

    // 3) Skills 技能手册（d08 / d10）
    if (/git_commit|提交信息|commit|code_review|代码审查/i.test(q)) {
      await this.wait(1100, true);
      if (st.tools.has('load_skill')) {
        const skillName = /code_review|审查/i.test(q) ? 'code_review' : 'git_commit';
        const { out } = await this.runSimulatedTool('load_skill', { name: skillName }, SKILLS[skillName].content);
        recordTool('load_skill', out);
        await this.wait(1050, true);
        if (skillName === 'git_commit') {
          const desc = q.split(/[：:]/)[1]?.trim() || '新增启动器';
          finish(`已按 \`git_commit\` 技能手册生成规范提交信息：\n\n\`\`\`\nfeat: ${desc}\n\`\`\``);
        } else {
          finish('已加载 `code_review` 规范清单，发给我任意一段代码，我会严格按「正确性 → 安全性 → 可读性 → 一句话结论」4 步为你审查。');
        }
      } else {
        finish('当前 `skills` 插件未加载，我先按通用习惯给出建议：`feat: 新增启动器`。输入 `/load skills` 可恢复技能手册目录。');
      }
      return;
    }

    // 4) 自我进化：创建插件（d09 / d10）
    if (/(写一个|创建|新建|造一个).*(插件|plugin)|create_plugin/i.test(q)) {
      await this.wait(1500, true);
      if (!st.tools.has('create_plugin')) {
        finish('当前没有加载 `creator` 插件，无法在运行时编写和热加载新插件。');
        return;
      }
      const nameMatch = q.match(/(?:叫|名为|名)\s*([a-zA-Z0-9_-]+)/i);
      const pluginName = nameMatch ? nameMatch[1] : 'calc';
      const toolName = pluginName === 'calc' ? 'add' : pluginName;
      const dir = st.num === 10 ? 'd10_integrated_harness' : 'd09_self_evolve';
      const src = `export default function (box) {\n  box.addPrompt('${pluginName}', '使用 ${toolName} 工具进行计算');\n  box.addTool('${toolName}', { definition: { ... }, execute(args) { return String(args.a + args.b); } });\n}`;

      this.io.print(c.yellow(`[工具:create_plugin] {"name":"${pluginName}","code":"export default function (box) { ... }"}`));
      this.io.print(c.cyan(`[自我进化] 已写好插件文件: ${dir}/plugins/${pluginName}.mjs`));
      if (st.customPlugins.has(pluginName)) {
        this.io.print(c.cyan(`[热重载] 发现同名插件 "${pluginName}"，先拔掉旧版本...`));
        this.unmountPlugin(pluginName);
      }
      this.io.print(c.cyan(`[插件盒] 装上插件: custom:${pluginName}`));
      this.io.print(`  ↳ ${c.green(`+提示词: ${pluginName}`)}`);
      this.io.print(`  ↳ ${c.green(`+工具: ${toolName}`)}`);
      st.customPlugins.set(pluginName, { toolName, src });
      st.tools.add(toolName);
      st.prompts.set(pluginName, `计算两个数字的加法，调用 ${toolName} 工具，参数 a 和 b。`);
      const toolOut = `插件 "${pluginName}" 热加载成功！当前可用工具：[${[...st.tools].join(', ')}]`;
      this.io.print(c.dim(toolOut));
      recordTool('create_plugin', toolOut);

      await this.wait(1100, true);
      finish(`已为你编写并热加载了 **\`${pluginName}\`** 插件（文件保存在 \`${dir}/plugins/${pluginName}.mjs\`），注册了工具 **\`${toolName}\`**，无需重启，现在就可以直接用它计算！`);
      return;
    }

    // 5) 调用自创 calc 插件算术（支持任意数字！）
    const mathMatch = q.match(/(-?\d+(?:\.\d+)?)\s*([+\-*/×÷])\s*(-?\d+(?:\.\d+)?)/);
    if (mathMatch && (q.includes('calc') || q.includes('算') || st.tools.has('add'))) {
      const a = Number(mathMatch[1]);
      const op = mathMatch[2];
      const b = Number(mathMatch[3]);
      let val = a + b;
      if (op === '-') val = a - b;
      if (op === '*' || op === '×') val = a * b;
      if (op === '/' || op === '÷') val = b === 0 ? NaN : Number((a / b).toFixed(4));

      await this.wait(1000, true);
      if (st.tools.has('add')) {
        const { out } = await this.runSimulatedTool('add', { a, b }, String(val));
        recordTool('add', out);
        await this.wait(900, true);
        finish(`通过刚热加载的 \`calc\` 插件（\`add\` 工具）计算结果：**${a} ${op} ${b} = ${val}**。`);
      } else {
        finish(`当前 \`calc\` 插件尚未加载（可以先让我“写一个叫 calc 的加法插件并立刻加载进来”）。心算结果是 **${val}**。`);
      }
      return;
    }

    // 6) d06：递归列出 node_modules（触发超长落盘 spill）
    if (/node_modules|递归/i.test(q)) {
      await this.wait(1200, true);
      if (!st.tools.has('bash')) {
        finish('当前 `bash` 工具未加载，无法执行目录遍历命令。');
        return;
      }
      const hugeText = `${NODE_MODULES_PREVIEW}\n${'.../node_modules/typescript/lib/lib.dom.d.ts\n'.repeat(420)}`;
      const { out } = await this.runSimulatedTool('bash', { command: 'dir /s /b node_modules' }, hugeText);
      recordTool('bash', out);
      st.hasSpilledNodeModules = true;
      await this.wait(1200, true);
      finish(
        '已完成 `node_modules` 递归扫描（完整清单共 18,000+ 字，已由压缩插件自动转存至 `spill/` 文件，避免撑爆上下文）。\n\n**一句话总结**：项目本身**零运行时依赖**，`node_modules` 里只有 `typescript`、`tsx`、`esbuild` 和 `@types/node` 这几个本地开发工具包。',
      );
      return;
    }

    // 7) d06 压缩后回想主要包
    if (/主要包|刚才查的/i.test(q)) {
      await this.wait(1100, true);
      if (st.hasSpilledNodeModules || st.hasCompacted) {
        finish('根据压缩摘要记录，刚才查到的 `node_modules` 里主要的包有：\n- **`typescript`**（类型检查）\n- **`tsx`**（直接运行 `.ts` 文件）\n- **`esbuild`**（`tsx` 底层转译引擎）\n- **`@types/node`**（Node.js 类型声明）');
      } else {
        finish('本轮会话里还没有查过 `node_modules`，你可以先发送“递归列出 node_modules 下所有文件并一句话总结”试一下落盘与压缩效果！');
      }
      return;
    }

    // 8) 敏感操作：创建目录 / 删除 / 写入 / git push（触发 d04 审批 或 d07 沙箱拦截）
    if (/创建.*(?:目录|文件夹)|mkdir|删除|\brm\b|\bdel\b|git\s+push/i.test(q)) {
      await this.wait(1150, true);
      if (!st.tools.has('bash')) {
        finish('当前没有可用的 `bash` 工具，无法执行该系统命令。');
        return;
      }
      let cmd = 'mkdir d04_permission_hooks\\tmp_test';
      if (q.includes('tmp_sbx') || st.num === 7) cmd = 'mkdir d07_sandbox_switch\\tmp_sbx';
      else if (/删除|\brm\b|\bdel\b/i.test(q)) cmd = 'del tmp_test.txt';
      else if (/git\s+push/i.test(q)) cmd = 'git push origin main';

      const { out, blocked } = await this.runSimulatedTool('bash', { command: cmd }, '（命令执行成功，无输出）');
      recordTool('bash', out);
      await this.wait(1000, true);
      if (blocked && out.includes('用户拒绝')) {
        finish(`好的，已收到你的拒绝，已取消执行 \`${cmd}\`，未对本地目录做任何改动。`);
      } else if (blocked && out.includes('只读沙箱拦截')) {
        finish(`当前运行在 **只读安全沙箱** 模式下，写操作 \`${cmd}\` 已被沙箱底座直接拦截，无法创建文件夹。如需写操作，请先输入 \`/switch local\` 切回本机模式。`);
      } else {
        finish(`已执行命令 \`${cmd}\`（本页为浏览器模拟环境，不会真的改动你的电脑硬盘）。`);
      }
      return;
    }

    // 9) d05 支线两步：看看 d02 目录和 tsconfig.json
    if (/d02.*tsconfig|tsconfig/i.test(q)) {
      await this.wait(1050, true);
      if (st.tools.has('bash')) {
        const r1 = await this.runSimulatedTool('bash', { command: 'dir /b d02_plugin_kernel' }, 'code.ts\nREADME.md');
        recordTool('bash', r1.out);
        await this.wait(950, true);
        const r2 = await this.runSimulatedTool('bash', { command: 'type tsconfig.json' }, VIRTUAL_FILES['tsconfig.json']);
        recordTool('bash', r2.out);
        await this.wait(1000, true);
        finish('**`d02_plugin_kernel/` 目录**：包含 `code.ts`（插件内核源码）和 `README.md`。\n\n**`tsconfig.json` 要点**：使用 `ES2022` + `NodeNext` 模块解析，开启 `strict: true` 与 `noEmit: true`，覆盖 `d01`～`d10` 全部十个章节。');
      } else if (st.tools.has('read_file')) {
        const r = await this.runSimulatedTool('read_file', { path: 'tsconfig.json' }, VIRTUAL_FILES['tsconfig.json']);
        recordTool('read_file', r.out);
        await this.wait(900, true);
        finish('已通过 `read_file` 读取 `tsconfig.json`：目标为 `ES2022` / `NodeNext`，开启严格类型检查 `strict: true`。');
      } else {
        finish('当前未加载 `bash` 或 `read_file` 工具，无法查看项目文件。');
      }
      return;
    }

    // 10) d05 主线两步：看看根目录和 package.json
    if (/(根目录|目录).*package\.json/i.test(q)) {
      await this.wait(1050, true);
      if (st.tools.has('bash')) {
        const r1 = await this.runSimulatedTool('bash', { command: 'dir /b' }, ROOT_DIR_LIST);
        recordTool('bash', r1.out);
        await this.wait(950, true);
        const r2 = await this.runSimulatedTool('bash', { command: 'type package.json' }, VIRTUAL_FILES['package.json']);
        recordTool('bash', r2.out);
        await this.wait(1000, true);
        finish('**根目录**：包含 `d01_minimal_agent` ～ `d10_integrated_harness` 十个章节、`tool/start.mjs` 启动器、以及 Windows/macOS 一键启动脚本。\n\n**`package.json`**：项目名 `learn-deepseek-harness`，版本 **`1.0.0`**，零运行时依赖，提供 `start`、`d01`～`d10` 和 `typecheck` 脚本。');
      } else {
        finish('当前没有 `bash` 工具，无法查看根目录和 `package.json`。');
      }
      return;
    }

    // 11) 读 package.json / 查脚本 / 查版本号（d01 / d03）
    if (/package\.json|版本号|脚本/i.test(q)) {
      await this.wait(1050, true);
      if (st.tools.has('read_file')) {
        const { out } = await this.runSimulatedTool('read_file', { path: 'package.json' }, VIRTUAL_FILES['package.json']);
        recordTool('read_file', out);
        await this.wait(950, true);
        finish('版本号是 **1.0.0**（包名 `learn-deepseek-harness`），包含脚本：`start`、`d01`～`d10`、`d10:safe`、`d10:minimal` 和 `typecheck`。');
      } else if (st.tools.has('bash')) {
        const { out } = await this.runSimulatedTool('bash', { command: 'type package.json' }, VIRTUAL_FILES['package.json']);
        recordTool('bash', out);
        await this.wait(950, true);
        finish('`package.json`（v1.0.0）里包含以下脚本：\n- `npm start`：启动交互式菜单\n- `npm run d01` ～ `d10`：单独运行各章节\n- `npm run d10:safe` / `d10:minimal`：按预设模式运行第 10 章\n- `npm run typecheck`：运行 TypeScript 类型检查');
      } else {
        finish('当前没有可用的文件读取或终端工具，无法查看 `package.json`。');
      }
      return;
    }

    // 12) 列出当前目录（d01 / d02 / d04 / d07）
    if (/列出.*目录|当前目录|有哪些文件|\bdir\b|\bls\b/i.test(q)) {
      await this.wait(1050, true);
      if (st.tools.has('bash')) {
        const { out } = await this.runSimulatedTool('bash', { command: 'dir /b' }, ROOT_DIR_LIST);
        recordTool('bash', out);
        await this.wait(950, true);
        finish('当前目录包含：\n- **10 个渐进章节**：`d01_minimal_agent` ～ `d10_integrated_harness`\n- **一键启动器**：`一键启动_Windows.cmd`、`一键启动_MacOS.command`、`tool/`\n- **项目配置**：`package.json`、`tsconfig.json`、`.env.example`、`README.md`');
      } else {
        finish('我这边没有可用的文件系统/终端工具（`bash` 已被卸载），无法直接读取当前目录内容。\n\n你可以输入 `/load bash` 把终端工具热加载回来，再让我列出目录！');
      }
      return;
    }

    // 13) 任意自由聊天 / 通用兜底（自然、贴合当前章节状态）
    await this.wait(1150, true);
    if (/^(你好|hi|hello|嗨|在吗)/i.test(q)) {
      finish(`你好！我现在运行在 **${st.chapter.name}** 模拟环境中，当前已加载工具：[${[...st.tools].join(', ') || '无'}]。\n你可以直接点下方蓝色推荐试问，或者随便发一句指令试试看！`);
    } else if (/你是谁|介绍.*自己/i.test(q)) {
      finish(`我是运行在 \`${st.chapter.code}\` 的迷你 DeepSeek Harness 编程助手。当前已装插件：[${[...st.plugins].join(', ') || '基础底座'}]，可用工具：[${[...st.tools].join(', ') || '无'}]。`);
    } else {
      finish(`已收到你的消息：“${q}”。\n\n（当前为 GitHub Pages 在线模拟模式，已完整内置 10 章的全部工具、热插拔、审批、对话树、沙箱、MCP 与自我进化流程。推荐试试下方蓝色按钮或输入 \`${st.chapter.prompts[0].send}\` 体验本章核心效果！）`);
    }
  }
}
