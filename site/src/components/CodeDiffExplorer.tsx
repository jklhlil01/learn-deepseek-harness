import { useMemo, useState } from 'react';
import { diffLines } from 'diff';
import {
  Code2,
  GitCompare,
  FileCode2,
  BookOpen,
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  Filter,
} from 'lucide-react';
import type { ChapterData } from '../types';
import { highlightTsLine } from './CodeHighlight';
import { CHAPTER_EN_META, useLang } from '../lib/i18n';

interface CodeDiffExplorerProps {
  chapters: ChapterData[];
  selectedId: string;
  onSelect: (id: string) => void;
}

type ViewTab = 'new' | 'diff' | 'full' | 'readme';

const OFFICIAL_TREE_BASE = 'https://github.com/deepseek-ai/deepseek-harness/tree/master/';
const OFFICIAL_BLOB_BASE = 'https://github.com/deepseek-ai/deepseek-harness/blob/master/';

interface DiffRow {
  kind: 'added' | 'removed' | 'context' | 'hunk';
  oldNo?: number;
  newNo?: number;
  text: string;
}

function buildDiffRows(oldCode: string, newCode: string, compactContext: boolean, isEn: boolean): {
  rows: DiffRow[];
  added: number;
  removed: number;
} {
  const parts = diffLines(oldCode, newCode);
  const raw: DiffRow[] = [];
  let oldNo = 1;
  let newNo = 1;
  let added = 0;
  let removed = 0;

  for (const p of parts) {
    const lines = p.value.replace(/\n$/, '').split('\n');
    for (const line of lines) {
      if (p.added) {
        raw.push({ kind: 'added', newNo: newNo++, text: line });
        added++;
      } else if (p.removed) {
        raw.push({ kind: 'removed', oldNo: oldNo++, text: line });
        removed++;
      } else {
        raw.push({ kind: 'context', oldNo: oldNo++, newNo: newNo++, text: line });
      }
    }
  }

  if (!compactContext) {
    return { rows: raw, added, removed };
  }

  // 折叠连续未改动的上下文，仅保留改动前后各 3 行
  const keep = new Array<boolean>(raw.length).fill(false);
  for (let i = 0; i < raw.length; i++) {
    if (raw[i].kind !== 'context') {
      for (let j = Math.max(0, i - 3); j <= Math.min(raw.length - 1, i + 3); j++) {
        keep[j] = true;
      }
    }
  }

  const collapsed: DiffRow[] = [];
  let skipped = 0;
  for (let i = 0; i < raw.length; i++) {
    if (keep[i]) {
      if (skipped > 0) {
        collapsed.push({
          kind: 'hunk',
          text: isEn
            ? `... ${skipped} unchanged lines collapsed ...`
            : `... 已折叠 ${skipped} 行未改动代码 ...`,
        });
        skipped = 0;
      }
      collapsed.push(raw[i]);
    } else {
      skipped++;
    }
  }
  if (skipped > 0) {
    collapsed.push({
      kind: 'hunk',
      text: isEn
        ? `... ${skipped} unchanged lines collapsed ...`
        : `... 已折叠 ${skipped} 行未改动代码 ...`,
    });
  }
  return { rows: collapsed, added, removed };
}

// 简洁安全的 Markdown 渲染器（渲染章节 README.md）
function SimpleMarkdown({ content }: { content: string }) {
  const blocks: { type: 'code' | 'text'; lang?: string; body: string }[] = [];
  const fenceRe = /```(\w*)\n([\s\S]*?)```/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = fenceRe.exec(content)) !== null) {
    if (m.index > last) blocks.push({ type: 'text', body: content.slice(last, m.index) });
    blocks.push({ type: 'code', lang: m[1] || 'text', body: m[2].replace(/\n$/, '') });
    last = m.index + m[0].length;
  }
  if (last < content.length) blocks.push({ type: 'text', body: content.slice(last) });

  const renderInline = (str: string) => {
    const parts = str.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
    return parts.map((p, idx) => {
      if (p.startsWith('`') && p.endsWith('`')) {
        return (
          <code
            key={idx}
            className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[12px] text-sky-300"
          >
            {p.slice(1, -1)}
          </code>
        );
      }
      if (p.startsWith('**') && p.endsWith('**')) {
        return (
          <strong key={idx} className="font-semibold text-white">
            {p.slice(2, -2)}
          </strong>
        );
      }
      // 去掉 markdown 链接语法保留可读文字
      return p.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    });
  };

  return (
    <div className="space-y-4 p-5 text-sm leading-7 text-slate-300">
      {blocks.map((b, bi) => {
        if (b.type === 'code') {
          const isTs = b.lang === 'ts' || b.lang === 'typescript' || b.lang === 'js';
          return (
            <pre
              key={bi}
              className="overflow-x-auto rounded-xl border border-slate-800 bg-[#070a10] p-4 font-mono text-xs leading-6"
            >
              {b.body.split('\n').map((line, li) => (
                <div key={li} className="whitespace-pre">
                  {isTs ? highlightTsLine(line) : <span className="text-slate-300">{line || ' '}</span>}
                </div>
              ))}
            </pre>
          );
        }
        return (
          <div key={bi} className="space-y-2.5">
            {b.body.split('\n').map((line, li) => {
              const t = line.trim();
              if (!t || t === '---') return null;
              if (t.startsWith('# ')) {
                return (
                  <h3 key={li} className="text-xl font-bold text-white">
                    {renderInline(t.slice(2))}
                  </h3>
                );
              }
              if (t.startsWith('## ')) {
                return (
                  <h4
                    key={li}
                    className="mt-4 border-b border-slate-800 pb-1.5 text-base font-bold text-sky-200"
                  >
                    {renderInline(t.slice(3))}
                  </h4>
                );
              }
              if (t.startsWith('### ')) {
                return (
                  <h5 key={li} className="mt-2 text-sm font-bold text-slate-100">
                    {renderInline(t.slice(4))}
                  </h5>
                );
              }
              if (t.startsWith('> ')) {
                return (
                  <blockquote
                    key={li}
                    className="border-l-2 border-sky-400/60 bg-sky-500/5 py-1 pl-3 text-xs text-slate-300"
                  >
                    {renderInline(t.slice(2))}
                  </blockquote>
                );
              }
              if (t.startsWith('- ') || /^\d+\.\s/.test(t)) {
                return (
                  <div key={li} className="pl-3 text-slate-300">
                    • {renderInline(t.replace(/^(-|\d+\.)\s+/, ''))}
                  </div>
                );
              }
              if (t.startsWith('|')) {
                return (
                  <div key={li} className="overflow-x-auto font-mono text-xs text-slate-400">
                    {t}
                  </div>
                );
              }
              return <p key={li}>{renderInline(t)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export function CodeDiffExplorer({ chapters, selectedId, onSelect }: CodeDiffExplorerProps) {
  const { isEn, t } = useLang();
  const [tab, setTab] = useState<ViewTab>('new');
  const [compactDiff, setCompactDiff] = useState(true);
  const [copied, setCopied] = useState(false);

  const chapterIdx = Math.max(
    0,
    chapters.findIndex((c) => c.id === selectedId),
  );
  const chapter = chapters[chapterIdx];
  const prevChapter = chapterIdx > 0 ? chapters[chapterIdx - 1] : null;
  const [compareFromId, setCompareFromId] = useState<string>('');

  const effectiveBase = useMemo(() => {
    if (compareFromId && compareFromId !== chapter.id) {
      return chapters.find((c) => c.id === compareFromId) ?? prevChapter;
    }
    return prevChapter;
  }, [compareFromId, chapter.id, chapters, prevChapter]);

  const diffResult = useMemo(() => {
    if (!effectiveBase) return null;
    return buildDiffRows(effectiveBase.fullCode, chapter.fullCode, compactDiff, isEn);
  }, [effectiveBase, chapter.fullCode, compactDiff, isEn]);

  const activeCode = tab === 'new' ? chapter.newCode : chapter.fullCode;
  const chapterEn = CHAPTER_EN_META[chapter.id];

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <section id="code-diff" className="scroll-mt-20 py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
              <Code2 className="h-3.5 w-3.5" />
              <span>
                {t(
                  '交互实验室 04 · 自动构建提取自仓库真实 d01～d10 源码',
                  'Interactive Lab 04 · Auto-extracted from real d01–d10 source files',
                )}
              </span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {isEn ? (
                <>
                  Chapter Diff & Source Explorer (<code className="text-sky-300">d01 → d10</code>)
                </>
              ) : (
                <>
                  自动章节 Diff + 源码阅读器（<code className="text-sky-300">d01 → d10</code>）
                </>
              )}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
              {isEn ? (
                <>
                  Toggle between <strong className="text-slate-200">New Code Only</strong> and{' '}
                  <strong className="text-slate-200">Real Diff vs. Previous Chapter</strong> to see the exact lines added in each chapter, with direct links to upstream GitHub source.
                </>
              ) : (
                <>
                  一键切换「<strong className="text-slate-200">仅看本章新增代码</strong>」或「
                  <strong className="text-slate-200">与上一章真实 Diff 对比</strong>」，一眼看清每章到底只改了哪几十行；官方源码路径可直跳 GitHub。
                </>
              )}
            </p>
          </div>
        </div>

        <div className="glass-card overflow-hidden rounded-2xl">
          <div className="grid lg:grid-cols-12">
            {/* 左侧 10 章列表 */}
            <aside className="border-b border-slate-800 bg-slate-950/70 p-3 lg:col-span-3 lg:border-r lg:border-b-0">
              <div className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                {t('10 章渐进目录', '10 Progressive Chapters')}
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-x-visible lg:pb-0">
                {chapters.map((ch) => {
                  const active = ch.id === chapter.id;
                  const chEn = CHAPTER_EN_META[ch.id];
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        onSelect(ch.id);
                        setCompareFromId('');
                      }}
                      className={`flex shrink-0 flex-col rounded-xl border px-3 py-2 text-left transition-all lg:w-full ${
                        active
                          ? 'border-sky-400/60 bg-sky-500/15 text-white shadow-sm shadow-sky-500/15'
                          : 'border-transparent bg-transparent text-slate-400 hover:border-slate-800 hover:bg-slate-900/70 hover:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-sky-300">{ch.id}</span>
                        <span className="rounded bg-slate-900/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                          {isEn ? `${ch.newCodeLines} core` : `${ch.newCodeLines} 行核心`}
                        </span>
                      </div>
                      <span className="mt-0.5 text-xs font-semibold">
                        {isEn && chEn
                          ? chEn.title.replace(' (Core!)', ' ★')
                          : ch.title.replace('（最核心！）', ' ★')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* 右侧代码 / Diff / README 主区 */}
            <div className="flex min-w-0 flex-col lg:col-span-9">
              {/* 章节头部信息 + 官方源码直链 */}
              <div className="border-b border-slate-800 bg-slate-950/50 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-sky-500/20 px-2 py-0.5 font-mono text-xs font-bold text-sky-300">
                        {chapter.id}
                      </span>
                      <h3 className="text-lg font-bold text-white">
                        {isEn && chapterEn ? chapterEn.title : chapter.title}
                      </h3>
                      <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] text-slate-300">
                        {isEn && chapterEn
                          ? `${chapterEn.newLinesLabel} · ${chapter.totalLines} lines total`
                          : `${chapter.newLinesLabel} · 共 ${chapter.totalLines} 行`}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
                      {isEn && chapterEn ? chapterEn.tagline : chapter.tagline}
                    </p>
                  </div>
                </div>

                {/* 官方源码映射直链 */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-500">
                    {t('对应官方源码：', 'Official source:')}
                  </span>
                  {chapter.officialPackages.map((pkg) => (
                    <a
                      key={pkg}
                      href={`${OFFICIAL_TREE_BASE}${pkg}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 font-mono text-indigo-200 transition-colors hover:border-indigo-400/70 hover:bg-indigo-500/20"
                    >
                      {pkg}
                      <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                    </a>
                  ))}
                  {chapter.officialDocs.map((doc) => (
                    <a
                      key={doc}
                      href={`${OFFICIAL_BLOB_BASE}${doc}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-emerald-200 transition-colors hover:border-emerald-400/70 hover:bg-emerald-500/20"
                    >
                      {doc}
                      <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                    </a>
                  ))}
                </div>

                {/* 视图切换条 */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex flex-wrap rounded-xl border border-slate-800 bg-slate-950 p-1">
                    {(
                      [
                        {
                          id: 'new',
                          label: isEn
                            ? `New Code Only (${chapter.newCodeLines}L)`
                            : `仅看本章新增 (${chapter.newCodeLines}行)`,
                          icon: Sparkles,
                        },
                        {
                          id: 'diff',
                          label: effectiveBase
                            ? isEn
                              ? `Diff vs ${effectiveBase.id}`
                              : `与 ${effectiveBase.id} Diff 对比`
                            : isEn
                            ? 'Diff View'
                            : 'Diff 对比',
                          icon: GitCompare,
                        },
                        {
                          id: 'full',
                          label: isEn
                            ? `Full Source (${chapter.totalLines}L)`
                            : `完整源码 (${chapter.totalLines}行)`,
                          icon: FileCode2,
                        },
                        { id: 'readme', label: t('本章讲解', 'Chapter Guide (ZH)'), icon: BookOpen },
                      ] as const
                    ).map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTab(id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                          tab === id
                            ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* 右侧操作：复制源码 / Diff 选项 */}
                  <div className="flex items-center gap-2">
                    {tab === 'diff' && effectiveBase && (
                      <>
                        <select
                          aria-label={t('选择对比基准章节', 'Select base chapter for diff')}
                          value={effectiveBase.id}
                          onChange={(e) => setCompareFromId(e.target.value)}
                          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-slate-200 outline-none focus:border-sky-400"
                        >
                          {chapters
                            .filter((c) => c.id !== chapter.id)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {isEn ? `Diff ${c.id} → ${chapter.id}` : `对比 ${c.id} → ${chapter.id}`}
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setCompactDiff((v) => !v)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                            compactDiff
                              ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                              : 'border-slate-700 bg-slate-900 text-slate-400'
                          }`}
                        >
                          <Filter className="h-3 w-3" />
                          {compactDiff
                            ? t('仅看改动上下文', 'Changes Only')
                            : t('显示全文 Diff', 'Full File Diff')}
                        </button>
                      </>
                    )}

                    {(tab === 'new' || tab === 'full') && (
                      <button
                        type="button"
                        onClick={copyCode}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-sky-400/60 hover:text-white"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            {t('已复制', 'Copied')}
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            {t('复制代码', 'Copy Code')}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 内容主体 */}
              <div className="max-h-[580px] overflow-auto bg-[#070a10]">
                {tab === 'readme' && <SimpleMarkdown content={chapter.readme} />}

                {(tab === 'new' || tab === 'full') && (
                  <div className="p-4 font-mono text-xs leading-6 sm:text-[13px]">
                    {activeCode.split('\n').map((line, i) => (
                      <div key={i} className="flex hover:bg-slate-800/35">
                        <span className="w-10 shrink-0 select-none pr-3 text-right text-slate-600">
                          {i + 1}
                        </span>
                        <span className="whitespace-pre">{highlightTsLine(line)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {tab === 'diff' && (
                  <div>
                    {!diffResult || !effectiveBase ? (
                      <div className="p-8 text-center text-sm text-slate-400">
                        <p>
                          {t(
                            'd01 是第 1 章起点。点击右侧下拉框或切换到 d02，即可一眼对比 d01 → d02 的升级 Diff！',
                            'd01 is Chapter 1 (the baseline). Switch to d02 to inspect the exact d01 → d02 upgrade diff!',
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => onSelect('d02')}
                          className="mt-3 rounded-lg bg-sky-500/20 px-3.5 py-1.5 text-xs font-semibold text-sky-300 ring-1 ring-sky-400/40 hover:bg-sky-500/30"
                        >
                          {t('直接看 d01 → d02 核心升级 Diff →', 'View d01 → d02 Core Upgrade Diff →')}
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-950/95 px-4 py-2 font-mono text-xs">
                          <span className="text-slate-300">
                            {effectiveBase.dir}/code.ts → {chapter.dir}/code.ts
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-emerald-400">
                              +{diffResult.added} {t('新增', 'added')}
                            </span>
                            <span className="font-semibold text-rose-400">
                              -{diffResult.removed} {t('删除', 'removed')}
                            </span>
                          </div>
                        </div>

                        <div className="font-mono text-xs leading-6">
                          {diffResult.rows.map((row, idx) => {
                            if (row.kind === 'hunk') {
                              return (
                                <div
                                  key={idx}
                                  className="border-y border-slate-800/80 bg-slate-900/70 px-4 py-1 text-center text-[11px] text-slate-500"
                                >
                                  {row.text}
                                </div>
                              );
                            }
                            const rowBg =
                              row.kind === 'added'
                                ? 'bg-emerald-500/12 text-emerald-200'
                                : row.kind === 'removed'
                                ? 'bg-rose-500/12 text-rose-200'
                                : 'text-slate-400';
                            const sign = row.kind === 'added' ? '+' : row.kind === 'removed' ? '-' : ' ';
                            return (
                              <div key={idx} className={`flex ${rowBg}`}>
                                <span className="w-10 shrink-0 select-none border-r border-slate-800/60 pr-2 text-right text-slate-600">
                                  {row.oldNo ?? ''}
                                </span>
                                <span className="w-10 shrink-0 select-none border-r border-slate-800/60 pr-2 text-right text-slate-600">
                                  {row.newNo ?? ''}
                                </span>
                                <span className="w-6 shrink-0 select-none text-center font-bold opacity-80">
                                  {sign}
                                </span>
                                <span className="whitespace-pre pr-4">{row.text || ' '}</span>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
