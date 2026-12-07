# 欢迎参与贡献 Learn DeepSeek Harness

感谢你对 **Learn DeepSeek Harness** 的关注！无论你是刚入门 AI Agent 的学习者，还是熟悉 `deepseek-ai/deepseek-harness` 源码的开发者，都非常欢迎参与共建：

## 你可以贡献什么？
1. **文档与新手体验改进**：发现某章讲解不够通俗、注释可以更直白、或某条命令在特定系统上有坑，欢迎直接提 Issue 或 PR。
2. **官方源码同步**：如果上游 `deepseek-ai/deepseek-harness` 更新了包结构或文档路径，欢迎帮助同步 [ARCHITECTURE_MAP.md](./docs/ARCHITECTURE_MAP.md) 和章节 README。
3. **在线模拟终端与可视化图解站增强**：欢迎在 `web/`（模拟终端）或 `site/`（交互可视化实验室）中补充更丰富的交互案例。

## 本地开发与检查

```bash
# 安装根目录依赖（仅含 tsx + typescript）
npm install

# 1. 类型检查 d01 ~ d10 全部章节
npm run typecheck

# 2. 启动单章真机实跑（需配置 .env）
npm run d01

# 3. 构建交互式可视化教学站
npm --prefix site install
npm run site:build

# 4. 本地预览双站（/ 为模拟终端，/guide/ 为可视化图解站）
npm run web
```

提交 PR 前请确认 `npm run typecheck` 和 `npm run site:build` 均无报错，且未提交 `.env` 等本地隐私文件。
