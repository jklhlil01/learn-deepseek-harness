import type { Lang } from './i18n';

// 主站是 Windows 11 模拟终端（/），本交互图解站位于独立子路径（/guide/）
export function getTerminalUrl(lang: Lang = 'zh'): string {
  const qs = lang === 'en' ? '?lang=en' : '';
  if (typeof window === 'undefined') return `../${qs}`;
  const p = window.location.pathname;
  if (p.includes('/guide')) return `../${qs}`;
  return `./terminal/${qs}`;
}

export function getGithubRepoUrl(): string {
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io')) {
    const owner = window.location.hostname.replace(/\.github\.io$/, '');
    const segs = window.location.pathname.split('/').filter(Boolean);
    const repo = segs[0] && segs[0] !== 'guide' ? segs[0] : 'learn-deepseek-harness';
    return `https://github.com/${owner}/${repo}`;
  }
  return 'https://github.com/jklhlil01/learn-deepseek-harness';
}
