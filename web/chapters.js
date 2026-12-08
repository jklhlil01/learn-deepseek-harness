// 与 tool/start.mjs 100% 同步的 10 章配置与虚拟文件系统

export const FAKE_CWD = 'C:\\Users\\He\\learn-deepseek-harness';

export const CHAPTERS = [
  {
    id: '1',
    code: 'd01',
    name: 'd01 · 最小可对话 Agent',
    goal: '跑通最基础的 AI 助手，能自己调终端命令干活',
    commands: '无（直接打字对话）',
    prompts: [
      { send: '列出当前目录有哪些文件', note: '看 AI 自动调用 bash 命令' },
      { send: '看看 package.json 里有哪些脚本', note: '继续用命令读取项目信息' },
    ],
  },
  {
    id: '2',
    code: 'd02',
    name: 'd02 · 插件内核（最核心！）',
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
    code: 'd03',
    name: 'd03 · 多工具与动态提示词',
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
    code: 'd04',
    name: 'd04 · 权限与审批',
    goal: '敏感命令执行前暂停问 y/n，防止 AI 乱改或误删文件',
    commands: '/plugins | /unload approval | /load approval',
    prompts: [
      { send: '在 d04_permission_hooks 下创建临时目录 tmp_test', note: '触发 y/n 审批，可输 n 拒绝' },
      { send: '列出当前目录', note: '普通查询直接放行，不弹窗' },
    ],
  },
  {
    id: '5',
    code: 'd05',
    name: 'd05 · 对话回溯与分叉',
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
    code: 'd06',
    name: 'd06 · 上下文压缩',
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
    code: 'd07',
    name: 'd07 · 安全沙箱（一键切换）',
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
    code: 'd08',
    name: 'd08 · Skills 与 MCP',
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
    code: 'd09',
    name: 'd09 · 自我进化（热重载）',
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
    code: 'd10',
    name: 'd10 · 全功能集成 Harness',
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

export const CHAPTERS_EN = [
  {
    id: '1',
    code: 'd01',
    name: 'd01 · Minimal Conversational Agent',
    goal: 'Run the minimal AI loop that calls shell commands on its own',
    commands: 'None (just chat directly)',
    prompts: [
      { send: 'List all files in the current directory', note: 'Watch AI call the bash tool automatically' },
      { send: 'Check what scripts are in package.json', note: 'Inspect project config via tool call' },
    ],
  },
  {
    id: '2',
    code: 'd02',
    name: 'd02 · Plugin Kernel (Core!)',
    goal: 'Wrap capabilities as hot-swappable plugins you can unplug/reload mid-chat',
    commands: '/plugins | /prompt | /unload bash | /load bash',
    prompts: [
      { send: '/unload bash', note: 'Hot-unload the shell tool' },
      { send: 'List current directory', note: 'Verify AI lost terminal access' },
      { send: '/load bash', note: 'Hot-reload bash back in' },
      { send: 'List current directory', note: 'Verify terminal access is restored' },
    ],
  },
  {
    id: '3',
    code: 'd03',
    name: 'd03 · Multi-Tool & Dynamic Prompts',
    goal: 'Add read_file plugin; tools and system prompts stay 100% in sync on plug/unplug',
    commands: '/plugins | /prompt | /unload <name> | /load <name>',
    prompts: [
      { send: '/prompt', note: 'Inspect prompt containing both bash and read_file' },
      { send: '/unload bash', note: 'Unload bash only' },
      { send: '/prompt', note: 'Verify bash instructions vanished automatically' },
      { send: 'Read package.json and tell me the version', note: 'Verify read_file still works' },
    ],
  },
  {
    id: '4',
    code: 'd04',
    name: 'd04 · Permission & Approval Hooks',
    goal: 'Pause before sensitive commands for human y/n approval without touching the loop',
    commands: '/plugins | /unload approval | /load approval',
    prompts: [
      { send: 'Create a temp folder tmp_test under d04_permission_hooks', note: 'Triggers y/n approval; try typing n to deny' },
      { send: 'List current directory', note: 'Safe read-only command runs without prompt' },
    ],
  },
  {
    id: '5',
    code: 'd05',
    name: 'd05 · Session Tree: Rewind & Fork',
    goal: 'Store history in a Git-like tree to rewind mistakes or fork parallel branches',
    commands: '/tree | /rewind <node> | /fork <branch> [from] | /checkout <branch>',
    prompts: [
      { send: 'Check root directory and package.json', note: 'Chat one turn on main branch' },
      { send: '/tree', note: 'Inspect session tree on main' },
      { send: '/fork alt root', note: 'Fork a parallel branch alt from root' },
      { send: '/tree', note: 'Verify alt starts cleanly at root' },
      { send: 'Check d02 folder and tsconfig.json', note: 'Explore another topic on alt' },
      { send: '/tree', note: 'See both main and alt coexisting' },
    ],
  },
  {
    id: '6',
    code: 'd06',
    name: 'd06 · Context Compaction & Spill',
    goal: 'Auto-spill oversized outputs to disk and compact long chats without losing history',
    commands: '/compact | /tree | /rewind <node> | /fork <branch>',
    prompts: [
      { send: 'Recursively list all files in node_modules and summarize in one sentence', note: 'Triggers disk spill to spill/' },
      { send: '/compact', note: 'Create a ★ summary cutoff node' },
      { send: '/tree', note: 'See ★ summary while all old history stays intact' },
      { send: 'What were the main packages we just found?', note: 'Verify AI recalls key facts after compaction' },
    ],
  },
  {
    id: '7',
    code: 'd07',
    name: 'd07 · Sandbox Hot-Switch',
    goal: 'Hot-swap shell execution from local mode to read-only sandbox mid-conversation',
    commands: '/switch sandbox | /switch local | /prompt',
    prompts: [
      { send: '/switch sandbox', note: 'Switch to read-only sandbox' },
      { send: 'Create folder tmp_sbx under d07_sandbox_switch', note: 'Watch write command get blocked by sandbox' },
      { send: 'List current directory', note: 'Read-only queries still pass' },
    ],
  },
  {
    id: '8',
    code: 'd08',
    name: 'd08 · Skills & MCP',
    goal: 'Load Markdown skill manuals on demand and connect external stdio MCP tool servers',
    commands: '/plugins | /prompt | /unload <bash|skills|mcp> | /load <name>',
    prompts: [
      { send: 'What time is it now?', note: 'Calls external MCP server tool mcp_now' },
      { send: 'Write a git_commit message following the skill: add launcher', note: 'Loads git_commit skill on demand' },
      { send: '/unload mcp', note: 'Stops MCP child process and removes tools' },
      { send: '/plugins', note: 'Confirm MCP tools are cleanly gone' },
    ],
  },
  {
    id: '9',
    code: 'd09',
    name: 'd09 · Self-Evolving (Hot Reload)',
    goal: 'Let AI write a brand-new plugin file and hot-load it live with zero restart',
    commands: '/plugins | /unload <plugin>',
    prompts: [
      { send: 'Write an addition plugin named calc and load it immediately', note: 'AI writes calc.mjs and hot-loads it' },
      { send: 'Use calc to compute 1234 + 5678', note: 'Call the newly created tool right away' },
      { send: '/plugins', note: 'Inspect live self-created plugins' },
    ],
  },
  {
    id: '10',
    code: 'd10',
    name: 'd10 · Integrated DeepSeek Harness',
    goal: 'Unite all 8 plugins into one Harness with full / safe / minimal profile presets',
    commands: '/help | /plugins | /switch sandbox | /tree | /compact',
    prompts: [
      { send: '/plugins', note: 'Inspect all mounted plugins, tools & guards' },
      { send: 'What time is it now?', note: 'Test external MCP tool' },
      { send: '/switch sandbox', note: 'Switch to read-only sandbox live' },
      { send: '/tree', note: 'Inspect full event tree history' },
    ],
  },
];

export function getChapters(lang = 'zh') {
  return lang === 'en' ? CHAPTERS_EN : CHAPTERS;
}

export const VIRTUAL_FILES = {
  'package.json': `{
  "name": "learn-deepseek-harness",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "description": "一脉相承的迷你 DeepSeek Harness 中文教程（10 章无缝递进到全功能合体）",
  "scripts": {
    "start": "node tool/start.mjs",
    "d01": "tsx d01_minimal_agent/code.ts",
    "d02": "tsx d02_plugin_kernel/code.ts",
    "d03": "tsx d03_multi_tools/code.ts",
    "d04": "tsx d04_permission_hooks/code.ts",
    "d05": "tsx d05_session_branch/code.ts",
    "d06": "tsx d06_context_compact/code.ts",
    "d07": "tsx d07_sandbox_switch/code.ts",
    "d08": "tsx d08_skills_and_mcp/code.ts",
    "d09": "tsx d09_self_evolve/code.ts",
    "d10": "tsx d10_integrated_harness/code.ts",
    "d10:safe": "tsx d10_integrated_harness/code.ts --profile safe",
    "d10:minimal": "tsx d10_integrated_harness/code.ts --profile minimal",
    "typecheck": "tsc --noEmit"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "tsx": "^4.19.2",
    "typescript": "^5.7.2"
  }
}`,
  'tsconfig.json': `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": [
    "d01_minimal_agent/**/*.ts",
    "d02_plugin_kernel/**/*.ts",
    "... (d03 ~ d10)"
  ]
}`,
  '.env.example': `# DeepSeek API 配置（也兼容任何 OpenAI 格式的接口）
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_API_KEY=sk-你的密钥
MODEL_ID=deepseek-v4.1-flash`,
  'README.md': `# Learn DeepSeek Harness — 从零手写一个真正的 AI Agent 内核
> 智能（Agency）来自模型训练，但真正能干活的 Agent 产品 = 模型 + Harness。
> 10 章循序渐进，每章仅 15～85 行核心大白话 TypeScript，100% 源自官方源码。`,
};

export const ROOT_DIR_LIST = [
  '.env',
  '.env.example',
  '.gitignore',
  'd01_minimal_agent',
  'd02_plugin_kernel',
  'd03_multi_tools',
  'd04_permission_hooks',
  'd05_session_branch',
  'd06_context_compact',
  'd07_sandbox_switch',
  'd08_skills_and_mcp',
  'd09_self_evolve',
  'd10_integrated_harness',
  'node_modules',
  'package-lock.json',
  'package.json',
  'README.md',
  'tool',
  'tsconfig.json',
  '一键启动_MacOS.command',
  '一键启动_Windows.cmd',
].join('\n');

export const SKILLS = {
  git_commit: {
    summary: 'Git 提交信息规范（Conventional Commits）',
    content: `# Git 提交信息规范（Conventional Commits）

帮用户起草或检查 Git commit message 时，遵守以下格式：
- 标题格式：<类型>: <不超过 30 字的中文摘要>
- 常用类型：feat（新功能）、fix（修 Bug）、docs（文档）、refactor（重构）、chore（杂项）
- 示例：feat: 新增基于事件树的上下文压缩插件`,
  },
  code_review: {
    summary: '代码审查清单（Code Review 规范）',
    content: `# 代码审查清单（Code Review 规范）

当用户要求你审查代码时，请严格按以下 4 步给出简洁中文反馈：
1. 正确性：是否存在空指针、边界条件遗漏或异步未捕获异常？
2. 安全性：是否有命令注入、路径穿越或密钥泄露风险？
3. 可读性：函数是否过长、命名是否清晰？
4. 结论：最后用一句话给出「通过 / 建议微调 / 需重构」及最优先的 1 条修改建议。`,
  },
};

export const NODE_MODULES_PREVIEW = `C:\\Users\\He\\learn-deepseek-harness\\node_modules\\.bin\\tsc
C:\\Users\\He\\learn-deepseek-harness\\node_modules\\.bin\\tsx
C:\\Users\\He\\learn-deepseek-harness\\node_modules\\@esbuild\\win32-x64\\esbuild.exe
C:\\Users\\He\\learn-deepseek-harness\\node_modules\\@types\\node\\index.d.ts
C:\\Users\\He\\learn-deepseek-harness\\node_modules\\esbuild\\lib\\main.js
C:\\Users\\He\\learn-deepseek-harness\\node_modules\\tsx\\dist\\cli.mjs
C:\\Users\\He\\learn-deepseek-harness\\node_modules\\typescript\\lib\\typescript.js`;
