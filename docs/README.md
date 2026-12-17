---
id: AVX-DOC-001
---

# 文档导航

按当前任务选入口。需要安装和首次运行时，从[从哪开始](getting-started.md)开始；开发与写作规则见[贡献指南](../CONTRIBUTING.md)，迭代排序见[当前计划](../plan.md)。

## 快速入口

| 分类 | 描述 | 入口 |
|---|---|---|
| 📖 教程 | 安装与首次对话 | [从哪开始](getting-started.md) |
| 🔧 操作指南 | 具体工程操作步骤 | [操作指南](how-to/README.md) |
| 📋 参考文档 | 契约、规范与决策 | [参考文档索引](reference/README.md) |
| 💡 解释与研究 | 机制背景与设计取舍 | [解释与研究](explanation/README.md) |

## 按任务查阅

| 要解决的问题 | 入口 |
|---|---|
| 产品面向谁、为什么做、哪些能力在范围内 | [产品需求](reference/PRD.md) |
| 功能应如何表现、怎样验收 | [SRS](reference/SRS.md) |
| 能力做到哪一步、还有哪些阻断 | [需求追踪与发布门槛](reference/REQUIREMENTS_TRACEABILITY.md) |
| 模块职责、参考项目学习和演进取舍 | [架构](reference/ARCHITECTURE.md)、[ADR](reference/adr/README.md)、[能力组合](reference/capability-composition.md) |
| 数据、事务、迁移和删除 | [数据库契约](reference/DATABASE.md)、[迁移演练](how-to/run-database-migration-drill.md) |
| 安装可选 PostgreSQL 并准备、激活或恢复主库 | [数据库操作与限制](reference/DATABASE.md#postgresql-operations)、[数据库插件决定](reference/adr/ADR-034-postgresql-database-plugin.md) |
| 开发或演进 HTTP API | [API 约定](reference/API_CONVENTIONS.md) |
| 执行、取消、恢复与事件流 | [Agent Harness Loop](reference/agent-harness-loop.md)、[流式协议](reference/STREAMING_PROTOCOL.md) |
| 开发插件、Page、Tool 或 UI 扩展 | [扩展指南](how-to/develop-plugin-ui-extension.md)、[插件契约](reference/plugin-config-and-pages.md) |
| 开发插件集合仓与更新主仓引用 | [仓库与兼容边界](reference/adr/ADR-031-first-party-plugin-repositories.md)、[生态标准与身份迁移](reference/adr/ADR-032-plugin-ecosystem-standard.md)、[当前实施](../plan.md#iter-075) |
| 接入微信私聊、QQ 群及运行常驻 Bot | [连接机器人](how-to/connect-bots.md)、[Bot 架构决定](reference/adr/ADR-029-bot-platform-adapters.md) |
| AI 质量、安全威胁、隐私责任 | [AI 质量与安全](reference/AI_QUALITY_SAFETY.md)、[威胁模型](reference/THREAT_MODEL.md)、[数据隐私](reference/DATA_PRIVACY.md) |
| 设计、测试与运行维护 | [交互设计](reference/DESIGN.md)、[测试策略](reference/TEST_STRATEGY.md)、[运行手册](reference/operations.md) |
| 产品定位与当前排期 | [定位决定 ADR-033](reference/adr/ADR-033-assistant-positioning.md)、[当前计划](../plan.md) |

<a id="2-权威顺序与冲突处理"></a>

## 事实源与历史

产品范围由 PRD 定义，可观察行为由 SRS 定义，技术决定由架构与 ADR 说明，机器契约由代码及 Schema 提供。测试和 PR 证明实现情况，不能反向修改需求或法律、安全、隐私承诺；文档冲突按[贡献指南](../CONTRIBUTING.md#documentation)处理。

既有稳定编号用于追溯。已归档的 CR 与退役记录仍见 [Aervox-docs-archive](https://github.com/3yearsZhuang/Aervox-docs-archive)，主仓原 CR-055/057/060/061/062/063 已并入 [ADR](reference/adr/README.md)。架构设计、参考项目版本、许可证与演进研究统一维护在[架构与参考学习](reference/ARCHITECTURE.md#reference-learning)。

已完成的卫生审计及整理前的计划、架构详细证据见[归档包](https://github.com/3yearsZhuang/Aervox-docs-archive/tree/86d3c85d51fbc22e90cabc26736e17ff9b1dadbc/audits/2026-10-23-document-reconciliation)；旧 CR-030 D2 目标 ERD 另见[历史图](https://github.com/3yearsZhuang/Aervox-docs-archive/blob/397d4b4bc924d1315205577ed4fb88a4df2c0619/archive/database-sqlite-erd-cr030-target.md)，现行表结构以 Schema 源码为准。活动计划保留原编号、剩余验收和交付链接，归档不改变需求或发布状态。

第一方根界面与平台装配见 [ADR-025](reference/adr/ADR-025-ui-surface-hosts.md)，第三方界面开放的未决提案见 [ADR-026](reference/adr/ADR-026-ui-surface-open-ecosystem.md)。

## 文档地图

除 `docs/` 外，以下位置也包含面向开发者的文档：

| 位置 | 内容 |
|---|---|
| [apps/desktop/README](../apps/desktop/README.md) | 桌面端（Electron）架构与开发 |
| [apps/web/README](../apps/web/README.md) | Web 工作台开发与技术栈 |
| [apps/api/README](../apps/api/README.md) | API 服务配置与启动 |
| [apps/cli/README](../apps/cli/README.md) | CLI 终端入口使用说明 |
| [apps/worker/README](../apps/worker/README.md) | 后台任务进程的调度模型、数据边界与启动 |
| [apps/mobile/README](../apps/mobile/README.md) | Android 工程构建指引 |
| [packages/core/README](../packages/core/README.md) | Agent 内核独立开发 |
| [packages/contracts/README](../packages/contracts/README.md) | 机器契约事实源：Turn/SSE Schema、DTO 与 OpenAPI |
| [packages/api-client/README](../packages/api-client/README.md) | API 传输层（含 SSE 帧解析）与 Vue composable |
| [packages/config/README](../packages/config/README.md) | 类型化环境变量解析、默认值与启动校验 |
| [packages/diary/README](../packages/diary/README.md) | 日记素材收集、提示词与模板纯函数 |
| [packages/host-agent/README](../packages/host-agent/README.md) | 进程内 Agent Loop 宿主与 SQLite 执行存储 |
| [packages/host-plugin-api/README](../packages/host-plugin-api/README.md) | 第一方插件与宿主之间的装配契约窄口 |
| [packages/host-runtime/README](../packages/host-runtime/README.md) | API 与 Worker 共用的产品宿主组合与执行编排 |
| [packages/live2d/README](../packages/live2d/README.md) | 共享 Live2D 模型资产与构建期拷贝 |
| [packages/live2d/mizuki/README](../packages/live2d/mizuki/README.md) | 默认人格形象 Mizuki 的模型说明 |
| [packages/native-runtime/README](../packages/native-runtime/README.md) | 原生运行时客户端：向量缓存、音频预处理、Activity 租约与进程主管 |
| [packages/observability/README](../packages/observability/README.md) | 结构化日志、指标与审计导出接口 |
| [packages/practice-review/README](../packages/practice-review/README.md) | 判分、间隔重复排期、错题归因与计划生成纯函数 |
| [packages/process-coordination/README](../packages/process-coordination/README.md) | API 与 Worker 跨进程 IPC、唤醒合并与写入压力信号 |
| [packages/repositories/README](../packages/repositories/README.md) | 仓储接口、SQLite/PostgreSQL 实现与数据库基础设施 |
| [packages/schema/README](../packages/schema/README.md) | 表结构真源（Drizzle 表定义） |
| [packages/ui/README](../packages/ui/README.md) | 平台中立的 Vue 组件、工作台 composable 与主题令牌 |
| [packages/ui-host/README](../packages/ui-host/README.md) | 受信根界面表面的加载器与恢复壳 |
| [plugins/README](../plugins/README.md) | 插件生态入口 |
| [plugins/SPECIFICATION](../plugins/SPECIFICATION.md) | 插件构成规范与文件标准 |
| [scripts/README](../scripts/README.md) | 仓库脚本工具集索引 |
| [research/deletion-fault-testing](../research/deletion-fault-testing/README.md) | 异步删除故障注入研究的运行说明与范围 |
| [packages/public](../packages/public/README.md) | 共享静态资源真源（品牌标识与介绍页） |
| [packages/public/aervox-intro](../packages/public/aervox-intro/README.md) | 介绍页静态资源与第三方许可、vendor 校验步骤 |
| [docs/_meta/README](_meta/README.md) | 受控基准 JSON 与引用规则 |
| [artifacts/README](../artifacts/README.md) | 本地证据区的当前清单、处置条件与规则 |
| [.agents](../.agents/README.md) | 第三方 skill 快照与 `skills-lock.json` 的固定字节关系 |
| [Skill 体系](reference/SKILLS.md) | 代理技能栈的来源、选型、用法与维护规则 |
