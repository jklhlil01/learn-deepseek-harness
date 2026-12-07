// 主站是 Windows 11 模拟终端（/），本交互图解站位于独立子路径（/guide/）
export function getTerminalUrl(): string {
  if (typeof window === 'undefined') return '../';
  // 兼容本地独立 Vite dev (5173) 和主副双路径部署 (/guide/ -> ../)
  const p = window.location.pathname;
  if (p.includes('/guide')) return '../';
  return './terminal/';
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
