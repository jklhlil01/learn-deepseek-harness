import React from 'react';

const KEYWORDS = new Set([
  'async', 'await', 'function', 'const', 'let', 'var', 'return', 'if', 'else',
  'for', 'of', 'in', 'while', 'try', 'catch', 'finally', 'throw', 'new', 'class',
  'import', 'from', 'export', 'type', 'interface', 'void', 'true', 'false', 'null',
  'undefined', 'continue', 'break', 'switch', 'case', 'default', 'readonly',
]);

const TYPES = new Set([
  'PluginBox', 'Plugin', 'ToolDef', 'Message', 'ChatTree', 'Promise', 'Map', 'Set',
  'Record', 'string', 'number', 'boolean', 'unknown', 'Error',
]);

// 轻量无依赖 TypeScript 语法高亮器（用于代码卡片与源码浏览器）
export function highlightTsLine(line: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // 先分离单行注释（注意避免拆断字符串里的 //）
  const tokenRe = /(\/\/.*$|\/\*.*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][A-Za-z0-9_$]*\b)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let k = 0;

  while ((match = tokenRe.exec(line)) !== null) {
    if (match.index > last) {
      nodes.push(<span key={k++} className="text-slate-300">{line.slice(last, match.index)}</span>);
    }
    const tok = match[0];
    if (tok.startsWith('//') || tok.startsWith('/*')) {
      nodes.push(<span key={k++} className="text-slate-500 italic">{tok}</span>);
    } else if (tok.startsWith("'") || tok.startsWith('"') || tok.startsWith('`')) {
      nodes.push(<span key={k++} className="text-emerald-300">{tok}</span>);
    } else if (/^\d/.test(tok)) {
      nodes.push(<span key={k++} className="text-amber-300">{tok}</span>);
    } else if (KEYWORDS.has(tok)) {
      nodes.push(<span key={k++} className="text-fuchsia-400 font-medium">{tok}</span>);
    } else if (TYPES.has(tok)) {
      nodes.push(<span key={k++} className="text-cyan-300">{tok}</span>);
    } else {
      // 检查后面紧跟 '(' -> 函数调用高亮
      const nextChar = line[match.index + tok.length];
      if (nextChar === '(') {
        nodes.push(<span key={k++} className="text-sky-300">{tok}</span>);
      } else {
        nodes.push(<span key={k++} className="text-slate-200">{tok}</span>);
      }
    }
    last = match.index + tok.length;
  }

  if (last < line.length) {
    nodes.push(<span key={k++} className="text-slate-300">{line.slice(last)}</span>);
  }
  return nodes.length > 0 ? nodes : [<span key="e">&nbsp;</span>];
}
