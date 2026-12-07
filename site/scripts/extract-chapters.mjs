import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = path.resolve(__dirname, '../src/data/generated');
const OUT_FILE = path.resolve(OUT_DIR, 'chapters.json');

const CHAPTER_META = [
  {
    id: 'd01',
    num: 1,
    dir: 'd01_minimal_agent',
    title: '最小可对话 Agent',
    pillar: '基础循环',
    accent: 'sky',
    tagline: '60 行跑通「调模型 → 调工具 → 喂结果 → 回答」的 Agent 最小闭环',
    newLinesLabel: '约 85 行核心',
    officialPackages: ['packages/core/agent-loop/', 'packages/llm/llm/', 'packages/shell/tool-bash/'],
    officialDocs: ['docs/subsystems/core.zh.md', 'docs/subsystems/llm-streaming.zh.md'],
    labAnchor: 'stepper',
  },
  {
    id: 'd02',
    num: 2,
    dir: 'd02_plugin_kernel',
    title: '插件内核（最核心！）',
    pillar: '插件化底座',
    accent: 'indigo',
    tagline: '引入 ctx 插件盒与 LIFO 清理账本，插上就生效、拔掉不留渣',
    newLinesLabel: '约 35 行新增',
    officialPackages: ['packages/core/scope/', 'packages/core/tools/', 'packages/core/system-prompt/'],
    officialDocs: ['docs/cordis-primer.zh.md', 'docs/architecture.zh.md'],
    labAnchor: 'plugin-box',
  },
  {
    id: 'd03',
    num: 3,
    dir: 'd03_multi_tools',
    title: '多工具与动态提示词',
    pillar: '组合扩展',
    accent: 'cyan',
    tagline: '新增 read_file 插件，System Prompt 随插件插拔自动拼装与回收',
    newLinesLabel: '约 15 行新增',
    officialPackages: ['packages/fs/tool-fs/', 'packages/fs/fs-local/', 'packages/core/system-prompt/'],
    officialDocs: ['docs/subsystems/filesystem.zh.md', 'docs/subsystems/system-prompt.zh.md'],
    labAnchor: 'plugin-box',
  },
  {
    id: 'd04',
    num: 4,
    dir: 'd04_permission_hooks',
    title: '权限与审批',
    pillar: '安全护栏',
    accent: 'amber',
    tagline: '给插件盒加前置门卫，高危命令执行前自动停下来向人类要 y/n',
    newLinesLabel: '约 22 行新增',
    officialPackages: ['packages/interaction/user-approval/', 'packages/core/tools/', 'packages/interaction/permission-presets/'],
    officialDocs: ['docs/subsystems/approval.zh.md', 'docs/tool-execution-pipeline.zh.md'],
    labAnchor: 'stepper',
  },
  {
    id: 'd05',
    num: 5,
    dir: 'd05_session_branch',
    title: '对话回溯与分叉',
    pillar: '会话树',
    accent: 'emerald',
    tagline: '把线性数组升级为 ChatTree，支持时光倒流 /rewind 与平行宇宙 /fork',
    newLinesLabel: '约 75 行新增',
    officialPackages: ['packages/core/session/', 'packages/session/session-persistence-jsonl/'],
    officialDocs: ['docs/subsystems/session.zh.md', 'docs/architecture.zh.md'],
    labAnchor: 'chat-tree',
  },
  {
    id: 'd06',
    num: 6,
    dir: 'd06_context_compact',
    title: '上下文压缩',
    pillar: '记忆管理',
    accent: 'teal',
    tagline: '长工具输出自动转存 spill，长对话生成 ★压缩摘要，旧记录一条不丢',
    newLinesLabel: '约 50 行新增',
    officialPackages: ['packages/spill/spill-policy/', 'packages/spill/spill-local/', 'packages/compaction/compaction-basic/'],
    officialDocs: ['docs/subsystems/spill.zh.md', 'docs/subsystems/compaction.zh.md'],
    labAnchor: 'chat-tree',
  },
  {
    id: 'd07',
    num: 7,
    dir: 'd07_sandbox_switch',
    title: '安全沙箱（一键切换）',
    pillar: '执行隔离',
    accent: 'orange',
    tagline: '热拔插 shell 执行底座，对话中途一键在「本机模式」与「只读沙箱」切换',
    newLinesLabel: '约 45 行新增',
    officialPackages: ['packages/shell/shell/', 'packages/shell/bash-local/', 'packages/shell/bash-sandbox/', 'packages/sandbox/sandbox-policy/'],
    officialDocs: ['docs/capability-seams.zh.md', 'docs/subsystems/shell.zh.md', 'docs/subsystems/sandbox.zh.md'],
    labAnchor: 'plugin-box',
  },
  {
    id: 'd08',
    num: 8,
    dir: 'd08_skills_and_mcp',
    title: 'Skills 与 MCP',
    pillar: '生态接入',
    accent: 'violet',
    tagline: '按需加载业务规范 Skill，并通过标准 stdio 协议挂接外部 MCP 工具服务',
    newLinesLabel: '约 65 行新增',
    officialPackages: ['packages/skill/skill-filesystem/', 'packages/skill/tool-skill/', 'packages/mcp/mcp-client/', 'packages/mcp/mcp-manager/'],
    officialDocs: ['docs/subsystems/skills.zh.md', 'docs/subsystems/mcp.zh.md'],
    labAnchor: 'plugin-box',
  },
  {
    id: 'd09',
    num: 9,
    dir: 'd09_self_evolve',
    title: '自我进化（热重载）',
    pillar: '自主扩展',
    accent: 'rose',
    tagline: 'AI 自己写插件文件并动态 import 热加载进 ctx，现场长出新工具并直接调用',
    newLinesLabel: '约 45 行新增',
    officialPackages: ['packages/extensions/cordis-host-runner/', 'packages/extensions/tool-cordis/', 'packages/boot/hmr/'],
    officialDocs: ['docs/subsystems/extensions.zh.md', 'docs/subsystems/boot.zh.md'],
    labAnchor: 'stepper',
  },
  {
    id: 'd10',
    num: 10,
    dir: 'd10_integrated_harness',
    title: '全功能集成 Harness',
    pillar: '终极合体',
    accent: 'fuchsia',
    tagline: '把前 9 章全部能力收进一个插件盒，用一份预设清单切换 full / safe / minimal',
    newLinesLabel: '约 40 行组装',
    officialPackages: ['packages/boot/app-boot/', 'packages/bundle/base/', 'packages/bundle/sdk-minimal/', 'packages/preset/agent-preset-registry/'],
    officialDocs: ['docs/architecture.zh.md', 'docs/subsystems/boot.zh.md'],
    labAnchor: 'plugin-box',
  },
];

function extractNewCode(id, fullCode) {
  const lines = fullCode.replace(/\r\n/g, '\n').split('\n');

  if (id === 'd01') {
    const startIdx = lines.findIndex((l) => l.startsWith('// ======================== 1.'));
    const endIdx = lines.findIndex((l) => l.includes('附录：'));
    return lines.slice(startIdx >= 0 ? startIdx : 0, endIdx > 0 ? endIdx : lines.length).join('\n').trim();
  }

  if (id === 'd02') {
    const s3 = lines.findIndex((l) => l.includes('3. 【本章新增代码】'));
    const s4 = lines.findIndex((l) => l.includes('4. Agent 主循环'));
    const s5 = lines.findIndex((l) => l.includes('5. 本章插件'));
    const s6 = lines.findIndex((l) => l.includes('6. 终端聊天入口'));
    if (s3 >= 0 && s4 > s3 && s5 >= 0 && s6 > s5) {
      return [...lines.slice(s3, s4), '', ...lines.slice(s5, s6)].join('\n').trim();
    }
  }

  // d03 ~ d10：精准截取「// ======================== 1. 【本章新增代码】」到下一段「// ======================== 2.」或「固定底座」
  const startIdx = lines.findIndex((l) => /^\/\/\s*=+.*【本章/.test(l));
  if (startIdx >= 0) {
    let endIdx = lines.findIndex(
      (l, i) => i > startIdx + 1 && /^\/\/\s*=+\s*(2\.|以下是|固定底座)/.test(l),
    );
    if (endIdx < 0) endIdx = Math.min(lines.length, startIdx + 90);
    return lines.slice(startIdx, endIdx).join('\n').trim();
  }

  return lines.slice(0, 70).join('\n').trim();
}

function extractReadmeSummary(readme) {
  // 去掉第一行导航条，保留精炼阅读视图
  const lines = readme.replace(/\r\n/g, '\n').split('\n');
  const firstHeading = lines.findIndex((l) => l.startsWith('# '));
  return (firstHeading >= 0 ? lines.slice(firstHeading) : lines).join('\n').trim();
}

const chapters = CHAPTER_META.map((meta) => {
  const codePath = path.resolve(REPO_ROOT, meta.dir, 'code.ts');
  const readmePath = path.resolve(REPO_ROOT, meta.dir, 'README.md');
  const fullCode = fs.readFileSync(codePath, 'utf-8').replace(/\r\n/g, '\n');
  const readme = fs.existsSync(readmePath)
    ? extractReadmeSummary(fs.readFileSync(readmePath, 'utf-8'))
    : '';
  const newCode = extractNewCode(meta.id, fullCode);
  return {
    ...meta,
    totalLines: fullCode.split('\n').length,
    newCodeLines: newCode.split('\n').length,
    fullCode,
    newCode,
    readme,
  };
});

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_FILE, JSON.stringify({ generatedAt: new Date().toISOString(), chapters }, null, 2), 'utf-8');
console.log(`[extract-chapters] Generated ${chapters.length} chapters -> ${path.relative(REPO_ROOT, OUT_FILE)}`);
