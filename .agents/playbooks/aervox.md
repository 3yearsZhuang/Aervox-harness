---
extends: opening-a-pr
when: 提交、开 PR 或合并 Aervox 仓库的改动
---

### Aervox 仓库约定

本仓库的协作契约以 `AGENTS.md`、`CONTRIBUTING.md` 与 `plan.md` 为真源；以下各条把内置流程接到这些契约上。

**In** 在 `feat/`、`fix/` 或 `docs/` 分支工作，经 PR 审查合入，禁止直接向 `main` 提交或推送。

**Before** 提交前运行 `./aervox` 或 `mise exec --` 前缀的命令，不要直接调用裸 `pnpm`、`node`，工具链由 `mise.toml` 锁定。

**Before** 提交前按改动范围运行对应门禁：代码改动跑 `mise exec -- pnpm check:guards`，文档改动跑 `mise exec -- node scripts/docs-governance.mjs` 与 `markdownlint-cli2`。

**After** 需要协调的变更时，使用 `ITER-###` 编号直接在 `plan.md` 记录依赖、未决事项与证据，不创建并行权威队列。

**Replace** 贡献者署名仅保留真人账号；提交、PR 与文档不得添加 AI 共同作者或贡献者署名。

**Before** 在 `feat/` 等分支首个提交前运行 `git worktree list --porcelain`，核对任务归属、基线与未提交内容，复用符合隔离要求的闲置工作树。

**After** 验收完成及任务交接前，按 `AGENTS.md` 的缓存纪律预览清理：`./aervox clean --native --dry-run`。保存交付包、业务数据与原始验收材料后再执行所选清理。

**In** 校验脚本时优先把规则编码成 `scripts/check-*.mjs` 守卫并配 `*.test.mjs`，而不是写进文档靠人遵守；守卫需接入 `package.json` 的 `check:guards`，并确认 CI 的 `paths` 能触发它。
