import { LauncherSimulator } from './simulator.js';

const termBody = document.getElementById('term-body');
const termOutput = document.getElementById('term-output');
const termSpinner = document.getElementById('term-spinner');
const termInputRow = document.getElementById('term-input-row');
const termPrompt = document.getElementById('term-prompt');
const termInput = document.getElementById('term-input');
const winTabTitle = document.getElementById('win-tab-title');
const quickbarLabel = document.getElementById('quickbar-label');
const quickbarChips = document.getElementById('quickbar-chips');

const btnRestart = document.getElementById('btn-restart');
const btnLang = document.getElementById('btn-lang');
const badgeLive = document.getElementById('badge-live');
const linkGuide = document.getElementById('link-guide');
const linkGithub = document.getElementById('link-github');
const labelGithub = document.getElementById('label-github');

function detectInitialLang() {
  try {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'en' || q === 'zh') {
      localStorage.setItem('ldh_lang', q);
      return q;
    }
    const saved = localStorage.getItem('ldh_lang');
    if (saved === 'en' || saved === 'zh') return saved;
  } catch {}
  return 'zh';
}

let currentLang = detectInitialLang();

function applyChromeLang(lang) {
  currentLang = lang;
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  if (badgeLive) badgeLive.textContent = lang === 'en' ? '● Live Demo' : '● 在线模拟';
  if (linkGuide) {
    linkGuide.textContent = lang === 'en' ? 'Visual Guide ↗' : '可视化图解站 ↗';
    linkGuide.href = lang === 'en' ? './guide/?lang=en' : './guide/';
  }
  if (labelGithub) labelGithub.textContent = lang === 'en' ? 'GitHub' : 'GitHub 源码';
  if (btnRestart) btnRestart.textContent = lang === 'en' ? 'Restart' : '重启启动器';
  if (btnLang) btnLang.textContent = lang === 'en' ? '中文' : 'EN';
}

// 部署到任意 GitHub Pages 仓库时，自动解析对应的 GitHub 源码地址
if (linkGithub && window.location.hostname.endsWith('.github.io')) {
  const owner = window.location.hostname.replace(/\.github\.io$/, '');
  const segs = window.location.pathname.split('/').filter(Boolean);
  const repo = segs[0] && segs[0] !== 'guide' ? segs[0] : 'learn-deepseek-harness';
  linkGithub.href = `https://github.com/${owner}/${repo}`;
}

// ANSI 转义码转 HTML（支持嵌套与组合，严格防 XSS 转义）
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function ansiToHtml(text) {
  const tokens = text.split(/(\x1b\[[0-9;]*m)/g);
  const active = new Set();
  const codeToClass = {
    '1': 'c-bold',
    '31': 'c-red',
    '32': 'c-green',
    '33': 'c-yellow',
    '35': 'c-magenta',
    '36': 'c-cyan',
    '90': 'c-dim',
    '97': 'c-white',
  };
  let html = '';
  for (const tok of tokens) {
    const m = tok.match(/^\x1b\[([0-9;]*)m$/);
    if (m) {
      const codes = m[1].split(';');
      for (const code of codes) {
        if (!code || code === '0') active.clear();
        else if (codeToClass[code]) active.add(codeToClass[code]);
      }
      continue;
    }
    if (!tok) continue;
    const safe = escapeHtml(tok);
    if (active.size > 0) {
      html += `<span class="${[...active].join(' ')}">${safe}</span>`;
    } else {
      html += safe;
    }
  }
  return html;
}

const scrollBottom = () => {
  termBody.scrollTop = termBody.scrollHeight;
};

// 旋转等待动画（与 tool/start.mjs 完全一致）
const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
let spinnerTimer = null;
let frameIdx = 0;
let spinStart = 0;

function startSpinner() {
  if (spinnerTimer) return;
  spinStart = Date.now();
  frameIdx = 0;
  termSpinner.classList.remove('hidden');
  const render = () => {
    const sec = ((Date.now() - spinStart) / 1000).toFixed(1);
    const frame = FRAMES[frameIdx++ % FRAMES.length];
    termSpinner.innerHTML = ansiToHtml(
      currentLang === 'en'
        ? `\x1b[36m${frame} Thinking, waiting for API reply... (${sec}s)\x1b[0m \x1b[90m[Ctrl+C to abort]\x1b[0m`
        : `\x1b[36m${frame} 思考中，等待 API 回复... (${sec}s)\x1b[0m \x1b[90m[按 Ctrl+C 中止]\x1b[0m`,
    );
    scrollBottom();
  };
  render();
  spinnerTimer = setInterval(render, 100);
}

function stopSpinner() {
  if (spinnerTimer) {
    clearInterval(spinnerTimer);
    spinnerTimer = null;
  }
  termSpinner.classList.add('hidden');
  termSpinner.innerHTML = '';
}

let currentPromptRaw = '';
const history = [];
let historyIdx = -1;

const io = {
  print(line = '') {
    const div = document.createElement('div');
    div.innerHTML = ansiToHtml(line) || '&nbsp;';
    termOutput.appendChild(div);
    scrollBottom();
  },
  clear() {
    stopSpinner();
    termOutput.innerHTML = '';
    scrollBottom();
  },
  showInput(promptStr) {
    // 若提示符自带前置换行，先落到输出区，保证输入行单行对齐
    const parts = promptStr.split('\n');
    while (parts.length > 1) {
      io.print(parts.shift());
    }
    currentPromptRaw = parts[0];
    termPrompt.innerHTML = ansiToHtml(currentPromptRaw);
    termInput.value = '';
    termInputRow.classList.remove('hidden');
    scrollBottom();
    termInput.focus();
  },
  hideInput() {
    termInputRow.classList.add('hidden');
  },
  startSpinner,
  stopSpinner,
  setTitle(title) {
    winTabTitle.textContent = title;
  },
  setQuickChips(label, items) {
    quickbarLabel.textContent = label;
    quickbarChips.innerHTML = '';
    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip' + (item.kind === 'cmd' ? ' chip-cmd' : item.kind === 'warn' ? ' chip-warn' : '');
      btn.textContent = item.label;
      btn.addEventListener('click', () => submitLine(item.value));
      quickbarChips.appendChild(btn);
    }
  },
};

const sim = new LauncherSimulator(io);

function submitLine(val) {
  if (termInputRow.classList.contains('hidden')) return;
  const text = String(val ?? '');
  io.print(`${currentPromptRaw}\x1b[97m${text}\x1b[0m`);
  if (text.trim()) {
    history.push(text);
    historyIdx = history.length;
  }
  termInput.value = '';
  sim.handleInput(text);
}

// 键盘交互：Enter、↑/↓ 历史、Ctrl+C 中止、Ctrl+L 清屏
termInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    submitLine(termInput.value);
    return;
  }
  if (e.key === 'ArrowUp') {
    if (history.length > 0) {
      e.preventDefault();
      historyIdx = Math.max(0, historyIdx - 1);
      termInput.value = history[historyIdx];
    }
    return;
  }
  if (e.key === 'ArrowDown') {
    if (history.length > 0) {
      e.preventDefault();
      historyIdx = Math.min(history.length, historyIdx + 1);
      termInput.value = historyIdx === history.length ? '' : history[historyIdx];
    }
    return;
  }
  if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) {
    e.preventDefault();
    io.clear();
  }
});

// 全局捕获 Ctrl+C（未选中文本时等价于终端 SIGINT）
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey && (e.key === 'c' || e.key === 'C')) {
    const sel = window.getSelection()?.toString();
    if (!sel) {
      e.preventDefault();
      sim.abort();
    }
  }
});

// 点击黑色终端空白区自动聚焦输入框（不干扰用户拖选复制文字）
termBody.addEventListener('click', () => {
  const sel = window.getSelection()?.toString();
  if (!sel && !termInputRow.classList.contains('hidden')) {
    termInput.focus();
  }
});

btnRestart.addEventListener('click', () => {
  sim.abortController?.abort();
  sim.start(false);
});

if (btnLang) {
  btnLang.addEventListener('click', () => {
    const next = currentLang === 'en' ? 'zh' : 'en';
    try {
      localStorage.setItem('ldh_lang', next);
      const url = new URL(window.location.href);
      if (next === 'en') url.searchParams.set('lang', 'en');
      else url.searchParams.delete('lang');
      window.history.replaceState({}, '', url.toString());
    } catch {}
    applyChromeLang(next);
    sim.setLang(next);
  });
}

applyChromeLang(currentLang);
sim.setLang(currentLang, true);
// 页面打开自动运行，模拟刚双击 一键启动_Windows.cmd！
sim.start(false);
