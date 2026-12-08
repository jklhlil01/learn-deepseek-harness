import { motion } from 'framer-motion';
import {
  ArrowRight,
  Terminal,
  Sparkles,
  CheckCircle2,
  ExternalLink,
  Layers,
  Cpu,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import type { ChapterData } from '../types';
import { highlightTsLine } from './CodeHighlight';
import { getGithubRepoUrl, getTerminalUrl } from '../lib/links';
import { CHAPTER_EN_META, useLang } from '../lib/i18n';

interface HeroSectionProps {
  chapters: ChapterData[];
  onSelectChapter: (id: string) => void;
}

const CORE_SNIPPET_ZH = `// DeepSeek Harness 的灵魂：一个 35 行可热插拔的 ctx 插件盒
const unplug = ctx.use('bash', (box) => {
  box.addPrompt('bash', '你可以使用 bash 工具执行终端命令。');
  box.addTool('bash', bashTool);
  box.addGuard(checkDangerCommand);
  box.onCleanup(() => console.log('已释放全部资源'));
});

// 对话中途一键热拔插：提示词、工具、门卫、子进程自动倒序清空，不留任何垃圾
unplug();`;

const CORE_SNIPPET_EN = `// The soul of DeepSeek Harness: a 35-line hot-pluggable ctx plugin box
const unplug = ctx.use('bash', (box) => {
  box.addPrompt('bash', 'You can use the bash tool to run shell commands.');
  box.addTool('bash', bashTool);
  box.addGuard(checkDangerCommand);
  box.onCleanup(() => console.log('All resources released'));
});

// Hot-unplug mid-chat: prompts, tools, guards & child processes clean up in LIFO order
unplug();`;

const PILLAR_COLORS: Record<string, string> = {
  sky: 'border-sky-500/30 bg-sky-500/10 text-sky-300 hover:border-sky-400/70',
  indigo: 'border-indigo-500/40 bg-indigo-500/15 text-indigo-200 hover:border-indigo-400/80 ring-1 ring-indigo-400/25',
  cyan: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:border-cyan-400/70',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:border-amber-400/70',
  emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400/70',
  teal: 'border-teal-500/30 bg-teal-500/10 text-teal-300 hover:border-teal-400/70',
  orange: 'border-orange-500/30 bg-orange-500/10 text-orange-300 hover:border-orange-400/70',
  violet: 'border-violet-500/30 bg-violet-500/10 text-violet-300 hover:border-violet-400/70',
  rose: 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:border-rose-400/70',
  fuchsia: 'border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-200 hover:border-fuchsia-400/80',
};

export function HeroSection({ chapters, onSelectChapter }: HeroSectionProps) {
  const { lang, isEn, t } = useLang();
  const snippet = isEn ? CORE_SNIPPET_EN : CORE_SNIPPET_ZH;

  const stats = [
    { icon: Layers, value: t('10 章递进', '10 Chapters'), desc: t('一脉相承无断层', 'Seamless progression') },
    { icon: Zap, value: t('~50 行/章', '~50 Lines/Ch'), desc: t('只学真正新增逻辑', 'Focused new deltas') },
    { icon: ShieldCheck, value: t('100% 映射', '1:1 Mapped'), desc: t('直连官方源码包', 'Official repo packages') },
    { icon: Cpu, value: t('双站在线玩', '2 Live Apps'), desc: t('图解站 + 仿真终端', 'Visual Labs + Terminal') },
  ];

  return (
    <section id="overview" className="relative overflow-hidden pt-12 pb-16 sm:pt-18 sm:pb-20">
      <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* 左侧主标语与行动按钮 */}
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            animate={{ opacity: 1, y: 0 }}
            className="lg:col-span-7"
          >
            <div className="mb-5 inline-flex flex-wrap items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3.5 py-1.5 text-xs font-medium text-sky-200">
              <Sparkles className="h-3.5 w-3.5 text-sky-400" />
              <span>{t('基于 DeepSeek Harness 官方源码拆解', 'Distilled 1:1 from Official DeepSeek Harness')}</span>
              <span className="text-slate-500">·</span>
              <span className="text-emerald-300">{t('零 API Key 在线交互体验', 'Zero-API-Key Browser Labs')}</span>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl lg:leading-[1.12]">
              {t('模型是大脑，', 'The LLM is the brain. ')}
              <span className="bg-gradient-to-r from-sky-400 via-indigo-400 to-fuchsia-400 bg-clip-text text-transparent">
                {t('Harness 是躯体与手脚。', 'The Harness is body & hands.')}
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              {isEn ? (
                <>
                  Everything you need to master AI Agent engineering. Starting from a minimal loop, add just{' '}
                  <span className="font-semibold text-sky-300">15–75 lines of TypeScript</span> per chapter to build{' '}
                  <strong className="text-white">
                    hot-pluggable plugins, permission hooks, Git-like session trees, compaction, sandboxes, Skills/MCP, and self-evolving hot reload
                  </strong>.
                </>
              ) : (
                <>
                  学 AI Agent，吃透这一套就够了。从 60 行最小循环出发，每章仅新增{' '}
                  <span className="font-semibold text-sky-300">15～70 行 TypeScript</span>，
                  带你亲手造出具备
                  <strong className="text-white">
                    插件热插拔、权限审批、对话树、上下文压缩、安全沙箱、Skills/MCP、自我进化
                  </strong>
                  的完整 DeepSeek Harness。
                </>
              )}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href={getTerminalUrl(lang)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-emerald-500/25 transition-all hover:scale-[1.02] hover:brightness-110"
              >
                <Terminal className="h-4 w-4" />
                <span>{t('进入 Win11 一键启动模拟终端（主站）', 'Open Win11 Live Terminal Simulator (Primary)')}</span>
                <ExternalLink className="h-4 w-4" />
              </a>

              <a
                href="#plugin-box"
                className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 px-5 py-3 text-sm font-semibold text-sky-200 transition-all hover:border-sky-400/70 hover:bg-sky-500/25 hover:text-white"
              >
                <span>{t('玩转 4 大交互实验室', 'Explore 4 Interactive Labs')}</span>
                <ArrowRight className="h-4 w-4" />
              </a>

              <a
                href={getGithubRepoUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
              >
                <span>{t('GitHub 源码 ★', 'GitHub Repo ★')}</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-75" />
              </a>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stats.map(({ icon: Icon, value, desc }) => (
                <div
                  key={value}
                  className="rounded-xl border border-slate-800/90 bg-slate-900/60 px-3.5 py-3"
                >
                  <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                    <Icon className="h-4 w-4 text-sky-400" />
                    {value}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">{desc}</div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* 右侧：核心插件盒代码展示卡片 */}
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            animate={{ opacity: 1, y: 0 }}
            className="lg:col-span-5"
          >
            <div className="glass-card relative overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-950/70 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-2 font-mono text-xs text-slate-400">
                    d02_plugin_kernel/code.ts
                  </span>
                </div>
                <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 font-mono text-[11px] text-indigo-300">
                  {t('学会它 = 学会 70%', 'Master this = 70% done')}
                </span>
              </div>

              <div className="overflow-x-auto p-4 font-mono text-xs leading-6 sm:text-[13px]">
                {snippet.split('\n').map((line, i) => (
                  <div key={i} className="flex">
                    <span className="w-6 shrink-0 select-none text-right pr-3 text-slate-600">
                      {i + 1}
                    </span>
                    <span className="whitespace-pre">{highlightTsLine(line)}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-800/80 bg-slate-950/60 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t('后续 d03～d10 所有功能全部往这个盒子里插！', 'Every feature in d03–d10 plugs directly into this box!')}
                  </span>
                  <a
                    href="#plugin-box"
                    className="font-medium text-sky-400 hover:text-sky-300"
                  >
                    {t('亲手插拔试试 →', 'Try hot-swapping →')}
                  </a>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* 10 章渐进路线总览条 */}
        <motion.div
          initial={{ opacity: 1, y: 0 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-14"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              {t('10 章演进蓝图 · 点击任意章节直达源码与 Diff', '10-Chapter Blueprint · Click any chapter to inspect source & diff')}
            </h2>
            <span className="text-xs text-slate-500">
              {t('从 d01 到 d10，像搭乐高一样拼出生产级 Agent', 'From d01 to d10 — assemble a production Agent like LEGO')}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {chapters.map((ch) => {
              const en = CHAPTER_EN_META[ch.id];
              const title = isEn && en ? en.shortTitle : ch.title.replace('（最核心！）', '').replace('（一键切换）', '').replace('（热重载）', '');
              const pillar = isEn && en ? en.pillar : ch.pillar;
              const badge = isEn && en ? en.newLinesLabel : ch.newLinesLabel;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSelectChapter(ch.id)}
                  className={`group flex flex-col items-start rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5 ${
                    PILLAR_COLORS[ch.accent] ?? PILLAR_COLORS.sky
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="font-mono text-xs font-bold uppercase">{ch.id}</span>
                    <span className="rounded bg-slate-950/50 px-1.5 py-0.5 text-[10px] text-slate-300">
                      {badge}
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-white group-hover:text-sky-100">
                    {title}
                  </div>
                  <div className="mt-0.5 text-[11px] opacity-80">{pillar}</div>
                </button>
              );
            })}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
