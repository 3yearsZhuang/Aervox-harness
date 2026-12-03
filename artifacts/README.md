# artifacts/ 保留与处置约定（2026-12-02）

`artifacts/` 是验收取证材料的本地目录，被 `.gitignore` 忽略，也**不在** `./aervox clean`
的清理范围内（该任务只清构建产物与缓存）。结果是它只增不减：本轮体检时占 669 MB，
其中三个包在 `docs/`、`plan.md`、`scripts/`、`.gitignore` 中零引用，也没有任何"何时可删"
的记录，只能靠人记。

本文件补上缺失的那一层：每个包的用途、建立日期与处置条件。处置时按
[`hygiene-audit-20261127/local-maintenance-disposal/`](../hygiene-audit-20261127/local-maintenance-disposal/README.md)
的先例执行——记录删除前清点与凭据哈希，再删除。

## 当前清单

| 目录 | 体积 | 内容 | 处置条件 |
|---|---|---|---|
| `branch-consolidation-20261118-preserved/` | 408 MB | 已合入分支的保留工作树快照与 `manifest.json`（逐文件来源与 HEAD） | 对应 PR 全部合入且主线连续 30 天无回滚后，按 manifest 核对即可删 |
| `remaining-branches-20261101/` | 114 MB | 剩余分支集成与验证日志、合并快照 | 同上；其结论已写入当日 README，日志只在需要复核时有用 |
| `hygiene-audit-20261127/` | 110 MB | 上一轮卫生审计的分册报告、扫描脚本与中间产物 | 结论已落进代码与 plan.md；保留 90 天供追溯后删，`SUMMARY.md`/`QUESTIONS.md` 建议单独留存 |
| `hygiene-audit-20261126/` | 17 MB | 前一轮卫生审计产物 | 同上，且已被 1127 一轮取代，优先删 |
| `hygiene-audit-20261202/` | 1.6 MB | 本轮体检报告、门禁日志与复现说明 | 结论落地后保留 90 天 |
| `legacy-git-evidence/` | 17 MB | 从 `.git/modules` 迁出的历史证据（含 `README.md` 说明表） | 对应历史问题确认关闭后可删 |
| `worktree-archive-20261121/` | 1.3 MB | 工作树归档补丁 | 对应分支合入后可删 |
| `minimatch-remediation/` | 小 | `check-minimatch-patches.test.mjs` 运行时的临时对照副本 | 测试自带 `t.after` 清理；若残留可直接删 |
| 根目录 2026-10 的 `.log` / `.json` / `.md`（架构统一、workspace 清理、PR 审查） | 小 | 单轮交付当时的证据快照 | 对应 PR 合入后结论已进文档，可按需删；`repo-hygiene-audit-2026-10-03.md` 是首轮审计正文，建议保留 |

## 规则

1. **新包必须自带一句"何时可删"**，写在包内 README 或本表；没有处置依据的包不新建。
2. **处置前先清点**：体积、文件数、凭据副本与活 `data/` 的哈希对比，记录进包的处置 README。
3. **`hygiene-audit-*` 只留结论**：分册报告与扫描中间产物（几十 MB 的 JSON）不承担长期责任，
   结论已进代码与 `plan.md`。
4. 本表与包内实际内容不符时，以包内 README 为准并更新本表——本表是索引，不是第二份真源。
