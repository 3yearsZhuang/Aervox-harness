---
extends: opening-a-pr
when: 处理 Aervox 仓库的提交和 PR
---

### Aervox 仓库约定

以 `AGENTS.md`、`CONTRIBUTING.md` 与 `plan.md` 为准。以下约定不授予任何额外权限。

- **Before** "Work from a git worktree off trunk" 运行 `git worktree list --porcelain`，核对任务归属、基线与未提交内容，复用符合隔离要求的闲置工作树。
- **Replace** "Work from a git worktree off trunk" 在 `feat/`、`fix/` 或 `docs/` 分支隔离工作，保留他人改动，不直接提交或推送 `main`。未获授权不重写历史、终止其他会话或执行第三方脚本。
- **Before** "Title:" 通过 `./aervox` 或 `mise exec --` 使用锁定工具链。纯文档改动运行 `mise tasks run ci-docs`；代码 PR 推送前运行 `./aervox ci all`。守卫改动补回归并核对 CI 触发路径。
- **In** "Title:" 贡献者只署名真人账号；提交、PR 与文档不添加 AI 共同作者或贡献者署名。需要协调的变更沿用 `plan.md` 的 `ITER-###`，不创建并行队列。
- **Replace** "Stack follow-ups by base branch." 仅在已授权范围内发布 PR，经审查后合入。不得把审查、验证或开 PR 视作合并、自动巡检、外发信息或修改其他分支的授权。
- **After** "Stack follow-ups by base branch." 交接前用 `./aervox clean --native --dry-run` 预览缓存清理，保留业务数据、交付包与原始验收材料。
