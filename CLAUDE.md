# mas-center

pnpm monorepo 组件库：`packages/*` 为各组件包，`docs` 为文档站，`scripts/` 为构建/发布脚本。

- 包管理：`pnpm`（`package.json` 的 `packageManager` 已锁定版本）
- CI 校验命令：`pnpm build`（`packages/*` 全量构建 + `pnpm docs:gen` 文档生成）

## 提交与 PR 工作流

当用户要求"提交代码"时，按以下顺序执行：

1. **跑 CI**：先执行 `pnpm build`。若失败，修复报错后重试，**构建通过前不要提交**。
2. **提交**：CI 通过后 `git add` + `git commit`，提交信息用 conventional commit 格式（`feat:` / `fix:` / `chore:` / `refactor:` 等），一行说明改动。
3. **建 PR**：
   - 若当前在 `main` 分支，先 `git checkout -b <语义化分支名>` 再提交。
   - 用 `gh pr create`，标题 = 提交信息首行，正文写改动点与构建/测试说明。
   - 若 `gh` 未安装或未登录，提示用户运行 `gh auth login`。
4. 提交信息与 PR 描述末尾按系统约定附上 Claude Code 署名。

注意：`.claude/settings.local.json` 中有 `PreToolUse` 钩子，会在 `git commit` 前强制重跑 `pnpm build`，失败即拦截，作为兜底。


测试提交代码