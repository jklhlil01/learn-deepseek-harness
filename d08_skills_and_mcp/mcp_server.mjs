/**
 * d08_skills_and_mcp/mcp_server.mjs - 迷你外部 MCP 工具服务（标准 JSON-RPC over stdio）
 *
 * 零第三方依赖，用于演示 d08 的 mcpPlugin 如何接入外部独立进程提供的工具：
 *   - mcp_now：返回当前本地时间
 *   - mcp_word_count：统计一段文本的字符数与行数
 */

import { createInterface } from 'node:readline';

const TOOLS = [
  {
    name: 'mcp_now',
    description: '获取当前本地日期与时间（由外部 MCP 进程提供）。',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'mcp_word_count',
    description: '统计一段文本的总字符数与行数（由外部 MCP 进程提供）。',
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string', description: '待统计的文本' } },
      required: ['text'],
    },
  },
];

const rl = createInterface({ input: process.stdin });
rl.on('line', (line) => {
  if (!line.trim()) return;
  const req = JSON.parse(line);
  if (req.method === 'tools/list') {
    process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: req.id, result: { tools: TOOLS } })}\n`);
    return;
  }
  if (req.method === 'tools/call') {
    const { name, arguments: args = {} } = req.params;
    let text = `未知 MCP 工具: ${name}`;
    if (name === 'mcp_now') {
      text = `当前时间：${new Date().toLocaleString('zh-CN', { hour12: false })}`;
    } else if (name === 'mcp_word_count') {
      const s = String(args.text ?? '');
      text = `统计结果：共 ${s.length} 个字符，${s ? s.split(/\r?\n/).length : 0} 行。`;
    }
    process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: req.id, result: { content: [{ type: 'text', text }] } })}\n`);
  }
});
