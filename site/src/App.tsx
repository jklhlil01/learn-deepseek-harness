import { useEffect, useState } from 'react';
import { Terminal, ExternalLink, Boxes } from 'lucide-react';
import rawData from './data/generated/chapters.json';
import type { ChaptersPayload } from './types';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { PluginBoxLab } from './components/PluginBoxLab';
import { ChatTreeLab } from './components/ChatTreeLab';
import { AgentLoopStepper } from './components/AgentLoopStepper';
import { CodeDiffExplorer } from './components/CodeDiffExplorer';
import { getGithubRepoUrl, getTerminalUrl } from './lib/links';
import { useLang } from './lib/i18n';

const data = rawData as ChaptersPayload;

export default function App() {
  const { lang, t } = useLang();
  const [selectedChapter, setSelectedChapter] = useState<string>('d02');
  const [activeSection, setActiveSection] = useState<string>('overview');

  useEffect(() => {
    // 首次打开带 #hash（如 #plugin-box / #chat-tree）时立即定位到目标实验室
    const hash = window.location.hash.replace(/^#/, '');
    if (hash) {
      const target = document.getElementById(hash);
      if (target) target.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
    }

    const ids = ['overview', 'plugin-box', 'chat-tree', 'stepper', 'code-diff'];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-30% 0px -55% 0px' },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const jumpToChapter = (id: string) => {
    setSelectedChapter(id);
    const el = document.getElementById('code-diff');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen text-slate-100">
      <Navbar activeSection={activeSection} />

      <main>
        <HeroSection chapters={data.chapters} onSelectChapter={jumpToChapter} />
        <PluginBoxLab />
        <ChatTreeLab />
        <AgentLoopStepper />
        <CodeDiffExplorer
          chapters={data.chapters}
          selectedId={selectedChapter}
          onSelect={setSelectedChapter}
        />

        {/* 底部双站联动 CTA */}
        <section className="py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="glass-card relative overflow-hidden rounded-3xl p-8 text-center sm:p-10">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-sky-500 text-slate-950 shadow-lg shadow-emerald-500/20">
                <Terminal className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">
                {t(
                  '看懂原理了？立刻进「仿真 Windows 终端」敲一遍！',
                  'Got the architecture? Try it live in the Windows Terminal Simulator!',
                )}
              </h2>
              <p className="mx-auto mt-2.5 max-w-xl text-sm text-slate-300">
                {t(
                  '我们还单独部署了 1:1 还原 Windows 11 一键启动器的在线模拟终端（独立 URL，免配 API Key、5 秒内响应），完整体验全部 10 章终端命令与 AI 交互。',
                  'We also deployed a 1:1 Windows 11 one-click terminal simulator on a dedicated URL (no API key required, <5s latency) where you can run every chapter command and AI interaction.',
                )}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href={getTerminalUrl(lang)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition-all hover:brightness-110"
                >
                  <Terminal className="h-4 w-4" />
                  <span>
                    {t('启动 Windows 11 模拟终端（主站）', 'Launch Windows 11 Terminal Simulator')}
                  </span>
                  <ExternalLink className="h-4 w-4" />
                </a>
                <a
                  href={getGithubRepoUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500 hover:text-white"
                >
                  <span>{t('查看 GitHub 源码 ★', 'View GitHub Source ★')}</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-75" />
                </a>
                <a
                  href="#overview"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500 hover:text-white"
                >
                  <Boxes className="h-4 w-4" />
                  {t('回到顶部', 'Back to Top')}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-8 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          {t(
            'Learn DeepSeek Harness · 10 章渐进式 Agent 架构教程 · 基于 DeepSeek Harness 官方源码拆解',
            'Learn DeepSeek Harness · 10-Chapter Progressive Agent Architecture Tutorial · Based on DeepSeek Harness Official Source',
          )}
        </div>
      </footer>
    </div>
  );
}
