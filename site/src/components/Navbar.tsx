import { Boxes, GitBranch, PlayCircle, Code2, Terminal, Sparkles, ExternalLink, Languages } from 'lucide-react';
import { getGithubRepoUrl, getTerminalUrl } from '../lib/links';
import { useLang } from '../lib/i18n';

interface NavbarProps {
  activeSection: string;
}

export function Navbar({ activeSection }: NavbarProps) {
  const { lang, toggleLang, t } = useLang();
  const terminalUrl = getTerminalUrl(lang);
  const githubUrl = getGithubRepoUrl();

  const navItems = [
    { id: 'overview', label: t('总览', 'Overview'), icon: Sparkles },
    { id: 'plugin-box', label: t('插件盒实验室', 'Plugin Box'), icon: Boxes },
    { id: 'chat-tree', label: t('对话树 & 压缩', 'ChatTree'), icon: GitBranch },
    { id: 'stepper', label: t('Agent 步进演示', 'Agent Loop'), icon: PlayCircle },
    { id: 'code-diff', label: t('10 章源码 & Diff', 'Code & Diff'), icon: Code2 },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#060913]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a href="#overview" className="group flex shrink-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-indigo-500 to-fuchsia-500 shadow-lg shadow-sky-500/20 transition-transform group-hover:scale-105">
            <Boxes className="h-5 w-5 text-white" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-sm font-bold tracking-tight text-white sm:text-base">
                Learn DeepSeek Harness
              </span>
              <span className="hidden rounded-full border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300 2xl:inline-block">
                {t('可视化图解站', 'Visual Guide')}
              </span>
            </div>
            <p className="hidden whitespace-nowrap text-[11px] text-slate-400 xl:block">
              {t('模型是大脑 · Harness 是躯体与手脚', 'LLM is the brain · Harness is body & hands')}
            </p>
          </div>
        </a>

        <nav className="hidden items-center gap-1 rounded-full border border-slate-800 bg-slate-900/70 p-1 lg:flex">
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = activeSection === id;
            return (
              <a
                key={id}
                href={`#${id}`}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-sky-500/20 text-sky-200 shadow-inner shadow-sky-400/20 ring-1 ring-sky-400/40'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {label}
              </a>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-2 font-mono text-xs font-semibold text-indigo-200 transition-colors hover:border-indigo-300 hover:bg-indigo-500/25 hover:text-white"
            title="切换中英文 / Switch Language"
          >
            <Languages className="h-3.5 w-3.5 shrink-0" />
            <span>{lang === 'en' ? '中文' : 'EN'}</span>
          </button>

          <a
            href={terminalUrl}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition-all hover:brightness-110"
            title={t('前往主站：Windows 11 一键启动在线模拟终端', 'Open primary site: Win11 Live Terminal Simulator')}
          >
            <Terminal className="h-3.5 w-3.5 shrink-0" />
            <span>{t('模拟终端（主站）', 'Live Terminal')}</span>
            <ExternalLink className="h-3 w-3 shrink-0 opacity-80" />
          </a>

          <a
            href={githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-400 hover:text-white"
            title={t('查看 GitHub 项目源码', 'View GitHub Repository')}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="shrink-0">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
            <span className="hidden sm:inline">GitHub</span>
          </a>
        </div>
      </div>
    </header>
  );
}
