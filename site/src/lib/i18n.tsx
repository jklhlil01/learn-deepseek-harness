import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'zh' | 'en';

interface LangContextValue {
  lang: Lang;
  isEn: boolean;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  t: <T>(zh: T, en: T) => T;
}

const LangContext = createContext<LangContextValue>({
  lang: 'zh',
  isEn: false,
  setLang: () => {},
  toggleLang: () => {},
  t: (zh) => zh,
});

function detectInitialLang(): Lang {
  if (typeof window === 'undefined') return 'zh';
  try {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'en' || q === 'zh') {
      localStorage.setItem('ldh_lang', q);
      return q;
    }
    const saved = localStorage.getItem('ldh_lang');
    if (saved === 'en' || saved === 'zh') return saved;
  } catch {
    // ignore storage errors
  }
  return 'zh';
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectInitialLang);

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  }, [lang]);

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem('ldh_lang', next);
      const url = new URL(window.location.href);
      if (next === 'en') url.searchParams.set('lang', 'en');
      else url.searchParams.delete('lang');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  };

  const toggleLang = () => setLang(lang === 'en' ? 'zh' : 'en');
  const t = <T,>(zh: T, en: T): T => (lang === 'en' ? en : zh);

  return (
    <LangContext.Provider value={{ lang, isEn: lang === 'en', setLang, toggleLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  return useContext(LangContext);
}

export const CHAPTER_EN_META: Record<
  string,
  { title: string; shortTitle: string; pillar: string; tagline: string; newLinesLabel: string }
> = {
  d01: {
    title: 'Minimal Conversational Agent',
    shortTitle: 'Minimal Agent',
    pillar: 'Core Loop',
    tagline: 'Run the minimal tool-calling loop (LLM → tool → feed back → reply) in ~85 lines',
    newLinesLabel: '~85 core lines',
  },
  d02: {
    title: 'Plugin Kernel (Core!)',
    shortTitle: 'Plugin Kernel',
    pillar: 'Plugin Base',
    tagline: 'Hot-pluggable ctx plugin box with a LIFO cleanup ledger — plug in, unplug cleanly',
    newLinesLabel: '+35 lines',
  },
  d03: {
    title: 'Multi-Tool & Dynamic Prompts',
    shortTitle: 'Multi-Tool',
    pillar: 'Composition',
    tagline: 'Add read_file plugin; System Prompt auto-composes and cleans up in sync',
    newLinesLabel: '+15 lines',
  },
  d04: {
    title: 'Permission & Approval Hooks',
    shortTitle: 'Approval Hooks',
    pillar: 'Guardrails',
    tagline: 'Pre-execution guard intercepts risky commands and asks human y/n before running',
    newLinesLabel: '+22 lines',
  },
  d05: {
    title: 'Session Tree: Rewind & Fork',
    shortTitle: 'Session Tree',
    pillar: 'Event Tree',
    tagline: 'Upgrade flat arrays to append-only ChatTree with /rewind and parallel /fork branches',
    newLinesLabel: '+75 lines',
  },
  d06: {
    title: 'Context Compaction & Spill',
    shortTitle: 'Compaction',
    pillar: 'Memory',
    tagline: 'Auto-spill oversized outputs to disk and add ★ summary cutoffs without deleting history',
    newLinesLabel: '+50 lines',
  },
  d07: {
    title: 'Sandbox Hot-Switch',
    shortTitle: 'Sandbox Seam',
    pillar: 'Isolation',
    tagline: 'Hot-swap shell execution between local mode and read-only sandbox mid-chat',
    newLinesLabel: '+45 lines',
  },
  d08: {
    title: 'Skills & MCP Ecosystem',
    shortTitle: 'Skills & MCP',
    pillar: 'Ecosystem',
    tagline: 'Load Markdown skills on demand and bridge external stdio JSON-RPC MCP tool servers',
    newLinesLabel: '+65 lines',
  },
  d09: {
    title: 'Self-Evolving (Hot Reload)',
    shortTitle: 'Self-Evolving',
    pillar: 'Autonomy',
    tagline: 'AI writes new .mjs plugins and hot-loads them via dynamic import() with zero restart',
    newLinesLabel: '+45 lines',
  },
  d10: {
    title: 'Integrated DeepSeek Harness',
    shortTitle: 'Full Harness',
    pillar: 'Full Assembly',
    tagline: 'Unite all 8 plugins into one kernel with declarative full / safe / minimal profiles',
    newLinesLabel: '+40 lines',
  },
};
