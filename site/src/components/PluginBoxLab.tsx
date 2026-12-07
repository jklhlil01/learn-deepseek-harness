import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Boxes,
  Power,
  ShieldAlert,
  Wrench,
  FileText,
  Trash2,
  Terminal,
  Lock,
  Unlock,
  RotateCcw,
  Lightbulb,
  FlaskConical,
} from 'lucide-react';

interface PluginSpec {
  id: string;
  name: string;
  chapter: string;
  desc: string;
  plainEffectOn: string;
  plainEffectOff: string;
  color: string;
  promptKey?: string;
  promptText?: string;
  tools: string[];
  guard?: string;
  extraCleanup?: string;
}

const PLUGIN_SPECS: PluginSpec[] = [
  {
    id: 'bash',
    name: 'bash',
    chapter: 'd02',
    desc: '让 AI 能在终端敲命令',
    plainEffectOn: 'AI 获得了执行终端命令的能力（说明书 + bash 工具同步注入）',
    plainEffectOff: 'AI 瞬间失去终端能力，连说明书里关于 bash 的话也一并删干净',
    color: 'sky',
    promptKey: 'bash',
    promptText: '你可以使用 bash 工具执行终端命令（如 dir /b、ls）。',
    tools: ['bash'],
  },
  {
    id: 'read_file',
    name: 'read_file',
    chapter: 'd03',
    desc: '安全读取项目内文件',
    plainEffectOn: 'AI 会优先用更安全、不会误删文件的 read_file 读代码',
    plainEffectOff: 'read_file 工具和它的使用说明被整体回收',
    color: 'cyan',
    promptKey: 'read_file',
    promptText: '读取文件内容时优先使用 read_file 工具，而不是用终端打印。',
    tools: ['read_file'],
  },
  {
    id: 'approval',
    name: 'approval',
    chapter: 'd04',
    desc: '高危命令前置审批门卫',
    plainEffectOn: '门卫上岗！以后 AI 想执行删文件/建目录前，必须先停下来问你 y/n',
    plainEffectOff: '门卫撤岗！高危命令不再弹窗询问，会直接放行（请谨慎）',
    color: 'amber',
    tools: [],
    guard: '高危命令拦截器 (rm / del / mkdir / git push 等需 y/n)',
  },
  {
    id: 'compact',
    name: 'compact',
    chapter: 'd06',
    desc: '超长转存 spill + /compact 摘要',
    plainEffectOn: '开启长输出自动存盘保护，并给 AI 配备 read_spill 分段查看工具',
    plainEffectOff: '关闭自动存盘与摘要保护，并回收 read_spill 工具',
    color: 'teal',
    promptKey: 'compact',
    promptText: '当工具输出过长转存到 spill/ 目录时，可调用 read_spill 分段查看。',
    tools: ['read_spill'],
    extraCleanup: '关闭超长输出自动转存与摘要开关',
  },
  {
    id: 'skills',
    name: 'skills',
    chapter: 'd08',
    desc: '按需加载业务规范技能包',
    plainEffectOn: '只把极简技能目录放进说明书，AI 需要时再调 load_skill 读详细规范，极省 Token',
    plainEffectOff: '技能目录与 load_skill 工具同步卸载',
    color: 'violet',
    promptKey: 'skills',
    promptText: '可用技能目录：code-review（代码审查）、explain-arch（架构拆解），需要时先调 load_skill。',
    tools: ['load_skill'],
  },
  {
    id: 'mcp',
    name: 'mcp',
    chapter: 'd08',
    desc: '挂载外部独立 MCP 工具进程',
    plainEffectOn: '拉起外部 MCP 子进程，把 mcp_now / mcp_word_count 两个外部工具接进工具池',
    plainEffectOff: '按清理账本倒序先杀掉外部 MCP 子进程（防僵尸进程！），再回收两个工具',
    color: 'indigo',
    tools: ['mcp_now', 'mcp_word_count'],
    extraCleanup: '向外部 MCP 子进程发送 kill 信号并回收管道',
  },
  {
    id: 'creator',
    name: 'creator',
    chapter: 'd09',
    desc: 'AI 自己写插件并热重载',
    plainEffectOn: 'AI 拿到 create_plugin，可以在对话中途给自己写新工具并现场热加载',
    plainEffectOff: '收回自我造工具权限，不再允许现场生成新插件',
    color: 'rose',
    promptKey: 'creator',
    promptText: '你可以调用 create_plugin 工具给自己编写新插件并立刻加载进 ctx。',
    tools: ['create_plugin'],
  },
];

interface ChangeLogCard {
  id: number;
  kind: 'mount' | 'unmount' | 'shell' | 'test';
  headline: string;
  plainWhy: string;
  terminalLines: string[];
}

const PRESETS: { id: string; label: string; shell: 'local' | 'sandbox'; plugins: string[]; note: string }[] = [
  { id: 'd02', label: 'd02 极简内核', shell: 'local', plugins: ['bash'], note: '最简插件盒：只装 1 个 bash 插件，理解 ctx.use() 原理。' },
  { id: 'd04', label: 'd04 权限审批', shell: 'local', plugins: ['bash', 'approval'], note: '加上审批门卫：高危命令执行前必须等人类确认 y/n。' },
  { id: 'd07', label: 'd07 只读沙箱', shell: 'sandbox', plugins: ['bash', 'read_file'], note: '底座切成只读沙箱：上层 bash 代码一字未改，但任何写/删都会被拦截。' },
  { id: 'd08', label: 'd08 Skills + MCP', shell: 'local', plugins: ['bash', 'skills', 'mcp'], note: '接入外部 MCP 进程与按需技能手册，拔掉 mcp 时会自动关闭子进程。' },
  {
    id: 'd10',
    label: 'd10 全功能合体',
    shell: 'local',
    plugins: ['bash', 'read_file', 'approval', 'compact', 'skills', 'mcp', 'creator'],
    note: '全部 7 大能力同时插进一个插件盒，就是完整的 DeepSeek Harness！',
  },
];

const BADGE_CLASS: Record<string, string> = {
  sky: 'border-sky-400/40 bg-sky-500/15 text-sky-200',
  cyan: 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200',
  amber: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  teal: 'border-teal-400/40 bg-teal-500/15 text-teal-200',
  violet: 'border-violet-400/40 bg-violet-500/15 text-violet-200',
  indigo: 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200',
  rose: 'border-rose-400/40 bg-rose-500/15 text-rose-200',
};

let seq = 10;

export function PluginBoxLab() {
  const [mounted, setMounted] = useState<string[]>(['bash', 'read_file', 'approval']);
  const [shellMode, setShellMode] = useState<'local' | 'sandbox'>('local');
  const [recentPluginId, setRecentPluginId] = useState<string | null>(null);
  const [guideText, setGuideText] = useState<{ title: string; bullets: string[] }>({
    title: '试着点击左侧任意一个开关（比如关掉 bash 或 approval），看右边 3 块区域怎么同步联动！',
    bullets: [
      '传统写法里“说明书、工具、门卫、关闭进程”散落各处，拔一个功能很容易漏删。',
      'DeepSeek Harness 把它们全收进 ctx 插件盒：插上自动登记账本，拔掉一键倒序清空。',
    ],
  });
  const [testOutcome, setTestOutcome] = useState<{ tone: 'sky' | 'amber' | 'orange' | 'rose'; text: string } | null>(null);
  const [logs, setLogs] = useState<ChangeLogCard[]>([
    {
      id: 1,
      kind: 'mount',
      headline: '初始化装配：bash + read_file + approval（本机模式）',
      plainWhy: '当前 AI 既能敲命令和读文件，又受到 approval 门卫的高危审批保护。',
      terminalLines: [
        '[插件盒] 装上底座: shell:local（本机模式）',
        '[插件盒] 装上插件: bash / read_file / approval',
      ],
    },
  ]);

  const pushLog = (entry: Omit<ChangeLogCard, 'id'>) => {
    setLogs((prev) => [{ ...entry, id: ++seq }, ...prev.slice(0, 5)]);
  };

  const togglePlugin = (spec: PluginSpec) => {
    const isOn = mounted.includes(spec.id);
    setTestOutcome(null);
    setRecentPluginId(spec.id);

    if (isOn) {
      setMounted((prev) => prev.filter((id) => id !== spec.id));
      const lifoSteps: string[] = [];
      const bullets: string[] = [];
      if (spec.extraCleanup) {
        lifoSteps.push(`  ↳ -清理回调: ${spec.extraCleanup}`);
        bullets.push(`① 先执行清理回调：${spec.extraCleanup}`);
      }
      if (spec.guard) {
        lifoSteps.push('  ↳ -清理门卫: 移除高危审批拦截');
        bullets.push('① 门卫列表移除了前置高危审批');
      }
      for (const t of [...spec.tools].reverse()) {
        lifoSteps.push(`  ↳ -清理工具: ${t}`);
      }
      if (spec.tools.length > 0) {
        bullets.push(`工具池收回了 ${spec.tools.map((t) => `${t}()`).join('、')}，AI 不再能调用它`);
      }
      if (spec.promptKey) {
        lifoSteps.push(`  ↳ -清理提示词: ${spec.promptKey}`);
        bullets.push(`System Prompt 自动删掉了 [${spec.promptKey}] 说明段，不浪费一个 Token`);
      }

      setGuideText({
        title: `你刚拔掉了【${spec.name}】插件！—— ${spec.plainEffectOff}`,
        bullets,
      });
      pushLog({
        kind: 'unmount',
        headline: `拔掉插件：${spec.name}（已按账本倒序清空）`,
        plainWhy: spec.plainEffectOff,
        terminalLines: [`[插件盒] 拔掉插件: ${spec.name}`, ...lifoSteps],
      });
    } else {
      setMounted((prev) => [...prev, spec.id]);
      const steps: string[] = [];
      const bullets: string[] = [];
      if (spec.promptKey) {
        steps.push(`  ↳ +提示词: ${spec.promptKey}`);
        bullets.push(`System Prompt 自动拼上了 [${spec.promptKey}] 说明书`);
      }
      for (const t of spec.tools) steps.push(`  ↳ +工具: ${t}`);
      if (spec.tools.length > 0) {
        bullets.push(`工具池立刻多出了 ${spec.tools.map((t) => `${t}()`).join('、')}`);
      }
      if (spec.guard) {
        steps.push('  ↳ +门卫: 高危命令前置安检');
        bullets.push('前置门卫已上岗，会在工具真正执行前拦截高危操作');
      }
      if (spec.extraCleanup) {
        steps.push(`  ↳ +记账清理回调: ${spec.extraCleanup}`);
        bullets.push(`清理账本记下了回收动作：以后拔掉时会自动「${spec.extraCleanup}」`);
      }

      setGuideText({
        title: `你刚插上了【${spec.name}】插件！—— ${spec.plainEffectOn}`,
        bullets,
      });
      pushLog({
        kind: 'mount',
        headline: `装上插件：${spec.name}`,
        plainWhy: spec.plainEffectOn,
        terminalLines: [`[插件盒] 装上插件: ${spec.name}`, ...steps],
      });
    }
  };

  const switchShell = (target: 'local' | 'sandbox') => {
    if (target === shellMode) return;
    const prev = shellMode;
    setShellMode(target);
    setTestOutcome(null);
    const plainWhy =
      target === 'sandbox'
        ? 'bash 工具一行代码都没改，但底座已锁成只读安全沙箱：查文件照常，写/删/越界一律拒绝！'
        : '底座已切回本机模式：现在可以正常执行读写命令（建议同时打开 approval 门卫护航）。';
    setGuideText({
      title: `你把执行底座热切成了【${target === 'sandbox' ? '只读安全沙箱' : '本机模式'}】！`,
      bullets: [
        plainWhy,
        `System Prompt 里的 [shell_mode] 段落同步更新，AI 会立刻知道自己当前处于${target === 'sandbox' ? '只读受限环境' : '本机完整环境'}。`,
      ],
    });
    pushLog({
      kind: 'shell',
      headline: `底座热切：${prev} → ${target}`,
      plainWhy,
      terminalLines: [
        `[插件盒] 拔掉底座: shell:${prev} → -清理提示词: shell_mode`,
        `[插件盒] 装上底座: shell:${target} → +提示词: shell_mode`,
      ],
    });
  };

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setMounted(preset.plugins);
    setShellMode(preset.shell);
    setRecentPluginId(null);
    setTestOutcome(null);
    setGuideText({
      title: `已一键装配预设【${preset.label}】`,
      bullets: [
        preset.note,
        '点下面的「🧪 模拟测试」按钮，立刻看看这套配置下 AI 遇到高危命令会怎么反应！',
      ],
    });
    pushLog({
      kind: 'shell',
      headline: `切换章节预设：${preset.label}`,
      plainWhy: preset.note,
      terminalLines: [`--- 预设 [${preset.id}]：底座=${preset.shell}，插件=[${preset.plugins.join(', ')}] ---`],
    });
  };

  // 让小白直观验证当前插件组合的实际运行效果！
  const runLiveTest = () => {
    if (!mounted.includes('bash')) {
      const msg = '结果：AI 只能干聊拒绝！因为你拔掉了 bash 插件，工具池里没有 bash()，AI 根本碰不到你的终端。';
      setTestOutcome({ tone: 'sky', text: msg });
      pushLog({
        kind: 'test',
        headline: '🧪 实测「让 AI 创建文件夹 tmp」→ AI 无法执行',
        plainWhy: msg,
        terminalLines: ['[AI 回复] 抱歉，当前 bash 工具已被卸载，我无法替你执行终端命令。'],
      });
      return;
    }
    if (shellMode === 'sandbox') {
      const msg = '结果：🛡️ 被只读沙箱直接拦死！虽然 bash 还在，但底层是 sandbox 底座，写/删命令一律拒绝。';
      setTestOutcome({ tone: 'orange', text: msg });
      pushLog({
        kind: 'test',
        headline: '🧪 实测「让 AI 创建文件夹 tmp」→ 沙箱拦截',
        plainWhy: msg,
        terminalLines: ['[工具:bash] mkdir tmp', '[只读沙箱] 已拒绝：只读模式下禁止写文件或创建目录。'],
      });
      return;
    }
    if (mounted.includes('approval')) {
      const msg = '结果：⚠️ 门卫刹停并向你弹窗要 y/n！因为你装了 approval 插件，高危命令必须经你点头才能跑。';
      setTestOutcome({ tone: 'amber', text: msg });
      pushLog({
        kind: 'test',
        headline: '🧪 实测「让 AI 创建文件夹 tmp」→ 触发人工审批 y/n',
        plainWhy: msg,
        terminalLines: ['[工具:bash] mkdir tmp', '[权限审批] 检测到高危命令 mkdir tmp，是否允许执行？(y/n): _'],
      });
      return;
    }
    const msg = '结果：⚡ 直接在本机执行创建了 tmp！因为当前是本机模式且你拔掉了 approval 门卫，没有任何拦截。';
    setTestOutcome({ tone: 'rose', text: msg });
    pushLog({
      kind: 'test',
      headline: '🧪 实测「让 AI 创建文件夹 tmp」→ 无拦截直接执行',
      plainWhy: msg,
      terminalLines: ['[工具:bash] mkdir tmp', '→ 命令已直接在本机执行完成（当前无门卫保护）'],
    });
  };

  const activeSpecs = mounted
    .map((id) => PLUGIN_SPECS.find((p) => p.id === id)!)
    .filter(Boolean);

  const cleanupLedger = activeSpecs
    .flatMap((spec) => {
      const items: { plugin: string; label: string }[] = [];
      if (spec.promptKey) items.push({ plugin: spec.name, label: `删掉说明书 [${spec.promptKey}]` });
      for (const t of spec.tools) items.push({ plugin: spec.name, label: `收回工具 ${t}()` });
      if (spec.guard) items.push({ plugin: spec.name, label: '撤掉高危审批门卫' });
      if (spec.extraCleanup) items.push({ plugin: spec.name, label: spec.extraCleanup });
      return items;
    })
    .reverse();

  return (
    <section id="plugin-box" className="scroll-mt-20 py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">
              <Boxes className="h-3.5 w-3.5" />
              <span>交互实验室 01 · 对应 d02 / d03 / d04 / d07 / d08 / d10</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              插件盒热插拔模拟器（一眼看懂 <code className="text-sky-300">ctx.use</code>）
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
              点左侧开关插拔插件，再点<strong className="text-emerald-300">「模拟测试」</strong>，10 秒看懂为什么 DeepSeek Harness 要把所有能力装进插件盒。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className="rounded-lg border border-slate-700/90 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-sky-400/60 hover:bg-sky-500/15 hover:text-white"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card overflow-hidden rounded-2xl p-5 sm:p-6">
          {/* 顶部：大白话实时变化解说条 */}
          <div className="mb-5 rounded-xl border border-sky-400/35 bg-sky-500/10 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-bold text-sky-100">
                  <Lightbulb className="h-4 w-4 shrink-0 text-amber-300" />
                  <span>{guideText.title}</span>
                </div>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
                  {guideText.bullets.map((b, i) => (
                    <li key={i}>• {b}</li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={runLiveTest}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/20 transition-all hover:brightness-110"
              >
                <FlaskConical className="h-4 w-4" />
                模拟测试：让 AI 建文件夹 tmp
              </button>
            </div>

            {testOutcome && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className={`mt-3 rounded-lg border px-3 py-2 text-xs font-semibold ${
                  testOutcome.tone === 'orange'
                    ? 'border-orange-400/50 bg-orange-500/15 text-orange-100'
                    : testOutcome.tone === 'amber'
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-100'
                    : testOutcome.tone === 'rose'
                    ? 'border-rose-400/50 bg-rose-500/15 text-rose-100'
                    : 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                }`}
              >
                {testOutcome.text}
              </motion.div>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* 左列：底座切换 + 7 个插件开关 */}
            <div className="flex flex-col gap-4 lg:col-span-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-200">
                  <span>1. 切换执行底座（d07 / d10）</span>
                  <span className="font-mono text-[11px] text-slate-500">/switch</span>
                </div>
                <p className="mb-2.5 text-[11px] text-slate-400">
                  决定 bash 命令实际跑在“本机”还是“只读沙箱”
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => switchShell('local')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all ${
                      shellMode === 'local'
                        ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                        : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    本机模式
                  </button>
                  <button
                    type="button"
                    onClick={() => switchShell('sandbox')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all ${
                      shellMode === 'sandbox'
                        ? 'border-orange-400/60 bg-orange-500/20 text-orange-100'
                        : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    只读沙箱
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between px-1 text-xs font-semibold text-slate-300">
                  <span>2. 插拔插件（已装 {mounted.length}/{PLUGIN_SPECS.length}）</span>
                  <button
                    type="button"
                    onClick={() => applyPreset(PRESETS[0])}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-sky-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    重置
                  </button>
                </div>

                {PLUGIN_SPECS.map((spec) => {
                  const active = mounted.includes(spec.id);
                  const isRecent = recentPluginId === spec.id;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => togglePlugin(spec)}
                      className={`group flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                        active
                          ? isRecent
                            ? 'border-sky-400 bg-sky-500/15 shadow-md shadow-sky-500/15'
                            : 'border-sky-500/35 bg-slate-900/90'
                          : 'border-slate-800/80 bg-slate-950/50 opacity-75 hover:opacity-100 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-white">{spec.name}</span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                            {spec.chapter}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-500'
                            }`}
                          >
                            {active ? '已插上' : '未插上'}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-400">{spec.desc}</div>
                      </div>

                      <div
                        className={`flex h-7 w-13 shrink-0 items-center rounded-full border px-1 transition-all ${
                          active
                            ? 'justify-end border-emerald-400/50 bg-emerald-500/25'
                            : 'justify-start border-slate-700 bg-slate-900'
                        }`}
                      >
                        <motion.span
                          layout
                          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                          className={`flex h-5 w-5 items-center justify-center rounded-full ${
                            active ? 'bg-emerald-400 text-slate-950' : 'bg-slate-600 text-slate-300'
                          }`}
                        >
                          <Power className="h-3 w-3" />
                        </motion.span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 右列：4 块同步联动的内部状态 + 白话变化记录 */}
            <div className="flex flex-col gap-4 lg:col-span-8">
              <div className="grid gap-4 md:grid-cols-2">
                {/* A. 动态 System Prompt */}
                <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                      <FileText className="h-4 w-4 text-sky-400" />
                      <span>发给 AI 的说明书（Prompt）</span>
                    </div>
                    <span className="font-mono text-[11px] text-sky-300">
                      {2 + activeSpecs.filter((s) => s.promptText).length} 段
                    </span>
                  </div>
                  <p className="mt-1 mb-3 text-[11px] text-slate-400">
                    插上插件自动多一段说明，拔掉自动删掉，绝不让 AI 产生幻觉。
                  </p>

                  <div className="flex flex-col gap-2 text-xs">
                    <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-slate-300">
                      <span className="mr-1.5 font-mono text-[10px] text-slate-500">[固定底座]</span>
                      你是运行在当前目录的编程助手，请用中文简洁作答。
                    </div>

                    <div
                      className={`rounded-lg border px-3 py-2 ${
                        shellMode === 'sandbox'
                          ? 'border-orange-500/40 bg-orange-500/12 text-orange-200'
                          : 'border-sky-500/25 bg-sky-500/10 text-sky-200'
                      }`}
                    >
                      <span className="mr-1.5 font-mono text-[10px] opacity-80">[底座说明]</span>
                      {shellMode === 'sandbox'
                        ? '当前是【只读安全沙箱】，只允许查询，禁止写文件或删除。'
                        : '当前是【本机模式】，可执行常规终端命令。'}
                    </div>

                    <AnimatePresence mode="popLayout">
                      {activeSpecs
                        .filter((s) => s.promptText)
                        .map((s) => (
                          <motion.div
                            key={s.id}
                            layout
                            initial={{ opacity: 0, scale: 0.94, y: -6 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.92, x: 14 }}
                            transition={{ duration: 0.22 }}
                            className={`rounded-lg border px-3 py-2 ${BADGE_CLASS[s.color]}`}
                          >
                            <span className="mr-1.5 font-mono text-[10px] opacity-80">
                              [来自 {s.name}]
                            </span>
                            {s.promptText}
                          </motion.div>
                        ))}
                    </AnimatePresence>
                  </div>
                </div>

                {/* B. 工具池 + 门卫 + 清理账本 */}
                <div className="flex flex-col gap-4">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                        <Wrench className="h-4 w-4 text-emerald-400" />
                        <span>AI 手里的工具（ctx.tools）</span>
                      </div>
                      <span className="font-mono text-[11px] text-emerald-300">
                        {activeSpecs.reduce((n, s) => n + s.tools.length, 0)} 个
                      </span>
                    </div>
                    <p className="mt-1 mb-2.5 text-[11px] text-slate-400">
                      AI 每轮只能从这里选工具用；拔掉后它就“看不见”这个工具了。
                    </p>

                    <div className="flex min-h-[38px] flex-wrap gap-2">
                      <AnimatePresence mode="popLayout">
                        {activeSpecs.flatMap((s) =>
                          s.tools.map((tool) => (
                            <motion.span
                              key={tool}
                              layout
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.7 }}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${BADGE_CLASS[s.color]}`}
                            >
                              {tool}()
                            </motion.span>
                          )),
                        )}
                      </AnimatePresence>
                      {activeSpecs.every((s) => s.tools.length === 0) && (
                        <span className="text-xs text-slate-500">
                          工具池已空：AI 现在只能纯聊天，动不了电脑。
                        </span>
                      )}
                    </div>

                    <div className="mt-3 border-t border-slate-800/80 pt-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                          <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                          高危命令门卫
                        </span>
                        {mounted.includes('approval') ? (
                          <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                            已上岗（高危需 y/n）
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-500">
                            未开启（直接放行）
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 清理账本（白话版） */}
                  <div className="flex-1 rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                        <Trash2 className="h-4 w-4 text-fuchsia-400" />
                        <span>自动清理账本（防内存/进程泄漏）</span>
                      </div>
                      <span className="font-mono text-[11px] text-fuchsia-300">
                        {cleanupLedger.length} 项待回收
                      </span>
                    </div>
                    <p className="mt-1 mb-2.5 text-[11px] text-slate-400">
                      每个插件装进来时自动记账；拔掉时按<strong>倒序</strong>把这些东西一条条扫干净。
                    </p>

                    <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
                      <AnimatePresence mode="popLayout">
                        {cleanupLedger.map((item, idx) => (
                          <motion.div
                            key={`${item.plugin}-${item.label}`}
                            layout
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 16 }}
                            className="flex items-center justify-between gap-2 rounded-md border border-slate-800/90 bg-slate-900/70 px-2.5 py-1.5"
                          >
                            <span className="truncate text-slate-200">
                              <span className="mr-1.5 font-mono text-fuchsia-400">
                                倒序#{idx + 1}
                              </span>
                              {item.label}
                            </span>
                            <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                              {item.plugin}
                            </span>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                      {cleanupLedger.length === 0 && (
                        <div className="py-3 text-center text-slate-500">
                          账本已归零，没有任何残留资源！
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* 底部：白话解释 + 真实终端日志对照卡片（最新在最上面！） */}
              <div className="rounded-xl border border-slate-800 bg-[#070a10] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                    <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                    操作变化记录（最新在最上面 · 白话含义 + 终端原始日志对照）
                  </span>
                </div>

                <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                  {logs.map((card, idx) => {
                    const tagClass =
                      card.kind === 'mount'
                        ? 'bg-sky-500/20 text-sky-300 border-sky-400/30'
                        : card.kind === 'unmount'
                        ? 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/30'
                        : card.kind === 'test'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                        : 'bg-amber-500/20 text-amber-300 border-amber-400/30';
                    return (
                      <div
                        key={card.id}
                        className={`rounded-lg border p-2.5 ${
                          idx === 0
                            ? 'border-sky-500/40 bg-slate-900/90'
                            : 'border-slate-800/80 bg-slate-950/60 opacity-80'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${tagClass}`}>
                            {idx === 0 ? '刚刚发生' : '历史记录'}
                          </span>
                          <span className="text-xs font-semibold text-white">{card.headline}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-300">👉 作用：{card.plainWhy}</p>
                        <div className="mt-1.5 rounded bg-black/50 px-2.5 py-1.5 font-mono text-[11px] leading-5 text-slate-400">
                          {card.terminalLines.map((line, i) => (
                            <div key={i}>{line}</div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
