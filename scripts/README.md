# Aervox 仓库脚本工具集 (scripts/)

> 项目文档入口：[文档导航](../docs/README.md) · 开发规范：[贡献指南](../CONTRIBUTING.md)

本目录包含 Aervox 项目的架构守卫、门禁分析、契约验证、领域专项研究套件及基准测试工具。

所有脚本均遵循统一工具链锁定规范。优先使用 `./aervox` 或 `mise tasks run <task>`；下表中的 `pnpm`、`node` 指令需加 `mise exec --` 前缀，或在已激活 mise 的终端中执行。

---

## 1. 架构守卫与门禁 (Guards & Hygiene)

用于保障模块解耦、单向依赖及本地单用户架构不变量：

| 脚本文件 | 对应的测试 | 职责说明 | 执行指令 |
|---|---|---|---|
| `check-banned-identifiers.mjs` | `check-banned-identifiers.test.mjs` | 本地单用户架构守卫，严禁引入多租户隔离概念 | `node scripts/check-banned-identifiers.mjs` |
| `check-host-domain-purity.mjs` | `check-host-domain-purity.test.mjs` | 宿主去领域化守卫，确保宿主不含特定插件领域概念 | `node scripts/check-host-domain-purity.mjs` |
| `check-type-boundary.mjs` | `check-type-boundary.test.mjs` | 类型边界守卫，强制复用 `@aervox/contracts` DTO | `node scripts/check-type-boundary.mjs` |
| `check-dep-hoisting.mjs` | `check-dep-hoisting.test.mjs` | 开发工具集中在根目录声明，独立 Core 与明确白名单例外见[贡献指南](../CONTRIBUTING.md#development-constraints) | `node scripts/check-dep-hoisting.mjs` |
| `check-removable-implementation.mjs` | `check-removable-implementation.test.mjs` | 可移除插件实现守卫，防止外部代码直接引用可移除私有模块 | `node scripts/check-removable-implementation.mjs` |
| `check-tracked-files.mjs` | `check-tracked-files.test.mjs` | 追踪文件卫生守卫，防止大文件、密钥或本地临时文件被提交 | `node scripts/check-tracked-files.mjs` |
| `check-skills-lock.mjs` | `check-skills-lock.test.mjs` | 技能锁守卫，确保 `.agents/skills/` 快照与 `skills-lock.json` 的 `computedHash` 一致 | `node scripts/check-skills-lock.mjs` |
| `import-boundary.mjs` | `import-boundary.test.mjs` | AST 依赖边界分析器，严格保护分层单向依赖架构 | `node scripts/import-boundary.mjs` |
| `check-dependency-audit.mjs` | `check-dependency-audit.test.mjs` | 依赖安全性审计，与 `dependency-audit-exceptions.json` 校验 | `pnpm check:dependency-audit` |
| `ci-scope.mjs` | `ci-scope.test.mjs` | CI 与增量门禁作用域计算器，防止包外输入变更漏选 | `node --test scripts/ci-scope.test.mjs` |
| `check-affected.mjs` | `check-affected.test.mjs` | 极速本地增量代码门禁执行器 | `pnpm check:affected` |

> 快速运行上述全部守卫的单元测试：`pnpm test:guards` / `./aervox test guards`。

---

## 2. 打包与契约治理 (Packaging & Standards)

| 脚本文件 | 职责说明 | 执行指令 |
|---|---|---|
| `export-plugins.mjs` | 遍历 `plugins/`，生成字节可重现的 `.aervox-plugin` 分发包 | `pnpm package:plugins` |
| `plugin-cli.mjs` | 声明式插件开发与本地预检 CLI | `pnpm plugin` |
| `openapi-compat.mjs` | OpenAPI 模式向后兼容性守卫与基线校验 | `pnpm check:standards` / `pnpm update:api-baseline` |
| `docs-governance.mjs` | 文档规范性校验器（稳定 ID、ADR 状态、本地链接/锚点与入站可达性） | `node scripts/docs-governance.mjs` |
| `docs-lint-affected.mjs` | 增量文档格式、术语与一致性检查调度器 | `node scripts/docs-lint-affected.mjs` |
| `doc-inventory.mjs` | 只读文档清单与健康度快照（规模、零入站、大文档、遗留编号） | `node scripts/doc-inventory.mjs [--cr]` |

---

## 3. 原生运行时与工具链 (Native & Rust Tools)

| 脚本文件 | 职责说明 | 执行指令 |
|---|---|---|
| `native-runtime.mjs` | 原生平台能力探测与执行监管 | `mise tasks run native-runtime` |
| `build-native-runtime.mjs` | 原生共享库与可执行体构建包装 | `mise tasks run native-runtime-build` |
| `generate-native-protocol.mjs` | 从原生契约自动生成 TypeScript IPC 协议类型 | `mise tasks run native-protocol-generate` |
| `install-native-tools.mjs` | 为锁定的 Rust 工具链安装格式化与静态检查组件 | `mise tasks run native-toolchain-setup` |
| `native-search-fixture.mjs` | 向量搜索确定性合成测试数据生成 | 供基准测试内部调用 |

---

## 4. 领域专项套件 (Domain Research Suites)

| 目录/套件 | 职责说明 | 关联指令 |
|---|---|---|
| `deletion-fault-testing/` | 跨系统记忆删除故障注入测试引擎与可重现调度器 | `pnpm check:deletion-fault-testing` |
| `memory-deletion-research/` | 记忆删除可验证性与学术复现基准套件 | `pnpm check:memory-deletion` |
| `hls-agent/` | 高层次综合 (HLS) 自主 Agent 研究 CLI 与评测流程 | `pnpm check:hls` / `mise tasks run hls-agent` |

---

## 5. 性能基准与可靠性演练 (Benchmarks & Drills)

| 脚本文件 | 职责说明 | 执行指令 |
|---|---|---|
| `benchmark-core.mjs` | 假 Provider 与内存存储下的流首段可见、取消和采样堆内存基准 | `pnpm benchmark:core` / `mise tasks run core-benchmark` |
| `benchmark-native-runtime.mjs` | 临时 SQLite 上的只读向量、音频预处理与 ZIP 路径对照，不替换生产数据库或索引 | `mise tasks run native-runtime-benchmark` |
| `benchmark-native-search.mjs` | 固定种子合成向量的 TypeScript/Rust 计算与进程 IPC 对照 | `mise tasks run native-search-benchmark` |
| `worker-write-contention-drill.mjs` | 多进程 SQLite 跨进程写锁冲突与退避演练 | `pnpm drill:worker-contention` |
| `run-removability-drill.mjs` | 插件模块物理移除、独立编译、数据保留与恢复全流程演练 | `pnpm drill:removability` / `mise tasks run drill-removability` |
| `desktop-window-ipc-smoke.mjs` | 真实 Electron 窗口与渲染进程 IPC 验收：隔离用户数据、校验 IPC 源码未变、输出证据目录 | `pnpm test:desktop:ipc`（默认模式；`--native-interactive --expected-directory PATH --external-url HTTPS_URL` 额外验真实系统对话框与外部浏览器） |

E2E 入口分三种：`pnpm test:e2e` 一次跑完两个 Playwright project（本地全量自查用），CI 里则拆成 `pnpm test:e2e:api` 与 `pnpm test:e2e:ui` 两个 job——API job 不安装浏览器二进制，所以必须锁定 `--project=api`。

> `desktop-window-ipc-smoke.mjs` **不进 CI**：它需要真实窗口会话与（原生模式下的）系统对话框和锁屏状态，无显示环境或 CI runner 上不可靠，强行接入只会引入 flaky。改动 `apps/desktop/src/main/window-ipc.ts` 后在本机运行；报告里的 `sourceSha256` 会证明被测 IPC 模块就是当前源码。
>
> 前置条件是 `apps/desktop` 的 Electron 二进制已下载（`pnpm install` 会装）；缺失时脚本在加载 Electron 处直接报错退出，不会给出假的通过结果。它**无法**在无图形会话的容器里跑通——这是设计使然，不是缺陷。

---

## 6. 通用辅助模块 (Utilities)

- `source-files.mjs`: 通用源码文件遍历与过滤辅助函数。
- `workspaces.mjs`: `pnpm-workspace.yaml` 解析与包归属判定辅助函数。
- `test-package.mjs`: 按真实 workspace 名称解析测试目标，拒绝无匹配或未声明测试的选择（`./aervox test <pkg>`）。
- `clean-generated.mjs` 清理构建产物与 `.turbo` 缓存，由 `./aervox clean` / `pnpm run clean` 调用。`--dry-run` 预览完整路径。`--native` 增加 Cargo 的 deps/build/incremental/.fingerprint、跨平台目标缓存及 Android Gradle 中间目录，bundle、APK outputs 和目标根的可执行文件继续保留。`--references` 清理已初始化参考子仓的 node_modules，重用时按各自锁定版本安装。所有路径先检查受跟踪文件和符号链接，macOS/Linux 执行前用 lsof 检查打开的输出，Windows 需先停止构建与运行进程。组合预览用 `./aervox clean --native --references --dry-run`。
- `vitest.setup.ts` 随共享 Vitest 配置在测试文件结束时回收 createInMemoryDatabase 注册的临时数据库、模板与 SQLite sidecar，普通 Node 退出另有后备回收。显式 cleanup 会注销对应路径，常规文件数据库由其调用方管理。
- `vendor-chunks.ts`: Vite 构建 chunk 分块共享策略配置。
