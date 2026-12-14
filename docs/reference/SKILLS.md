---
id: AVX-REF-001
---

# Aervox｜思隅 Skill 体系

关联：[架构](ARCHITECTURE.md) · [扩展指南](../how-to/develop-plugin-ui-extension.md) · [.agents 快照说明](../../.agents/README.md)

本仓库把 AI 编码代理可复用的任务指令（skill）作为**按内容哈希固定的 vendored 依赖**维护，
用于约束代理在仓库内的工程行为。skill 不替代 [AGENTS.md](../../AGENTS.md)、[CONTRIBUTING.md](../../CONTRIBUTING.md)
与 [plan.md](../../plan.md) 的协作契约，而是在这些契约之下提供可复用的执行方法。

## 构成

`.agents/skills/` 与根目录 [skills-lock.json](../../skills-lock.json) 配对，当前共 **80 个** skill，来自三个来源：

| 来源 | 数量 | 定位 |
|---|---|---|
| [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | 13 | 界面与视觉设计方向（品牌、落地页、移动端、设计系统） |
| [michael-denyer/pstack-claude](https://github.com/michael-denyer/pstack-claude) | 66 | 工程工作流与质量原则（规划、评审、测试、验证、写作） |
| [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill) | 1 | Apple HIG 界面评审与设计（含 124 页 HIG 原文，支持 Electron/跨平台） |

`pstack-claude` 是 Cursor 版 [pstack](https://github.com/cursor/plugins/tree/main/pstack) 的多 Harness 移植，
**明确内置 DeepSeek Harness（DSH）的工具映射**，因此比原始 Cursor 仓库更适合本仓库。
锁文件的 `source`/`skillPath` 字段记录每个 skill 的来源与上游路径；快照与锁必须同时更新。

## 使用方式

代理在会话中按目录名请求 skill。pstack 在 DSH 上是 **skills-only 集成**：不安装原生 bundle、SessionStart
路由钩子或模型角色表，因此**不会自动接管任务**，需要显式请求。

- 通用工程风格与流程入口：请求 **poteto-mode**，它会按任务分派到对应 playbook 或子 skill。
- 设计方向：请求对应的 taste 技能（如 design-taste-frontend、minimalist-ui）。
- 选择困难时请求 **poteto-help** 获取选择指引。

DSH 与上游工具的对应关系见 [dsh-tools.md](../../.agents/skills/poteto-mode/references/dsh-tools.md)，例如
Read/Edit/Bash → read/edit/bash、Task/Agent → subagent/subagent_fork、AskUserQuestion → ask_user_question。
涉及多模型分工的 arena、interrogate 等需要不同模型族；不可用时据实报告，不要用同一模型重命名冒充多样性。

### 常用入口

| 任务 | 建议 skill |
|---|---|
| 先设计再实现、避免过早定型 | architect |
| 大型迁移或无现成 playbook 的任务 | figure-it-out |
| 理解「怎么工作 / 为什么这样」 | how / why |
| 修 bug、写回归测试 | tdd、principle-fix-root-causes |
| 对抗性评审、找盲区 | interrogate、thermo-nuclear-review |
| 并行探索、覆盖竞态 | swarm、arena |
| 长任务留可审计决策轨迹 | show-me-your-work、figure-it-out |
| 收敛代码质量与写作 | deslop、unslop、no-prose、technical-writing |
| 通用工程原则 | principle-*（类型、边界、根因、验证、幂等、共享状态等） |

## 项目 playbook

`.agents/playbooks/aervox.md` 把本仓库的协作契约接入 pstack 流程：它 `extends: opening-a-pr`，
在提交与开 PR 的步骤上追加分支纪律、`mise` 工具链、门禁命令、`ITER-###` 登记、署名规则与
「把规则编码成守卫」的要求。改动该文件后运行 `node .agents/skills/poteto-mode/scripts/check-playbooks.mjs`
校验：它会在引用的内置步骤失效或 `extends` 指向本版本不存在的 playbook 时失败。
该脚本属第三方快照，不在仓库门禁链路里，因此 `check-skills-lock.mjs` 另外补了一条最小校验：
项目 playbook 的 `extends` 必须指向确实存在的内置 playbook，悬空即报 `unknown-playbook-parent`。

## 维护规则

- **新增或升级 skill**：把 SKILL.md（以及该 skill 的 references/、scripts/ 等附属文件）放入
  `.agents/skills/<name>/`，再在 `skills-lock.json` 登记 source、sourceType、skillPath、computedHash。
  只改一侧会让锁与快照失配。
- **哈希算法**：对 skill 目录递归收集文件（排除 .git、node_modules），按相对路径排序，
  依次将「相对路径 + 文件内容（原始字节）」送入 SHA-256，得到十六进制 computedHash。
- **快照即依赖**：快照与 patches/、.env.example 性质相同，是固定的字节；删除快照会让锁指向不存在的内容。
- **守卫校验**：`scripts/check-skills-lock.mjs` 已纳入 `pnpm check:guards`；改动 skill 后运行
  `node scripts/check-skills-lock.mjs` 自检。下表由守卫自动核对，新增规则时须同步本表。

| 规则 | 拦截的漂移 |
|---|---|
| `agents-readme-total-mismatch` | `.agents/README.md` 声明的总数与锁不符 |
| `documented-source-count-mismatch` | 本文档某个来源行的数量与锁不符 |
| `documented-total-mismatch` | 本文档声明的技能总数与锁不符 |
| `hash-mismatch` | 快照被改但锁未更新 |
| `incomplete-lock-entry` | 锁条目缺 source、skillPath 或 computedHash |
| `invalid-lock-shape` | `skills` 不是对象（含数组、null、字符串） |
| `missing-description` | `SKILL.md` 缺 description |
| `missing-frontmatter` | playbook 缺 frontmatter |
| `missing-name` | `SKILL.md` 缺 name |
| `missing-skill-file` | skill 目录内没有 `SKILL.md` |
| `missing-snapshot` | 锁指向不存在的目录 |
| `name-mismatch` | frontmatter 的 name 与目录名不符 |
| `unknown-playbook-parent` | playbook 的 `extends` 指向不存在的内置 playbook |
| `unlocked-snapshot` | 目录存在但未登记进锁 |
| `unreadable-lock` | 锁文件无法解析 |
| `stale-documented-rule` | 本表列出的规则在实现中已不存在 |
| `undocumented-guard-rule` | 实现里的规则未写进本表 |
| `unsupported-snapshot-entry` | 快照含符号链接等无法计入哈希的条目 |

- **按需加载，不要全量拉入**：整包 `SKILL.md` 的体积远超单次上下文预算，且技能之间体积差异极大
  （既有只写一句话的短指令型，也有近十万字符的长手册）。会话中只应加载当前任务真正要用的那一两个，
  把整包读进上下文会挤掉真正的代码与证据。按名精确请求即可，不需要预读全部技能来做选择。
- **与用户级技能共存**：DSH 同时读取项目 `.agents/skills/` 与用户级 `~/.agents/skills/`，两者并存、
  互不遮蔽。因此会话里看到的技能可能是别处安装的，不一定来自本仓库；判断某个技能是否受本仓库
  的锁与守卫约束，看它是否出现在 `skills-lock.json` 里。
- **文档门禁边界**：`.agents/` 不在文档治理范围内（见 `scripts/docs-lint-affected.mjs` 的说明），
  以免上游快照的历史排版让本地门禁误红；该目录下由仓库自己编写的说明因此改由技能锁守卫核对数量。
- **运行时前提**：快照里的脚本属惰性资产，不会被本仓库的 `tsc`、`Vitest` 或 `Turbo` 收编。依据：
  各包 `tsconfig` 均未包含 `.agents`；`vitest.shared.ts` 的 `include: ['test/**/*.test.ts']` 相对包根目录，
  因此 `poteto-mode/scripts/watch-pr/*.test.ts` 这类快照内测试文件不会被收集；`turbo.json` 也未声明该路径。其中 `poteto-mode/scripts/watch-pr/{watch-pr,ship-pr}`
  以 bun 启动，而本仓库工具链不含 bun，因此 `babysit` 相关的 PR 自动巡检在本仓库不可用；其余 11 个脚本为 node 脚本。
- **许可**：pstack-claude 为 MIT，包含 Lauren Tan、Cursor 与 Michael Denyer 的署名，上游声明见其
  [NOTICE.md](https://github.com/michael-denyer/pstack-claude/blob/main/NOTICE.md)；引入时需保留相应署名。

## 有意未引入

pstack-claude 的以下技能暂未 vendored，避免把仓库做臃肿或引入与工程无关的演示能力：

- statechart：完整的形式化验证工具链（500+ 文件），属独立专项，需要时单独评估。
- ketchup-video、bro：面向个人沟通与演示，不属仓库工程工作流。

`ketchup` 与 `in-your-own-words` 虽偏沟通，但已被 `poteto-mode` 的 autopilot playbook 与
`interrogate` 正面引用；排除它们会留下悬空引用，因此一并引入。
create-formal-verification-skill、maintain-formal-verification-skill 已引入，用于按需生成项目本地的验证技能。
