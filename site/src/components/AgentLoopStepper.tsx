import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PlayCircle,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  RotateCcw,
  ShieldAlert,
  Check,
  X,
  Cpu,
  Terminal,
  Wrench,
  MessageSquare,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { useLang } from '../lib/i18n';

type ScenarioId = 'd01' | 'd04' | 'd09';

interface StepItem {
  station: number; // 0..5
  title: string;
  badge: string;
  explain: string;
  requiresDecision?: boolean;
  messagesSnapshot: { role: string; preview: string; highlight?: boolean }[];
  toolsSnapshot: string[];
  terminalLines: { tone: 'cyan' | 'green' | 'yellow' | 'red' | 'dim' | 'white'; text: string }[];
}

const STATIONS = [
  { label: '用户输入', labelEn: 'User Input', icon: MessageSquare },
  { label: '调用模型', labelEn: 'Call LLM', icon: Cpu },
  { label: '门卫安检', labelEn: 'Guard Check', icon: ShieldAlert },
  { label: '执行工具 / 热加载', labelEn: 'Run / Hot-Load', icon: Wrench },
  { label: '结果喂回模型', labelEn: 'Feed Back', icon: ArrowRight },
  { label: '最终回复', labelEn: 'Final Reply', icon: Sparkles },
];

function buildSteps(scenario: ScenarioId, decision: 'allow' | 'deny', isEn: boolean): StepItem[] {
  if (isEn) {
    if (scenario === 'd01') {
      return [
        {
          station: 0,
          title: '1. Receive user prompt & push to messages[]',
          badge: 'role: user',
          explain: 'You type a natural-language request in the terminal; the main loop appends it as a user message.',
          messagesSnapshot: [
            { role: 'system', preview: 'You are a coding assistant in the current workspace with a bash tool.' },
            { role: 'user', preview: 'List the files in the current directory', highlight: true },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [{ tone: 'white', text: 'd01 >> List the files in the current directory' }],
        },
        {
          station: 1,
          title: '2. Send messages + tools to DeepSeek model',
          badge: 'callLLM()',
          explain: 'Seeing a question about local files, the model refuses to guess and emits a structured tool_calls request for bash.',
          messagesSnapshot: [
            { role: 'system', preview: 'You are a coding assistant in the current workspace...' },
            { role: 'user', preview: 'List the files in the current directory' },
            { role: 'assistant', preview: 'tool_calls: [{ name: "bash", args: { command: "dir /b" } }]', highlight: true },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [
            { tone: 'white', text: 'd01 >> List the files in the current directory' },
            { tone: 'cyan', text: '⠋ Thinking, waiting for API reply... (0.8s)' },
          ],
        },
        {
          station: 2,
          title: '3. Check pre-execution guards (0 guards in d01, pass through)',
          badge: 'guards: 0',
          explain: 'd01 has no permission plugin mounted yet, so the command proceeds directly to tool execution.',
          messagesSnapshot: [
            { role: 'user', preview: 'List the files in the current directory' },
            { role: 'assistant', preview: 'tool_calls: bash("dir /b")' },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [
            { tone: 'white', text: 'd01 >> List the files in the current directory' },
            { tone: 'yellow', text: '[tool:bash] {"command":"dir /b"}' },
          ],
        },
        {
          station: 3,
          title: '4. Execute bash("dir /b") locally & capture stdout',
          badge: 'execSync',
          explain: 'The harness executes dir /b on the host machine and captures real stdout text for the loop.',
          messagesSnapshot: [
            { role: 'assistant', preview: 'tool_calls: bash("dir /b")' },
            { role: 'tool', preview: 'd01_minimal_agent\nd02_plugin_kernel\n...\npackage.json\nREADME.md', highlight: true },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [
            { tone: 'white', text: 'd01 >> List the files in the current directory' },
            { tone: 'yellow', text: '[tool:bash] {"command":"dir /b"}' },
            { tone: 'dim', text: '  → d01_minimal_agent, d02_plugin_kernel, ..., package.json, README.md' },
          ],
        },
        {
          station: 4,
          title: '5. Feed role:"tool" back into messages[] for the next while turn',
          badge: 'while loop',
          explain: 'This is the heart of the Agent loop: feed real tool output back so the model decides whether to run more tools or summarize.',
          messagesSnapshot: [
            { role: 'user', preview: 'List the files in the current directory' },
            { role: 'assistant', preview: 'tool_calls: bash("dir /b")' },
            { role: 'tool', preview: 'd01_minimal_agent ... package.json, README.md' },
            { role: 'assistant', preview: '(Drafting final answer — no further tool calls)', highlight: true },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [
            { tone: 'white', text: 'd01 >> List the files in the current directory' },
            { tone: 'yellow', text: '[tool:bash] {"command":"dir /b"}' },
            { tone: 'cyan', text: '⠙ Model is composing final reply... (0.7s)' },
          ],
        },
        {
          station: 5,
          title: '6. No more tool_calls — exit loop & print final answer!',
          badge: 'done',
          explain: 'With no further tool calls, the while loop terminates cleanly and displays the grounded answer.',
          messagesSnapshot: [
            { role: 'user', preview: 'List the files in the current directory' },
            { role: 'tool', preview: 'dir /b stdout' },
            { role: 'assistant', preview: 'The directory contains 10 progressive chapters (d01–d10), package.json, and README.md.', highlight: true },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [
            { tone: 'white', text: 'd01 >> List the files in the current directory' },
            { tone: 'yellow', text: '[tool:bash] {"command":"dir /b"}' },
            { tone: 'green', text: '[AI Reply]' },
            { tone: 'white', text: 'The directory contains 10 progressive chapters (d01–d10), package.json, README.md, and launcher scripts.' },
          ],
        },
      ];
    }

    if (scenario === 'd04') {
      const allowed = decision === 'allow';
      return [
        {
          station: 0,
          title: '1. User asks for a disk-modifying action',
          badge: 'role: user',
          explain: 'You ask the AI to create a temporary folder inside the project — a write operation on disk.',
          messagesSnapshot: [
            { role: 'system', preview: 'Loaded plugins: bash + approval (risky command guard)' },
            { role: 'user', preview: 'Create temp directory tmp_test under d04_permission_hooks', highlight: true },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [{ tone: 'white', text: 'd04 >> Create temp directory tmp_test under d04_permission_hooks' }],
        },
        {
          station: 1,
          title: '2. Model proposes bash("mkdir ...")',
          badge: 'tool_calls',
          explain: 'DeepSeek plans the exact shell command: mkdir d04_permission_hooks\\tmp_test.',
          messagesSnapshot: [
            { role: 'user', preview: 'Create temp directory tmp_test' },
            { role: 'assistant', preview: 'tool_calls: bash("mkdir d04_permission_hooks\\\\tmp_test")', highlight: true },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [
            { tone: 'white', text: 'd04 >> Create temp directory tmp_test under d04_permission_hooks' },
            { tone: 'yellow', text: '[tool:bash] {"command":"mkdir d04_permission_hooks\\\\tmp_test"}' },
          ],
        },
        {
          station: 2,
          title: '3. Guard catches risky keyword! Pauses for human y/n approval',
          badge: 'WAIT y/n',
          requiresDecision: true,
          explain: 'The approval guard matches mkdir against DANGER_CMDS and halts before execution, handing control to the human. Click Allow or Deny below:',
          messagesSnapshot: [
            { role: 'assistant', preview: 'tool_calls: bash("mkdir d04_permission_hooks\\\\tmp_test")' },
            { role: 'guard', preview: '⚠️ Matched DANGER_CMDS (mkdir) — suspended waiting for human y / n', highlight: true },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [
            { tone: 'white', text: 'd04 >> Create temp directory tmp_test under d04_permission_hooks' },
            { tone: 'yellow', text: '[tool:bash] {"command":"mkdir d04_permission_hooks\\\\tmp_test"}' },
            { tone: 'red', text: '[Approval] Risky command detected: mkdir d04_permission_hooks\\tmp_test' },
            { tone: 'yellow', text: '[Approval] Allow execution? (y/n): _' },
          ],
        },
        {
          station: 3,
          title: allowed ? '4. You chose Allow (y): guard passes, command executes' : '4. You chose Deny (n): guard blocks — disk untouched!',
          badge: allowed ? 'APPROVED' : 'BLOCKED',
          explain: allowed
            ? 'The guard returns null (allow), so the bash tool runs mkdir and creates the directory.'
            : 'The guard returns a rejection message; the bash tool is never invoked and zero files change on disk.',
          messagesSnapshot: [
            { role: 'assistant', preview: 'tool_calls: bash("mkdir ...")' },
            {
              role: 'tool',
              preview: allowed ? 'Command succeeded: created directory tmp_test' : 'Blocked: human operator denied this risky command',
              highlight: true,
            },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [
            { tone: 'red', text: '[Approval] Risky command detected: mkdir d04_permission_hooks\\tmp_test' },
            { tone: 'yellow', text: `[Approval] Allow execution? (y/n): ${allowed ? 'y' : 'n'}` },
            allowed
              ? { tone: 'green', text: '[Guard] Approved → done: created d04_permission_hooks\\tmp_test' }
              : { tone: 'red', text: '[Guard] Denied — command blocked!' },
          ],
        },
        {
          station: 4,
          title: '5. Feed approval outcome back to DeepSeek model',
          badge: 'role: tool',
          explain: allowed
            ? 'The model receives the success tool result and prepares to report back.'
            : 'The model receives the denial tool result and responds safely without retrying force execution.',
          messagesSnapshot: [
            { role: 'tool', preview: allowed ? 'Succeeded (directory created)' : 'Blocked: user denied execution', highlight: true },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [
            allowed
              ? { tone: 'green', text: '[Guard] Approved → directory created' }
              : { tone: 'red', text: '[Guard] Denied — command blocked!' },
            { tone: 'cyan', text: '⠹ Model composing reply from approval outcome... (0.6s)' },
          ],
        },
        {
          station: 5,
          title: allowed ? '6. AI confirms directory was created' : '6. AI confirms action was safely cancelled',
          badge: 'done',
          explain: 'Production Agent safety closed loop: the model only proposes; the human always decides.',
          messagesSnapshot: [
            {
              role: 'assistant',
              preview: allowed
                ? 'Done — created tmp_test under d04_permission_hooks with your approval.'
                : 'Understood. You denied the command, so no directory was created and disk remains untouched.',
              highlight: true,
            },
          ],
          toolsSnapshot: ['bash'],
          terminalLines: [
            { tone: 'green', text: '[AI Reply]' },
            {
              tone: 'white',
              text: allowed
                ? 'Created temporary directory tmp_test under d04_permission_hooks as approved.'
                : 'Got it — mkdir was denied and no disk modifications were made.',
            },
          ],
        },
      ];
    }

    // d09 Self-Evolving Hot Reload (EN)
    return [
      {
        station: 0,
        title: '1. Ask AI to build a calculator plugin it does not have yet',
        badge: 'role: user',
        explain: 'Right now ctx.tools only contains bash and create_plugin — there is no calc tool.',
        messagesSnapshot: [
          { role: 'system', preview: 'You can call create_plugin to write and hot-load new plugins immediately.' },
          { role: 'user', preview: 'Write a calc plugin for yourself and compute 123456 * 789', highlight: true },
        ],
        toolsSnapshot: ['bash', 'create_plugin'],
        terminalLines: [{ tone: 'white', text: 'd09 >> Write a calc plugin for yourself and compute 123456 * 789' }],
      },
      {
        station: 1,
        title: '2. Model generates ESM plugin source & calls create_plugin',
        badge: 'create_plugin',
        explain: 'DeepSeek writes complete ESM plugin code (defining the calc tool with safe arithmetic evaluation) right inside the tool arguments.',
        messagesSnapshot: [
          { role: 'user', preview: 'Write a calc plugin for yourself and compute 123456 * 789' },
          { role: 'assistant', preview: 'tool_calls: create_plugin({ name: "calc", code: "export default (box) => ..." })', highlight: true },
        ],
        toolsSnapshot: ['bash', 'create_plugin'],
        terminalLines: [
          { tone: 'white', text: 'd09 >> Write a calc plugin for yourself and compute 123456 * 789' },
          { tone: 'yellow', text: '[tool:create_plugin] {"name":"calc","code":"export default function(box){ ... }"}' },
        ],
      },
      {
        station: 2,
        title: '3. Write plugins/calc.mjs + dynamic import() Hot Reload!',
        badge: 'HOT RELOAD',
        explain: 'create_plugin writes d09_self_evolve/plugins/calc.mjs, awaits dynamic import(), and mounts it via ctx.use("custom:calc")!',
        messagesSnapshot: [
          { role: 'tool', preview: 'Wrote plugins/calc.mjs and hot-loaded into PluginBox — new tool: calc!', highlight: true },
        ],
        toolsSnapshot: ['bash', 'create_plugin', 'calc'],
        terminalLines: [
          { tone: 'yellow', text: '[tool:create_plugin] {"name":"calc"}' },
          { tone: 'cyan', text: '[PluginBox] Mounted plugin: custom:calc' },
          { tone: 'green', text: '  ↳ +tool: calc (live immediately, zero restart!)' },
        ],
      },
      {
        station: 3,
        title: '4. Next while iteration: model immediately calls its brand-new calc tool!',
        badge: 'tool: calc',
        explain: 'Because runTurn reads ctx.tools dynamically every tick, the model can invoke calc("123456 * 789") in the very same conversation turn!',
        messagesSnapshot: [
          { role: 'tool', preview: 'Plugin calc hot-loaded successfully' },
          { role: 'assistant', preview: 'tool_calls: [{ name: "calc", args: { expr: "123456 * 789" } }]', highlight: true },
        ],
        toolsSnapshot: ['bash', 'create_plugin', 'calc'],
        terminalLines: [
          { tone: 'green', text: '  ↳ +tool: calc' },
          { tone: 'yellow', text: '[tool:calc] {"expr":"123456 * 789"}' },
          { tone: 'dim', text: '  → Exact result: 97406784' },
        ],
      },
      {
        station: 4,
        title: '5. Feed exact value 97406784 back to the model',
        badge: 'role: tool',
        explain: 'Instead of guessing mental math, the AI receives a 100% deterministic answer from the tool it just authored.',
        messagesSnapshot: [
          { role: 'assistant', preview: 'tool_calls: calc("123456 * 789")' },
          { role: 'tool', preview: '97406784', highlight: true },
        ],
        toolsSnapshot: ['bash', 'create_plugin', 'calc'],
        terminalLines: [
          { tone: 'yellow', text: '[tool:calc] {"expr":"123456 * 789"}' },
          { tone: 'cyan', text: '⠸ Model composing final answer... (0.5s)' },
        ],
      },
      {
        station: 5,
        title: '6. Self-evolution complete (and reversible anytime via /unload calc)',
        badge: 'EVOLVED',
        explain: 'Zero restarts end-to-end: AI authors plugin → hot-reloads → uses it immediately → cleanly unloadable via the cleanup ledger.',
        messagesSnapshot: [
          { role: 'assistant', preview: 'Built and hot-loaded the calc plugin: 123456 * 789 = 97,406,784.', highlight: true },
        ],
        toolsSnapshot: ['bash', 'create_plugin', 'calc'],
        terminalLines: [
          { tone: 'green', text: '[AI Reply]' },
          { tone: 'white', text: 'Created and hot-loaded calc plugin (plugins/calc.mjs). Result: 123456 × 789 = 97,406,784.' },
        ],
      },
    ];
  }

  if (scenario === 'd01') {
    return [
      {
        station: 0,
        title: '1. 接收用户输入，压入 messages[]',
        badge: 'role: user',
        explain: '你在终端输入自然语言问题，主循环把它作为一条 user 消息追加到对话数组。',
        messagesSnapshot: [
          { role: 'system', preview: '你是运行在当前目录的编程助手，可用 bash 工具。' },
          { role: 'user', preview: '列出当前目录有哪些文件', highlight: true },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [{ tone: 'white', text: 'd01 >> 列出当前目录有哪些文件' }],
      },
      {
        station: 1,
        title: '2. 把 messages + tools 发给 DeepSeek 模型',
        badge: 'callLLM()',
        explain: '模型看到你问的是本机目录，决定不瞎猜，而是返回一条结构化 tool_calls 指令要求调用 bash。',
        messagesSnapshot: [
          { role: 'system', preview: '你是运行在当前目录的编程助手...' },
          { role: 'user', preview: '列出当前目录有哪些文件' },
          { role: 'assistant', preview: 'tool_calls: [{ name: "bash", args: { command: "dir /b" } }]', highlight: true },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [
          { tone: 'white', text: 'd01 >> 列出当前目录有哪些文件' },
          { tone: 'cyan', text: '⠋ 思考中，等待 API 回复... (0.8s)' },
        ],
      },
      {
        station: 2,
        title: '3. 检查前置门卫（d01 未装门卫，直接放行）',
        badge: 'guards: 0',
        explain: 'd01 还没有装权限插件，命令直接进入工具执行阶段。',
        messagesSnapshot: [
          { role: 'user', preview: '列出当前目录有哪些文件' },
          { role: 'assistant', preview: 'tool_calls: bash("dir /b")' },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [
          { tone: 'white', text: 'd01 >> 列出当前目录有哪些文件' },
          { tone: 'yellow', text: '[工具:bash] {"command":"dir /b"}' },
        ],
      },
      {
        station: 3,
        title: '4. 在本机执行 bash("dir /b") 拿到真实结果',
        badge: 'execSync',
        explain: 'Harness 替模型在本机敲下 dir /b，截获标准输出文本返回给主循环。',
        messagesSnapshot: [
          { role: 'assistant', preview: 'tool_calls: bash("dir /b")' },
          { role: 'tool', preview: 'd01_minimal_agent\nd02_plugin_kernel\n...\npackage.json\nREADME.md', highlight: true },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [
          { tone: 'white', text: 'd01 >> 列出当前目录有哪些文件' },
          { tone: 'yellow', text: '[工具:bash] {"command":"dir /b"}' },
          { tone: 'dim', text: '  → d01_minimal_agent, d02_plugin_kernel, ..., package.json, README.md' },
        ],
      },
      {
        station: 4,
        title: '5. 把工具结果塞回 messages，开启 while 下一轮',
        badge: 'while loop',
        explain: '这就是 Agent 循环的核心：把 role:"tool" 喂回模型，让模型基于真实数据决定继续调工具还是总结。',
        messagesSnapshot: [
          { role: 'user', preview: '列出当前目录有哪些文件' },
          { role: 'assistant', preview: 'tool_calls: bash("dir /b")' },
          { role: 'tool', preview: 'd01_minimal_agent ... package.json, README.md' },
          { role: 'assistant', preview: '（准备生成最终中文回复，不再调用工具）', highlight: true },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [
          { tone: 'white', text: 'd01 >> 列出当前目录有哪些文件' },
          { tone: 'yellow', text: '[工具:bash] {"command":"dir /b"}' },
          { tone: 'cyan', text: '⠙ 模型正在整理最终答复... (0.7s)' },
        ],
      },
      {
        station: 5,
        title: '6. 没有新 tool_calls，跳出循环输出回答！',
        badge: 'done',
        explain: '模型不再发起工具调用，while 循环自然结束，把干净的中文总结打印给你。',
        messagesSnapshot: [
          { role: 'user', preview: '列出当前目录有哪些文件' },
          { role: 'tool', preview: 'dir /b 输出' },
          { role: 'assistant', preview: '当前目录包含 d01～d10 共 10 个学习章节，以及 package.json、README.md 等。', highlight: true },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [
          { tone: 'white', text: 'd01 >> 列出当前目录有哪些文件' },
          { tone: 'yellow', text: '[工具:bash] {"command":"dir /b"}' },
          { tone: 'green', text: '[AI 回复]' },
          { tone: 'white', text: '当前目录包含 d01～d10 共 10 个渐进学习章节，以及 package.json、README.md 与一键启动脚本。' },
        ],
      },
    ];
  }

  if (scenario === 'd04') {
    const allowed = decision === 'allow';
    return [
      {
        station: 0,
        title: '1. 用户下达带写操作的任务',
        badge: 'role: user',
        explain: '你让 AI 在项目里新建一个临时目录，这是一个会修改磁盘的操作。',
        messagesSnapshot: [
          { role: 'system', preview: '已装插件：bash + approval（高危命令门卫）' },
          { role: 'user', preview: '在 d04_permission_hooks 下创建临时目录 tmp_test', highlight: true },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [{ tone: 'white', text: 'd04 >> 在 d04_permission_hooks 下创建临时目录 tmp_test' }],
      },
      {
        station: 1,
        title: '2. 模型请求调用 bash("mkdir ...")',
        badge: 'tool_calls',
        explain: 'DeepSeek 规划出具体命令 mkdir d04_permission_hooks\\tmp_test。',
        messagesSnapshot: [
          { role: 'user', preview: '创建临时目录 tmp_test' },
          { role: 'assistant', preview: 'tool_calls: bash("mkdir d04_permission_hooks\\\\tmp_test")', highlight: true },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [
          { tone: 'white', text: 'd04 >> 在 d04_permission_hooks 下创建临时目录 tmp_test' },
          { tone: 'yellow', text: '[工具:bash] {"command":"mkdir d04_permission_hooks\\\\tmp_test"}' },
        ],
      },
      {
        station: 2,
        title: '3. 门卫命命中高危关键词！立刻暂停等待你审批 (y/n)',
        badge: 'WAIT y/n',
        requiresDecision: true,
        explain: 'approval 插件里的门卫检测到 mkdir 命中高危名单，在真正执行前强行刹住，把决定权交回人类！请点击下方「允许」或「拒绝」切换后续分支：',
        messagesSnapshot: [
          { role: 'assistant', preview: 'tool_calls: bash("mkdir d04_permission_hooks\\\\tmp_test")' },
          { role: 'guard', preview: '⚠️ 命中 DANGER_CMDS（mkdir），挂起等待人类输入 y / n', highlight: true },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [
          { tone: 'white', text: 'd04 >> 在 d04_permission_hooks 下创建临时目录 tmp_test' },
          { tone: 'yellow', text: '[工具:bash] {"command":"mkdir d04_permission_hooks\\\\tmp_test"}' },
          { tone: 'red', text: '[权限审批] 检测到高危命令：mkdir d04_permission_hooks\\tmp_test' },
          { tone: 'yellow', text: '[权限审批] 是否允许执行？(y/n): _' },
        ],
      },
      {
        station: 3,
        title: allowed ? '4. 你点了允许 (y)：门卫放行，真正执行命令' : '4. 你点了拒绝 (n)：门卫直接拦截，不碰硬盘！',
        badge: allowed ? 'APPROVED' : 'BLOCKED',
        explain: allowed
          ? '门卫返回 null（放行），bash 工具顺利执行 mkdir 创建目录。'
          : '门卫直接返回拦截原因字符串，bash 工具根本不会被调用，本机硬盘 0 改动！',
        messagesSnapshot: [
          { role: 'assistant', preview: 'tool_calls: bash("mkdir ...")' },
          {
            role: 'tool',
            preview: allowed ? '命令执行成功，已创建目录 tmp_test' : '已拦截：人类用户拒绝执行该高危命令',
            highlight: true,
          },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [
          { tone: 'red', text: '[权限审批] 检测到高危命令：mkdir d04_permission_hooks\\tmp_test' },
          { tone: 'yellow', text: `[权限审批] 是否允许执行？(y/n): ${allowed ? 'y' : 'n'}` },
          allowed
            ? { tone: 'green', text: '[门卫] 已放行 → 执行完成：已创建 d04_permission_hooks\\tmp_test' }
            : { tone: 'red', text: '[门卫] 你已拒绝，已拦下这条命令！' },
        ],
      },
      {
        station: 4,
        title: '5. 把审批结果喂回 DeepSeek 模型',
        badge: 'role: tool',
        explain: allowed
          ? '模型收到“创建成功”的工具返回值，准备向你汇报结果。'
          : '模型收到“用户拒绝”的工具返回值，明白不能继续强行执行，改用安全方式回复。',
        messagesSnapshot: [
          { role: 'tool', preview: allowed ? '执行成功（目录已创建）' : '已拦截：用户拒绝执行', highlight: true },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [
          allowed
            ? { tone: 'green', text: '[门卫] 已放行 → 目录已创建' }
            : { tone: 'red', text: '[门卫] 你已拒绝，已拦下这条命令！' },
          { tone: 'cyan', text: '⠹ 模型正在根据审批结果组织答复... (0.6s)' },
        ],
      },
      {
        station: 5,
        title: allowed ? '6. AI 确认目录已创建' : '6. AI 礼貌确认已取消操作',
        badge: 'done',
        explain: '这就是生产级 Agent 的核心安全闭环：模型只有“提议权”，人类握有“拍板权”。',
        messagesSnapshot: [
          {
            role: 'assistant',
            preview: allowed
              ? '已按你的授权在 d04_permission_hooks 下创建了 tmp_test 目录。'
              : '好的，你已拒绝该命令，我未执行任何创建操作，硬盘保持原样。',
            highlight: true,
          },
        ],
        toolsSnapshot: ['bash'],
        terminalLines: [
          { tone: 'green', text: '[AI 回复]' },
          {
            tone: 'white',
            text: allowed
              ? '已按你的授权，在 d04_permission_hooks 下创建了临时目录 tmp_test。'
              : '明白，你已拒绝执行 mkdir，本次未做任何磁盘修改。',
          },
        ],
      },
    ];
  }

  // d09 自我进化热重载
  return [
    {
      station: 0,
      title: '1. 让 AI 给自己造一个原本不存在的计算器插件',
      badge: 'role: user',
      explain: '此时 ctx.tools 里只有 bash 和 create_plugin，并没有任何 calc 计算器工具。',
      messagesSnapshot: [
        { role: 'system', preview: '你可以调用 create_plugin 给自己编写新插件并立刻加载。' },
        { role: 'user', preview: '给自己写一个 calc 插件并计算 123456 * 789', highlight: true },
      ],
      toolsSnapshot: ['bash', 'create_plugin'],
      terminalLines: [{ tone: 'white', text: 'd09 >> 给自己写一个 calc 插件并计算 123456 * 789' }],
    },
    {
      station: 1,
      title: '2. 模型编写 JS 插件源码并调用 create_plugin',
      badge: 'create_plugin',
      explain: 'DeepSeek 直接在参数里生成完整的 ESM 插件代码（定义 calc 工具 + 安全算术求值）。',
      messagesSnapshot: [
        { role: 'user', preview: '给自己写一个 calc 插件并计算 123456 * 789' },
        { role: 'assistant', preview: 'tool_calls: create_plugin({ name: "calc", code: "export default (box) => ..." })', highlight: true },
      ],
      toolsSnapshot: ['bash', 'create_plugin'],
      terminalLines: [
        { tone: 'white', text: 'd09 >> 给自己写一个 calc 插件并计算 123456 * 789' },
        { tone: 'yellow', text: '[工具:create_plugin] {"name":"calc","code":"export default function(box){ ... }"}' },
      ],
    },
    {
      station: 2,
      title: '3. 写盘 plugins/calc.mjs + 动态 import() 热重载！',
      badge: 'HOT RELOAD',
      explain: 'create_plugin 把代码落盘到 d09_self_evolve/plugins/calc.mjs，立刻 await import() 并交给 ctx.use("custom:calc")！',
      messagesSnapshot: [
        { role: 'tool', preview: '已写入 plugins/calc.mjs 并热加载进插件盒，新增工具 calc！', highlight: true },
      ],
      toolsSnapshot: ['bash', 'create_plugin', 'calc'],
      terminalLines: [
        { tone: 'yellow', text: '[工具:create_plugin] {"name":"calc"}' },
        { tone: 'cyan', text: '[插件盒] 装上插件: custom:calc' },
        { tone: 'green', text: '  ↳ +工具: calc（无需重启进程，现场生效！）' },
      ],
    },
    {
      station: 3,
      title: '4. 下一拍 while 循环：模型立刻看到并调用自己刚造的 calc！',
      badge: 'tool: calc',
      explain: '因为 runTurn 每轮都实时从 ctx.tools 读取工具列表，模型在同一次对话里立刻就能调用 calc("123456 * 789")！',
      messagesSnapshot: [
        { role: 'tool', preview: '插件 calc 已热加载成功' },
        { role: 'assistant', preview: 'tool_calls: [{ name: "calc", args: { expr: "123456 * 789" } }]', highlight: true },
      ],
      toolsSnapshot: ['bash', 'create_plugin', 'calc'],
      terminalLines: [
        { tone: 'green', text: '  ↳ +工具: calc' },
        { tone: 'yellow', text: '[工具:calc] {"expr":"123456 * 789"}' },
        { tone: 'dim', text: '  → 返回精准数值：97406784' },
      ],
    },
    {
      station: 4,
      title: '5. 把精准结果 97406784 喂回模型',
      badge: 'role: tool',
      explain: 'AI 不再靠心算瞎蒙大数乘法，而是拿到自己刚造的工具算出来的 100% 精准值。',
      messagesSnapshot: [
        { role: 'assistant', preview: 'tool_calls: calc("123456 * 789")' },
        { role: 'tool', preview: '97406784', highlight: true },
      ],
      toolsSnapshot: ['bash', 'create_plugin', 'calc'],
      terminalLines: [
        { tone: 'yellow', text: '[工具:calc] {"expr":"123456 * 789"}' },
        { tone: 'cyan', text: '⠸ 模型整理最终回答... (0.5s)' },
      ],
    },
    {
      station: 5,
      title: '6. 完成自我进化并汇报答案（还可用 /unload calc 随时卸载）',
      badge: 'EVOLVED',
      explain: '全过程 0 重启：AI 自己写插件 → 热加载 → 立刻使用 → 随时可按清理账本一键卸载！',
      messagesSnapshot: [
        { role: 'assistant', preview: '已为你编写并热加载 calc 插件，123456 * 789 = 97,406,784。', highlight: true },
      ],
      toolsSnapshot: ['bash', 'create_plugin', 'calc'],
      terminalLines: [
        { tone: 'green', text: '[AI 回复]' },
        { tone: 'white', text: '已创建并热加载 calc 插件（plugins/calc.mjs），计算结果：123456 × 789 = 97,406,784。' },
      ],
    },
  ];
}

export function AgentLoopStepper() {
  const { isEn, t } = useLang();
  const [scenario, setScenario] = useState<ScenarioId>('d04');
  const [decision, setDecision] = useState<'allow' | 'deny'>('allow');
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const steps = buildSteps(scenario, decision, isEn);
  const current = steps[Math.min(stepIdx, steps.length - 1)];

  useEffect(() => {
    if (!playing) return;
    if (stepIdx >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setStepIdx((i) => Math.min(i + 1, steps.length - 1));
    }, 1600);
    return () => clearTimeout(timer);
  }, [playing, stepIdx, steps.length]);

  const switchScenario = (id: ScenarioId) => {
    setScenario(id);
    setStepIdx(0);
    setPlaying(false);
  };

  return (
    <section id="stepper" className="scroll-mt-20 py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
              <PlayCircle className="h-3.5 w-3.5" />
              <span>{t('交互实验室 03 · 对应 d01 / d04 / d09', 'Interactive Lab 03 · Maps to d01 / d04 / d09')}</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {isEn ? (
                <>
                  Single-Turn Agent Loop Stepper (<code className="text-amber-300">while (true)</code> X-Ray)
                </>
              ) : (
                <>
                  单轮 Agent 循环步进演示（<code className="text-amber-300">while (true)</code> 透视镜）
                </>
              )}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
              {isEn ? (
                <>
                  Step through <strong className="text-slate-200">User Input → Call LLM → Guard y/n → Run Tool / Hot-Load → Feed Back → Final Reply</strong> one frame at a time.
                </>
              ) : (
                <>
                  一步步拆解 <strong className="text-slate-200">用户输入 → 调模型 → 门卫审批 y/n → 跑工具 / 热加载 → 喂回结果 → 最终回复</strong> 全过程。
                </>
              )}
            </p>
          </div>

          {/* 3 大场景切换 */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'd01', label: t('d01 基础工具循环', 'd01 Basic Tool Loop') },
                { id: 'd04', label: t('d04 高危审批 y/n', 'd04 Risky Approval y/n') },
                { id: 'd09', label: t('d09 AI 自我进化热重载', 'd09 Self-Evolving Hot Reload') },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => switchScenario(s.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                  scenario === s.id
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-100 shadow-sm shadow-amber-500/20'
                    : 'border-slate-700/90 bg-slate-900/80 text-slate-400 hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card overflow-hidden rounded-2xl p-5 sm:p-6">
          {/* 顶部 6 站流水线指示器 */}
          <div className="mb-6 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {STATIONS.map(({ label, labelEn, icon: Icon }, idx) => {
              const active = idx === current.station;
              const passed = idx < current.station;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx(idx);
                  }}
                  className={`relative flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition-all ${
                    active
                      ? 'border-sky-400/70 bg-sky-500/20 text-white shadow-md shadow-sky-500/20'
                      : passed
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                      : 'border-slate-800 bg-slate-950/60 text-slate-500 hover:border-slate-700 hover:text-slate-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="text-[11px] font-semibold">{isEn ? labelEn : label}</span>
                  <span className="font-mono text-[10px] opacity-70">STEP {idx + 1}</span>
                </button>
              );
            })}
          </div>

          {/* 步进控制栏 */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/75 px-4 py-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-300">
                  {current.badge}
                </span>
                <h3 className="text-sm font-bold text-white sm:text-base">{current.title}</h3>
              </div>
              <p className="mt-1 text-xs text-slate-300">{current.explain}</p>

              {/* d04 专属交互分叉：现场点允许或拒绝 */}
              {current.requiresDecision && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDecision('allow');
                      setStepIdx(3);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                      decision === 'allow'
                        ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/25'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {t('输入 y（允许执行）→ 看下一步', 'Type y (Allow) → Next Step')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDecision('deny');
                      setStepIdx(3);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                      decision === 'deny'
                        ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                        : 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/25'
                    }`}
                  >
                    <X className="h-3.5 w-3.5" />
                    {t('输入 n（拒绝拦下）→ 看下一步', 'Type n (Deny & Block) → Next Step')}
                  </button>
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => {
                  setPlaying(false);
                  setStepIdx((i) => Math.max(0, i - 1));
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-40 hover:border-slate-500"
              >
                <SkipBack className="h-3.5 w-3.5" />
                {t('上一步', 'Prev')}
              </button>
              <button
                type="button"
                disabled={stepIdx === steps.length - 1}
                onClick={() => {
                  setPlaying(false);
                  setStepIdx((i) => Math.min(steps.length - 1, i + 1));
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 disabled:opacity-40 hover:bg-sky-400"
              >
                {t('下一步', 'Next')}
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (stepIdx >= steps.length - 1) setStepIdx(0);
                  setPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-2.5 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/30"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? t('暂停', 'Pause') : t('自动播放', 'Auto Play')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(0);
                }}
                className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:text-white"
                title={t('重置', 'Reset')}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* 底部双栏：左 messages[] + ctx.tools 内存监视器，右 模拟终端实时画面 */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* 内存监视器 */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200">
                  {t('内存透视：messages[] & ctx.tools', 'Memory Inspector: messages[] & ctx.tools')}
                </span>
                <div className="flex flex-wrap gap-1">
                  {current.toolsSnapshot.map((toolName) => (
                    <span
                      key={toolName}
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        toolName === 'calc'
                          ? 'border border-rose-400/50 bg-rose-500/20 text-rose-200'
                          : 'bg-slate-800 text-sky-300'
                      }`}
                    >
                      {toolName}()
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <AnimatePresence mode="popLayout">
                  {current.messagesSnapshot.map((m, i) => (
                    <motion.div
                      key={`${scenario}-${stepIdx}-${i}-${m.role}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`rounded-lg border px-3 py-2 font-mono text-xs ${
                        m.highlight
                          ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                          : 'border-slate-800 bg-slate-900/60 text-slate-400'
                      }`}
                    >
                      <span className="mr-2 rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] uppercase text-amber-300">
                        {m.role}
                      </span>
                      <span className="whitespace-pre-wrap break-all">{m.preview}</span>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>

            {/* 终端同步输出 */}
            <div className="flex flex-col rounded-xl border border-slate-800 bg-[#070a10] p-4">
              <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                  {t('终端实时画面', 'Live Terminal Output')}
                </span>
                <span className="font-mono text-[11px] text-slate-500">{scenario}/code.ts</span>
              </div>

              <div className="flex-1 space-y-1.5 font-mono text-xs leading-6">
                {current.terminalLines.map((line, i) => (
                  <motion.div
                    key={`${scenario}-${stepIdx}-t-${i}`}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={
                      line.tone === 'cyan'
                        ? 'text-cyan-300'
                        : line.tone === 'green'
                        ? 'text-emerald-400'
                        : line.tone === 'yellow'
                        ? 'text-amber-300'
                        : line.tone === 'red'
                        ? 'text-rose-400'
                        : line.tone === 'dim'
                        ? 'text-slate-500'
                        : 'text-slate-100'
                    }
                  >
                    {line.text}
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
