# Aervox 当前迭代计划

本文件是唯一协调队列，按风险、依赖和当前产品价值排序；编号不随排序改变。维护规则见[贡献指南](CONTRIBUTING.md#plan-maintenance)及[唯一变更编号](CONTRIBUTING.md#change-numbering)。需求与发布状态仍以[追踪基线](docs/reference/REQUIREMENTS_TRACEABILITY.md)为准，已移交只代表对应切片。维护者已要求持续推进整个计划；按依赖执行已有合同下的实现与验证，待定产品路线、ADR 差量、真实环境、用户业务库迁移和发布仍须分别满足各条目的前置，不以单项绿测代替整体完成。

## 1. 当前判断与执行顺序

**当前基线（唯一真源＝gitlink 本身）：** 主仓与两个产品子模块的实际检出提交以 `git ls-tree HEAD packages/core plugins` 与 `git submodule status` 为准，本文件不复制 SHA。历史段落中出现的某个提交是**当时**的验证对象，不代表当前检出版本；需要历史证据时按其中的 PR 与提交号回查。

2026-11-07 当时的合入基线（历史证据，非当前检出）：主仓 `4ae535c7`（[PR #362](https://github.com/3yearsZhuang/Aervox-harness/pull/362)）、Core `208d28ce26de4651a258ef208d21479e22ab315f`、插件 `bad07ef7305c85101c936a99737f67e7940d1f7d`（[集合 PR #12](https://github.com/Aervox-agent/Aervox-plugins/pull/12)）。手机前台对话、学习、人格/日记、系统输入与备份导出已有代码和自动化证据；设备失败回执、导出预算、分享会话身份与删除草稿竞态已修。维护者选择下一阶段聚焦**主动个人助手产品与界面整合**：沿 ITER-053/059/061 先把首页、连续对话、真实建议与行动结果串成一个日常闭环，Android 真机/M0 与签名按 ITER-009 并行接续。主线同版恢复存在已确认的删除历史缺口；[PR #359](https://github.com/3yearsZhuang/Aervox-harness/pull/359) 的统一恢复拒绝已由 `c7ccc736` 合入；所有安装在解析与 SQL 前拒绝恢复。该拒绝防线先于真实数据验收与内测；完整删除事实与安全恢复仍未完成。

共享传输、Attempt、领域事务、Conversation Port、Page 登记代际、LLM/CLI、长期消息及历史分页的既有交付仍保留，但 **ITER-071 尚未完全实现设计**；主线 `f94ebfd6` 及 PR #326/#327/#328/#330/#331/#332/#333 的历史证据由原 PR 保存。下表是接续优先级，规划不代替待决定事项，也不提高 CAP 或发布状态。

**2026-11-02 声明审计接续：** 冻结源码为主仓 `c1af1099`、Core `208d28ce26de4651a258ef208d21479e22ab315f`、Plugins `25bfda3314cc15f635e690d1bd918bb4c640e37d`。35 项 CAP 中，7 项尚无对应产品闭环登记，其余 28 项已有切片或验证证据，完整 CAP 状态仍见[唯一覆盖矩阵](docs/reference/REQUIREMENTS_TRACEABILITY.md)。本次将审计缺口列入本计划，不将未验收等同未实现，也不把 CAP、工具和 ITER 的数量相加。

| 顺序 | 当前目标 | 对应条目与进入下一阶段的条件 |
|---|---|---|
| 接续：恢复拒绝已合入 | 继续补持久删除事实 | [ITER-003](#iter-003)/[010](#iter-010)；主线旧恢复反例已确认，PR #359 已合入解析与 SQL 前统一拒绝；再闭合无正文 deny/tombstone、重开与未知回执。历史硬删安装不能仅靠新记录宣称安全 |
| 当前产品主线，按切片交付 | 整合主动个人助手首页、对话、建议与记录 | [ITER-053/059/061](#iter-053)；设计分支与指标口径已独立复核，第一批 PR #358 和连续会话 PR #361 已合入；第二批首页已由集合 PR #12 与主仓 PR #362 配对合入，全量与浏览器通过；第三批到期复习、知识正文和界面存续期的未知作答请求冻结已由 PR #387 合入，继续未完练习/报告重开与完整来源资格传播。学习是首个可测量域，新增导航不代替真实来源、执行与数据权利 |
| 立即，可按依赖并行 | 消除声明工具无执行接线、模拟 OCR 和附件虚假扫描通过 | [ITER-075](#iter-075) 先兑现真实只读清单工具，再按场景逐个补 8 个工具；[ITER-076](#iter-076) 先拒绝未扫描附件与生产 Mock 回退，真实解析另验；两仓规范已交付不代表工具已可调用 |
| 平台验收并行线，按前置推进 | 将已合入手机端验收为可日常使用的 M0，再准备签名内测 | [ITER-009](#iter-009)；复用产品主线的入口与领域事实，补确定性故障覆盖，普通权限真机和真实 Provider 可并行取证；持久补问、执行中终止及数据保全门槛未通过前不关闭 M0 或发布 |
| 立即 | 交付 Page 配置、资源读取身份及宿主资格观察，继续验收行为缺口 | [ITER-071](#iter-071) 前两批及再审计由 PR #323/#324 合并；[PR #326](https://github.com/3yearsZhuang/Aervox-harness/pull/326) 已合入 GET/reset 身份、资源 I/O 前后复验及静默 Page 观察；剩余资源通道/实时撤权归 [ITER-006](#iter-006) |
| 接续，可按依赖并行 | 闭合删除、撤权、安全恢复及在线运行门槛 | [ITER-003](#iter-003)/[006](#iter-006)/[010](#iter-010)/[011](#iter-011)/[013](#iter-013)；插件升级只推进 [ITER-005](#iter-005) 的必要安全切片。恢复不能先于 deny 账本和水位，性能优化不能先于资源有界 |
| 产品主线的必要服务与接续 | 证明现有个人助手、学习和会话入口真实可用 | 按首个场景收敛本机路径的 [ITER-064](#iter-064)、[033](#iter-033)，CLI [029](#iter-029) 按对应用户路径接续；[015](#iter-015) 必要部署与 [062](#iter-062) 连接验证可并行，Bot 独立运行/恢复在主管能力后验收；再做 [032](#iter-032)/[012](#iter-012) 长会话及索引，[026](#iter-026) 有限评审 |
| 按测量投入 | 消除真实瓶颈和维护成本 | [ITER-017](#iter-017)/[027](#iter-027)/[040](#iter-040)；先固定设备、数据和质量基线，再决定优化或停止，不承诺未测收益 |
| 条件成立后启动 | 扩端、开放生态及研究 | [ITER-016](#iter-016)/[018](#iter-018)/[028](#iter-028)、[019](#iter-019)/[056](#iter-056)、[021](#iter-021)→[022](#iter-022)→[043](#iter-043)；7 项远期能力先由 [ITER-077](#iter-077) 裁决范围；保留决策与环境前置，不挤占当前正确性和产品闭环 |

同一缺口只在对应 ITER 维护；上表用于导航。已有切片、未完成设计、外部环境验收和正式发布分别陈述；不设未经确认的日期、平台顺序或采购承诺。

**本轮接续验证：** 各切片的构建、类型、测试、守卫、依赖审计及远端检查结果由对应 PR 与 CI 保存；负载演练 `NOT CLEAN`、真实环境及全计划未闭合项按各条保留。

<a id="iter-075"></a>

### ITER-075 · 规范已实施，声明工具的实际执行接线待补

维护者已要求按集合仓原 PR #2 完成命名、七分类目录、版本、Registry 与发布门禁的实际实现，决定见 [ADR-032](docs/reference/adr/ADR-032-plugin-ecosystem-standard.md)。依赖已移交的 ITER-073/074。

- **已交付：** [集合 PR #4](https://github.com/Aervox-agent/Aervox-plugins/pull/4) 与 [主仓 PR #352](https://github.com/3yearsZhuang/Aervox-harness/pull/352) 完成目标规范、九个插件迁移、宿主契约/发现/市场/打包同步与空索引 Registry。显式离线身份迁移工具已实现并验证，未操作用户业务库或执行首次真实发布。
- **首个只读工具切片：** `anki_list_providers` 与 `diary_list_styles` 已通过 [集合 PR #14](https://github.com/Aervox-agent/Aervox-plugins/pull/14) 与 [主仓 PR #368](https://github.com/3yearsZhuang/Aervox-harness/pull/368) 配对合入，复用 Core `HostToolRuntime` 与组合 SQL 快照读取真实元数据；不创建 Turn、审批或外部请求。权限按 SQL 快照时点观察，存在并发窗口，不承诺墙钟即时强撤权。

**声明兑现接续：** 仍有 6 个声明工具未找到执行 handler，[安装服务](packages/host-runtime/src/modules/ecosystem/plugins/service.ts)只登记定义，[Core 工具运行时](packages/core/src/host-tool-runtime.ts)过滤未绑定工具并拒绝直接调用：

| 插件声明 | 尚缺执行接线的精确工具名 | 已有能力与保留边界 |
|---|---|---|
| [Anki](plugins/plugins/tool/anki-sync/plugin.manifest.json) | `anki_import_deck` | `anki_list_providers` 已接线；CSV/TSV/JSON 本地导入不等于 OAuth、增量同步、冲突及撤权闭环 |
| [OCR](plugins/plugins/tool/multimodal-ocr/plugin.manifest.json) | `ocr_parse_attachment` | 实际附件解析由 ITER-076 闭合，不能接到 Mock 后宣称完成 |
| [日记风格](plugins/plugins/workflow/diary-distillers/plugin.manifest.json) | `diary_generate_styled` | `diary_list_styles` 已接线；生成复用已有 `styleId` 入口，不另写日记事实 |
| [Home Assistant](plugins/plugins/tool/home-assistant/plugin.manifest.json) | `homeassistant_call_service`、`homeassistant_get_state` | 已有另名 `ha_*` 内置工具，须明确受信映射与参数差异；真实平台验收仍保留 |
| [小米健康](plugins/plugins/sync/xiaomi-health/plugin.manifest.json) | `xiaomi_health_sync_daily` | 已有 `health_get_*` 只读工具；同步写入、厂商账号资格和副本删除须分别取证 |

- **实施与依赖：** 按个人助手场景逐个补写，未接通时显示实际不可用并纠正支持说明。插件 `desktop/web/cli` 声明不等于 `mobile` 可用，新增 mobile 目标须有组合根接线与兼容决定。依赖 ITER-071 工具身份与审批代际、ITER-006/013 权限和撤权、ITER-003 数据删除；不靠开放任意第三方代码补齐第一方工具。
- **退出条件：** 8 个声明分别提供真实调用结果或明确的暂缓/取消决定；已接通项验证实际结果与持久副作用、失败/取消、重复请求，以及停用/换代/撤权后旧调用拒绝。以宿主内置入口替代时须同步清单与兼容决定，不能静默重命名或重复注册。

<a id="iter-071"></a>

### ITER-071 · 执行中，部分实施：共享行为所有权与重复实现整改

维护者已批准 [ADR-030](docs/reference/adr/ADR-030-behavior-ownership.md) 与六批整改方案。此前"消费者均已迁移、完整统一"的表述已撤回，本条只记录**仍然有效的范围与剩余验收**；各批的实现细节、失败与补修过程由 PR 与 CI 保存，不回写为结论。

**已交付（不重复展开）：** 工具 revision 与持久审批绑定、分支请求键贯通 HTTP/插件/领域命令、工作台与桌宠共用待答问题与审批组件、Controller 保存 Turn 与消费游标、模型配置入口统一、实例级 ToolCatalog、HTTP Turn 全路径只消费命令/查询 Port、canonical SQLite 与保守 DDL 比对、术语契约由共享 Schema 派生、共享传输合同覆盖 Fetch 与 Electron IPC、会话长期消息真源。对应交付见 [PR #323](https://github.com/3yearsZhuang/Aervox-harness/pull/323)、[PR #324](https://github.com/3yearsZhuang/Aervox-harness/pull/324)、[PR #326](https://github.com/3yearsZhuang/Aervox-harness/pull/326)、[PR #331](https://github.com/3yearsZhuang/Aervox-harness/pull/331)。

**Page 身份与撤权切片（已合入）：** 配置 GET/save/reset、资源读取与静默观察均绑定 Page 身份与代际，同一 SQL 快照核对插件启用/可用性/生命周期与 capability，返回前复验；失配返回 409 且不改配置、Secret 或审计。静默 Page 按 2 秒串行观察、focus/恢复可见立即复验、本地截止 5 秒，旧文档不因后续授权复活。四种 Bridge 调用逐次复验，不消费观察缓存。

**收尾后的新增整改（2026-11-26 卫生审计）：** 本轮的重复实现整改由 [ADR-035](docs/reference/adr/ADR-035-loopback-endpoint-identity.md) 与下述单点收敛承接，属审计发现而非新范围：`isLiteralLoopbackUrl` 双源且结论相反已统一到 `@aervox/contracts`；SSE 帧解析、凭据脱敏、日记模板标记、集成入参取值助手、四组预设 CRUD 仓储均已收敛到单一实现。

**剩余边界（本条未关闭的原因）：**

- 旧复习缺回执返回 409、旧报告缺可证回执返回 `await_review`；全部主动写者撤权竞态、来源撤权再授权的代际绑定、跨进程自动接管均未完成。
- SQL 快照读取至客户端动作、跨窗口实时撤权、资源代际绑定、完整资源原子发布与 Token 资源通道仍归 [ITER-006](#iter-006)。
- 全链删除与恢复归 [ITER-003](#iter-003)/[010](#iter-010)/[011](#iter-011)。
- 完整文件图的类型依赖 SCC 保留并明确报告；仅精确登记且验证惰性的 Schema 外键运行时环获准，不以目录图无环代替行为解耦验收。

**关闭条件：** 上述缺口逐项有真实入口或等价隔离故障回归，删除旧消费者后完成定向验证与新的 `./aervox ci all`，再核对精确提交远端检查。已有绿测不覆盖后续修订；代码验收不代表生产迁移、真实模型/账号/多设备、移动真机、签名或发布完成。

<a id="iter-076"></a>

### ITER-076 · 拒绝防线已实现，真实附件扫描与 OCR 仍待接线

CAP-012/025、FR-EXT-001/002。生产[内容模块装配](packages/host-runtime/src/modules/knowledge/content/index.ts)未注入真实解析器；旧[默认 OCR](packages/host-runtime/src/modules/knowledge/content/parser-port.ts)返回 Mock 结果，上传曾直接写 `scanStatus=clean`。

- **拒绝防线（已实现）：** 上传保持 `pending`，生产 `ParserRegistry` 移除 Mock 与不支持格式回退；模型附件引用返回 `ATTACHMENT_SCAN_UNVERIFIED` 并在接单前拒绝。解析/删除在写者事务内核对来源，已知及损坏附件回执关联的消息、Memory、FTS、Embedding 与日记拒绝模型使用（保留用户历史）。规范回执原文以有界 256 KiB 重算 SHA-256 摘要，FTS 与自动召回最后快照同步核对本机 `memory_long/auto_recall` 未撤销授权。SQL 到模型请求/投递仍有观察窗口；泛化外部授权、遗失/未链接历史来源仍独立待验，详证见关联 PR。
- **再接真实解析：** 评审允许格式、扫描/解析 Provider、本地与出网边界、许可和预算；生产装配读取实际附件，未配置或失败明确不可用，Mock 仅用于显式测试/演示。低置信识别不得自动计分或更新掌握度。
- **依赖与退出条件：** 联动 ITER-075 工具合同、ITER-064 API/Schema、ITER-003 删除与 ITER-013 资源/取消；CAP-024 文献阅读归 ITER-077。退出须覆盖真实附件、待扫描/恶意/失败、缺 Provider、超限/超时、取消、重试、低置信纠正及来源删除；未通过扫描的附件不进入模型，迟到结果不复活已删内容。

<a id="iter-003"></a>

### ITER-003 · 切片已交付，全链删除与隐私仍待闭合

Memory 清理、独立验证、迟到写拒绝、召回资格及用途闸门已由 [PR #268](https://github.com/3yearsZhuang/Aervox-harness/pull/268)、[PR #258](https://github.com/3yearsZhuang/Aervox-harness/pull/258)、[PR #259](https://github.com/3yearsZhuang/Aervox-harness/pull/259)交付；ARC-06/08、CAP-005/013/027/033。

- **已闭合切片：**
  - **恢复拒绝防线已合入：** [PR #359](https://github.com/3yearsZhuang/Aervox-harness/pull/359) 移除了恢复写入路径；所有安装的 [importBackup](apps/web/src/mobile/native-runtime.ts) 在解析、准入与原生 SQL 前统一返回 `409 BACKUP_RESTORE_HISTORY_UNVERIFIED`，界面禁用恢复并保留导出与普通读写。旧版硬删会话不写删除事实，缺可信历史边界的安装仍须拒绝恢复。
  - **最小化与删除控制切片：** ContextManifest 新写入仅保留白名单请求元数据（[PR #324](https://github.com/3yearsZhuang/Aervox-harness/pull/324)）；删除请求按完整去重目标集合重放、异意图返回 409，JSON 转义覆盖 NUL 身份；完成判据核对受支持的 `memory` 范围、请求/目标 owner 与非空身份。
  - **Worker 尝试代际与原子完成：** 领取回执必填 `attemptCount`，目标更新与请求失败核对当前状态及代际，仓储在同一写者事务内复验全部证明、CAS 完成并写审计，故障注入验证保留。
  - **来源传播与写者准入：** 会话/消息删除同事务清空关联历史 ContextManifest 快照与自由文本原因；Hook 核心 delta 写者事务复用来源检查；来源失效后的普通 fenced `done/error` 与原子终态写者投影为固定无正文元数据（`source_unavailable`），保留实际 Attempt 状态与终态水位。
- **剩余缺口与审计定位：** [删除 Worker](apps/worker/src/deletion-worker.ts) 仍只接受 Memory 范围；未关联历史 ContextManifest 行、跨会话无来源关系、其余派生类别（摘要、日记、附件、缓存、Outbox 与错误副本）、旧事件/正文清洗、未 fenced 兼容写者、非首版本物理删除披露证明及独立账本先行仍开放，恢复继续拒绝。
- **依赖与验收：** 联动 ITER-071 写者门禁、ITER-013 逐帧撤权、ITER-010 deny 账本与 ITER-011 迁移演练；实际开放删除须与无正文 deny/tombstone 同事务提交且不随恢复消失。权威边界见[隐私合同](docs/reference/DATA_PRIVACY.md#privacy-deletion-sla)及[当前限制](docs/reference/REQUIREMENTS_TRACEABILITY.md#42-证据与适用限制)。

<a id="iter-006"></a>

### ITER-006 · 配置与 Page 登记代际切片已补，资源与完整撤权待验收

Page/客户端认证；FND-03、ARC-13，CAP-018/020。Window/source、密码学 nonce、文档会话、全部 Bridge capability、观察到禁用后销毁及 Page 文件启用/symlink 边界已有 [PR #281](https://github.com/3yearsZhuang/Aervox-harness/pull/281)、[PR #283](https://github.com/3yearsZhuang/Aervox-harness/pull/283)；附件 Bearer、ITER-069 合法预检已有交付。

- **接续切片：** PR #324 在配置事务联合检查 enabled/availability/lifecycleGeneration 与 revision/Schema；Page 打开绑定代际，四种 Bridge 调用都查询当前代际和 Page capability，配置返回前再复验。Page 保存另由宿主注入 Page ID，在同一写事务检查当前 `config.write`，预检后能力移除不提交配置或 Secret。每次 Page 登记/资源摘要更新绑定独立持久代际，保存同事务核对；同插件代际撤权再授权/删除再建拒绝旧会话，资源摘要 CAS 不覆盖当前声明。同 ID 换代拒绝旧请求和迟到响应；配置事务竞态及实际旧 Page 调用反例见 ITER-071。
- **下一步：** GET/reset Page 身份已由 ITER-071 补齐，资源文件 I/O 前后资格复验由同条接续；补全实时撤权与资源通道、SQL 至客户端动作、完整资源原子发布和实际平台集成，调用时拒绝与当前能力检查不能证明运行中代码终止或全资源原子撤权。
- **决策前置：** Token 模式下 HTML/嵌套 JS/CSS/图片/Bridge SDK 资源通道，须先决定凭据签发、绑定、期限、轮换、撤销和 Origin 信任；沿用 ITER-063。长期 Bearer 不暴露给插件，不放 URL/日志，不降低认证或 CSP；Page capability 与 scoped sensor grant 分开。
- **验收：** 声明支持的 Web/桌面实际加载及配置操作，覆盖重载、过期/轮换、跨窗口停用、跨插件/来源拒绝、旧会话不能恢复。JSON/SSE/Page/附件均可在合法 Token 模式使用，实际资源和撤权集成证据不能由消息模拟代替。
- **确定性通道探针：** [PR #366](https://github.com/3yearsZhuang/Aervox-harness/pull/366) 已由 `760bb607` 合入真实 Chromium HTML/嵌套资源加载探针；该探针不接生产凭据签发、认证或 CSP，不关闭资源通道验收。
- **审计定位：** 资源 I/O 前后资格核对已实现，剩余是 Page Token HTML/嵌套资源通道、跨窗口实时撤权与完整资源原子发布；分别验证真实资源加载和撤权后的旧窗口/旧资源，不能以调用前拒绝推定整个资源通道完成。

<a id="iter-010"></a>

### ITER-010 · 待实施：控制账本、安全恢复与跨进程续跑

依赖 ITER-002/003/007 的必要切片，ARC-04/06、CAP-007/027/033。Resume 请求/账本覆盖及高水位已有切片，运行中审批续跑不代表跨进程自动恢复；不直接启用旧 Resume Host。

- **先做控制面：** 按[隐私合同](docs/reference/DATA_PRIVACY.md#privacy-deletion-sla)控制操作先取得独立 RecoveryControlLedger 的 durable ack，业务失败由 reconciler 按连续 sequence 幂等补齐；账本不含正文。缺失、验签失败、sequence 缺口、最老备份覆盖不足或水位未追平时，对受影响来源/用途保持 deny。
- **接续次序：** [ITER-003 的统一恢复拒绝 PR #359](#iter-003)已实现防线，已审查合入，不等待完整账本；完整恢复再按“独立故障域/凭据与保留责任 → 单一删除 owner 的账本先行 → 连续 sequence 与业务水位 → 删除/撤权重放 → staging/投影重建 → 零召回与零越权”推进，通过后才解除相应拒绝。控制面首个切片不同时开启自动跨进程续跑。
- **本轮接续：** 账本同键回执原先只比 eventId/eventType，可把另一 target 的请求误报为已完成。现比对完整控制引用、显式时间及规范化 JSON 证明，并发同意图只返回同一 sequence、异意图冲突拒绝；反例和定向证据见 ITER-003。仓储修复不等于账本先行、水位对账或恢复接线，ADR-013 的独立凭据/故障域与当前本地单用户部署仍需明确适配，不能重引租户隔离。
- **有界诊断接续：** `fix/control-ledger-diagnostics` 将一致性检查改为单次只读快照与相邻序列缺口计算，正安全整数以外的持久值拒绝，避免 `Math.max` 展开全部键及按损坏最大序列无限遍历。物化行数和诊断预算见[数据库合同](docs/reference/DATABASE.md)；超预算冲突拒绝，不返回截断的成功报告。真实 SQLite 的边界/损坏/只读反例与控制意图、领域冒烟共 50 项及仓储类型检查通过，最后诊断 15 项独立复验与审查 PASS，`bb914bbc` 的 `./aervox ci all` 退出 0；随后合入主线 `e14ad0da` 的计划证据并复验文档，[PR #363](https://github.com/3yearsZhuang/Aervox-harness/pull/363) 经审查与精确提交检查后已由 `c88fdd57` 合入；仅修内部诊断，账本先行、验签和恢复准入仍未完成。
- **再做恢复：** 旧备份先阻断流量，重放删除/撤权事实和授权期限，验证零召回/零越权后开放；与 ITER-011 的主库/Vault/账本回滚集合联动。续跑、一次性授权/有效期、跨库恢复和保留策略的差量先 ADR。
- **验收：** 缺账本、多工具、跨进程答案/审批、重复接管、旧备份不吞答案或重复副作用；未知结果不盲重放。取消提交后进程退出，过期 CancelRequested 以 fencing 收敛终态并结束重连流。
- **接单切片的保留限制：** ITER-002 的 `subagent_runs` 自身中断恢复及跨进程同幂等键 HTTP 语义尚未验收，纳入接管/恢复故障矩阵；不因 Turn 原子受理已交付而推定这些场景完成。
- **审计定位：** 账本仓储类已有实现，尚缺生产组合根的账本先行与连续 sequence 对账；[恢复派发](packages/host-agent/src/resume-dispatcher.ts)的 opt-in 仅续接已提交结果、默认仍关闭。以真实重启下的答案/审批、水位和旧备份 deny 证明接线，不能靠类存在或进程内补问继续关闭此项。

<a id="iter-011"></a>

### ITER-011 · 基础 staging 已实现，完整版本迁移与演练待完成

ARC-09、CAP-027。ITER-071 已撤旧快照原地恢复、由 Schema 编译目标结构并校验指纹，提供单库 staging/备份/源字节复验/换库/回滚保护；尚未证明所有支持旧版本和整体升级恢复。

- **下一步：** 唯一有序、不可变迁移入口，接线版本 journal/校验和/库外阶段状态；旧原地 helper 已撤下。列、默认、NULL、PK、复合 FK、完整索引及表级 CHECK/STRICT/WITHOUT ROWID 已由 ITER-071 补齐检查，历史版本升级路径仍须逐一演练。明确主库、Vault、控制账本、密钥和状态的备份/回滚集合，证明 API/Worker/后台及未知消费者已停写；维护锁或 `--stopped` 声明不是停写证明。
- **演练顺序：** 停写→验证备份→显式选择数据范围→同文件系统新 staging→完整结构、integrity、FK、行数、索引、FTS 校验→关闭句柄并原子换库→首次写前只读验证→保留回滚包。中断只继续已证明安全阶段或恢复原库，staging 失败源库不变；回滚包按[数据库契约](docs/reference/DATABASE.md#9-cr-030-破坏性迁移)至少保留 30 天或 10 次成功启动。
- **边界与验收：** 每个支持旧版本、失败点、恢复及实际回滚均隔离演练；NULL/重复主键、冲突、坏 JSON、孤儿 FK、行数不符、未知消费者阻断并输出清单，不删除/合并、修改幂等键、选择胜者或补造身份。迁移协调方案先评审，破坏性转换先 ADR；用户业务数据库操作单独验收，不因本计划自动执行。
- **审计定位：** [通用 staging](packages/repositories/src/migration/schema-staging.ts)仍是单库且由调用方提供停写证明；通用版本 journal、整体备份集合和恢复接线沿本条补齐。插件身份专项迁移已有独立 journal/recovery，不将其重复列为无实现，也不以专项工具替代全部版本升级演练。

<a id="iter-013"></a>

### ITER-013 · 进行中：有界运行、逐帧撤权与完整排空

ARC-05/12、FND-05/06/09，CAP-007/018。依赖 ITER-002/008 必要切片，与 ITER-071 生命周期和配置收口协同；先观测后定参数，跨进程通知/新隔离边界先 ADR。

- **已交付：** [PR #316](https://github.com/3yearsZhuang/Aervox-harness/pull/316) 实现单读取/写入执行者、Hub 唤醒合并、终态/高水位同快照、分页重放（单页 256 行/256 KiB data 前缀）与连接限时；[PR #317](https://github.com/3yearsZhuang/Aervox-harness/pull/317) 共享默认 20 秒 Worker 关闭预算。逐帧删除切片（[PR #324](https://github.com/3yearsZhuang/Aervox-harness/pull/324)）在建流与逐帧发送前检查当前来源状态。
- **Home Assistant 读取切片：** [PR #369](https://github.com/3yearsZhuang/Aervox-harness/pull/369) 绑定原连接/实体策略、来源版本与租约 epoch 进行条件缓存写入，失配拒绝旧读取；仅覆盖单实体读取，同步、事件订阅与外部服务副作用仍待验收。
- **Worker 委托与共享模型流：** 显式 `AERVOX_LOOP_DISPATCH=worker` 的初始委托已移入 [delegated-turns 专用 Job](apps/worker/src/turn-consumer.ts)（[PR #360](https://github.com/3yearsZhuang/Aervox-harness/pull/360)，默认并发 2、上限 8）；Node Host 组合根持有单一[上游模型资源 owner](packages/host-runtime/src/modules/ecosystem/llm/model-resources.ts)（默认 4、范围 1～32），超额立即拒绝不排队，取消未结束清理仍占容量。仅覆盖单进程配置模型流，不含 SSE 连接、Embedding/探针、DSH/headless 或跨进程总量。
- **审计定位与下一步：** [来源可见查询](packages/repositories/src/repositories/sqlite/conversation/source-visibility.ts)尚不覆盖完整同意与授权修订；[事件存储](packages/repositories/src/repositories/sqlite/conversation/stream-event-store.ts)仍允许至少一条超单页字节预算的历史事件。继续补完整逐帧授权/同意版本、全局并发流限额、全部写者 drain、跨进程终态与累计预算策略。详细验证证据由各 PR/CI 保存，历史样本见[原计划](https://github.com/3yearsZhuang/Aervox-docs-archive/tree/86d3c85d51fbc22e90cabc26736e17ff9b1dadbc/audits/2026-10-23-document-reconciliation/reading/plan.md#iter-013)。

<a id="iter-005"></a>

### ITER-005 · 原子激活切片已交付，升级恢复仍待完成

FND-02/04、CAP-020，依赖 ITER-004/063，遵循 [ADR-028](docs/reference/adr/ADR-028-plugin-atomic-activation.md)。缺包保护、预检/解压配额、独立资源准备、短事务激活、失败保留旧版及原始归档导出由 [PR #283](https://github.com/3yearsZhuang/Aervox-harness/pull/283)交付。

- **当前必要范围：** 各分发入口预检/写入/注册/切换失败与崩溃恢复，旧 Config/Secret/授权不丢失，全部声明入口可用、配额有界、重试幂等；同源码导出字节/校验和可重现。与 ITER-071 Catalog 原子登记协同，不把 SQLite 事务当文件系统跨介质原子保证。
- **后续按需求推进：** 运行失败自动回退、复杂配置迁移、旧资源自动回收；升级/卸载及迁移语义先 ADR，既有安全升级合同仍须通过。不将该切片升级为整个插件生态发布完成。
- **审计定位：** [资源原子发布](packages/host-runtime/src/modules/ecosystem/plugins/bundle-store.ts)已有文件/目录 fsync、不可变 generation、事务 CAS 和未知激活回执保护；本次主要补所有分发入口的故障/崩溃恢复取证，不能将已有原子激活算成无实现。自动回退、复杂配置迁移和旧资源回收继续按上述后续范围评审。

## 4. 现有产品闭环与交付

维护者选择以主动个人助手产品与界面整合作为下一阶段主线。首页应让用户看见正在做的事、下一步和实际结果；连续对话保留“发送→流式结果→补问/审批→重启后读取→删除/导出”的真实状态。学习能力作为首个可测量域保留事实真源，先证明一个日常闭环，再按证据扩展生活/工作来源、长会话及额外命令；真实外部账号/设备和发布分别取证。

<a id="iter-053"></a>
<a id="iter-059"></a>
<a id="iter-061"></a>

### ITER-053/059/061 · 第一方界面切片已交付，产品场景待验收

- **ITER-053：** 前端体验与跨端连续对话已有 [PR #260](https://github.com/3yearsZhuang/Aervox-harness/pull/260)、[PR #275](https://github.com/3yearsZhuang/Aervox-harness/pull/275)；历史抽屉已有 ITER-064 持久分页。第二批首页四个真实入口、常驻输入、按会话身份保留草稿与分页接续已由 PR #362 配对合入。其余实时面板接线、真实模型和跨端用户操作闭环继续验收；移动真机按 ITER-009 的平台/运行位置决定后取证。
- **ITER-059：** 陪伴界面、最近会话和固定入口由 [PR #276](https://github.com/3yearsZhuang/Aervox-harness/pull/276) 交付，桌面经典布局/移动陪伴由 [PR #306](https://github.com/3yearsZhuang/Aervox-harness/pull/306) 对齐；仍须验证学习记录推荐来源、真实模型及设备行为。
- **ITER-061：** companionName/userAddress 与旧字段迁移由 [PR #279](https://github.com/3yearsZhuang/Aervox-harness/pull/279) 交付，按维护者决定移除素简文档界面；命名与身份分层保留，服务端统一身份、真实模型/实机仍未验收。

以上原编号分别承接剩余，ITER-071 先修 Controller/问答/观察缺口，各 surface 保留布局。

#### 主动个人助手整合：下一阶段主线

**首个闭环建议：** 用户交代一件具体事 → 必要澄清 → 可用产出或明确下一步 → 用户确认采纳/继续修订 → 重开后回到原会话。复用现有文本、补问、流式结果、复制和持久历史；学习建议作为首个有结构事实的主动切片，不先依赖日程、全域观察、后台运行或新任务引擎。

| 批次 | 归属与最小交付 | 退出条件 |
|---|---|---|
| 第一批：已合入 | ITER-061/053；[PR #358](https://github.com/3yearsZhuang/Aervox-harness/pull/358) 保留 `docs/assistant-vision` 的 6 个提交并完成独立审查，对齐助手身份、首页目标、学习域追踪、指标及实验口径；静态"朝夕"标明模拟来源并在手机/桌面复验 | PRD/SRS/DESIGN/追踪一致；CAP/FR/AC 不重编号；文档与静态演示不构成第二/三批界面交付 |
| 第二批：首页与连续会话已配对合入 | ITER-053/061；`proactive-ui` 补"接着上次""今日""记录""日记"四个真实入口，保留角色、常驻输入及按会话身份的草稿；列表逐页读取，首 100 条之外的 selected 由只读 GET 找回；Android 学习面板由组合根注入，普通 Web 由 `focus-mode` companion 扩展提供入口。手机接缝归 ITER-009，领域/接口差量归 ITER-064 | 从首页找到原会话、完成澄清/产出并回看；刷新不造新 Turn；执行/待回答/待审批/未知受理状态可区分，切会话保留草稿；空数据、缺模型、失败、取消、短屏/IME/返回及读屏均可完成核心操作 |
| 第三批：到期复习已合入，其余场景接续 | ITER-059/053；"今日"只用真实到期复习、未完练习和当前会话状态，每项说明来源与出现原因并可忽略。[PR #387](https://github.com/3yearsZhuang/Aervox-harness/pull/387) 交付"到期项→知识正文→用户自评→完成回执/下次日期→首页刷新与完成历史重开"，并冻结界面存续期间的未知自评/作答请求与原幂等键 | 建议进入原领域操作并按持久回执更新结果；自评与题目判分分别表达，不把模型推断当任务事实；加载/失败/未知不显示为已完成；来源删除/撤权/停用后不可继续显示或执行 |
| 第四批：可用性与真实帮助验证 | ITER-059/061；固定源码、Provider/权限和界面能力，先用隔离样例验证，再拟定小样本连续使用观察。平台真机/M0 由 ITER-009 平行验收，恢复阻断由 ITER-003/010 先关闭 | 核对用户是否得到可用结果、接续入口是否减少卡点；保留失败、修订/拒绝、成本与数据权利证据；可用性记录不能代替受控实验或发布 |

**首页信息架构：** 首页展示角色、当前会话、常驻输入及真实领域入口；会话页承担新建、查询、历史与管理；学习页暴露已实现的练习/错题/复习/报告；日记页提供按需生成和往期读取。模型、人格、数据与系统能力集中在设置，附件/语音/复制/朗读靠近对应操作。手机保留 Material 3 四卡和大角色，原生 `pluginDefinitions=[]` 保持，学习面板由受信 App 组合根注入；普通 Web 的学习入口由 `focus-mode` 的 companion 扩展提供，两端装配分别验证。

**第三批剩余（本条未关闭的原因）：** Focus 未完练习恢复与两端报告重开仍未接线（报告 API 已有，但共享 `PracticeStorePort` 缺读取方法，两端报告仅在内存）；跨崩溃未知意图、完整跳过流程、完整 provenance/撤权传播、用户效果与真实模型仍开放。界面存续期已冻结含耗时、提示、时区的完整作答请求快照与原幂等键，未知回执不换键或重复计分；来源状态不等于外部 Grant，自动建议派生保持关闭。

**指标与实验：** "每周有效帮助会话数"须先在指标字典明确版本与成功判据：真实请求、可用产出/下一步及用户确认采纳，多轮修订去重。模型 Completed、页面打开、复制和未解决的继续对话不自动算成功；WELS 保留为学习域子指标，旧数据不混算。首轮用人工核对的小样本定位卡点，不新建分析数据责任；EXP-004 首轮对照固定 Provider/权限/能力，仅比较接续入口与可解释建议，长期记忆由 EXP-002 单独检验。

**人格形象（已合入）：** Mizuki 是当前唯一默认及内置可选形象。共享渲染、三个第一方界面与桌面引导已删除默认占位组件、样式、导出和降级链；人格设置支持可选 Live2D 绑定，运行按实际激活修订解析，失效引用保留并显示 Mizuki。HTTP/native/client 同步字段与确切修订读取，无 SQL 迁移；桌面保存不自动启用，手机按保存回执启用确切修订，失败保留已保存回执并单独重试。

**首次配置（已配对合入）：** 旧桌面引导重组为共享四步配置，真源迁入 `plugins/surfaces/panels-ui`，Electron、Web 与显式 mobile 由组合根接入。保留实际激活的人格形象、已完成标记、首次明确跳过和回放退出；回放只隐藏已挂载 Surface，保留原会话、草稿和未确认请求所有者。Android 模型步骤注入已有原生设置并消费真实配置回执，不调用未接线 HTTP LLM 配置；原生接缝仍归 ITER-009。

**实施依赖与范围：** 共享 Controller、Client、历史和领域事实继续复用，界面不直接写仓储或复制调度器。第一方 UI 修改走集合仓/主仓配对 PR；声明工具先做 ITER-075 的只读清单接线，附件进入模型前先满足 ITER-076。安全修复与产品设计可并行，恢复拒绝未闭合前不开始真实用户数据验收；后台主动、跨端同步、Shizuku、第三方 UI 和广泛外部连接按各自前置推进。

**各批交付索引：** 第一批 [PR #358](https://github.com/3yearsZhuang/Aervox-harness/pull/358)；第二批 [主仓 PR #362](https://github.com/3yearsZhuang/Aervox-harness/pull/362) 与[集合 PR #12](https://github.com/Aervox-agent/Aervox-plugins/pull/12)；第三批 [主仓 PR #387](https://github.com/3yearsZhuang/Aervox-harness/pull/387) 与[集合 PR #16](https://github.com/Aervox-agent/Aervox-plugins/pull/16)；配套 [PR #361](https://github.com/3yearsZhuang/Aervox-harness/pull/361)、[集合 PR #11](https://github.com/Aervox-agent/Aervox-plugins/pull/11)、[PR #389](https://github.com/3yearsZhuang/Aervox-harness/pull/389)、[集合 PR #18](https://github.com/Aervox-agent/Aervox-plugins/pull/18)。冻结提交、配对 SHA、失败与复验过程由这些 PR 与 CI 保存。

<a id="iter-064"></a>

### ITER-064 · 进行中：历史 API 契约按用户路径收敛

CAP 与合同遵循 [API 约定](docs/reference/API_CONVENTIONS.md)，依赖 ITER-063 的共享声明、认证与兼容门禁。2026-10-15 基线 147 条，现剩 **116 条**；唯一明细是[实际路由例外](apps/api/test/fixtures/openapi-route-baseline.json)，不刷新基线隐藏遗漏。第三批学习闭环补齐 `GET /v1/knowledge-items/{knowledgeId}` 的共享响应并移除其精确例外。

- **顺序：** 先隐私/配置/插件及技能写入口，再补当前会话详情/历史、作答/分支入口和 CLI 所需接口，随后内容/学习/主动模块剩余分组。ITER-071 的鉴权与原子性修复不等待全部历史路由清零。
- **验收：** 精确方法/路径、稳定 operationId、请求与成功/错误 Schema、认证、真实请求和旧客户端行为；新增遗漏/扩大豁免被拒绝，每补一个删除其精确例外。JSON 共享端点不改变 SSE/文件/二进制协议，破坏性变化单列迁移决定。
- **已交付切片：** 持久历史读取（`GET /v1/sessions/{sessionId}/history` 与 headless Client，显式分页、单页默认 20/最多 50，超限返回 422）、`GET /v1/sessions` 共享分页与已有身份只读 GET、插件列表/启停/授权 7 接口（[PR #332](https://github.com/3yearsZhuang/Aervox-harness/pull/332) 等）、LLM 配置/探测/Preset 7 接口（探测截止贯通正文读取，固定错误消息不泄凭据）。
- **剩余产品责任：** Neo 生命周期；分支来源、完整删除、布局恢复、大图性能；反馈读取预算、回答版本关联和复核队列。图读取行数预算不证明 SQL 排序时间或单布局字节有界；offset 与 cursor 均非固定快照或完整导出。

| 已合并切片 | 保留行为与数量 | 证据 |
|---|---|---|
| 隐私/偏好 8 接口 | 宿主身份审计、默认偏好/版本、删除去重与 202；147→139 | [PR #298](https://github.com/3yearsZhuang/Aervox-harness/pull/298) |
| 插件配置 5 接口 | Schema 深度、revision CAS、Secret 脱敏、generation 不变；原已有声明，不减少例外 | [PR #311](https://github.com/3yearsZhuang/Aervox-harness/pull/311) |
| 基础技能 7 接口 | 整数旗标/信封、204、所有权/只读、归档写前冲突、取消提交门禁；139→134 | [PR #314](https://github.com/3yearsZhuang/Aervox-harness/pull/314) |
| 会话分支 8 接口 | 201/软删 200、必需 JSON/null 布局；图迭代去重/断连，超限 422；134→126 | [PR #315](https://github.com/3yearsZhuang/Aervox-harness/pull/315) |
| 质量反馈 2 接口 | actor 取认证上下文、剥离旧 body.actorId、写前拒绝重复查询；126→124 | [PR #318](https://github.com/3yearsZhuang/Aervox-harness/pull/318) |
| 插件管理/授权 7 接口 | 撤权 SQL 绑定 grant ID 与插件 ID、保留完整插件行与 204/200；124→117 | [PR #332](https://github.com/3yearsZhuang/Aervox-harness/pull/332) |
| 知识正文 1 接口 | `GET /v1/knowledge-items/{knowledgeId}` 共享响应；117→116 | [PR #387](https://github.com/3yearsZhuang/Aervox-harness/pull/387) |

历史验证过程与失败修复见各 PR/CI 及[原计划](https://github.com/3yearsZhuang/Aervox-docs-archive/tree/86d3c85d51fbc22e90cabc26736e17ff9b1dadbc/audits/2026-10-23-document-reconciliation/reading/plan.md#iter-064)。

<a id="iter-033"></a>

### ITER-033 · 确定性切片已交付，真实 Provider 与代际接续待评审

CAP-002/007、本地模型基础设施。Core Provider 与本地 Driver 的统一目录、配置/能力接线、Faux 取消/故障、stop reason/usage 落库及通用 ModelRuntime DTO 由 [PR #282](https://github.com/3yearsZhuang/Aervox-harness/pull/282)交付；原 `Llama*` 别名/driver 元数据与完整可移除性仍需复核，不能据夹具宣称真实 llama 可用。

- **下一步：** 先与 ITER-071 统一协议、配置、单次生成的最终输出和预算；固定真实 Provider 验证取消/故障/就绪及完整对话闭环，再补注册 generation 的宿主失效消费、跨 Provider 上下文交接和实现移除演练。用同一 Fake/Replay 轨迹对照终止语义与 usage 分账，新增兼容端点只注册声明，不改执行器/路由。
- **边界：** 依赖 ITER-008 制品/进程安全；Driver 缺省 unavailable，受限本地任务不得静默转远程。新增远程 Provider、制品信任或两栈持久语义改变先 ADR，不建第二注册真源；标准测试桩关联 ITER-040，Core 零运行时依赖保持。
- **本轮目录修复：** 外部输入、getter/list 与工厂共享可变描述符，原本可不递增 generation 就改变能力与本地声明；同 ID 不带工厂重登记还会沿用旧 handler。4 项回归先红后绿，现由注册表持有独立快照、冻结内建种子，并随新登记替换工厂；custom 缺工厂拒绝，内建协议按新声明创建。定向目录 11 项通过；不取消旧实例或在途请求，真实 Provider 与宿主失效消费仍未整体验收。

<a id="iter-029"></a>

### ITER-029 · 执行中：连接版 CLI 补齐现有会话闭环

`@aervox/cli` / `siyu` 只消费本机 API 与 `@aervox/api-client/transport`，CAP-002/007/020。单次/TTY 连续会话、事件补读/终态、诊断、配置读写、JSON/JSONL、Token/幂等、审批/补问/有界取消已由 [PR #308](https://github.com/3yearsZhuang/Aervox-harness/pull/308)、[PR #319](https://github.com/3yearsZhuang/Aervox-harness/pull/319)交付。

- **下一步：** 基于 ITER-064 的持久历史分页，完成真实模型下的跨客户端/API 重启接续与平台矩阵。学习/复习、记忆专用命令、独立运行另验，不扩大首个连接版为独立宿主；不增 Schema、中心服务或第二执行栈。
- **本轮历史入口：** `sessions history <ID> [--limit 1～50] [--cursor …]` 只请求显式一页，JSON/JSONL 保留共享 DTO；TTY 区分有效输入、未完成前缀和只读/隐藏记录并清除控制序列。采用共享 Session 参数校验，支持中文及带斜杠的已有 ID；不创建/取消 Turn、不自动重试或改变上次执行回执。安装制品连接真实 API/文件 SQLite，跨 API 重启及清理在线行后的分页/隐藏读取另验。
- **本轮模型配置入口：** 共享 headless LLM Client 供 CLI 与 Vue 使用；`models` 提供目录、配置、连接探测及 Preset 管理，配置从文件读取，密钥可经环境变量注入，输出仅白名单字段和去除凭据/查询的 URL。省略 apiKey 仍按旧合同清空，命令不存本机模型密钥；不把模拟探测当真实 Provider 验收。
- **验收与边界：** 打包产物+真实 API/文件 SQLite，非交互不自动批准，观察超时/失败不取消已受理回合，中断有界取消；共享包不反向依赖 CLI。列表 limit 有界、offset 安全整数，只翻用户指定页，offset 非快照；不当完整导出。
- **证据：** 重启后 102 个临时会话的默认/末尾/空页和接续、全量及远端检查通过；不等于真实模型/正式平台发布。首次无退出码及旧依赖失败保留在[原计划](https://github.com/3yearsZhuang/Aervox-docs-archive/tree/86d3c85d51fbc22e90cabc26736e17ff9b1dadbc/audits/2026-10-23-document-reconciliation/reading/plan.md#iter-029)及 PR。

<a id="iter-062"></a>

### ITER-062 · 自动化切片已移交，真实 Bot/部署验收待环境

第一方文字适配器、连接代际、持久队列与来源隔离由 [PR #284](https://github.com/3yearsZhuang/Aervox-harness/pull/284)交付，决定见 [ADR-029](docs/reference/adr/ADR-029-bot-platform-adapters.md)。保留原条目承接剩余，避免在“已移交”表中隐藏。

- **下一步与验收：** 在可用账号/环境下分别验证微信扫码/配对/连续对话、QQ/NapCat 多成员隔离与重连、独立宿主/关闭窗口后运行、Linux 重启恢复；真实模型与平台连接分别记录，依据[接入指南](docs/how-to/connect-bots.md)。缺环境保留未验，不把模拟协议替代实证。
- **边界：** 连接验证可与 ITER-015 必要部署切片并行，独立运行/重启恢复依赖其主管能力及当前授权/恢复门禁；缺 Bot 账号不阻断本机产品交付。回退先停适配器，未知结果不盲重发，不能扩大来源权限或把连接成功当回答成功。

<a id="iter-015"></a>

### ITER-015 · 主管切片已实现，安装升级与分发待评审

ARC-13、CAP-001/018/027。[PR #272](https://github.com/3yearsZhuang/Aervox-harness/pull/272)已有原生主管切片；完整 API/Worker/模型归属、数据目录、端口、Token、版本、就绪与退出仍须整体验收。

- **依赖：** ITER-006/008 与 ITER-011/013 必要门槛，新主管差量先 ADR；与移动运行位置决定协调，不因现有 Helper 自动认可部署方案。
- **验收：** 干净用户目录安装、升级、中断、端口占用、磁盘满、异常退出及卸载保留数据；签名/公证/平台实机矩阵独立记录。ITER-008 的 ETag/If-Range 持久化、磁盘/时长及就绪分级剩余先核对发布所需范围，不能以下载或 HTTP 200 证明模型可用。

<a id="iter-032"></a>

### ITER-032 · 基础投影已交付，长对话保真与真实摘要待评审

CAP-002/005/007，对话质量基础设施。[PR #281](https://github.com/3yearsZhuang/Aervox-harness/pull/281)已有保真事实输入、可注入摘要器、Base 后加载历史、字符预算、零尾部及空摘要拒绝；规则裁剪仍明确“未生成摘要”。

- **下一步：** 先评审必须保真的目标、未解决错因、偏好、承诺与来源，再接产品权威事实加载及真实摘要 Provider；涉及对话契约差量先 ADR。真实摘要默认关闭，不伪造压缩后记忆；最终窗口与 ITER-007/033 协同，测量归 ITER-017。
- **验收：** 固定长对话的事实/来源可追溯，超大工具组不破坏调用/结果配对，最终输入+预留输出不超窗口；每次模型可见投影可从权威历史重建，展示与持久历史分离，旧响应不覆盖终态。压缩不是删除，原文/摘要/索引受 ITER-003/010 全链门槛约束。参考[架构历史来源](docs/reference/ARCHITECTURE.md#upstream-20260929)及[压缩边界](docs/reference/ARCHITECTURE.md#1342-pi收敛核心职责让阻塞失败可见)。
- **审计定位：** [生产执行装配](packages/host-runtime/src/modules/companion/conversation/agent-executor.ts)仍调用无 summarizer 的规则压缩，[Core 上下文构建](packages/core/src/context-builder.ts)明确报告未生成摘要；权威保真事实加载与真实摘要 Provider 尚需接线，以真实长对话的事实/来源保持和失败降级关闭，不能只凭字符裁剪或注入接口存在宣称摘要完成。

<a id="iter-012"></a>

### ITER-012 · 待实施：索引生命周期与可切换投影

ARC-08、CAP-005/026。依赖 ITER-003 删除/召回资格，错误 SQL 可独立修；不恢复旧隔离列。

- **下一步与验收：** dirty/reindex、来源修订、模型/维度版本和可选旧列回填；投影切换/模型版本先评审。故障可追平、A→B→A 切换、资格零越界；固定中文语料单列 Recall@K、空间及重建成本，性能收益归 ITER-017 测量。
- **审计定位：** [向量补齐](apps/worker/src/embedding-migration.ts)按模型 ID 扫描 `e.id IS NULL`，尚无完整来源修订失效重建。补来源修改后旧投影失效、故障追平及模型/维度切换反例；现有 FTS/向量查询和补齐基础不等于生命周期完成。

<a id="iter-026"></a>

### ITER-026 · 已有实现待评审：第一方学习插件边界

S1～S7 及评审修正由 [PR #250](https://github.com/3yearsZhuang/Aervox-harness/pull/250)实施，决定见 [ADR-016](docs/reference/adr/ADR-016-base-boundaries.md#cr-060)，CAP-002/007/016；本条做有限验收，不启动新一轮全宿主改写。学习闭环保留主仓事实真源，`plugins/focus-mode` 不转自选模块，不改 CAP-003/004/006 端点。[ITER-073](#iter-073) 与已接受 [ADR-031](docs/reference/adr/ADR-031-first-party-plugin-repositories.md) 允许 `plugins/` 集合仓整体以固定提交 submodule 挂回原路径，修订原源码托管限制；P0、默认构建与宿主数据责任保持。

- **复核：** 宿主纯净性零违规/零豁免，删除插件实现后三相移除演练与 Web/桌面组合根 typecheck 通过；组合根注入补独立渲染证据。插件禁用无专属请求/工具，旧配置一次迁入 pluginState 不丢失；安装记录/配置/数据管理保留，插件 id 唯一、历史别名全删。
- **兼容与产物：** 通用状态/metadata/流事件/槽位/设置/Composer/工具/路由接缝保留，Core 不含产品提示词/刷题工具；分发只含 manifest/config Schema/SKILL 且 SHA-256 可重现，协议或公开类型破坏性差量按 ADR-016 维护。ITER-071 的端口/DTO/事务剩余由其修复，本条不重复登记。
- **本轮隔离演练：** 精确提交 `4e0e7f39` 在独立临时克隆完成 seed/absent/restored 三相物理移除，0 缓存冷构建分别 21/18/21、Web/桌面类型依赖图 28/22/28 个任务通过；53 个源码/锁文件逐字节恢复、克隆工作区干净。宿主纯净性 470 文件零命中/零豁免、3 个可移除试点通过；数据夹具仅证明 Memory 保留/查询/导出/软删、通用工具、模型文件与 Unavailable 驱动，不涵盖 focus 旧配置迁移、禁用零专属请求、独立 UI 运行或真实模型，不能据此关闭整个 ITER-026/033。

<a id="iter-072"></a>

### ITER-072 · 进行中：FlowCampus 第一方校园规划插件（课表与导入切片已完成本地验收）

基于 ADR-030/031/032 迁入第一方受信插件 `ap-tool-flowcampus`（集合 `plugins/tool/flowcampus`），依赖 ITER-026 插件生命周期、ITER-053 界面接缝与 ITER-009 Android 原生接线。

- **已交付：** 确定性下一站/出发时刻/空档任务预算、具体日期日程/地点/手工路程维护、复用宿主配置 SQLite/Schema/revision CAS/生命周期代际、停用/缺包保留数据及独立导出卸载；课表与导入接续（1.1.0）支持周课程、隔周/跨日、单次调整及有界 CSV/ICS 预览导入。详见[插件契约](https://github.com/Aervox-agent/Aervox-plugins/blob/main/plugins/tool/flowcampus/README.md#数据与并发)。
- **证据与剩余：** 首批交付 [PR #347](https://github.com/3yearsZhuang/Aervox-harness/pull/347)，课表与导入配对合入 [集合 PR #20](https://github.com/Aervox-agent/Aervox-plugins/pull/20) 与 [主仓 PR #391](https://github.com/3yearsZhuang/Aervox-harness/pull/391)（前置引导 PR #389、删除恢复 [集合 PR #19](https://github.com/Aervox-agent/Aervox-plugins/pull/19) / [主仓 PR #390](https://github.com/3yearsZhuang/Aervox-harness/pull/390)）。真实高德、定位、系统通知、原生独立端插件存储接线与签名发布仍开放。

## 5. 有证据再投入的性能与维护工作

<a id="iter-017"></a>

### ITER-017 · 待评审：统一测量与收益决策

FND-07/08/10、ARC-05/08/12。依赖 ITER-013 的正确性和指标；依据 [ADR-024](docs/reference/adr/ADR-024-native-runtime-boundaries.md)测量代码搜索、向量端到端、三平台活动 Helper 与计算隔离。[PR #272](https://github.com/3yearsZhuang/Aervox-harness/pull/272)已有有界搜索、向量对照、活动 Helper、音频/插件 Worker 及 Cargo/IPC 收敛；ITER-071 另补语义差分与资产归属，不据此宣布生产收益。

- **下一步与验收：** 同设备同数据报告 P50/P95/P99、失败率、内存、质量，分别决定 Prompt/压缩、SQLite 竞争、topK、隔离及资产缓存投入；未达收益门槛就停止，不为表面速度扩大 SQLite 测试并发。生产索引迁移、签名、真实权限/设备单独取证。
- **本轮受控基线：** 在独立克隆 `4e0e7f39`、同一 Core 构建摘要下复跑 large/small-chunks 各 5 样本，均退出 0。macOS arm64 开发机首段 P50/P95 分别 31.575/32.546 ms 与 50.974/52.067 ms，取消 P95 53.662/52.353 ms，最大提交批次 3840/80 B；写入点采样堆峰约 7.54～9.00/7.82～8.91 MB。仅 Fake Provider/内存存储、小样本且非独占机器，不作为真实模型、生产收益或完整内存峰值证明，不新增性能阈值。

<a id="iter-027"></a>

### ITER-027 · 待评审：SQLite 写竞争与后台退避

ARC-05/FND-07，依赖 ITER-002 Outbox 归属、ITER-013/017 指标。IPC 唤醒、写压退避和连接自愈已实现，真实单用户仅部分达成；双写极限仍受 SQLite 单写者吞吐限制。

- **验收：** 固定密集会话/后台任务样本，验证退避至 3s+、避免空写轮询，报告 SQLITE_BUSY、锁冲突、P99 及长周期表现。原零冲突目标仅在明确支持负载下验收，不能承诺任意负载；保留 WAL 快照与短事务，不盲重试 BEGIN，不把外部副作用放入事务。本地 socket/命名管道替代轮询按测量决定。
- **本轮演练差异：** 首次真实演练因脚本仍从仓储旧出口读取 `sendWorkerIpcMessage` 失败，现仅改为进程协调公开出口。保留原失败，在同一隔离克隆、2 写者、15 秒写入+15 秒 drain 下复跑 0/40 ms 节奏，两组写入均成功、逃逸错误均 0，但仍分别剩余 15146/270 个 Outbox，整轮退出 1、NOT CLEAN；未放宽 drain 或成功判据。压力期最小观察间隔 3067/3056 ms，写延迟 P99 4.872/6.988 ms，连接自愈 5473/353 次，零逃逸不等于零竞争。只证明退避与保留积压，排空、长期和支持负载仍未完成。
- **有限负载补测：** 仅将生产节奏改为 500 ms，其他参数和截止相同，双写者共 60 Turn/消息、120 次写入、60 事件全部消费，0 pending/failed/dead-letter/孤儿，整轮 CLEAN、退出 0；写延迟 P50/P95/P99 3.151/7.022/11.045 ms，压力期间隔最小 3346 ms。该设备一次约 4 Turn/s 的有限点通过不覆盖 0/40 ms 失败，不建立生产吞吐区间、零竞争或长周期 SLA。

<a id="iter-040"></a>

### ITER-040 · 建议：标准测试 Provider 与可选重试

依赖 ITER-039，服务 ITER-033 parity。先统一 replay/scripted/adapter-sim/mock 能力声明与标准轨迹，无法合并的桩写明用途；不为统一名字扩大维护面。

- **条件与验收：** 真实需求成立后才做默认关闭、可注入的单请求重试：有界次数、指数退避/jitter、429/5xx/overloaded 与配额/计费错误分类；与宿主跨 Provider 降级只留一处政策，不新增 Provider、不破坏 Core 零运行时依赖。默认关闭时行为不变，重试不能重放未知副作用。

<a id="iter-079"></a>

### ITER-079 · 已实施待评审：测试经济性——并行度、超时与配置断言的实测修订

维护者指出测试投入相对产出偏重。先以可证伪方式定位"过度"，再只改有证据的部分；不删测试、不降低覆盖。

| 假设 | 实测结论 | 处理 |
|---|---|---|
| 每包并发必须固定为 1，否则 SQLite 锁争抢 | 前提部分不成立。测试库一律经 `mkdtemp` 分布于各自目录，HTTP 监听一律 `port: 0`，不存在共享库文件或固定端口。但**共享磁盘带宽争抢确实存在**：fsync 密集型用例 4 workers 比串行慢 20–40%。整体仍净赚：`repositories` 2m47s→1m29s（1.87x）、`api` 3m34s→1m38s（2.18x） | 改为半核数并封顶 4（10 核机 4、CI 4 核机 2），保留原反超订意图；代价由宽裕超时吸收 |
| 默认超时必须 30s，否则并发抖动误红 | 部分成立。初审把分布记成"仅 1 项 ≥10s"，独立复审实测后更正：4 workers 争抢下 `schema-staging` 单项达 8.3–11.6s（同机 ±40%）、`schema-table-contract` 参数化用例 4.4–9.9s 并偶发顶穿 10s。这些用例对**磁盘带宽争抢**敏感，不能靠"找出唯一慢的那个"解决 | 默认收到 15s（覆盖实测最坏 11.6s 并留机器差异余量，仍比 30s 提前一半暴露死锁）；三项长用例就地标注 30s（v1 迁移演练、schema staging 重建、LLM 流上限探测、原生进程生命周期） |
| 守卫断言配置命令文本是必要保护 | 部分成立。它们确实防住"集成套件被悄悄移出门禁"（提交 `4a845b29` 即为此修复），但把参数顺序与空白一并冻结：新增第 6 个补丁测试、或调换 `--test` 顺序即失败，而覆盖未变。初审只估到 20 处，复审后全量清点为 4 个文件 13 处 | 新增 `scripts/gate-config.mjs`：解析门禁实际调用的脚本集合断言成员关系；`assertCommandOrder` 只比较 token 位置以守住"构建先于测试"；`assertCommandIncludes` 断言动作存在而不冻结措辞。4 个文件的 13 处全部改用这些助手，新增/重排不误报，移出或顺序反转仍立即失败且报出具体项 |
| `apps/api` 的私有实现测试应在包内 | 成立但牵动面大。39 个候选中 4 个共用 `conversation-fixture`，其余经 `@aervox/host-runtime-test` 别名访问；全量迁移会移除别名存在意义 | 先迁 3 个零夹具用例建立模式（`ecosystem/mcp`、`companion/memory`、`knowledge/content`），其余留待后续；不批量打散 |

**失败模式判断的补充：** 对 `practice-review` 做变异测试，掌握度增量 `+0.1→+0.11` 被 2 项捕获、复习间隔边界 `streak===3→4` 被 3 项捕获，说明断言有效性充分；问题在分布与单位，不在数量。

**独立复审更正（同日）：** 初版有两处实质缺陷，均已修正而非放宽判据。其一，配置断言助手只做成员判定，`... || true`、`... | cat`、`; echo` 等改写会让脚本"仍在命令里"但失败不再传播，等于覆盖被悄悄废除——现已改为先拒绝这类吞错形态，并补 `scripts/gate-config.test.mjs` 七项回归（该助手此前零覆盖）。其二，10s 默认值在 4 workers 下会真实误红 `schema-table-contract`（复现 2 项失败），且"仅 1 项 ≥10s"的计时分布本身记错，现按实测改为 15s。

**验证：** 全量 `pnpm test` 65/65 任务退出 0；守卫 247/249，2 项失败为既有 mise 临时目录配置解析限制，在未修改树上复现相同；边界与架构守卫通过；Host Runtime 419 项（原 407）、API 1075 项（原 1096，相差即迁出的 21 项）。收紧超时后曾立即暴露 `native-runtime` 一项 10.3s 用例，原先仅因 30s 覆盖而通过，已就地标注而未放宽全局值。

**剩余边界：** 未做全量测试迁移；`check-dev-launcher` 两项失败归环境，未修改；本修订只覆盖测试执行经济性，不改变任何产品行为或测试判据。

<a id="iter-080"></a>

### ITER-080 · 已实施待评审：桌面壳体积、CSP 与 CAP-018 打包态实测

维护者要求收紧桌面分发面、补齐 asar fuses 与 renderer CSP，并给出 CAP-018 的平台矩阵与资源预算。本批只动打包与安全策略，不改产品行为与业务契约。

| 项 | 改动前 | 改动后 | 依据 |
|---|---|---|---|
| `app.asar` | 138 MB | 16 MB | 渲染层依赖已由 Vite 打进 `out/renderer`；运行期只有 main/preload 真正 `require` 三个包。原配置把 element-plus / lucide / pixi / Vue / compiler-sfc / terser / @babel 整份重复装入，并带上 contracts 的 OpenAPI 产物与 native 制品的 asar 副本 |
| `Aervox.app`（macOS arm64，dir 包） | 424 MB | 298 MB | 其余为 Electron Framework（277 MB）；该项只能靠换壳或裁减版本降低，不属于本批 |
| Live2D 运行时依赖 | 两个 CDN 脚本（cubism.live2d.com + jsDelivr） | 1 个随包固定制件 | Cubism 2（`live2d.min.js`）在 cubism4 入口下零引用，已移除；Cubism Core 复用手机端同一 207155 字节 / SHA-256 契约 |

**实测资源预算（macOS arm64 开发机，源码 `out/` 直接加载，主窗口 + 桌宠窗口常驻、无 API 连接）：**

| 指标 | 实测 |
|---|---|
| 打包体（dir） | 298 MB；`app.asar` 16 MB；Electron Framework 277 MB |
| 启动进程树 | 8 个进程（2 主进程世代 + 4 Helper + 2 GPU/网络） |
| 常驻 RSS | 峰值 749 MB（t≈10s），稳态 625–680 MB，采样 50s |
| 主进程 RSS | ≈90–105 MB |
| renderer RSS | ≈120 MB |
| 空闲 CPU | 0.0%（主进程与 Helper），renderer 8.7% 但为采样瞬时值，未做稳态确认 |
| 渲染 | 打包态 `file://` 下 Live2D 画布 1208×1094 实际出图，Cubism Core 5.1 完成初始化 |

**打包态缺陷（既有，非本批引入）：** 收紧 CSP 后才暴露——渲染层从 `file://` 载入，而模型 URL 以 `/` 开头，`new URL('/live2d/…', 'file:///…')` 解析到**文件系统根**而非 renderer 目录，因此 `assertModelUrl` 的 http(s) 断言直接拒绝，桌宠与陪伴界面在打包态从未成功加载 Live2D。dev 走 `http://localhost` 所以一直未被发现；已安装的 0.2.0 也同样受损。修复为按页面协议区分根绝对引用的基准（`file:` 锚定页面，http(s) 保留源根以维持手机 `/m0` 别名），并加两项回归；实测该回归在修复前语义下失败。

**Fuses：** 关闭 `runAsNode`、`NODE_OPTIONS`、`NODE_EXTRA_CA_CERTS` 与 `--inspect`，开启 Cookie 加密；保留 `grantFileProtocolExtraPrivileges`，因为渲染层仍用 `file://`。翻转 fuses 会使 ad-hoc 签名失效，系统以 `SIGKILL (Code Signature Invalid)` 在 `IsRunAsNodeEnabled` 处杀进程；必须同时开 `resetAdHocDarwinSignature`。`enableEmbeddedAsarIntegrityValidation` 与 `onlyLoadAppFromAsar` 暂不开——它们依赖正式代码签名，接入 Developer ID 与公证后应一并打开。

**验证：** desktop 150 项、web 229 项、ui 320 项、mobile 38 项通过；`check:guards`、`check:boundary`、`check:ci-config` 通过；打包态真实 Electron 用无违规 CSP 渲染完成，fuses 读数逐项核对，`codesign --deep --strict` 通过。

**生产构建 CSP 的浏览器实测（补此前只验过打包 Electron 的缺口）：** 用 Playwright Chromium 加载真实 `vite build` 产物（非 dev server，dev 不注入策略），实测 `new Function` 被 `script-src` 拦截、`wasm-unsafe-eval` 使 WebAssembly 可用、Cubism Core 正常加载、应用挂载，且外部注入的 `https://cubism.live2d.com/...` 脚本被明确拒绝并报出对应 directive。该验证同时在 `file://` 的打包 Electron 侧完成，两端策略一致。

**移动端资产管线：** Web 自带本地 Core 后，`prepare-native-assets` 里两条 CDN 替换正则成为死代码，已改为「拒绝远端脚本 + 要求引用随包 Core」的实际校验，并补 4 项回归（此前该脚本零覆盖），含远端脚本与缺 Core 的负向反例。`/m0/` 基址构建产物的 `./vendor/` 引用可被 `NativeAssetPolicy` 的白名单解析。

**未覆盖：** Linux/Windows 打包与运行、签名与公证、自动更新、真实 API/模型连接下的资源预算、renderer 稳态 CPU、崩溃恢复与后台生命周期仍待各自取证；本条不提高 CAP-018 的发布状态。

## 6. 条件性扩展与研究

以下保留原提案或条件授权；进入实施前满足各自前置。设备/移动定位可做轻量决策准备，当前不分配硬件开发、第三方平台或 HLS 真实环境工期。

<a id="iter-077"></a>

### ITER-077 · 部分范围已裁决：本地能力与后续可选插件

用户已要求将 `c1af1099` 声明审计结果列入本计划。本条协调以下 7 项的范围、优先级和依赖裁决；CAP ID、分类和状态仍以[覆盖矩阵](docs/reference/REQUIREMENTS_TRACEABILITY.md)为准，此轮登记不将全部远期能力视为已经启动开发。相邻功能、Schema、仓储预留和插件安装机制不是完整产品闭环。

**维护者范围决定（2026-11-06）：** 当前主线保持本地单用户；CAP-028 社区、CAP-029 公开名词页、CAP-031 内容与技能市场、CAP-032 机构与监护留作后续独立阶段，并作为可选插件承载。复用现有 Manifest、权限、生命周期和卸载边界；Host 不增加租户隔离。此决定允许继续制定插件契约与隔离验证，不指定公开服务部署、账号、结算或机构数据责任；这些差量沿现有 ADR 和对应能力验收继续完成。CAP-021/022/024 的近期场景与质量边界仍按下表接续。

**契约切片已合入：** [PR #364](https://github.com/3yearsZhuang/Aervox-harness/pull/364)（`84430da4`）交付以下合同：[PRD](docs/reference/PRD.md#optional-ecosystem-scope)、[SRS](docs/reference/SRS.md#optional-ecosystem-plugins)、[ADR-030](docs/reference/adr/ADR-030-behavior-ownership.md) 与 [ADR-031](docs/reference/adr/ADR-031-first-party-plugin-repositories.md#后续-p3-可选插件的适用范围) 已按上述决定形成默认禁用、显式装配、原授权/代际及缺插件时核心数据权利的适用合同；覆盖矩阵四项仍为 `Mapped`、P3/R5。公开发布与撤回、社区审核、市场结算/退款、机构账号/监护同意和外部副本责任继续作为未决门槛，不以空壳插件、Schema 预留或文档检查计为实现。真实环境、运营主体与重大机制须后续独立评审。

| CAP | 待裁决范围与最低闭环 | 已有切片与依赖边界 |
|---|---|---|
| CAP-021 学习路线与视频推荐 | 推荐来源、排序/解释、失效、反馈与商业内容标识 | 已有学习计划生成不代表视频推荐；复用学习事实，不建第二真源 |
| CAP-022 兴趣分析与跨域推荐 | 授权信号、解释、关闭/重置、敏感属性限制与偏差评估 | 画像推断不等于推荐；依赖 CAP-033 授权/本地处理及 ITER-003 删除责任 |
| CAP-024 文献阅读与发散 | 解析格式、页码/段落引用、长文分段、来源/版权与失败恢复 | 通用附件入口和 ITER-076 OCR 不替代完整文献阅读 |
| CAP-028 社区互助 | 发布/回答状态机、角色/信誉、举报申诉、审核与未成年保护 | 后续可选插件；发布/审核/未成年保护的服务与数据责任另行验收 |
| CAP-029 名词解释网页 | 发布、更新、撤回、来源失效、分享/SEO、隐私预览与版权 | 后续可选插件；公开范围、版权及撤回责任仍须契约与部署验收 |
| CAP-031 内容与技能市场 | 商品/版本、审核、许可证、结算/退款、下架与已购兼容 | 后续可选插件；Registry、预检和声明包安装不等于完整市场，依赖 ITER-075/005/006，第三方执行另依 ITER-019 |
| CAP-032 机构与监护模式 | 角色/邀请移除、最小可见、同意、审计与授权报表 | 后续可选插件；Host 保持本地单用户，机构授权与数据责任独立，不得借旧结构恢复租户隔离 |

- **进入条件：** 逐能力决定纳入近期范围、继续保留远期或取消/替代，保留原 CAP 与原因；明确真实用户场景、服务形态、成本、数据/权限/版权责任及可测试验收。重大决定先进入 ADR，未决部分保持待评审；已有实现相关的 28 项继续由覆盖矩阵的剩余条件和原 ITER 承接，不新增 28 项重复任务。
- **退出条件：** 7 项分别有明确范围决定、依赖与后续归属；被选中且达到 Ready 的实际实施再沿用合适 ITER 或按规则分配新号。正式发布仍须目标环境与数据/安全门禁，不以本条范围登记提高实现或发布状态。

<a id="iter-078"></a>

### ITER-078 · 实现已合入，真实用户库与运维待验收：可选 PostgreSQL 主库插件与离线迁移

维护者要求用户自主安装可选数据库插件，将整个实例的业务主库迁到自管本机或远端 PostgreSQL，包含已有 SQLite 数据。SQLite 保持出厂默认；决定见 [ADR-034](docs/reference/adr/ADR-034-postgresql-database-plugin.md)，可观察行为见 [FR-DATA-002](docs/reference/SRS.md#fr-data-002)，操作与兼容限制见[数据库契约](docs/reference/DATABASE.md#postgresql-operations)。本条沿用原编号，协调两仓实现和验证，不提高 CAP 或发布状态。

- **边界：** `ap-tool-postgresql` 为 optional，首次迁移/激活须已安装并启用；宿主持有原生驱动/Session、同源物理 Schema、领域仓储、主库外加密启动配置、迁移和恢复。激活后声明包缺席、停用或卸载不改变所选 PostgreSQL，宿主继续访问和管理主库、保留凭据；实际连接、凭据或目标身份/结构故障拒绝业务并保留离线修复入口，无旧 SQLite 回退。两种后端均保持单用户、单主库与原来源/删除/撤权责任，不恢复租户列或 RLS。
- **已明确的隐私决定：** 保留 BR-PRO-003/PRIV-PRO-002。远端或无法证明本机的目标拒绝主动数据及来源无法分类的历史，关闭画像不使旧数据获得迁出资格；运行时主动激活、处理和派生对话/提醒必须 fail closed。Vault、附件、设备身份与恢复控制账本保持原本机故障域，不通过清空/重标数据或本地 Vault 放行。用户负责自管普通远端主库的运营方、地区、访问、备份、保留和删除。
- **实现与依赖：** `ap-tool-postgresql` 为 optional；宿主持有原生 `pg` 连接/方言、同源 Schema v2 指纹、主库外加密启动配置、离线迁移/源锁/备份验证与 CLI `status/migrate/activate/recover/abort`。激活后可选声明包不再是业务主库依赖；故障拒绝业务且不回退旧 SQLite。远端或未证明本机的主库拒绝主动数据及无法分类的历史。依赖 ITER-071、003/010、011、005/006/026 与 ITER-073/075。
- **已合入：** 两仓已完成最终配对合入（[集合 PR #13](https://github.com/Aervox-agent/Aervox-plugins/pull/13)、[主仓 PR #374](https://github.com/3yearsZhuang/Aervox-harness/pull/374)）；隔离 PostgreSQL、Schema v2 迁移/漂移、未知 COMMIT、内核对端本机证明及远端主动拒绝证据由两 PR 与 CI 保存。
- **剩余门槛：** 未迁移或修改用户业务库。真实用户库、远端证书/服务运营/备份责任、移动宿主接入与正式发布仍须分别验收；当前不提供自动反向迁移，SQLite 专用原生缓存/P2P/文件恢复不能直接用于 PostgreSQL，历史缺少完整持久分类时远端预检保守拒绝。

<a id="iter-019"></a>

### ITER-019 · 建议：第三方可执行插件开放决定

先证明声明式/第一方扩展不足，再决定开放范围、信任根、能力代理、SDK/宿主兼容、配额和生命周期；沿用 [ADR-009](docs/reference/adr/ADR-009-electron-plugin-sandbox.md)进程外隔离、默认无权限和撤权基线，改变须修订 ADR。未选定不建通用平台，第三方 UI 由 ITER-056 承接，安装恢复依赖 ITER-005。

- **实施条件与验收：** 范围/威胁/成本评审后，才拆独立 Host、签名/依赖、授权代理、CPU/内存/时限、强杀/崩溃恢复和撤权清理；覆盖越权/逃逸/篡改/耗尽/兼容，撤权后无新副作用，插件缺席仍可核心使用、导出/删除。现有 Hook 协作取消、iframe 和声明包激活不等于第三方执行完成，平台实机与发布单验。

<a id="iter-056"></a>

### ITER-056 · Proposed：第三方根界面开放

2026-10-13 立项提案，[ADR-026](docs/reference/adr/ADR-026-ui-surface-open-ecosystem.md)未批准实施。信任分级、能力白名单、隔离降级、独立安装/升级/回滚先评审；第一方薄 UI 与 ITER-071 共享 Controller 不构成开放第三方的授权。原生移动范围留 ITER-009 和 [ADR-022](docs/reference/adr/ADR-022-mobile-runtime-access.md)。

<a id="iter-009"></a>

### ITER-009 · 进行中：Android 独立端接续与硬件定位

<a id="mobile-continuation-plan"></a>

#### 移动端接续计划

2026-11-07 的首页合入基线（历史证据，非当前检出）为 [PR #357](https://github.com/3yearsZhuang/Aervox-harness/pull/357) 与 [主仓 PR #362](https://github.com/3yearsZhuang/Aervox-harness/pull/362)；自动化检查通过，物理手机真实 Provider、执行中终止完整矩阵与正式签名仍未完成。沿用 Android 独立端、Material 3、大角色方向，产品主线由 [ITER-053/059/061](#iter-053) 统一协调。

| 范围 | 已合入的实际能力 | 当前剩余 |
|---|---|---|
| 会话与执行 | 前台文本、多轮工具、逐次设备审批、会话改名/删除、历史分页和有界导出；列表分页、首 100 条之外的 selected 只读 GET 与共享问题/答案持久化已合入，问题绑定原 Turn/Attempt/invocationId/step | 标题筛选仍只覆盖已加载列表；手机强停、原问题重开与答案提交矩阵仍待真机验收，跨进程自动续跑未开放 |
| 学习与人格/日记 | 本机目标、题库、练习、错题、计划的仓储与路由，判分/排期等共用纯模块；人格进入模型上下文，日记保留版本 | 第二批候选已从首页“今日”直接打开组合根注入的学习面板，复用日记入口并与 chat 互斥，待集成验收；面板仍主要是固定三题练习、报告、今日复习及目标/计划标题，错题再练与计划管理的可达性仍需补；真实素材和模型质量未验收 |
| 数据保全 | 已合入同结构备份导出、凭据/投影排除；[PR #359](https://github.com/3yearsZhuang/Aervox-harness/pull/359) 已禁用恢复入口并在解析/SQL 前统一拒绝，实际删除→旧备份拒绝→Transport 重开回归通过 | 旧恢复的删除历史缺口由保守拒绝封闭，完整删除事实、可信历史边界、独立 deny 重放和跨版本升级仍归 [ITER-003/010/011](#iter-003) |
| 原生系统与界面 | TTS、一次性识别、SAF 文本选择、HTTPS 题库导入、本地复习通知、有界 root 动作；Shizuku 已接入为 root 之外的第二 transport（同一固定动词表）；短屏/IME/安全区已有回归 | 普通权限、root 与 Shizuku 的拒绝/撤销/退后台需要真机取证；无图片 OCR、泛用文件/通知工具或后台生成 |
| 工程与设备 | 固定制品与唯一 Schema，Android JVM/debug APK/模拟器仪器测试及主仓 CI 已通过 | API 36 模拟器与此前 API 37/arm64/16 KiB 证据不等于物理设备支持矩阵；目前只生成 debug 包，正式签名、升级/回退与发布未验收 |

源码与合同见 [内部 Transport](apps/web/src/mobile/native-runtime.ts)、[学习面板](apps/web/src/mobile/NativeLearningPanel.vue)、[手机会话列表](plugins/surfaces/proactive-ui/src/MobileSessionsDialog.vue)、[移动工程说明](apps/mobile/README.md)和 [M0 门槛](docs/reference/SRS.md#mobile-proposal-acceptance)。已合入能力不再列为待实现；测试覆盖与真实环境验收分别保留。

##### 下一阶段批次与退出条件

| 批次 | 最小范围与前置 | 退出条件 |
|---|---|---|
| 先决：恢复拒绝已合入 | [ITER-003](#iter-003) 的 PR #359 已由 `c7ccc736` 合入，所有安装保守拒绝恢复；实际删除留痕与完整安全恢复继续独立推进。扫描假通过由 [ITER-076](#iter-076) 并行整改，真实解析 Provider 的选择随后处理 | 真实备份→删除→旧备份拒绝→Transport 重开不复活反例已通过；真实数据验收与内测使用含该防线的版本。未知历史保持拒绝，恢复重开必须另满足可信删除事实与账本/水位门槛 |
| 第一批：隔离验收基线与手机基本可达性 | 固定提交、Schema 指纹、APK 摘要与 Android/WebView/ABI/页大小；证明测试 applicationId、库与凭据槽不触及日常安装。复验已合入产品第二批的超过 100 条会话分页、按身份接续、首页学习入口和原生 Transport 接缝；不另写领域或界面实现 | 测试默认入口与用户数据分离；旧会话可找回，翻页/筛选/改名/删除不串会话或清草稿；主线已交付的练习/错题/复习按真实回执闭环。本批领域定向、浏览器与全量已通过，确定性物理手机前台证据见下文；普通权限实际业务和 M0 仍另验 |
| 第二批：持久补问与故障工具 | 沿 ITER-007/071、010 复用 `pending_user_questions`，先提取中性问题/答案命令；问题登记与事件、答案幂等与原 Turn/Attempt 身份一起验证。Host 与 Native 已接同一中性等待器和共享问题命令；显式续接语义保持现行限制，不开启旧 Resume Host | 重开可识别原问题/答案或明确过期；同答案返回原回执，异答案/过期回答拒绝，丢回执不造新问题或新 Turn。补可控制的分片延迟、提交回执丢失、强停与 renderer 退出工具；持久化不冒称自动续跑 |
| 第三批：真机与真实 Provider 收口 M0 | 第一批隔离目标、第二批必要命令及故障工具；选择获准物理手机、符合当前 HTTPS/SSE 合同且支持工具的 Provider、凭据和调用预算。电脑 API/Worker 关闭，先普通权限，再按实际声明单独验 root | 多轮文本、一次补问、取消/历史/重开及下方终止矩阵取证；UI 与 SQLite 身份/安全前缀/终态一致，无双 Turn、重复模型调用或未知副作用重放。缺配、失效和 `local_only` 拒绝通过后才关闭 M0 |
| 第四批：产品主线在手机的日常验收 | 在真机验收 [ITER-053/059/061](#iter-053) 已交付的首个闭环、真实首页来源与学习路径；人格/日记验证实际上下文、素材来源、失败和跨日刷新。缺少数据删除与来源传播的派生能力保持关闭 | 电脑关闭仍完成用户交代、产出/下一步、确认和回看；学习记录按真实作答回执更新，重复不重复计分，模型失败不发布假结果。普通权限系统能力按拒绝/撤销/取消实测；[ITER-075](#iter-075) 的 mobile targets 必须有实际装配证据 |
| 第五批：数据保全与基础签名内测 | M0；数据范围、旧安装/升级责任、签名持有者、包身份、渠道和候选支持矩阵明确。依 ITER-003/010/011 实施必要恢复/迁移切片，签名工程准备可与真机取证并行；不放宽现有阶段门槛 | release 与精确提交绑定，新装、同签名覆盖升级、中断和回退保留数据；许可、隐私、16 KiB、性能/耗电及实际开放能力验收。正式签名若与现有 debug 不同，不能覆盖安装；卸载清数据不能当作升级保全证明 |

**持久补问（已合入）：** [Core PR #3](https://github.com/Aervox-agent/Aervox-core/pull/3) 透传原 invocation 身份，Schema v2 追加 nullable `invocation_id` 并保留 v1 拒绝/staging 回滚；共享问题原子命令、Host 等待器与 Native 消费已通过 [集合 PR #17](https://github.com/Aervox-agent/Aervox-plugins/pull/17) 与主仓配对合入，[PR #379](https://github.com/3yearsZhuang/Aervox-harness/pull/379) 修复审计 ID 主键冲突。跨进程自动模型续跑继续关闭。

**并行边界与设计接缝：** 原生生命周期/Provider、手机交互、故障测试并行推进；手机复用 [ITER-053/059/061](#iter-053) 的场景与来源语义，保持现行 Material 3 与短屏/键盘规则。Shizuku、后台主动运行、跨端同步、iOS 与本机推理各自裁定。

##### 执行中终止与恢复矩阵

| 阶段 | 故障注入 | 必须观察的结果 |
|---|---|---|
| 接单前 | 前后台切换、配置回执迟到、进程终止 | 拒绝未接单发送，保留草稿；回到前台不复活旧发送 |
| 接单事务提交前后 | 强杀、SQL 回执丢失、原生 drain 未确认 | 原业务键/回执裁定结果，无双 Turn；未知连接保持隔离，不猜测回滚或重放 |
| 模型首段前与流中 | 断网、超时、锁屏、后台、强杀 | 保留已提交安全前缀，重开状态如实收敛，不自动重跑模型 |
| 取消与终态持久化前后 | 回包丢失、终态分页未消费、重开 | 以持久回执为准，无假完成；同键取消幂等，终态分片完整消费 |
| 补问等待及答案提交前后 | 回执丢失、重复/过期答案、后台与强杀 | 回答或取消命中原问题/Turn，过期回答拒绝，不重复作答或续跑 |
| 删除完成后 | 迟到分片、旧 fencing 写入、重试与重开 | 不返回或复活已删正文，不把拒绝写入伪装为成功 |
| WebView 文档退休 | renderer crash、导航、重载及迟到回调 | 旧文档准入和回包撤销，原生工作另行完成 drain，关闭后不泄露迟到结果 |

##### 依赖与验收边界

- 接单/工具/补问回链 ITER-002/007/071；删除/来源回链 ITER-003；恢复/迁移/有界运行回链 ITER-010/011/013；Provider/长上下文回链 ITER-033/032；界面回链 ITER-053。
- 语音/文件/通知按用途授权；Shizuku/root 沿 [ADR-022 能力分级](docs/reference/adr/ADR-022-mobile-runtime-access.md#能力交付与授权分级)，不提供任意 shell。跨进程续跑归 ITER-010，双向同步归 ITER-028，不复制活动 SQLite/WAL。
- 验证：代码 PR 通过 `./aervox ci all`；Android JVM/仪器测试、真实 Provider、物理设备与签名发布分别取证。

##### 阶段门槛与待决定事项

| 阶段 | 进入或完成条件 |
|---|---|
| M0 完成 | 普通权限、隔离库、电脑关闭、真实 Provider 前台闭环；相同消息身份/安全前缀的进程终止恢复；一次补问作答、取消/删除幂等、迟到写拒绝及凭据/`local_only` 拒绝全部取证。已有未接单与确定性安全前缀后的强停样本，近期有效租约、CancelRequested、补问/答案提交、renderer 和真实 Provider 完整矩阵仍未验收，M0 继续未关闭 |
| 基础签名内测 | M0、实际开放的数据保全/诊断，以及支持矩阵、许可、签名、新装/升级/回退通过；明确列出后台和工具实际能力，不等待完整助手范围 |
| 移动助手 Beta | 基础内测上完成首个日常场景及其数据权利；系统能力逐项按实际完成范围声明，以连续使用记录评估稳定性、任务完成率和成本 |
| 正式发布 | 所声明能力全部通过目标设备、性能/功耗、数据升级/恢复/回滚、签名渠道与许可验收；精确提交 CI 与发行产物对应，保留已知限制和恢复入口 |

合入证据由 [PR #357](https://github.com/3yearsZhuang/Aervox-harness/pull/357)、[集合 PR #9](https://github.com/Aervox-agent/Aervox-plugins/pull/9)及[修复 PR #10](https://github.com/Aervox-agent/Aervox-plugins/pull/10)保存；旧备份恢复、真机、真实 Provider、终止矩阵和正式签名的剩余门槛以本条及 ITER-003/010/011 为准。第 7 节继续维护正式支持范围、发布渠道、后台语义、首批场景、备份/升级责任、同步和 iOS 的待决定事项，不预设工期。

#### 已有交付与历史证据

平台选择、工程与内核前置、原生能力、确定性夹具、界面与操作、预算与生命周期修复、依赖与安全修复的**逐条结论与未覆盖范围**已移到[移动端交付证据](docs/explanation/mobile-delivery-evidence.md)。那里同时写明每段对应的提交与 PR。

**方向约束：** 可为具体增强功能使用系统授权、Shizuku 或 root，基础 P0 不依赖提权；三者各自标注交付/授权状态，不放假按钮或任意提权执行器，边界见 [ADR-022 能力分级](docs/reference/adr/ADR-022-mobile-runtime-access.md#能力交付与授权分级)。手机不复制活动 SQLite/WAL，不引入多租户业务库。

本节只保留仍开放的门槛与方向约束。

<a id="iter-016"></a>

### ITER-016 · 建议：所选单设备 PoC

依赖 ITER-009 价值决定，先设备 ADR/单一协议；音频/OCR 必须证明真实产物，独立算力盒另依赖 ITER-015。模拟器+一块开发板验证身份、ACK、幂等、截止、撤权、热插拔；设备缺席核心流程不受损，取得五至十人记录与价值证据，不以接口响应替代实物成功。

<a id="iter-018"></a>

### ITER-018 · 建议：第二终端与样机决策

仅在 ITER-016 价值成立后检验共享生命周期，再决定 PCB/结构/电源/小批；无线、电池、采集、运动另评审，PoC 不自动授权量产。两端不复制宿主，更新/回滚/删除可测；24→72 小时稳定、功耗温升、密钥/追溯/维修取证，发布另验。

<a id="iter-028"></a>

### ITER-028 · 挂起：纯本地加密同步探索（实现已移除）

CAP-018/027，遵守[数据库契约](docs/reference/DATABASE.md)和 ADR-022，不引入中心化多租户库。

**实现已移除（2026-11-27 卫生审计）。** `packages/sync-runtime`（4 988 行）与
`packages/repositories/src/sync/p2p-changeset.ts`（1 328 行）连同 5 个测试文件已删除。
删除依据不是"想法不好"，而是**该原型从未可达**：`@aervox/repositories/sync` 与
`@aervox/sync-runtime/{discovery,transport}` 的生产与测试 importer 数都为 0，
连测试都不再触达它们，而 turbo 的全 workspace 通配仍在每轮 CI 为它付一次构建。

需要时从 git 历史恢复（删于 `c431e470` 之前，父提交 `fac39e36` 仍含完整实现）。
`packages/repositories/src/sync/git-snapshot.ts` **未删除**——它是数据库快照搬迁的
生产实现，与本条无关。

**为什么挂起而不是取消：** 承诺-揭示配对、Ed25519 设备身份、SAS transcript、
分向密钥这些设计结论仍有参考价值，且 CAP-018/027 的跨端目标没有变化。
取消会丢掉"我们认真评估过这条路"的记录。

- **进入条件与验收（恢复实现前须重新满足）：** 显式配对、端到端加密、`local_only`/混合来源范围、删除撤权传播先成立；UDP 多播发现+静态对端兜底，验证重放/乱序/篡改拒绝。以行时间水位+显式墓碑代替 Session Extension，接收白名单/漂移隔离/墓碑四向裁决，不复活已删数据；真实 Capacitor/Electron 同网直连学习进度/错题成功，不能据原型宣布多设备可用。

<a id="iter-021"></a>

### ITER-021 · 建议：HLS 可行性真实验证

依赖 ITER-020，[ADR-023](docs/reference/adr/ADR-023-hls-research-execution.md)已接受研究范围，CAP-007/020/027（探索）；研究执行器已合流 Core，真实模型/Vitis 镜像未配置，H1～H4 未启动。按[HLS 阶段条件](docs/how-to/run-hls-agent.md#hls-plugin-delivery) H1→H2→H4，H3 题集/协议可并行，只修实际复用路径。

- **验收：** 固定模型/镜像/环境，真实裸跑与 Agent 双入口、正反样例、隔离/杀停可复现；开发/留出按家族隔离，四组同配置/固定分母/独立样本/增益区间/成本完整。官方未公开判定保留缺口，按专项 §6.3 做继续、限定补证或暂缓决定，证据登记后才移交。

<a id="iter-022"></a>

### ITER-022 · 建议：HLS 扩大验证与冻结提交

仅在 ITER-021 支持继续、正式范围/必要 ADR 已评审且已取得最新细则和窗口后进入 S1～S3；AVX-EXPL-013 P3。正式评分 ABI/反馈、分级判定及独立 pass@1/pass@5 可追溯，最终 32 GB 目标环境满足预算，另一队员在干净断网环境复现双入口/哈希；包、依赖/模型/技能声明、失败/成本报告完整。实际赛事提交依窗口及用户授权，不自动包含产品化、微调或采购。

<a id="iter-043"></a>

### ITER-043 · 条件规划：HLS 可选插件产品化

仅当 ITER-022 竞赛证据完整、有真实学习/调试需求且产品范围/独立 ADR 接受后，进入 M1～M6；新增 CAP 待需求立项，目前未建独立仓/接产品或承诺工期，本条仅获规划授权。

- **范围与验收：** 非核心实现独立子仓经 `modules/*` workspace 消费，主仓单一接口/受信装配，默认不激活、不复制研究内核；公开题导入→生成/验证→诊断→取消/复盘/导出闭环，工具有真实 handler，权限/撤权阻断副作用。仅复用 ITER-004/005/006/007/008/013 必要合同，先补生命周期缺口；安装/升级失败、禁用/缺包/卸载/重装/回滚、实现缺席仍可导出/删除及竞赛双入口回归均需验证。

## 7. 设备与移动端的待决策项

ITER-009 的移动端交付顺序见[接续计划](#mobile-continuation-plan)。已接受的手机独立、Android 先行与 M0 普通实现继续沿原决定推进；以下保留硬件候选和移动端后续待决定事项，不替用户批准采购或实施尚未裁定的扩展：

| 决策 | 建议起点 | 需要的证据 |
|---|---|---|
| 硬件候选的电脑依赖 | 手机已选择电脑关闭后独立使用；硬件配件仍分别比较依赖现有电脑与独立算力盒的方案 | 典型使用时段、成本/能耗、维护能力与本地模型规格 |
| 首个硬件形态 | USB 桌宠、专注旋钮、电子纸卡可优先做低成本概念比较；语音/扫描由真实能力验证决定 | 用户价值、现有外设替代、Provider 真实性、无设备时流程完整性 |
| 移动端正式支持范围 | 已选择独立端、Android 先行；优先验证 arm64、4 KiB/16 KiB 与代表系统设备，以 Android＋WebView 功能组合裁定范围；iOS 后续独立验收 | 当前原生 SQL 桥要求 API 28 及以上，WebView 需 `MULTI_PROFILE` 与 `WEB_MESSAGE_LISTENER`；再取物理手机、真实 Provider、SQLite/密钥、生命周期及升级证据；`minSdk24` 不等于正式下限 |
| 后台执行语义 | 当前退出前台请求取消并在重开复核持久状态；持续后台生成先定义用户开启、可见通知、停止及进程死亡行为，再选择前台服务/系统调度 | 持久所有者、取消/撤权、未知回执、系统调度限制与功耗；安全退休不等于自动续跑 |
| 数据备份与升级 | PR #359 候选已关闭所有安装的恢复准入，保留可读导出；完整恢复再复用停写/drain、staging、校验与回滚，跨机重新配置模型凭据 | PR #359 已合入；历史硬删安装不能补造事实，缺可信历史边界仍拒绝恢复。支持旧版升级、空间不足/中断、主库/账本/密钥故障域和旧备份不复活已删内容须继续取证 |
| 发布渠道与签名 | 明确签名持有者、包身份、发行渠道与旧 debug 安装处理，再形成范围明确的签名内测包 | 支持矩阵、发行签名、版本递增、Live2D/角色许可、依赖审计、新装/同签名覆盖升级和回退；卸载清数据不算升级保全 |
| 同网连接与认证 | 明确发现、证书、设备凭据和撤销；不把同一 Wi-Fi 当作授权 | 当前 Token 与隐私契约中身份要求的差量及威胁评审 |
| 跨设备数据范围 | 普通资料与 local_only/混合来源严格分开 | 导出/同步授权、删除传播、离线期限与来源验证 |
| 首个日常助手场景 | 维护者已选择主动个人助手产品与界面整合，建议先做“交代一件事→必要澄清→可用产出/下一步→用户确认→重开回看”；学习建议从真实复习/错题进入行动 | 首页来源、会话身份、结果确认和成本可核验；学习域保留作答幂等、来源/删除传播及原实验口径；生活/工作新来源与后台主动执行另据价值决定 |
| 增强权限与跨平台时机 | 系统 API 按用途授权；root 与 Shizuku 均为固定设备动作（点击/滑动/按键/ASCII 输入/启动应用）的执行通道，Shizuku 作为 root 之外的并行 transport 已接入且不共享任意命令，逐项关闭与前台限制先行。Android 真实闭环与移动 Host 契约稳定后，再规划 iOS 与本机推理 | root 与 Shizuku 的真机动作、授权撤销、服务死亡与降级；Shizuku 的实际 UID 校验；iOS 独立存储/密钥/生命周期/签名及本机推理资源/许可 |

[ADR-022](docs/reference/adr/ADR-022-mobile-runtime-access.md#cr-055) 已接受独立运行、Android 先行及 M0 隔离原型：固定内置 SQLite、复用现有规则、原生持钥模型桥。候选仅准入隔离测试库，正式平台版本范围和工期未裁定，具体取舍在本节维护。

## 8. 已移交切片与历史证据

只保留已交付结果、证据与未关闭边界。ITER-003/053/059/061/062 的活动剩余已移到前文；其它切片的真实模型/设备/签名/发布限制继续有效，不因本次排序提高 CAP 状态。详细实施与失败日志见[计划快照](https://github.com/3yearsZhuang/Aervox-docs-archive/tree/86d3c85d51fbc22e90cabc26736e17ff9b1dadbc/audits/2026-10-23-document-reconciliation/reading/plan.md)及各 PR/CI。

**已交付条目索引。** 保留锚点供历史文档引用；源码迁仓或规范合入不代表公开发行或产品发布。

| 编号 | 结果 | 证据 |
|---|---|---|
| <a id="iter-001"></a>ITER-001 | 冷 CI、插件产物恢复与可重现验证；ARC-14/FND-10；CAP-020 | [PR #221](https://github.com/3yearsZhuang/Aervox-harness/pull/221) |
| <a id="iter-002"></a>ITER-002 | 可靠接单差量：Inbox 确认、Turn/Outbox 与 Attempt 原子接单或可重放恢复；ARC-01；CAP-007。剩余边界见 ITER-071 | [PR #265](https://github.com/3yearsZhuang/Aervox-harness/pull/265)、[PR #228](https://github.com/3yearsZhuang/Aervox-harness/pull/228)、[PR #258](https://github.com/3yearsZhuang/Aervox-harness/pull/258) |
| <a id="iter-004"></a>ITER-004 | 消息版本短事务/CAS、Config 与同库 Secret 一致提交、会话锁尾链回收；ARC-07、FND-02/07；CAP-013/020 | [PR #259](https://github.com/3yearsZhuang/Aervox-harness/pull/259)、[PR #258](https://github.com/3yearsZhuang/Aervox-harness/pull/258) |
| <a id="iter-007"></a>ITER-007 | 父子任务/Driver 继承取消、截止、删除与 local-only；执行时逐项核对 requiredPermissions/grants；动态工具 Schema 快照进入模型请求并在执行时重验；ARC-02/03；CAP-007/020/033 | [PR #267](https://github.com/3yearsZhuang/Aervox-harness/pull/267)、[PR #259](https://github.com/3yearsZhuang/Aervox-harness/pull/259)、[PR #257](https://github.com/3yearsZhuang/Aervox-harness/pull/257) |
| <a id="iter-008"></a>ITER-008 | 模型制品与进程：路径/symlink、响应与续传验证；启动 epoch、有界探针/日志/指标请求；ARC-11/12 | [PR #266](https://github.com/3yearsZhuang/Aervox-harness/pull/266) |
| <a id="iter-014"></a>ITER-014 | 公开 Port、MemoryStore 试点与实现退出演练；ARC-10；CAP-005/007/020 | [PR #230](https://github.com/3yearsZhuang/Aervox-harness/pull/230) |
| <a id="iter-020"></a>ITER-020 | HLS 竞赛验证规划；CAP-007/020/027 | [PR #229](https://github.com/3yearsZhuang/Aervox-harness/pull/229) |
| <a id="iter-023"></a>ITER-023 | Build to Delete 与类 pi 架构规划；CR-056 历史材料见归档导航 | [原交付登记](docs/reference/REQUIREMENTS_TRACEABILITY.md#42-落地实现登记) |
| <a id="iter-030"></a>ITER-030 | DSH、pi、AstrBot 固定版本更新与差异复评；CAP-007/020/027/033 | [原交付登记](docs/reference/REQUIREMENTS_TRACEABILITY.md#42-落地实现登记) |
| <a id="iter-031"></a>ITER-031 | 标准工作台连续对话与雾蓝视觉重构；CAP-001/002/018 | [PR #233](https://github.com/3yearsZhuang/Aervox-harness/pull/233) |
| <a id="iter-034"></a>ITER-034 | ControlContext、abortable 与 ApprovalPolicyPort 内核构件及 executor 接线 | [PR #241](https://github.com/3yearsZhuang/Aervox-harness/pull/241) |
| <a id="iter-035"></a>ITER-035 | 建立独立 `@aervox/core`、内存 HostToolRuntime、轻量出口与分层许可证；ADR-021 | [PR #244](https://github.com/3yearsZhuang/Aervox-harness/pull/244) |
| <a id="core-repository-migration"></a>ITER-035 接续 | `packages/core` 迁至公开 [Aervox-core](https://github.com/Aervox-agent/Aervox-core) 并以必需 submodule 接回，保留 Apache-2.0；不代表 npm 发行 | [PR #348](https://github.com/3yearsZhuang/Aervox-harness/pull/348)、[Core PR #1](https://github.com/Aervox-agent/Aervox-core/pull/1)、[Core PR #2](https://github.com/Aervox-agent/Aervox-core/pull/2) |
| <a id="iter-036"></a>ITER-036 | 伴学 Prompt、工具契约与宿主 guidance 迁出内核，收窄内核导出面；ADR-021 | [PR #245](https://github.com/3yearsZhuang/Aervox-harness/pull/245) |
| <a id="iter-037"></a>ITER-037 | 移除 agent-loop/cli-approval 过渡壳，下游直连 core，内核类型自持与边界守卫；ADR-021 | [PR #248](https://github.com/3yearsZhuang/Aervox-harness/pull/248) |
| <a id="iter-038"></a>ITER-038 | Provider stopReason 归一与输入/输出 usage 分账 | [PR #247](https://github.com/3yearsZhuang/Aervox-harness/pull/247) |
| <a id="iter-039"></a>ITER-039 | 内核截断 fail-closed（整批拒绝截断工具调用）与 usage 缓存/成本分账 | [PR #259](https://github.com/3yearsZhuang/Aervox-harness/pull/259)、[PR #257](https://github.com/3yearsZhuang/Aervox-harness/pull/257) |
| <a id="iter-041"></a>ITER-041 | 拆分 executor 流式收集、工具管线与终态收口，统一审批裁决 | [PR #249](https://github.com/3yearsZhuang/Aervox-harness/pull/249) |
| <a id="iter-042"></a>ITER-042 | ExecuteResult interrupted 与 AttemptStatus 对齐，保留 reason；持久化枚举不变 | [PR #251](https://github.com/3yearsZhuang/Aervox-harness/pull/251) |
| <a id="iter-044"></a>ITER-044 | Core 审核整改第 1/5 迭代：执行正确性收口（审批等待后的取消/租约竞态、模型截断工具执行、父子控制传播、next-step Inbox 丢失） | [PR #257](https://github.com/3yearsZhuang/Aervox-harness/pull/257) |
| <a id="iter-045"></a>ITER-045 | 审核整改第 2/5：工具运行时与合同收敛，API 复用 core HostToolRuntime | [PR #257](https://github.com/3yearsZhuang/Aervox-harness/pull/257) |
| <a id="iter-046"></a>ITER-046 | 审核整改第 3/5：上下文与有界流式（动态工具受权快照、最终请求容量检查、工具组压缩、有界安全正文窗口） | [PR #257](https://github.com/3yearsZhuang/Aervox-harness/pull/257) |
| <a id="iter-047"></a>ITER-047 | 审核整改第 4/5：恢复与 Provider 合同（Resume 账本/最新意图/事件高水位；统一模型能力、终止与用量合同） | [PR #257](https://github.com/3yearsZhuang/Aervox-harness/pull/257) |
| <a id="iter-048"></a>ITER-048 | 审核整改第 5/5：性能基线与发行边界 | [PR #257](https://github.com/3yearsZhuang/Aervox-harness/pull/257) |
| <a id="iter-049"></a>ITER-049 | 项目代码质量、仓库卫生与文档多源偏移审计 | [PR #258](https://github.com/3yearsZhuang/Aervox-harness/pull/258) |
| <a id="iter-050"></a>ITER-050 | 审计发现落地：删除效果验证、原子接单/组合写入、动态工具取消、取消恢复、锁回收与资产单源 | [PR #258](https://github.com/3yearsZhuang/Aervox-harness/pull/258) |
| <a id="iter-051"></a>ITER-051 | 参考审计首批正确性修复：消息/配置原子写入、锁尾链回收、Memory 清理验证与召回资格、模型异常终止与逐调用快照 | [PR #259](https://github.com/3yearsZhuang/Aervox-harness/pull/259)、[PR #258](https://github.com/3yearsZhuang/Aervox-harness/pull/258)、[PR #257](https://github.com/3yearsZhuang/Aervox-harness/pull/257) |
| <a id="iter-052"></a>ITER-052 | 框架解耦审计整改：事件传输与平台能力注入、插件实例生命周期、API 窄依赖、日记素材访问、内核提示词策略与边界守卫 | [PR #262](https://github.com/3yearsZhuang/Aervox-harness/pull/262) |
| <a id="iter-054"></a>ITER-054 | 薄 UI 宿主、工作台/桌宠插件及平台组合根；ADR-025 | [PR #275](https://github.com/3yearsZhuang/Aervox-harness/pull/275) |
| <a id="iter-055"></a>ITER-055 | UISurfaceManifest、加载重试/降级、设置插件与设计令牌；第三方开放另见 ITER-056 | [PR #275](https://github.com/3yearsZhuang/Aervox-harness/pull/275) |
| <a id="iter-057"></a>ITER-057 | 终态一致、密集正文窗口与准备取消；基准使用假 Provider/内存存储 | [PR #274](https://github.com/3yearsZhuang/Aervox-harness/pull/274) |
| <a id="iter-058"></a>ITER-058 | 文档体系精简、事实源与稳定编号收敛；详细旧记录见归档快照 | [历史记录](https://github.com/3yearsZhuang/Aervox-docs-archive/tree/86d3c85d51fbc22e90cabc26736e17ff9b1dadbc/audits/2026-10-23-document-reconciliation/reading/plan.md#iter-058) |
| <a id="iter-060"></a>ITER-060 | HYG-01～14 卫生整改及插件生命周期前置；Worker 其余预算留 ITER-013 | [PR #277](https://github.com/3yearsZhuang/Aervox-harness/pull/277)、[原审计](https://github.com/3yearsZhuang/Aervox-docs-archive/tree/86d3c85d51fbc22e90cabc26736e17ff9b1dadbc/audits/2026-10-23-document-reconciliation/reading/docs/explanation/repository-hygiene-audit-2026-10-13.md) |
| <a id="iter-063"></a>ITER-063 | 本地认证、Problem Details、共享端点、路由棘轮与插件生命周期；余下分别留 ITER-064/006/019/056 | [PR #281](https://github.com/3yearsZhuang/Aervox-harness/pull/281)、[PR #283](https://github.com/3yearsZhuang/Aervox-harness/pull/283) |
| <a id="iter-065"></a>ITER-065 | 记忆删除质量研究与两轮实验已归档；有界实验不构成完整生产删除或外部独立复现 | [研究归档](https://github.com/3yearsZhuang/Aervox-docs-archive/tree/main/memory-deletion-study) |
| <a id="iter-066"></a>ITER-066 | 异步删除故障测试生成器、输入校验与研究门禁；方法收益结论仍为 NOT ESTABLISHED | [PR #288](https://github.com/3yearsZhuang/Aervox-harness/pull/288)、[归档 PR #2](https://github.com/3yearsZhuang/Aervox-docs-archive/pull/2) |
| <a id="iter-067"></a>ITER-067 | workspace/清理/数据目录/资源/研究依赖/宿主出口/许可及跟踪卫生整改 | [PR #289](https://github.com/3yearsZhuang/Aervox-harness/pull/289)、[PR #320](https://github.com/3yearsZhuang/Aervox-harness/pull/320) |
| <a id="iter-068"></a>ITER-068 | 工具参数合同、开发启动器/URI/终端体验，以及并行 README/经典桌面布局 | [PR #295](https://github.com/3yearsZhuang/Aervox-harness/pull/295)～[PR #308](https://github.com/3yearsZhuang/Aervox-harness/pull/308) |
| <a id="iter-069"></a>ITER-069 | open Host/Origin 与 Token 预检、DSH 文件/命令取消、Electron IPC/导航及 Page 文件/清理边界 | [PR #309](https://github.com/3yearsZhuang/Aervox-harness/pull/309)、[PR #310](https://github.com/3yearsZhuang/Aervox-harness/pull/310)、[PR #312](https://github.com/3yearsZhuang/Aervox-harness/pull/312)、[PR #313](https://github.com/3yearsZhuang/Aervox-harness/pull/313) |
| <a id="iter-070"></a>ITER-070 | PR 终审（#307～#320）、Fastify 漏洞修复与文档现状归档；历史材料移出主仓 | [PR #321](https://github.com/3yearsZhuang/Aervox-harness/pull/321)、[PR #322](https://github.com/3yearsZhuang/Aervox-harness/pull/322)、[归档包](https://github.com/3yearsZhuang/Aervox-docs-archive/tree/86d3c85d51fbc22e90cabc26736e17ff9b1dadbc/audits/2026-10-23-document-reconciliation) |
| <a id="iter-073"></a>ITER-073 | 第一方插件迁入 `Aervox-plugins` 集合仓并以固定提交 submodule 挂回 `plugins/`；ADR-031 | [PR #349](https://github.com/3yearsZhuang/Aervox-harness/pull/349) |
| <a id="iter-074"></a>ITER-074 | 第一方根界面表面包迁入 `plugins/surfaces/`，主仓通过 workspace 消费并固定 gitlink | [PR #349](https://github.com/3yearsZhuang/Aervox-harness/pull/349) |
