# `.agents/` — 第三方 skill 快照

本目录与根目录的 [skills-lock.json](../skills-lock.json) 配对：锁文件记录 80 个第三方 skill 的来源仓库、
路径与内容哈希，本目录存放对应版本的 `SKILL.md` 快照。

来源分三族：界面与视觉设计方向的 [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill)；
工程工作流与质量原则方向的 [michael-denyer/pstack-claude](https://github.com/michael-denyer/pstack-claude)
（Cursor 版 [pstack](https://github.com/cursor/plugins/tree/main/pstack) 的多 Harness 移植，内置 DeepSeek
Harness 工具映射）；以及 Apple HIG 界面评审方向的 [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill)
（采用不含 Apple 指南原文的插件版，支持 Electron/跨平台翻译）。选型、用法与维护规则见 [docs/reference/SKILLS.md](../docs/reference/SKILLS.md)。

## 为什么入库

这些不是某个人的本地工具状态，而是**按内容哈希固定的 vendored 依赖**：锁文件声明了期望的
`computedHash`，快照与之对应。删掉快照会让锁文件指向不存在的内容，同事和 CI 也无法复现同一套 skill。
性质上与 `patches/`（pnpm 补丁的固定字节）、`.env.example`（配置的固定形状）相同。

锁文件的 `source`/`skillPath` 用于追溯来源；内容哈希只校验字节，不能代替授权或代码审查。
taste-skill 的 [MIT 许可](licenses/taste-skill/LICENSE) 单独保留；
pstack 的 [MIT 许可与署名](skills/poteto-mode/references/licenses/NOTICE.md) 随快照保留；
apple-design 的 [许可](licenses/apple-design/LICENSE) 与 [原始声明](licenses/apple-design/NOTICE.md)
单独保留，以便技能目录与上游插件版逐文件一致。

## 与另外三个目录的区别

`.workbuddy/`、`.zcode/`、`.commandcode/` 是纯本地工具目录，已在 `.gitignore` 中忽略，不应入库。
本目录**入库是刻意的**，不要按「本地目录」一并忽略或删除。

## 更新方式

新增或升级 skill 时同时更新锁文件与本目录快照，保持 `computedHash` 一致；只改一侧会让两者失配。

本目录是第三方上游快照，不纳入文档门禁、Markdownlint/Vale 或本地排版整理；内容只随上游固定版本与 `skills-lock.json` 更新，许可与来源声明保持随快照保留。
