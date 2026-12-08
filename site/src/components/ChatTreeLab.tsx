import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GitBranch,
  GitFork,
  Plus,
  Sparkles,
  FileArchive,
  RotateCcw,
  CheckCircle2,
  Eye,
  History,
  Undo2,
  Terminal,
  Lightbulb,
} from 'lucide-react';
import { useLang } from '../lib/i18n';

interface TreeNode {
  id: string;
  parentId: string | null;
  lane: number;
  col: number;
  kind: 'root' | 'turn' | 'spill' | 'summary' | 'deadend';
  title: string;
  userAsk: string;
  aiReply: string;
  tokens: number;
}

const LANE_COLORS = ['#34d399', '#a78bfa', '#38bdf8', '#fb923c', '#f472b6'];

function baseNodes(en: boolean): TreeNode[] {
  return [
    {
      id: 'root',
      parentId: null,
      lane: 0,
      col: 0,
      kind: 'root',
      title: 'root',
      userAsk: en ? '(Session origin)' : '（会话起点）',
      aiReply: en ? 'Initialized System Prompt & plugin box.' : '初始化 System Prompt 与插件盒。',
      tokens: 180,
    },
    {
      id: 'n1',
      parentId: 'root',
      lane: 0,
      col: 1,
      kind: 'turn',
      title: en ? 'n1 · List dir' : 'n1 · 查目录',
      userAsk: en ? 'Check root folder & package.json' : '看看根目录和 package.json',
      aiReply: en ? 'Found d01–d10 chapters and TypeScript scripts.' : '发现 d01~d10 共 10 章及 TypeScript 依赖。',
      tokens: 640,
    },
    {
      id: 'n2',
      parentId: 'n1',
      lane: 0,
      col: 2,
      kind: 'turn',
      title: en ? 'n2 · Read d02' : 'n2 · 读 d02',
      userAsk: en ? 'Explain ctx.use() plugin kernel' : '解释插件盒 ctx.use() 原理',
      aiReply: en ? 'Mounting records a cleanup ledger; unplug() clears it in LIFO order.' : '装插件自动记入清理账本，unplug() 时倒序清空。',
      tokens: 820,
    },
  ];
}

function presetForkDemo(en: boolean) {
  return {
    nodes: [
      ...baseNodes(en),
      {
        id: 'n3',
        parentId: 'root',
        lane: 1,
        col: 1,
        kind: 'turn' as const,
        title: en ? 'n3 · Plan B' : 'n3 · 方案B',
        userAsk: en ? '(alt branch) Switch to read-only sandbox for d07' : '（alt 分支）改用只读沙箱检查 d07',
        aiReply: en ? 'Switched to sandbox mode — read-only queries allowed.' : '已切到 sandbox 模式，只允许只读命令。',
        tokens: 710,
      },
      {
        id: 'n4',
        parentId: 'n3',
        lane: 1,
        col: 2,
        kind: 'turn' as const,
        title: en ? 'n4 · Test block' : 'n4 · 测拦截',
        userAsk: en ? 'Test whether mkdir is blocked' : '测试写文件是否被拦截',
        aiReply: en ? 'mkdir was blocked by the read-only sandbox!' : 'mkdir 已被只读沙箱直接拒绝，硬盘安全！',
        tokens: 680,
      },
      {
        id: 'n5',
        parentId: 'n2',
        lane: 2,
        col: 3,
        kind: 'turn' as const,
        title: en ? 'n5 · Exp fork' : 'n5 · 实验分支',
        userAsk: en ? '(exp branch) Try adding approval guard to d02' : '（exp 分支）尝试给 d02 加前置门卫',
        aiReply: en ? 'Tested approval in exp without touching main.' : '已在 exp 分支单独测试 approval，不影响 main。',
        tokens: 750,
      },
    ],
    branches: { main: 'n2', alt: 'n4', exp: 'n5' },
    current: 'alt',
    selected: 'n4',
    explain: en
      ? 'Demo ① [Parallel /fork]: One tree holds 3 isolated branches (main, alt, exp). Switching branches only sends that branch’s path to the LLM!'
      : '演示①【平行宇宙 /fork】：同一棵树同时长出 main、alt、exp 三条互不干扰的分支！切分支时，模型只能看到当前分支沿途的历史，绝不串台。',
  };
}

function presetRewindDemo(en: boolean) {
  return {
    nodes: [
      ...baseNodes(en),
      {
        id: 'n3',
        parentId: 'n2',
        lane: 0,
        col: 3,
        kind: 'deadend' as const,
        title: en ? 'n3 · Broke it' : 'n3 · 改崩了',
        userAsk: en ? 'Rewrite all tool execution aggressively' : '激进重构所有工具调用逻辑',
        aiReply: en ? '⚠️ Broke multiple tests — wrong direction.' : '⚠️ 改完报错一堆，这条思路走偏了……',
        tokens: 920,
      },
      {
        id: 'n4',
        parentId: 'n2',
        lane: 1,
        col: 3,
        kind: 'turn' as const,
        title: en ? 'n4 · Clean path' : 'n4 · 正确新路',
        userAsk: en ? '(After /rewind n2) Add an isolated guard plugin instead' : '（/rewind n2 后重问）只新增一个独立门卫插件',
        aiReply: en ? '✅ Zero edits to core loop; guard plugin works cleanly!' : '✅ 原代码一行未改，门卫插件完美生效！',
        tokens: 740,
      },
    ],
    branches: { main: 'n4' },
    current: 'main',
    selected: 'n3',
    explain: en
      ? 'Demo ② [Time-Travel /rewind]: AI broke things at n3. Running /rewind n2 moves HEAD back to n2 and continues on n4 — n3 stays archived on disk but is no longer sent to the model!'
      : '演示②【时光倒流 /rewind】：AI 在 n3 走偏改崩了！我们执行 /rewind n2 把 HEAD 拉回 n2，再走出正确的 n4。注意：走偏的 n3 依然灰化留在树上备查，但不再发给模型！',
  };
}

function presetCompactDemo(en: boolean) {
  return {
    nodes: [
      ...baseNodes(en),
      {
        id: 'n3',
        parentId: 'n2',
        lane: 0,
        col: 3,
        kind: 'spill' as const,
        title: en ? 'n3 · Disk Spill' : 'n3 · Spill转存',
        userAsk: en ? 'Recursively list all files in node_modules' : '递归列出 node_modules 所有文件',
        aiReply: en ? '18,400 chars spilled to spill/out_1_bash.txt; only 300-char preview kept!' : '输出 18,400 字超限 → 自动存 spill/out_1_bash.txt，仅留 300 字预览！',
        tokens: 210,
      },
      {
        id: 'n4',
        parentId: 'n3',
        lane: 0,
        col: 4,
        kind: 'turn' as const,
        title: en ? 'n4 · Analyze' : 'n4 · 深入排查',
        userAsk: en ? 'Inspect all dev dependencies in package.json' : '结合 package.json 分析所有依赖作用',
        aiReply: en ? 'Reviewed tsx, typescript, esbuild, @types/node.' : '梳理完毕：tsx 负责跑 TS，typescript 负责类型检查……',
        tokens: 1120,
      },
      {
        id: 'n5',
        parentId: 'n4',
        lane: 0,
        col: 5,
        kind: 'summary' as const,
        title: en ? '★ n5 Summary' : '★ n5 压缩摘要',
        userAsk: en ? 'Run /compact' : '执行 /compact',
        aiReply: en ? '[Summary] Inspected directory, d02 plugin box, spilled node_modules & deps.' : '【历史摘要】已完成目录分析、d02 原理梳理、node_modules 落盘与依赖总结。',
        tokens: 260,
      },
      {
        id: 'n6',
        parentId: 'n5',
        lane: 0,
        col: 6,
        kind: 'turn' as const,
        title: en ? 'n6 · Light chat' : 'n6 · 继续轻装聊',
        userAsk: en ? 'What were the main packages we found?' : '刚才查的主要依赖包有哪些？',
        aiReply: en ? 'Recalled directly from ★n5 summary: tsx, typescript, esbuild!' : '依据 ★n5 摘要直接精准回答：tsx、typescript 等，上下文极轻量！',
        tokens: 340,
      },
    ],
    branches: { main: 'n6' },
    current: 'main',
    selected: 'n5',
    explain: en
      ? 'Demo ③ [Spill + /compact]: All 7 nodes remain intact on disk! After ★n5 Summary, root–n4 (2,970 tokens) are archived at 0 cost — only n5+n6 (600 tokens) are sent, saving 83% context!'
      : '演示③【Spill 转存 + /compact 压缩】：树上 7 个节点一条没删！但遇到 ★n5 压缩摘要后，前面 root~n4（共 2,970 tokens）全部归档不发，本次只发 n5+n6（600 tokens），立省 83% 上下文！',
  };
}

const BRANCH_NAMES = ['alt', 'exp', 'fix', 'v2', 'idea'];
const TOKEN_BUDGET = 4000;

function renderAsciiTree(nodes: TreeNode[], branches: Record<string, string>, currentBranch: string, en: boolean): string[] {
  const childrenMap = new Map<string | null, TreeNode[]>();
  for (const n of nodes) {
    const arr = childrenMap.get(n.parentId) ?? [];
    arr.push(n);
    childrenMap.set(n.parentId, arr);
  }
  const lines: string[] = [];
  const walk = (id: string, depth: number) => {
    const node = nodes.find((x) => x.id === id);
    if (!node) return;
    const tags = Object.entries(branches)
      .filter(([, hid]) => hid === id)
      .map(([b]) => (b === currentBranch ? (en ? `*${b}(HEAD)` : `*${b}(当前)`) : `[${b}]`))
      .join(' ');
    const prefix = depth === 0 ? '' : `${'  '.repeat(depth - 1)}└─ `;
    lines.push(`${prefix}${node.title}${tags ? `  ← ${tags}` : ''}`);
    for (const child of childrenMap.get(id) ?? []) {
      walk(child.id, depth + 1);
    }
  };
  walk('root', 0);
  return lines;
}

export function ChatTreeLab() {
  const { lang, isEn, t } = useLang();
  const [presetKey, setPresetKey] = useState<'fork' | 'rewind' | 'compact'>('fork');

  const init = presetForkDemo(isEn);
  const [nodes, setNodes] = useState<TreeNode[]>(init.nodes);
  const [branches, setBranches] = useState<Record<string, string>>(init.branches);
  const [currentBranch, setCurrentBranch] = useState<string>(init.current);
  const [selectedId, setSelectedId] = useState<string>(init.selected);
  const [customInput, setCustomInput] = useState<string>('');
  const [statusBanner, setStatusBanner] = useState<string>(init.explain);

  useEffect(() => {
    const fn = presetKey === 'rewind' ? presetRewindDemo : presetKey === 'compact' ? presetCompactDemo : presetForkDemo;
    const p = fn(isEn);
    setNodes(p.nodes);
    setBranches(p.branches);
    setCurrentBranch(p.current);
    setSelectedId(p.selected);
    setStatusBanner(p.explain);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const headId = branches[currentBranch] ?? 'root';
  const selectedNode = nodeMap.get(selectedId) ?? nodeMap.get(headId) ?? nodes[0];

  const pathToHead: TreeNode[] = [];
  let cur: TreeNode | undefined = nodeMap.get(headId);
  while (cur) {
    pathToHead.push(cur);
    cur = cur.parentId ? nodeMap.get(cur.parentId) : undefined;
  }
  pathToHead.reverse();

  let summaryIdx = -1;
  for (let i = pathToHead.length - 1; i >= 0; i--) {
    if (pathToHead[i].kind === 'summary') {
      summaryIdx = i;
      break;
    }
  }

  const activeContextNodes = summaryIdx >= 0 ? pathToHead.slice(summaryIdx) : pathToHead;
  const archivedNodes = summaryIdx >= 0 ? pathToHead.slice(0, summaryIdx) : [];
  const activeContextIds = new Set(activeContextNodes.map((n) => n.id));
  const archivedIds = new Set(archivedNodes.map((n) => n.id));
  const pathIds = new Set(pathToHead.map((n) => n.id));

  const activeTokens = activeContextNodes.reduce((s, n) => s + n.tokens, 0);
  const totalBranchTokens = pathToHead.reduce((s, n) => s + n.tokens, 0);
  const tokenPct = Math.min(100, Math.round((activeTokens / TOKEN_BUDGET) * 100));

  const loadPreset = (key: 'fork' | 'rewind' | 'compact') => {
    setPresetKey(key);
    const fn = key === 'rewind' ? presetRewindDemo : key === 'compact' ? presetCompactDemo : presetForkDemo;
    const p = fn(isEn);
    setNodes(p.nodes);
    setBranches(p.branches);
    setCurrentBranch(p.current);
    setSelectedId(p.selected);
    setStatusBanner(p.explain);
  };

  const nextId = () => `n${nodes.length}`;

  const allocatePosition = (parent: TreeNode, preferNewLane: boolean): { lane: number; col: number } => {
    const col = parent.col + 1;
    const occupied = (l: number, c: number) => nodes.some((n) => n.lane === l && n.col === c);
    if (!preferNewLane && !occupied(parent.lane, col)) return { lane: parent.lane, col };
    const maxLane = Math.max(...nodes.map((n) => n.lane));
    for (let l = preferNewLane ? 1 : parent.lane; l <= maxLane + 1; l++) {
      if (!occupied(l, col)) return { lane: l, col };
    }
    return { lane: maxLane + 1, col };
  };

  const sampleTurns = isEn
    ? [
        { title: 'Arch check', ask: 'Explain plugin box vs main loop', reply: 'Main loop calls LLM/tools; plugin box handles hot-swap.', tokens: 720 },
        { title: 'Unit tests', ask: 'Add ChatTree edge-case tests', reply: 'Covered fork, rewind, and compact scenarios.', tokens: 810 },
        { title: 'Token check', ask: 'Check if context might overflow', reply: 'Enable spill and /compact for long runs.', tokens: 690 },
      ]
    : [
        { title: '分析架构', ask: '画一下插件盒和主循环的关系', reply: '主循环只管调模型和工具，插件盒负责热插拔。', tokens: 720 },
        { title: '写单元测试', ask: '给 ChatTree 补边界测试', reply: '已覆盖 fork、rewind、compact 三种场景。', tokens: 810 },
        { title: '性能排查', ask: '检查上下文是否会爆窗', reply: '建议开启 spill 落盘和自动 /compact。', tokens: 690 },
      ];

  const addTurn = (customAsk?: string) => {
    const parent = nodeMap.get(headId)!;
    if (parent.col >= 6) {
      setStatusBanner(t(`当前分支 "${currentBranch}" 已经够长啦，试试点 /compact 压缩或切别的分支！`, `Branch "${currentBranch}" is full — try /compact or switch branches!`));
      return;
    }
    const sample = sampleTurns[nodes.length % sampleTurns.length];
    const ask = customAsk?.trim() || sample.ask;
    const titleShort = customAsk?.trim() ? customAsk.trim().slice(0, 8) : sample.title;
    const id = nextId();
    const pos = allocatePosition(parent, false);
    const created: TreeNode = {
      id,
      parentId: parent.id,
      lane: pos.lane,
      col: pos.col,
      kind: 'turn',
      title: `${id} · ${titleShort}`,
      userAsk: ask,
      aiReply: customAsk?.trim()
        ? t(`已结合当前分支 "${currentBranch}" 历史回答你的问题：「${ask}」`, `Answered "${ask}" using context from branch "${currentBranch}".`)
        : sample.reply,
      tokens: sample.tokens,
    };
    setNodes((prev) => [...prev, created]);
    setBranches((prev) => ({ ...prev, [currentBranch]: id }));
    setSelectedId(id);
    setCustomInput('');
    setStatusBanner(t(`已在分支 "${currentBranch}" 追加节点 ${id}（+${sample.tokens} tokens），只追加、不改旧节点！`, `Appended node ${id} (+${sample.tokens} tokens) to "${currentBranch}" — append-only, zero mutation!`));
  };

  const forkFromSelected = () => {
    const base = selectedNode;
    if (Object.keys(branches).length >= 5) {
      setStatusBanner(t('演示分支已达 5 条上限，可点击「重置」或切到已有分支继续玩！', 'Reached 5 demo branches — click Reset or switch branches!'));
      return;
    }
    const newBranchName = BRANCH_NAMES.find((b) => !branches[b]) ?? `b${Object.keys(branches).length}`;
    const id = nextId();
    const pos = allocatePosition(base, true);
    const created: TreeNode = {
      id,
      parentId: base.id,
      lane: pos.lane,
      col: pos.col,
      kind: 'turn',
      title: `${id} · ${newBranchName}`,
      userAsk: t(`从 ${base.id} 分叉出新思路 (${newBranchName})`, `Forked new path (${newBranchName}) from ${base.id}`),
      aiReply: t(`已继承 ${base.id} 之前的上下文，开启独立平行分支 "${newBranchName}"！`, `Inherited context up to ${base.id} on isolated branch "${newBranchName}".`),
      tokens: 650,
    };
    setNodes((prev) => [...prev, created]);
    setBranches((prev) => ({ ...prev, [newBranchName]: id }));
    setCurrentBranch(newBranchName);
    setSelectedId(id);
    setStatusBanner(t(`已执行 /fork ${newBranchName} ${base.id}：从节点 ${base.id} 长出全新分支 "${newBranchName}"，原有分支纹丝不动！`, `Ran /fork ${newBranchName} ${base.id}: created branch "${newBranchName}" without touching existing branches!`));
  };

  const rewindToSelected = () => {
    const target = selectedNode;
    setBranches((prev) => ({ ...prev, [currentBranch]: target.id }));
    setStatusBanner(t(`已执行 /rewind ${target.id}：分支 "${currentBranch}" 的 HEAD 已倒回到 ${target.id}！后面的旧节点仍保留在树上，但不会再发给模型。`, `Ran /rewind ${target.id}: moved HEAD of "${currentBranch}" back to ${target.id}. Later nodes remain on disk but are excluded from context.`));
  };

  const triggerSpill = () => {
    const parent = nodeMap.get(headId)!;
    if (parent.col >= 6) {
      setStatusBanner(t('当前分支已达演示长度，点 /compact 或重置后再试！', 'Branch reached demo width — click /compact or Reset!'));
      return;
    }
    const id = nextId();
    const pos = allocatePosition(parent, false);
    const created: TreeNode = {
      id,
      parentId: parent.id,
      lane: pos.lane,
      col: pos.col,
      kind: 'spill',
      title: `${id} · Spill`,
      userAsk: t('列出 node_modules 下全部文件', 'List all files under node_modules'),
      aiReply: t('原始输出 18,400 字 → 自动存盘 spill/out_1_bash.txt，只把 300 字预览放进上下文！', '18,400 chars spilled to spill/out_1_bash.txt; only a 300-char preview enters context!'),
      tokens: 190,
    };
    setNodes((prev) => [...prev, created]);
    setBranches((prev) => ({ ...prev, [currentBranch]: id }));
    setSelectedId(id);
    setStatusBanner(t('触发 Spill 自动转存：原 4,600 tokens 长输出已落盘，本次仅占 190 tokens，AI 想看细节随时调 read_spill！', 'Disk spill triggered: 4,600-token output saved to disk, using only 190 tokens in context (readable via read_spill)!'));
  };

  const triggerCompact = () => {
    if (activeContextNodes.length <= 1) {
      setStatusBanner(t('当前有效上下文只有 1 条，已经是最精简状态！', 'Active context already has just 1 node!'));
      return;
    }
    const parent = nodeMap.get(headId)!;
    if (parent.col >= 6) {
      setStatusBanner(t('分支已达画布右侧边界，点击「一键演示③」或「重置」继续体验！', 'Reached canvas edge — click Demo ③ or Reset!'));
      return;
    }
    const id = nextId();
    const pos = allocatePosition(parent, false);
    const created: TreeNode = {
      id,
      parentId: parent.id,
      lane: pos.lane,
      col: pos.col,
      kind: 'summary',
      title: isEn ? `★ ${id} Summary` : `★ ${id} 压缩摘要`,
      userAsk: t('执行 /compact', 'Run /compact'),
      aiReply: t(`已把前面 ${activeContextNodes.length} 条记录浓缩成 1 条摘要；旧节点一条没删，全留在树上！`, `Compacted ${activeContextNodes.length} entries into 1 summary; zero old nodes deleted!`),
      tokens: 260,
    };
    setNodes((prev) => [...prev, created]);
    setBranches((prev) => ({ ...prev, [currentBranch]: id }));
    setSelectedId(id);
    setStatusBanner(t(`已执行 /compact：生成 ★ 压缩摘要 ${id}！前面 ${activeContextNodes.length} 个旧节点变成虚线「已归档」，下次发给模型只需 260 tokens！`, `Ran /compact: created ★ Summary ${id}! ${activeContextNodes.length} old nodes are archived at 0 cost — only 260 tokens sent next turn!`));
  };

  const resetEmpty = () => {
    setNodes(baseNodes(isEn));
    setBranches({ main: 'n2' });
    setCurrentBranch('main');
    setSelectedId('n2');
    setStatusBanner(t('已重置为干净的初始树（main: root → n1 → n2），你可以从任意节点自由分叉！', 'Reset to clean base tree (main: root → n1 → n2). Click any node to fork or rewind!'));
  };

  const maxLane = Math.max(1, ...nodes.map((n) => n.lane));
  const maxCol = Math.max(4, ...nodes.map((n) => n.col));
  const colGap = 148;
  const padX = 76;
  const laneGap = 96;
  const padY = 64;
  const laneY = (lane: number) => padY + lane * laneGap;
  const svgWidth = padX * 2 + maxCol * colGap;
  const svgHeight = padY * 2 + maxLane * laneGap;

  const asciiTreeLines = renderAsciiTree(nodes, branches, currentBranch, isEn);
  const selectedStatus = activeContextIds.has(selectedNode.id)
    ? { label: t('✅ 会发给模型（有效上下文）', '✅ Sent to LLM (Active Context)'), cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' }
    : archivedIds.has(selectedNode.id)
    ? { label: t('📦 已归档（磁盘保留，占 0 Token）', '📦 Archived on Disk (0 Tokens)'), cls: 'bg-amber-500/20 text-amber-200 border-amber-400/40' }
    : { label: t('👻 不在当前分支（平行宇宙或已回溯）', '👻 Other Branch / Rewound'), cls: 'bg-slate-800 text-slate-300 border-slate-700' };

  return (
    <section id="chat-tree" className="scroll-mt-20 py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <GitBranch className="h-3.5 w-3.5" />
              <span>{t('交互实验室 02 · 对应 d05 / d06', 'Interactive Lab 02 · Chapters d05 / d06')}</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {t('对话树 & 上下文压缩交互图（像 Git 一样管理聊天记录）', 'Git-Like Session Tree & Context Compaction Visualizer')}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
              {isEn ? (
                <>
                  Regular chatbots trap history in a flat array; DeepSeek Harness uses an <strong className="text-emerald-300">append-only tree</strong> so you can fork, rewind, and compact any node safely.
                </>
              ) : (
                <>
                  普通聊天软件是一条死胡同数组；DeepSeek Harness 用一棵<strong className="text-emerald-300">只追加不删改的树</strong>保存每句话——可随时点任意节点分叉、倒带、压缩。
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => loadPreset('fork')}
              className="rounded-lg border border-violet-400/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 hover:text-white"
            >
              {t('① 演示多分支 /fork', '① Multi-Branch /fork')}
            </button>
            <button
              type="button"
              onClick={() => loadPreset('rewind')}
              className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 hover:text-white"
            >
              {t('② 演示改崩倒带 /rewind', '② Rewind Mistake /rewind')}
            </button>
            <button
              type="button"
              onClick={() => loadPreset('compact')}
              className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 hover:text-white"
            >
              {t('③ 演示 Spill + /compact 省 80%', '③ Spill + /compact Save 80%')}
            </button>
          </div>
        </div>

        <div className="glass-card overflow-hidden rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span className="leading-5">{statusBanner}</span>
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addTurn(customInput);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder={t('输入任意问题，或直接点追加...', 'Type any message or click append...')}
                  className="w-48 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400 sm:w-56"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t(`在 ${currentBranch} 发消息`, `Append to ${currentBranch}`)}
                </button>
              </form>

              <button
                type="button"
                onClick={forkFromSelected}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/45 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 hover:text-white"
              >
                <GitFork className="h-3.5 w-3.5" />
                {t(`从 ${selectedNode.id} 分叉 (/fork)`, `Fork from ${selectedNode.id}`)}
              </button>

              <button
                type="button"
                onClick={rewindToSelected}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 hover:text-white"
              >
                <Undo2 className="h-3.5 w-3.5" />
                {t(`倒带到 ${selectedNode.id} (/rewind)`, `Rewind to ${selectedNode.id}`)}
              </button>

              <button
                type="button"
                onClick={triggerSpill}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-400/45 bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-teal-500/25 hover:text-white"
              >
                <FileArchive className="h-3.5 w-3.5" />
                {t('大输出 Spill', 'Disk Spill')}
              </button>

              <button
                type="button"
                onClick={triggerCompact}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t('/compact 摘要', '/compact Summary')}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-xs">
                <span className="px-1.5 text-[11px] text-slate-500">{t('切换分支:', 'Branch:')}</span>
                {Object.keys(branches).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => {
                      setCurrentBranch(b);
                      setSelectedId(branches[b]);
                      setStatusBanner(t(`已执行 /checkout ${b}：当前分支切到 "${b}"，HEAD 指向 ${branches[b]}。`, `Ran /checkout ${b}: switched to branch "${b}" (HEAD = ${branches[b]}).`));
                    }}
                    className={`rounded-md px-2 py-1 font-mono text-xs font-semibold transition-colors ${
                      currentBranch === b
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {currentBranch === b ? `*${b}` : b}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={resetEmpty}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t('重置', 'Reset')}
              </button>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="flex flex-col gap-3 lg:col-span-8">
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#070b14] p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-400">
                  <span>{t('💡 点击树上任意节点可选中它，查看详情、从它分叉或倒带到它', '💡 Click any node to inspect it, fork from it, or rewind to it')}</span>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                      {t('发给模型', 'Sent to LLM')}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                      {t('★ 压缩摘要', '★ Summary')}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full border border-dashed border-slate-400 bg-slate-700" />
                      {t('已归档(0 Token)', 'Archived (0 tok)')}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
                      {t('改崩/已回溯', 'Rewound')}
                    </span>
                  </div>
                </div>

                <svg width={svgWidth} height={svgHeight} className="block min-w-full">
                  {nodes
                    .filter((n) => n.parentId)
                    .map((n) => {
                      const p = nodeMap.get(n.parentId!)!;
                      const x1 = padX + p.col * colGap + 56;
                      const y1 = laneY(p.lane);
                      const x2 = padX + n.col * colGap - 56;
                      const y2 = laneY(n.lane);
                      const cx = (x1 + x2) / 2;
                      const isActiveEdge = activeContextIds.has(n.id) && activeContextIds.has(p.id);
                      const isArchivedEdge = pathIds.has(n.id) && !isActiveEdge;
                      return (
                        <motion.path
                          key={`edge-${p.id}-${n.id}`}
                          initial={{ pathLength: 0, opacity: 0 }}
                          animate={{ pathLength: 1, opacity: 1 }}
                          transition={{ duration: 0.3 }}
                          d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                          fill="none"
                          stroke={
                            isActiveEdge
                              ? LANE_COLORS[n.lane % LANE_COLORS.length]
                              : isArchivedEdge
                              ? '#64748b'
                              : '#334155'
                          }
                          strokeWidth={isActiveEdge ? 2.6 : 1.5}
                          strokeDasharray={isArchivedEdge || n.kind === 'deadend' ? '5 4' : undefined}
                        />
                      );
                    })}

                  {nodes.map((n) => {
                    const x = padX + n.col * colGap;
                    const y = laneY(n.lane);
                    const isHead = n.id === headId;
                    const isSelected = n.id === selectedNode.id;
                    const isActive = activeContextIds.has(n.id);
                    const isArchived = archivedIds.has(n.id);
                    const isSummary = n.kind === 'summary';
                    const isDead = n.kind === 'deadend';

                    const stroke = isSelected
                      ? '#38bdf8'
                      : isSummary
                      ? '#fbbf24'
                      : isDead
                      ? '#f43f5e'
                      : isActive
                      ? '#34d399'
                      : isArchived
                      ? '#64748b'
                      : '#334155';
                    const fill = isSummary
                      ? 'rgba(245, 158, 11, 0.22)'
                      : isDead
                      ? 'rgba(244, 63, 94, 0.14)'
                      : isActive
                      ? 'rgba(16, 185, 129, 0.15)'
                      : 'rgba(15, 23, 42, 0.88)';

                    return (
                      <g key={n.id} onClick={() => setSelectedId(n.id)} className="cursor-pointer">
                        {(isHead || isSelected) && (
                          <motion.rect
                            x={x - 62}
                            y={y - 31}
                            width={124}
                            height={62}
                            rx={14}
                            fill="none"
                            stroke={isSelected ? '#38bdf8' : '#34d399'}
                            strokeWidth={isSelected ? 2 : 1.4}
                            strokeDasharray={isSelected && !isHead ? '4 3' : undefined}
                            animate={{ opacity: [0.45, 1, 0.45] }}
                            transition={{ duration: 2, repeat: Infinity }}
                          />
                        )}
                        <rect
                          x={x - 56}
                          y={y - 25}
                          width={112}
                          height={50}
                          rx={10}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isHead || isSelected ? 2.2 : 1.3}
                          strokeDasharray={isArchived || isDead ? '4 3' : undefined}
                        />
                        <text
                          x={x}
                          y={y - 4}
                          textAnchor="middle"
                          fill={isSummary ? '#fde68a' : isDead ? '#fda4af' : isActive ? '#f8fafc' : '#94a3b8'}
                          fontSize="11.5"
                          fontWeight="700"
                          fontFamily="monospace"
                        >
                          {n.title}
                        </text>
                        <text
                          x={x}
                          y={y + 13}
                          textAnchor="middle"
                          fill={isActive ? '#6ee7b7' : '#64748b'}
                          fontSize="10"
                          fontFamily="monospace"
                        >
                          {isArchived
                            ? t('已归档(0 sent)', 'archived (0)')
                            : isDead
                            ? t('已回溯跳过', 'rewound')
                            : `${n.tokens} tok`}
                        </text>

                        {Object.entries(branches)
                          .filter(([, bid]) => bid === n.id)
                          .map(([bName], idx) => (
                            <g key={bName} transform={`translate(${x}, ${y - 36 - idx * 16})`}>
                              <rect
                                x={-32}
                                y={-10}
                                width={64}
                                height={16}
                                rx={8}
                                fill={bName === currentBranch ? '#0284c7' : '#334155'}
                              />
                              <text
                                x={0}
                                y={1.5}
                                textAnchor="middle"
                                fill="#ffffff"
                                fontSize="9.5"
                                fontWeight="700"
                                fontFamily="monospace"
                              >
                                {bName === currentBranch ? `*${bName}` : bName}
                              </text>
                            </g>
                          ))}
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5 text-xs">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-sky-300">
                      {t('选中节点：', 'Selected: ')}{selectedNode.title}
                    </span>
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${selectedStatus.cls}`}>
                      {selectedStatus.label}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-slate-300">
                    <div>
                      <span className="font-semibold text-slate-400">{t('问：', 'User: ')}</span>
                      {selectedNode.userAsk}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-400">{t('答：', 'AI: ')}</span>
                      {selectedNode.aiReply}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#070a10] p-3.5 font-mono text-[11px]">
                  <div className="mb-1.5 flex items-center gap-1.5 font-sans text-xs font-semibold text-slate-300">
                    <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                    {t('终端输入 ', 'Live ')}
                    <code className="text-sky-300">/tree</code>
                    {t(' 的真实输出对照', ' terminal output')}
                  </div>
                  <div className="max-h-24 space-y-0.5 overflow-y-auto text-slate-300">
                    {asciiTreeLines.map((l, i) => (
                      <div key={i} className="whitespace-pre">
                        {l}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/75 p-4 lg:col-span-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-slate-200">
                    <Eye className="h-3.5 w-3.5 text-emerald-400" />
                    {t('当前分支发给模型的 Token', 'Tokens Sent to LLM')}
                  </span>
                  <span className="font-mono font-bold text-emerald-300">
                    {activeTokens} / {TOKEN_BUDGET} ({tokenPct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <motion.div
                    className={`h-full rounded-full ${
                      tokenPct > 75
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                        : 'bg-gradient-to-r from-sky-400 to-emerald-400'
                    }`}
                    animate={{ width: `${tokenPct}%` }}
                    transition={{ type: 'spring', stiffness: 200, damping: 24 }}
                  />
                </div>
                {archivedNodes.length > 0 ? (
                  <p className="mt-1.5 flex items-center gap-1 text-[11px] text-amber-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {t(
                      `已省下 ${totalBranchTokens - activeTokens} tokens！${archivedNodes.length} 条旧历史完整留在树上。`,
                      `Saved ${totalBranchTokens - activeTokens} tokens! ${archivedNodes.length} old nodes stay safely archived.`,
                    )}
                  </p>
                ) : (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {t('点击上方「/compact 摘要」看看 Token 怎么瞬间暴降！', 'Click "/compact Summary" above to watch tokens plummet!')}
                  </p>
                )}
              </div>

              <div className="border-t border-slate-800/80 pt-3">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <History className="h-3.5 w-3.5 text-sky-400" />
                    {t('本次实际发给模型的消息', 'Active getHistory() Payload')}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {activeContextNodes.length} / {nodes.length} {t('总节点', 'nodes')}
                  </span>
                </div>

                <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1 text-xs">
                  <AnimatePresence mode="popLayout">
                    {activeContextNodes.map((n) => (
                      <motion.div
                        key={n.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        onClick={() => setSelectedId(n.id)}
                        className={`cursor-pointer rounded-lg border px-2.5 py-2 transition-colors ${
                          n.kind === 'summary'
                            ? 'border-amber-400/45 bg-amber-500/15 text-amber-100'
                            : 'border-emerald-500/30 bg-emerald-500/10 text-slate-200 hover:border-emerald-400/60'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[11px] font-bold">
                          <span>{n.title}</span>
                          <span className="opacity-75">{n.tokens} tok</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-300/90">{n.userAsk}</div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
