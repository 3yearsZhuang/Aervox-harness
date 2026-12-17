# Aervox 当前迭代计划

本文件是唯一协调队列，按风险、依赖和当前产品价值排序；编号不随排序改变。维护规则见[贡献指南](CONTRIBUTING.md#plan-maintenance)及[唯一变更编号](CONTRIBUTING.md#change-numbering)。需求与发布状态以[追踪基线](docs/reference/REQUIREMENTS_TRACEABILITY.md)为准。条目只保留当前状态、范围、剩余验收与依赖；测试计数、逐次门禁结果、提交号与失败复验过程留在各 PR、CI 与[归档计划](https://github.com/3yearsZhuang/Aervox-docs-archive/tree/86d3c85d51fbc22e90cabc26736e17ff9b1dadbc/audits/2026-10-23-document-reconciliation/reading/plan.md)。

**当前基线（唯一真源＝gitlink 本身）：** 主仓与两个产品子模块的实际检出提交以 `git ls-tree HEAD packages/core plugins` 与 `git submodule status` 为准，本文件不复制 SHA。历史段落中出现的提交仅代表当时的验证对象。

## 1. 当前判断与执行顺序

主阶段聚焦**主动个人助手产品与界面整合**：把首页、连续对话、真实建议、到期复习与行动结果串成日常闭环；Android 独立端并行按 M0 真机验收与签名内测推进。删除与恢复底线、声明工具接线、共享行为所有权为并行的必要前置，不提高 CAP 或发布状态。

| 顺序 | 当前目标 | 条目与进入条件 |
|---|---|---|
| 接续 | 补齐持久删除与安全恢复事实 | [ITER-003](#iter-003)/[010](#iter-010)；恢复统一拒绝已合入，继续补无正文 deny/tombstone、重开与未知回执。历史硬删安装不能靠新记录宣称安全 |
| 当前产品主线 | 整合助手首页、连续对话、建议与记录 | [ITER-053/059/061](#iter-053)；前两批与第三批到期复习已合入，继续未完成练习/报告重开与完整来源资格传播 |
| 立即并行 | 声明工具接线与附件真实扫描 | [ITER-075](#iter-075) 补余下 6 个声明工具；[ITER-076](#iter-076) 拒绝防线已实现，真实 OCR/扫描待接；规范交付不代表工具可用 |
| 平台验收并行线 | Android M0 与签名内测 | [ITER-009](#iter-009)；复用产品主线入口与领域事实，普通权限真机与真实 Provider 可并行取证；持久补问、执行中终止与数据保全门槛未过前不关闭 M0 |
| 立即 | 共享行为所有权与身份/撤权缺口 | [ITER-071](#iter-071)；Page 配置、资源读取与观察身份已补，剩余资源通道与实时撤权归 [ITER-006](#iter-006) |
| 接续并行 | 删除、撤权、安全恢复与在线运行 | [ITER-003](#iter-003)/[006](#iter-006)/[010](#iter-010)/[011](#iter-011)/[013](#iter-013)；插件升级恢复只推进 [ITER-005](#iter-005) 必要安全切片 |
| 必要服务与接续 | 证明现有助手、学习与会话入口真实可用 | [ITER-064](#iter-064)/[033](#iter-033)/[029](#iter-029)/[015](#iter-015)/[062](#iter-062)/[032](#iter-032)/[012](#iter-012)/[026](#iter-026)；[ITER-072](#iter-072) 校园插件课表切片已合入，真实高德/定位/通知待验收 |
| 按测量投入 | 消除真实瓶颈与维护成本 | [ITER-017](#iter-017)/[027](#iter-027)/[040](#iter-040)/[079](#iter-079)/[080](#iter-080)；先固定设备、数据与质量基线，再决定优化或停止，不承诺未测收益 |
| 条件成立后启动 | 扩端、开放生态与研究 | [ITER-016](#iter-016)/[018](#iter-018)/[028](#iter-028)、[019](#iter-019)/[056](#iter-056)、[021](#iter-021)→[022](#iter-022)→[043](#iter-043)；7 项远期能力由 [ITER-077](#iter-077) 裁决范围，保留决策与环境前置 |

上方只表达执行顺序；同一缺口仅在对应条目维护。真实环境验收与正式发布分别陈述，不设未经确认的日期、平台顺序或采购承诺。

## 2. 安全、删除与恢复底线

### <a id="iter-003"></a>ITER-003 · 切片已交付，全链删除与隐私待闭合

ARC-06/08、CAP-005/013/027/033。Memory 清理、独立验证、迟到写拒绝、召回资格与用途闸门已由 PR #268/#258/#259 交付；ContextManifest 新写入投影为白名单请求元数据、首输入恢复资格、执行检查点与 SSE 当前来源读取由 PR #324 接续。

- **已交付：** 所有安装的 `importBackup` 在解析、准入与原生 SQL 前统一返回 `409 BACKUP_RESTORE_HISTORY_UNVERIFIED`（PR #359），界面禁用恢复并保留导出与普通读写；实际删除→旧备份拒绝→重开回归通过。删除请求按完整去重目标集合返回原回执、异意图 409；NUL 身份不截断；历史 completed 记录核对 scope/owner/target；Worker 完成竞态以 CAS 与审计统一提交；Hook 写者与终态载荷在删除来源上拒绝自由正文；ContextManifest 在会话/消息版本删除同事务清理。
- **剩余验收：** 实际删除路径与无正文 deny/tombstone 同事务提交，且不随业务删除或备份恢复消失；非首输入物理删除；未关联历史、跨会话关系与其他派生（FTS、摘要、日记、附件、事件、缓存、错误副本）逐项零召回与零越权；迟到写、重试、备份恢复不复活已删正文；失败或未知 owner 不返回完成。历史硬删无法补造事实，旧安装缺可信历史边界时继续拒绝恢复。
- **依赖：** ITER-071 写者门禁、ITER-013 逐帧撤权、ITER-010 账本先行、ITER-011 数据库唯一 sequence 与迁移演练。独立账本不等于本条目闭合；权威边界见[隐私合同](docs/reference/DATA_PRIVACY.md#privacy-deletion-sla)。

### <a id="iter-010"></a>ITER-010 · 待实施：控制账本、安全恢复与跨进程续跑

ARC-04/06、CAP-007/027/033，依赖 ITER-002/003/007 必要切片。Resume 请求、账本覆盖、高水位与恢复统一拒绝已有切片；运行中审批续跑不等于跨进程自动恢复，旧 Resume Host 不直接启用。

- **先做控制面：** 控制操作先取得独立 RecoveryControlLedger 的 durable ack；业务失败由 reconciler 按连续 sequence 幂等补齐，账本不含正文。账本缺失、验签失败、sequence 缺口、最老备份覆盖不足或水位未追平时，对受影响来源/用途保持 deny。
- **本轮已补：** 账本同键回执比对完整控制引用、显式时间与规范化 JSON 证明；诊断改为单次只读快照与相邻缺口计算，拒绝非安全整数与损坏值，超预算不返回截断成功（PR #363 已合入）。
- **完整恢复次序：** 独立故障域/凭据与保留责任 → 单一删除 owner 的账本先行 → 连续 sequence 与业务水位 → 删除/撤权重放 → staging/投影重建 → 零召回/零越权验证；通过前不解除拒绝。
- **剩余验收：** 恢复派发默认关闭；补齐真实重启下的答案/审批恢复、一次性授权/有效期、多工具、重复接管、跨库恢复与未知结果人工处置；`subagent_runs` 跨进程幂等纳入接管矩阵；`local_only` 与租户隔离不回归。

### <a id="iter-011"></a>ITER-011 · 基础 staging 已实现，完整版本迁移与演练待完成

ARC-09、CAP-027。PR #324 已撤旧快照原地恢复，改由 Schema 编译目标结构与指纹校验，提供单库 staging、备份、源字节复验、换库与回滚保护；尚未证明全部支持旧版本与整体升级恢复。

- **下一步：** 唯一有序不可变迁移入口，接线版本 journal、校验和与库外阶段状态；逐一演练历史版本升级、失败点、恢复与回滚。
- **演练顺序：** 停写 → 验证备份 → 显式选择数据范围 → 同文件系统 staging → 完整结构/integrity/FK/行数/索引/FTS 校验 → 关闭句柄并原子换库 → 首次写前只读验证 → 保留回滚包（至少 30 天或 10 次成功启动，见[数据库契约](docs/reference/DATABASE.md#9-cr-030-破坏性迁移)）。
- **边界：** 明确主库、Vault、控制账本、密钥与状态的备份/回滚集合；维护锁或 `--stopped` 不构成停写证明。NULL、重复主键、坏 JSON、孤儿 FK、行数不符与未知消费者阻断并输出清单，不删除、不猜回填。破坏性转换先 ADR，用户业务库操作单独验收。

### <a id="iter-006"></a>ITER-006 · 代际切片已补，资源通道与完整撤权待验收

ARC-13、CAP-018/020。Window/source 认证、Bridge capability、禁用即销毁、Page 文件与 symlink 边界已有 PR #281/#283/#324 交付；PR #324 在配置事务与 Bridge 调用中联合核对 enabled/availability/lifecycleGeneration、revision 与 Page capability；GET/reset Page 身份与资源读取前后复验由 ITER-071 接续。

- **剩余验收：** Page Token 模式的 HTML、嵌套 JS/CSS、图片与 Bridge SDK 资源通道；实时撤权与跨窗口停用；SQL 快照至客户端动作；完整资源原子发布；实际平台集成。调用前拒绝不等于运行中代码终止或全资源原子撤权。
- **决策前置：** Token 模式须先决定凭据签发、绑定、期限、轮换、撤销与 Origin 信任（沿用 ITER-063）；长期 Bearer 不暴露给插件、URL 或日志，不降低认证或 CSP。
- **验收：** 合法 Token 模式下 JSON/SSE/Page/附件可用；覆盖重载、过期/轮换、跨窗口停用、跨插件/来源拒绝与旧会话不能恢复。PR #366 的 Chromium 资源探针不接生产凭据，不关闭本条。

### <a id="iter-013"></a>ITER-013 · 进行中：有界运行、逐帧撤权与完整排空

ARC-05/12、FND-05/06/09、CAP-007/018，依赖 ITER-002/008 必要切片，与 ITER-071 生命周期和配置收口协同；跨进程通知与新隔离边界先 ADR。

- **已交付：** 单读取/写入执行者、Hub 唤醒合并、终态/高水位同快照与分页重放（PR #316）；Worker 共享默认 20 秒关闭预算（PR #317）；建流与逐帧发送前查询当前来源状态与持久事件，删除后不继续发送缓存页（PR #324）；Home Assistant 迟到 HTTP 结果的单次许可与条件缓存写入绑定来源版本、原租约、epoch 与代际（PR #369）；显式 `AERVOX_LOOP_DISPATCH=worker` 的委托移入专用 Job，单批并发默认 2、上限 8（PR #360 草稿候选）；Node Host 共享模型流资源 owner，默认 4、范围 1～32，取得名额随实际拉流与清理释放（候选）。
- **剩余验收：** 完整逐帧授权/同意版本与来源传播；全局并发流限额；全部 Provider 队列/取消；Host/Worker 全写者 drain 与跨进程终态；累计预算策略与费用/重启计量联动 ITER-033/010；单事件/流/累计资源界与真实慢源、慢客户端、强杀反例。异步计时器不等于同步阻塞或原生强杀时限保证。
- **边界：** 仅覆盖单进程配置模型流，不含 SSE 观察连接、受理/prepare、Embedding/探针、DSH/headless 或跨进程总量；不将历史分页或背压交付外推生产峰值。

### <a id="iter-005"></a>ITER-005 · 原子激活切片已交付，升级恢复待完成

FND-02/04、CAP-020，依赖 ITER-004/063，遵循 [ADR-028](docs/reference/adr/ADR-028-plugin-atomic-activation.md)。PR #283 已交付缺包保护、预检/解压配额、独立资源准备、短事务激活、失败保留旧版与原始归档导出；资源目录已有 fsync、不可变 generation、CAS 与未知激活回执保护。

- **当前必要范围：** 全部安装/升级/分发入口在预检、写入、注册、切换失败与崩溃时的恢复；旧 Config/Secret/授权不丢失；声明入口可用、配额有界、重试幂等；同源码导出字节与校验和可重现。与 ITER-071 Catalog 原子登记协同，不把 SQLite 事务当作跨文件系统原子保证。
- **后续按需求评审：** 运行失败自动回退、复杂配置迁移、旧资源自动回收；相关差量先 ADR，不将本切片升级为插件生态发布完成。

## 3. 主动个人助手产品主线与必要服务

产品主线以「交代一件事 → 必要澄清 → 可用产出或下一步 → 用户确认采纳/修订 → 重开回到原会话」为最小闭环；学习域是首个可测量场景，先证明日常闭环，再按证据扩展到生活/工作来源、长会话与额外命令。真实外部账号、设备与发布分别取证。

<a id="iter-053"></a>
<a id="iter-059"></a>
<a id="iter-061"></a>

### ITER-053/059/061 · 第一方界面切片已交付，产品场景待验收

- **ITER-053：** 前端体验与跨端连续对话（PR #260/#275），第二批首页四个真实入口、常驻输入、按会话身份保留草稿与分页接续（PR #362/集合 PR #12），第三批到期复习、知识正文、用户自评、完成回执与完成历史重开（PR #387/集合 PR #16）。其余实时面板接线、真实模型与跨端用户操作闭环继续验收。
- **ITER-059：** 陪伴界面、最近会话与固定入口（PR #276）、桌面经典布局与移动陪伴（PR #306）已交付；学习记录推荐来源、真实模型与设备行为仍待验证。
- **ITER-061：** companionName/userAddress 与旧字段迁移、共享四步首次配置、Mizuki 默认人格形象与显式 Live2D 绑定已交付；服务端统一身份、真实模型与实机未验收。

| 批次 | 状态 | 内容与退出条件 |
|---|---|---|
| 第一批 | 已合入 | 对齐助手身份、首页目标、学习域追踪与指标口径（PR #358），PRD/SRS/DESIGN 与追踪一致 |
| 第二批 | 已配对合入 | 「接着上次 / 今日 / 记录 / 日记」四个真实入口、分页、首 100 条之外只读 GET、Android 学习面板由组合根注入；从首页找到原会话、完成澄清/产出并回看，刷新不造新 Turn，失败/未知状态可区分 |
| 第三批 | 已合入 | 「今日」只用真实到期复习、未完练习与当前会话状态，每项说明来源与原因并可忽略；到期项→知识正文→自评→完成回执/下次日期→首页刷新与历史重开；冻结界面存续期未知自评/作答请求与原幂等键 |
| 第四批 | 待做 | 固定源码、Provider/权限与界面能力，隔离样例后小样本观察；核对是否得到可用结果、接续入口是否减少卡点，保留失败、修订、成本与数据权利证据；不替代受控实验或发布 |

- **第三批剩余（未关闭原因）：** Focus 未完练习恢复与两端报告重开未接线（`PracticeStorePort` 缺读取方法，报告仅在内存）；跨崩溃未知意图、完整跳过流程、完整 provenance/撤权传播、用户效果与真实模型仍开放；来源状态不等于外部 Grant，自动建议派生保持关闭。
- **指标与实验：** 「每周有效帮助会话数」需在指标字典固定版本与成功判据（真实请求、可用产出/下一步、用户确认采纳，多轮修订去重）；模型 Completed、打开页面、复制与未解决对话不自动算成功；WELS 保留为学习域子指标。首轮小样本定位卡点，EXP-004 固定 Provider/权限/能力，长期记忆由 EXP-002 单独检验。
- **实施边界：** 界面不直接写仓储或复制调度器；第一方 UI 走集合仓/主仓配对 PR；声明工具先做 ITER-075 只读清单接线，附件进入模型前满足 ITER-076；恢复拒绝未闭合前不开始真实用户数据验收。

### <a id="iter-075"></a>ITER-075 · 规范已实施，声明工具执行接线待补

维护者已按 ADR-032 要求完成七分类目录、Manifest、版本、Registry 与发布门禁（集合 PR #4/主仓 PR #352），九个插件身份迁移与可重现分发包已交付。安装服务只登记定义，Core HostToolRuntime 过滤未绑定工具；工具出现在清单中不构成可用证据。

| 插件声明 | 尚缺执行接线的工具 | 已有能力与边界 |
|---|---|---|
| Anki | `anki_import_deck` | `anki_list_providers` 已接真实题库注册表；CSV/TSV/JSON 本地导入不等于 OAuth、增量同步、冲突与撤权闭环 |
| OCR | `ocr_parse_attachment` | 真实附件解析由 ITER-076 闭合，不接 Mock 宣称完成 |
| 日记风格 | `diary_generate_styled` | `diary_list_styles` 已接真实风格注册表；生成继续用既有 `styleId` 入口 |
| Home Assistant | `homeassistant_call_service`、`homeassistant_get_state` | 已有另名 `ha_*` 内置工具，须明确受信映射与参数差异；真实平台验收保留 |
| 小米健康 | `xiaomi_health_sync_daily` | 已有 `health_get_*` 只读工具；同步写入、厂商账号资格与副本删除分别取证 |

- **剩余验收：** 逐个确定声明到现有领域/受信 handler 的映射，统一 Manifest、SKILL、配置、参数与结果；未接通时显示实际不可用并纠正支持说明。8 个声明分别提供真实调用结果或明确的暂缓/取消决定；验证持久副作用、失败/取消、重复请求与停用/换代/撤权后旧调用拒绝。
- **依赖：** ITER-071 工具身份与审批代际、ITER-006/013 权限与撤权、ITER-003 数据删除；不以开放第三方代码补齐第一方工具；不重开第二套运行时。

### <a id="iter-071"></a>ITER-071 · 执行中，部分实施：共享行为所有权与重复实现整改

维护者已批准 ADR-030 与六批整改方案。工具 revision 与持久审批绑定、分支请求键贯通、共用问答与审批组件、Controller 保存 Turn 与消费游标、实例级 ToolCatalog、HTTP Turn 全路径只消费 Port、canonical SQLite 与保守 DDL 比对、术语契约由共享 Schema 派生、Fetch/Electron IPC 共享传输合同、会话长期消息真源均已交付（PR #323/#324/#326/#331 等）。ADR-035 已将回环端点判定统一到 `@aervox/contracts`；SSE 帧解析、凭据脱敏、日记模板标记、集成入参取值助手与预设 CRUD 仓储均已收敛到单一实现。

**Page 身份与撤权切片（已合入）：** 配置 GET/save/reset、资源读取与静默观察绑定 Page 身份与代际，同一 SQL 快照核对插件启停/可用性/生命周期与 capability，返回前复验；失配返回 409 且不改配置、Secret 或审计；四种 Bridge 调用逐次复验，不消费观察缓存。

- **剩余边界：** 旧复习缺回执返回 409、旧报告缺可证回执返回 `await_review`；全部主动写者撤权竞态、来源撤权再授权的代际绑定、跨进程自动接管未完成。
- **归属：** SQL 快照至客户端动作、跨窗口实时撤权、资源代际绑定、完整资源原子发布与 Page Token 资源通道归 ITER-006；全链删除与恢复归 ITER-003/010/011；完整文件图类型依赖 SCC 保留并报告，仅精确登记的 Schema 外键运行时环获准。
- **关闭条件：** 缺口逐项有真实入口或等价隔离故障回归，删除旧消费者后完成定向验证与新 `./aervox ci all`，再核对精确提交远端检查。

### <a id="iter-076"></a>ITER-076 · 拒绝防线已实现，真实扫描与 OCR 待接线

CAP-012/025、FR-EXT-001/002。首个切片已移除上传直接写 `clean` 与生产默认 Mock 回退：上传保持 `pending`，未通过扫描的附件引用统一返回 `ATTACHMENT_SCAN_UNVERIFIED`，在接单与会话创建前拒绝；解析与删除在写者事务内核对来源；回执摘要按选中原文重算 SHA-256，写入与重建在写者快照前重算并逐条核对有界预算；迟到扫描/解析结果不复活已删附件。

- **剩余验收：** 接入真实扫描与解析 Provider（格式、许可、本地/出网边界与预算）；生产装配读取实际附件，未配置或失败时明确不可用，Mock 仅用于显式测试/演示；保留来源、解析版本、置信度、人工纠正与幂等；低置信识别不自动计分或更新掌握度。真实扫描、持久扫描证明、兼容迁移与未知来源责任另验。
- **依赖：** 与 ITER-075 协同确定 OCR 合同，真实扫描通过后由 ITER-075 接线；共享 API/Schema 归 ITER-064，原图及派生删除依赖 ITER-003，资源与取消门槛依赖 ITER-013。CAP-024 完整文献阅读由 ITER-077 裁决。

### <a id="iter-064"></a>ITER-064 · 进行中：历史 API 契约按用户路径收敛

遵循[API 约定](docs/reference/API_CONVENTIONS.md)，依赖 ITER-063 的共享声明、认证与兼容门禁。OpenAPI 精确例外已由 147 条降至 117 条，唯一明细见 [实际路由例外](apps/api/test/fixtures/openapi-route-baseline.json)，不刷新基线隐藏遗漏。

- **已补共享端点：** 隐私/偏好 8 接口（PR #298）；基础技能 7 接口（PR #314）；会话分支 8 接口（PR #315）；质量反馈 2 接口（PR #318）；插件列表/启停/卸载及授权/撤权查询 7 个端点；LLM 配置、连接探测与四个 Preset 端点；`GET /v1/sessions/{sessionId}/history` 单页 20/最多 50、单轮 100 消息/256 KiB、整页 512 KiB，超限 422；`GET /v1/sessions` 与 `GET /v1/sessions/{sessionId}` 共享 DTO 与分页校验；`GET /v1/knowledge-items/{knowledgeId}` 共享响应。
- **剩余验收：** 按隐私/配置/插件写入口 → 会话详情/历史 → 作答/分支 → 内容/学习/主动模块分组清零例外；每个补全删除其精确例外，覆盖认证、请求/成功/错误 Schema 与旧客户端行为。Neo 生命周期、分支来源与布局恢复、大图性能、反馈读取预算、回答版本关联与复核队列仍开放。
- **边界：** JSON 共享端点不改变 SSE/文件/二进制协议；破坏性变化单列迁移决定；历史分页是即时投影，不是固定快照或完整导出；旧 unlinked 数据只读、不补造来源。

### <a id="iter-033"></a>ITER-033 · 确定性切片已交付，真实 Provider 与代际接续待评审

CAP-002/007。Core Provider 与本地 Driver 的统一目录、配置/能力接线、Faux 取消/故障、stop reason/usage 落库与通用 ModelRuntime DTO 由 PR #282 交付；本轮修复目录描述符可被外部修改、同 ID 重登记沿用旧 handler 的反例。

- **下一步：** 与 ITER-071 统一协议、配置、单次生成最终输出与预算；固定真实 Provider 验证取消/故障/就绪与完整对话闭环；补注册 generation 的宿主失效消费、跨 Provider 上下文交接与实现移除演练；以同一 Fake/Replay 轨迹对照终止语义与 usage 分账。
- **边界：** 依赖 ITER-008 制品/进程安全；Driver 缺省 unavailable，受限本地任务不得静默转远程；新增远程 Provider、制品信任或两栈持久语义先 ADR；标准测试桩关联 ITER-040，Core 保持零运行时依赖。

### <a id="iter-029"></a>ITER-029 · 执行中：连接版 CLI 补齐现有会话闭环

`@aervox/cli` / `siyu` 只消费本机 API 与 `@aervox/api-client/transport`，CAP-002/007/020。单次/TTY 连续会话、事件补读/终态、诊断、配置读写、JSON/JSONL、Token/幂等、审批/补问/有界取消已交付（PR #308/#319）；历史命令 `sessions history <ID>` 与模型配置/Preset 管理已接入共享 headless Client。

- **剩余验收：** 基于 ITER-064 持久历史分页完成真实模型下的跨客户端/API 重启接续与平台矩阵；打包产物连接真实 API/文件 SQLite，文件读取配置与密钥环境注入，省略 apiKey 按旧合同清空；命令不存密钥、不自动批准、不因超时取消已受理回合；共享包不反向依赖 CLI。
- **边界：** 学习/复习与记忆专用命令、独立运行另验，不扩大连接版为独立宿主；不增 Schema、中心服务或第二执行栈。

### <a id="iter-062"></a>ITER-062 · 自动化切片已移交，真实 Bot 与部署验收待环境

第一方文字适配器、连接代际、持久队列与来源隔离由 PR #284 交付，决定见 [ADR-029](docs/reference/adr/ADR-029-bot-platform-adapters.md)。

- **剩余验收：** 在可用账号/环境下验证微信扫码/配对/连续对话、QQ/NapCat 多成员隔离与重连、独立宿主与关闭窗口后运行、Linux 重启恢复（见[接入指南](docs/how-to/connect-bots.md)）；真实模型与平台连接分别记录，缺环境保留未验，不以模拟协议替代实证。
- **边界：** 可与 ITER-015 部署切片并行；独立运行/重启恢复依赖主管能力及授权/恢复门禁；缺 Bot 账号不阻断本机交付；连接成功不等于回答成功，未知结果不盲重发。

### <a id="iter-015"></a>ITER-015 · 主管切片已实现，安装升级与分发待评审

ARC-13、CAP-001/018/027。PR #272 已有原生主管切片；完整 API/Worker/模型归属、数据目录、端口、Token、版本、就绪与退出仍须整体验收。

- **依赖：** ITER-006/008 与 ITER-011/013 必要门槛；新主管差量先 ADR；与移动运行位置决定协调，不因现有 Helper 自动认可部署方案。
- **验收：** 干净用户目录安装、升级、中断、端口占用、磁盘满、异常退出与卸载保留数据；签名/公证/平台实机矩阵独立记录；ITER-008 的 ETag/If-Range 持久化、磁盘/时长与就绪分级先核对范围，HTTP 200 或下载完成不等于模型可用。

### <a id="iter-032"></a>ITER-032 · 基础投影已交付，长对话保真与真实摘要待评审

CAP-002/005/007。PR #281 已有保真事实输入、可注入摘要器、Base 后加载历史、字符预算、零尾部与空摘要拒绝；规则裁剪仍明确「未生成摘要」。

- **剩余验收：** 先定义必须保真的目标、未解决错因、偏好、承诺与来源，再接产品权威事实加载与真实摘要 Provider（默认关闭）；固定长对话事实/来源可追溯，超大工具组不破坏调用/结果配对，输入加预留输出不超窗口；模型可见投影由权威历史重建，展示与持久历史分离。压缩不是删除，原文/摘要/索引受 ITER-003/010 约束。
- **现状：** 生产执行装配仍调用无 summarizer 的规则压缩，Core 明确报告未生成摘要；涉及对话契约差量先 ADR，最终窗口与 ITER-007/033 协同，测量归 ITER-017。

### <a id="iter-012"></a>ITER-012 · 待实施：索引生命周期与可切换投影

ARC-08、CAP-005/026，依赖 ITER-003 删除/召回资格，不恢复旧隔离列。

- **剩余验收：** dirty/reindex、来源修订、模型/维度版本与可选旧列回填；来源修改后旧投影失效、故障追平及 A→B→A 切换；固定中文语料 Recall@K、空间与重建成本，收益由 ITER-017 测量。
- **现状：** 向量补齐仍按 `e.id IS NULL` 扫描，尚无完整来源修订失效重建；现有 FTS/向量查询与补齐不等于生命周期完成。

### <a id="iter-026"></a>ITER-026 · 已有实现待评审：第一方学习插件边界

S1～S7 与评审修正由 PR #250 实施，决定见 [ADR-016](docs/reference/adr/ADR-016-base-boundaries.md#cr-060)，CAP-002/007/016；本条只做有限验收。学习闭环保留主仓事实真源，`plugins/focus-mode` 不转自选模块，CAP-003/004/006 端点不变；ADR-031 允许 `plugins/` 集合仓整体以固定提交 submodule 挂回原路径，修订原源码托管限制。

- **复核：** 宿主纯净性零违规/零豁免，删除插件实现后三相移除演练与 Web/桌面组合根 typecheck 通过；插件禁用无专属请求/工具，旧配置一次迁入 `pluginState` 不丢失；安装记录、配置与数据管理保留；插件 id 唯一、历史别名删除。
- **兼容：** 通用状态/metadata/流事件/槽位/设置/Composer/工具/路由接缝保留，Core 不含产品提示词/刷题工具；分发只含 manifest/config Schema/SKILL 且可重现；破坏性差量按 ADR-016 维护。端口/DTO/事务剩余归 ITER-071；本地隔离演练不涵盖真实模型或独立 UI 运行，不能关闭 ITER-026/033。

### <a id="iter-072"></a>ITER-072 · 进行中：FlowCampus 第一方校园规划插件

沿用 CAP-020 第一方受信构建、ADR-030 行为所有权与本地单用户 SQLite 数据责任；依赖 ITER-026 插件生命周期与 ITER-053 界面接缝，Android 独立宿主接线、系统权限与后台验收归 ITER-009。

- **已交付：** `ap-tool-flowcampus` 内聚确定性下一站、出发时刻、空档任务预算、具体日期日程/地点/任务与手工路程维护；共享结果供移动陪伴卡片、工作台与只读聊天工具消费；去除固定演示时钟与自动种子数据。校园文档复用插件配置 SQLite 存储、Schema 校验、revision CAS 与生命周期代际；停用/缺包保留数据并撤销 UI/工具/端点。九插件身份迁入集合仓并保留历史记录。
- **课表与导入接续（已合入）：** 按现行主线恢复周课程、隔周/跨日、单次到达/取消/调课及有界 CSV/ICS 预览导入；课程草稿、预览与保存绑定 revision/生命周期，稳定来源防重复，跨类型冲突预览即拒绝；版本 1.1.0 以可选字段扩展文档与 Schema v1，旧数据只读不改写；集合 PR #20 与主仓 PR #391 配对合入，主机学习/删除保护 PR #389/#390 已合入。
- **剩余验收：** 真实高德、定位、系统通知、原生独立端插件存储接线与签名发布继续开放；不以页面可运行代替这些能力。

## 4. 移动端：ITER-009 Android 独立端与硬件定位

<a id="iter-009"></a>
<a id="mobile-continuation-plan"></a>

### ITER-009 · 进行中：Android 独立端接续与硬件定位

沿用 Android 独立端、Material 3 与大角色方向；产品主线和唯一来源为 [ITER-053/059/061](#iter-053)，手机负责把闭环落到独立端，按「当前路径正确性 → M0 真机闭环 → 数据保全与签名内测」验收。已接受 ADR-022 的独立运行、Android 先行与 M0 隔离原型（固定内置 SQLite、原生持钥模型桥）；已有 M0 实现授权继续有效，设备/凭据选择、重大数据责任与签名渠道按实际条件确定。

| 范围 | 已合入能力 | 当前剩余 |
|---|---|---|
| 会话与执行 | 前台文本、多轮工具、逐次设备审批、改名/删除、历史分页与有界导出；分页、首 100 条之外只读 GET、持久问答已合入；问题绑定原 Turn/Attempt/invocationId/step | 标题筛选仅覆盖已加载列表；手机强停、原问题重开与答案提交矩阵待真机验收；跨进程自动续跑未开放 |
| 学习与人格/日记 | 本机目标、题库、练习、错题、计划仓储与路由；共用判分/排期纯模块；人格进入模型上下文，日记保留版本 | 第二次首页到学习面板、日记入口与 chat 互斥待集成验收；面板固定三题练习/报告/今日复习，错题再练与计划管理可达性待补；真实素材与模型质量未验 |
| 数据保全 | 同结构备份导出与凭据/投影排除；PR #359 禁用恢复入口并在解析/SQL 前统一拒绝；实际删除→旧备份拒绝→Transport 重开回归通过 | 完整删除事实、可信历史边界、独立 deny 重放与跨版本升级归 ITER-003/010/011 |
| 原生系统与界面 | TTS、一次性语音识别、SAF 文件、HTTPS 题库导入、本地复习通知、有界 root 动作；Shizuku 为 root 之外第二 transport（固定动词表）；短屏/IME/安全区回归 | 普通权限、root/Shizuku 拒绝/撤销/退后台待真机取证；无图片 OCR、泛用文件/通知工具或后台生成 |
| 工程与设备 | 固定制品与唯一 Schema，JVM/debug APK/模拟器仪器测试与主仓 CI 已通过 | 模拟器不等于物理设备支持矩阵；当前仅 debug 包，正式签名、升级/回退与发布未验收 |

| 批次 | 范围与前置 | 退出条件 |
|---|---|---|
| 先决：恢复拒绝已合入 | PR #359 已合入，全部安装保守拒绝恢复；实际删除留痕与完整安全恢复独立推进 | 真实备份→删除→旧备份拒绝→重开不复活反例通过；未知历史保持拒绝，恢复重开另满足可信删除事实与账本/水位 |
| 第一批：隔离验收与手机可达性 | 固定提交/Schema 指纹/APK 摘要与 Android/WebView/ABI/页大小；测试 applicationId 与日常安装隔离；复验分页、按身份接续、首页学习入口与 Transport 接缝，不另写领域实现 | 测试入口与用户数据分离；旧会话可找回，翻页/筛选/改名/删除不串会话或清草稿；主线练习/错题/复习按真实回执闭环 |
| 第二批：持久补问与故障工具 | 复用 `pending_user_questions` 与共享问题/答案命令，保持原 Turn/Attempt 身份与事件同事务；Host 与 Native 共用等待器 | 重开可识别原问题/答案或明确过期；同答案返回原回执，异答案/过期拒绝，丢回执不造新问题或新 Turn；不冒称自动续跑 |
| 第三批：真机与真实 Provider 收口 M0 | 隔离目标、必要命令与故障工具；物理手机、符合 HTTPS/SSE 合同且支持工具的 Provider、凭据与预算；电脑 API/Worker 关闭，普通权限先行 | 多轮文本、一次补问、取消/历史/重开及终止矩阵取证；无双 Turn、重复模型调用或未知副作用重放；`local_only` 拒绝通过后关闭 M0 |
| 第四批：产品主线日常验收 | 在真机验收首个闭环、真实首页来源与学习路径；人格/日记验证上下文、素材来源、失败与跨日刷新 | 电脑关闭仍完成交代、产出/下一步、确认与回看；学习记录按真实回执更新，重复不重复计分，模型失败不发布假结果 |
| 第五批：数据保全与基础签名内测 | M0、数据范围、旧安装/升级责任、签名持有者、包身份、渠道与支持矩阵；签名工程可与真机取证并行 | 新装、同签名覆盖升级、中断与回退保留数据；许可、隐私、16 KiB、性能/耗电验收；debug 与正式签名不同不可覆盖，卸载清数据不算升级保全 |

**执行中终止与恢复矩阵（必须覆盖）：** 接单前（前后台切换、回执迟到、进程终止 → 拒绝未接单发送并保留草稿）→ 接单事务提交前后（强杀、SQL 回执丢失、原生 drain 未确认 → 原业务键/回执裁定，无双 Turn，未知连接隔离）→ 模型首段前与流中（断网、超时、锁屏、后台、强杀 → 保留已提交安全前缀，如实收敛，不自动重跑）→ 取消与终态持久化（回包丢失、终态未消费、重开 → 以持久回执为准，无假完成）→ 补问等待及答案提交（丢回执、重复/过期答案、强杀 → 命中或拒绝原问题，不重复作答）→ 删除完成后（迟到分片、旧 fencing 写、重试/重开 → 不复活已删正文）→ WebView 文档退休（crash、导航、重载、迟到回调 → 撤销旧准入与回包）。

- **阶段门槛：** M0 需普通权限、隔离库、真实 Provider 前台闭环、进程终止恢复、补问/取消/删除/迟到写/凭据与 `local_only` 拒绝全部取证；基础内测需 M0、实际开放的数据保全/诊断及支持矩阵、许可、签名、新装/升级/回退；移动助手 Beta 需首个日常场景与数据权利验收；正式发布需全部声明能力通过目标设备、性能/功耗、升级/恢复/回滚、签名渠道与许可，保留已知限制。
- **并行与依赖：** 原生生命周期/Provider、手机交互、确定性测试/设备验证三线并行；共享正确性回链 ITER-002/071/007/003/010/013/033/032；数据责任回链 ITER-011 与 ITER-003/010；跨进程续跑归 ITER-010、双向同步归 ITER-028，不复制活动 SQLite/WAL、不引入多租户。Shizuku/root 沿 [ADR-022 能力分级](docs/reference/adr/ADR-022-mobile-runtime-access.md#能力交付与授权分级)，固定设备动作、逐项授权、仅前台，不提供任意 shell 或第二执行器。
- **已有交付与证据：** 平台选择、原生能力、确定性夹具、界面、预算与生命周期修复的逐条结论与未覆盖范围见[移动端交付证据](docs/explanation/mobile-delivery-evidence.md)。

## 5. 有证据再投入的性能与维护工作

### <a id="iter-017"></a>ITER-017 · 待评审：统一测量与收益决策

FND-07/08/10、ARC-05/08/12，依赖 ITER-013 正确性与指标，依据 [ADR-024](docs/reference/adr/ADR-024-native-runtime-boundaries.md) 测量代码搜索、向量端到端、三平台活动 Helper 与计算隔离；PR #272 已有有界搜索、向量对照、活动 Helper、音频/插件 Worker 与 Cargo/IPC 收敛。下一步在固定同设备同数据报告 P50/P95/P99、失败率、内存与质量，分别决定 Prompt/压缩、SQLite 竞争、topK、隔离与资产缓存投入；未达门槛即停止，不为表面速度扩大测试并发。

### <a id="iter-027"></a>ITER-027 · 待评审：SQLite 写竞争与后台退避

ARC-05/FND-07，依赖 ITER-002 Outbox 归属与 ITER-013/017 指标。IPC 唤醒、写压退避与连接自愈已实现；有限负载（500 ms 节奏双写者）通过，0/40 ms 压力仍留下积压，排空与长期支持负载未完成。验收需固定密集会话/后台任务样本，验证退避至 3 s+、避免空写轮询，报告 SQLITE_BUSY、锁冲突、P99 与长周期表现；不承诺任意负载，保留 WAL 快照与短事务，不盲重试 BEGIN，不把外部副作用放入事务。

### <a id="iter-040"></a>ITER-040 · 建议：标准测试 Provider 与可选重试

依赖 ITER-039，服务 ITER-033 parity。先统一 replay/scripted/adapter-sim/mock 的能力声明与标准轨迹，无法合并的桩写明用途；不为统一名字扩大维护面。真实需求成立后才做默认关闭、可注入的单请求重试（有界次数、指数退避/jitter、429/5xx 与计费错误分类），与宿主跨 Provider 降级只留一处政策，不新增 Provider、不破坏 Core 零运行时依赖，不重放未知副作用。

### <a id="iter-079"></a>ITER-079 · 已实施待评审：测试经济性

维护者指出测试投入相对产出偏重。实测后只改有证据的部分，不删测试、不降覆盖：

- 并发度改为半核数并封顶 4（10 核机 4、CI 4 核机 2）；测试库分布在独立临时目录、HTTP 使用 `port: 0`，共享磁盘带宽争抢仍在，收益由实测确认。
- 默认单测超时收到 15 s，长用例（v1 迁移演练、schema staging 重建、LLM 流上限探测、原生进程生命周期）就地标注 30 s。
- 新增 `scripts/gate-config.mjs`：解析门禁实际调用的脚本集合断言成员关系，`assertCommandOrder` 比较 token 位置守住「构建先于测试」，`assertCommandIncludes` 断言动作存在而不冻结措辞；拒绝 `|| true`、管道吞错等绕过形态，并补对应回归。
- 3 个零夹具用例先迁回包内，其余私有实现测试迁移暂缓。
- **剩余边界：** 未做全量测试迁移；`check-dev-launcher` 两项环境失败归因未改；不改变产品行为或测试判据。

### <a id="iter-080"></a>ITER-080 · 已实施待评审：桌面壳体积、CSP 与 CAP-018 打包态实测

只动打包与安全策略，不改产品行为与业务契约：`app.asar` 去除渲染依赖重复打包、contracts OpenAPI 与 native 副本，由 138 MB 降至 16 MB（macOS arm64 目录包 424→298 MB，其余为 Electron Framework）；移除无引用的 Cubism 2 CDN 脚本，Live2D Core 复用手机端同一固定制品；关闭 `runAsNode`、`NODE_OPTIONS`、`NODE_EXTRA_CA_CERTS` 与 `--inspect` 并启用 Cookie 加密（开启 fuses 需 `resetAdHocDarwinSignature`）；补 renderer 生产 CSP 与 `file://` 下模型 URL 按页面协议解析的修复；新增打包态与移动端资产校验回归。

- **剩余边界：** Linux/Windows 打包、正式签名与公证、自动更新、真实 API/模型连接下资源预算、renderer 稳态 CPU、崩溃恢复与后台生命周期未验；不提高 CAP-018 发布状态。

## 6. 条件性扩展与研究

以下保留原提案或条件授权；进入实施前须满足各自前置，不分配硬件开发、第三方平台或 HLS 真实环境工期。

### <a id="iter-077"></a>ITER-077 · 部分范围已裁决：本地能力与后续可选插件

2026-11-06 维护者决定：当前主线保持本地单用户；CAP-028 社区、CAP-029 公众名词页、CAP-031 内容与技能市场、CAP-032 机构与监护作为后续独立阶段，以可选插件承载，Host 不增加租户隔离。复用 Manifest、权限、生命周期与卸载边界；不指定公开部署、账号、结算或机构数据责任。PR #364 已更新 PRD/SRS/ADR-030/031 与覆盖矩阵合同（四项仍 `Mapped`、P3/R5）。

| CAP | 待裁决范围与最低闭环 | 现有边界 |
|---|---|---|
| CAP-021 学习路线与视频推荐 | 推荐来源、排序/解释、失效、反馈与商业内容标识 | 复用学习事实，不建第二真源 |
| CAP-022 兴趣分析与跨域推荐 | 授权信号、解释、关闭/重置、敏感属性限制与偏差评估 | 依赖 CAP-033 授权与 ITER-003 删除责任 |
| CAP-024 文献阅读与发散 | 解析格式、页码/段落引用、长文分段、来源/版权与失败恢复 | ITER-076 OCR 不替代完整文献阅读 |
| CAP-028 社区互助 | 发布/回答状态机、角色/信誉、举报申诉、审核与未成年保护 | 后续可选插件，服务与数据责任另验 |
| CAP-029 名词解释网页 | 发布/更新/撤回、来源失效、分享/SEO、隐私预览与版权 | 后续可选插件 |
| CAP-031 内容与技能市场 | 商品/版本、审核、许可证、结算/退款、下架与已购兼容 | 后续可选插件，依赖 ITER-075/005/006；第三方执行归 ITER-019 |
| CAP-032 机构与监护模式 | 角色/邀请移除、最小可见、同意、审计与授权报表 | 后续可选插件，机构授权与数据责任独立 |

- **进入与退出：** 逐能力决定纳入近期、保留远期或取消/替代，保留原 CAP 与原因；明确真实场景、服务形态、成本、数据/权限/版权责任与可测验收；重大决定先 ADR。已有实现相关的 28 项继续由覆盖矩阵剩余条件承接，不新增重复任务；正式发布仍须目标环境与门禁。

### <a id="iter-078"></a>ITER-078 · 实现已合入，真实用户库与运维待验收：可选 PostgreSQL 主库插件

ADR-034、FR-DATA-002；操作与限制见[数据库契约](docs/reference/DATABASE.md#postgresql-operations)。`ap-tool-postgresql` 为 optional，SQLite 保持默认；首次迁移/激活需已安装启用，宿主持有驱动/Session/同源 Schema、仓储、加密启动配置、迁移与恢复。激活后声明包缺席、停用或卸载不改变已选 PostgreSQL；连接、凭据或目标结构故障 fail closed 并保留离线修复，无旧 SQLite 回退；两种后端均保持单用户、单主库与原来源/删除/撤权责任，不恢复租户列或 RLS。

- **隐私决定：** 维持 BR-PRO-003/PRIV-PRO-002：远端或无法证明本机的目标拒绝主动数据与来源不可分类历史，关闭画像不使旧数据获得迁出资格；Vault、附件、设备身份与恢复控制账本保持原本机故障域。用户自管远端主库的运营方、地区、访问、备份、保留与删除。
- **已实现：** PostgreSQL 16+ 连接/方言、Schema/实例指纹、表达式适配、市场声明与安装语义；离线整库迁移（源锁、备份、全行/引用/插入位置/搜索投影核对）、`status/migrate/activate/recover/abort` CLI、API/Worker 共享生效目标、未知 COMMIT 不重放；隔离 PostgreSQL 16/18 的漂移、内容哈希、Unicode/NUL、远端主动拒绝、启动中断及打包 CLI 回归已通过；集合 PR #13 与主仓 PR #374 已合入。
- **剩余门槛：** 真实用户库与远端证书、服务运营与备份责任；当前不提供自动反向迁移，SQLite 专用原生缓存/P2P/文件恢复不能直接用于 PostgreSQL；非配置历史缺少完整分类时保守预检可能拒绝；真实发布未验收。

### <a id="iter-019"></a>ITER-019 · 建议：第三方可执行插件开放决定

先证明声明式/第一方扩展不足，再决定开放范围、信任根、能力代理、SDK/宿主兼容、配额与生命周期；沿用 [ADR-009](docs/reference/adr/ADR-009-electron-plugin-sandbox.md) 进程外隔离、默认无权限与撤权基线，改变须修订 ADR。未选定不建通用平台；第三方 UI 由 ITER-056 承接，安装恢复依赖 ITER-005。实施前完成范围/威胁/成本评审并拆独立 Host、签名、依赖、授权代理、资源限额、强杀/崩溃恢复与撤权清理验收。

### <a id="iter-056"></a>ITER-056 · Proposed：第三方根界面开放

[ADR-026](docs/reference/adr/ADR-026-ui-surface-open-ecosystem.md) 未批准实施；信任分级、能力白名单、隔离降级、独立安装/升级/回滚先评审。第一方薄 UI 与 ITER-071 共享 Controller 不构成开放第三方授权；原生移动范围留 ITER-009 与 [ADR-022](docs/reference/adr/ADR-022-mobile-runtime-access.md)。

### <a id="iter-016"></a>ITER-016 · 建议：所选单设备 PoC

依赖 ITER-009 价值决定，先设备 ADR/单一协议；音频/OCR 须证明真实产物，独立算力盒依赖 ITER-015。模拟器加开发板验证身份、ACK、幂等、截止、撤权与热插拔；设备缺席核心流程不受损；取得五至十人记录与价值证据，不以接口响应替代实物成功。

### <a id="iter-018"></a>ITER-018 · 建议：第二终端与样机决策

仅在 ITER-016 价值成立后检验共享生命周期，再决定 PCB、结构、电源与小批；无线、电池、采集、运动另评审，PoC 不自动授权量产。两端不复制宿主，更新/回滚/删除可测；验证 24→72 小时稳定、功耗温升、密钥/追溯/维修取证，发布另验。

### <a id="iter-028"></a>ITER-028 · 挂起：纯本地加密同步探索（实现已移除）

CAP-018/027，遵守[数据库契约](docs/reference/DATABASE.md)与 ADR-022，不引入中心化多租户库。2026-11-27 卫生审计已移除从未可达的 `packages/sync-runtime`、`packages/repositories/src/sync/p2p-changeset.ts` 及 5 个测试文件；需要时从 git 历史（`fac39e36`）恢复。`git-snapshot.ts` 未删除，属数据库快照搬迁生产实现。挂起原因：承诺-揭示配对、Ed25519 设备身份、SAS transcript 与分向密钥等结论仍有参考价值，跨端目标未变。

- **恢复实现前须重新满足：** 显式配对、端到端加密、`local_only`/混合来源范围与删除撤权传播先成立；UDP 多播发现与静态对端兜底，验证重放/乱序/篡改拒绝；以行时间水位与显式墓碑代替 Session Extension，接收白名单/漂移隔离/墓碑四向裁决，不复活已删数据；真实 Capacitor/Electron 同网直连学习进度/错题成功，不以原型宣称多设备可用。

### <a id="iter-021"></a>ITER-021 · 建议：HLS 可行性真实验证

依赖 ITER-020，[ADR-023](docs/reference/adr/ADR-023-hls-research-execution.md) 已接受研究范围，CAP-007/020/027；研究执行器已合流 Core，真实模型与 Vitis 镜像未配置，H1～H4 未启动。按[阶段条件](docs/how-to/run-hls-agent.md#hls-plugin-delivery) H1→H2→H4，H3 题集/协议可并行。验收：固定模型/镜像/环境，真实裸跑与 Agent 双入口、正反样例、隔离/杀停可复现；开发/留出按家族隔离，四组同配置/固定分母/独立样本/增益区间/成本完整，未公开判定保留缺口。

### <a id="iter-022"></a>ITER-022 · 建议：HLS 扩大验证与冻结提交

仅在 ITER-021 支持继续、正式范围与必要 ADR 评审、取得最新细则与窗口后进入 S1～S3；正式评分 ABI/反馈、分级判定及独立 pass@1/pass@5 可追溯，目标环境满足预算，另一队员在干净断网环境复现双入口/哈希；包、依赖/模型/技能声明与失败/成本报告完整。实际赛事提交依窗口与用户授权，不自动包含产品化、微调或采购。

### <a id="iter-043"></a>ITER-043 · 条件规划：HLS 可选插件产品化

仅当 ITER-022 竞赛证据完整、有真实学习/调试需求且产品范围与独立 ADR 接受后进入 M1～M6；新增 CAP 待立项，目前未建独立仓、未接产品、不承诺工期，本条仅获规划授权。范围：非核心实现独立子仓经 workspace 消费、主仓单一接口/受信装配、默认不激活；公开题导入→生成/验证→诊断→取消/复盘/导出闭环，工具有真实 handler，撤权阻断副作用；补齐安装/升级失败、禁用/缺包/卸载/重装/回滚与实现缺席仍可导出/删除验收。

## 7. 设备与移动端的待决策项

已接受的手机独立、Android 先行与 M0 普通实现继续沿原决定推进；以下保留硬件候选与移动端后续待决定事项，不替用户批准采购或实施未裁定的扩展。

| 决策 | 建议起点 | 需要的证据 |
|---|---|---|
| 硬件候选的电脑依赖 | 手机已选择电脑关闭后独立使用；硬件配件分别比较依赖现有电脑与独立算力盒 | 典型使用时段、成本/能耗、维护能力与本地模型规格 |
| 首个硬件形态 | USB 桌宠、专注旋钮、电子纸卡可优先做低成本概念比较；语音/扫描由真实能力决定 | 用户价值、外设替代、Provider 真实性、无设备时流程完整性 |
| 移动端正式支持范围 | 已选择独立端、Android 先行；优先验证 arm64、4 KiB/16 KiB 与代表系统设备，按 Android＋WebView 功能组合裁定；iOS 后续独立验收 | 原生 SQL 桥要求 API 28+，WebView 需 `MULTI_PROFILE` 与 `WEB_MESSAGE_LISTENER`；再取物理手机、真实 Provider、SQLite/密钥、生命周期与升级证据；`minSdk24` 不等于正式下限 |
| 后台执行语义 | 当前退出前台请求取消并在重开复核持久状态；持续后台生成先定义用户开启、可见通知、停止与进程死亡行为，再选前台服务或系统调度 | 持久所有者、取消/撤权、未知回执、系统调度限制与功耗；安全退休不等于自动续跑 |
| 数据备份与升级 | PR #359 已关闭所有安装的恢复准入，保留可读导出；完整恢复复用停写/drain、staging、校验与回滚，跨机重配模型凭据 | 历史硬删安装不能补造事实，缺可信历史边界仍拒绝恢复；旧版升级、空间不足/中断、主库/账本/密钥故障域与旧备份不复活须取证 |
| 发布渠道与签名 | 明确签名持有者、包身份、发行渠道与旧 debug 安装处理，再形成范围明确的签名内测包 | 支持矩阵、发行签名、版本递增、Live2D/角色许可、依赖审计、新装/同签名覆盖升级与回退；卸载清数据不算升级保全 |
| 同网连接与认证 | 明确发现、证书、设备凭据与撤销；同一 Wi-Fi 不等于授权 | 当前 Token 与隐私契约身份要求的差量及威胁评审 |
| 跨设备数据范围 | 普通资料与 `local_only`/混合来源严格分开 | 导出/同步授权、删除传播、离线期限与来源验证 |
| 首个日常助手场景 | 维护者已选择主动个人助手产品与界面整合；建议先做「交代一件事→必要澄清→可用产出/下一步→用户确认→重开回看」；学习建议从真实复习/错题进入行动 | 首页来源、会话身份、结果确认与成本可核验；学习域保留作答幂等、来源/删除传播与实验口径；生活/工作来源与后台主动执行另据价值决定 |
| 增强权限与跨平台时机 | 系统 API 按用途授权；root 与 Shizuku 均为固定设备动作（点击/滑动/按键/ASCII 输入/启动应用）执行通道，Shizuku 为 root 外并行 transport 且不共享任意命令，逐项关闭与前台限制先行；Android 闭环与移动 Host 契约稳定后再规划 iOS 与本机推理 | root/Shizuku 真机动作、授权撤销、服务死亡与降级；Shizuku 实际 UID 校验；iOS 独立存储/密钥/生命周期/签名及本机推理资源/许可 |

## 8. 已移交切片与历史证据

已移交条目保留结论、PR/CI 证据与未关闭边界；真实模型/设备/签名/发布限制继续有效，不因排序提高 CAP 状态。

<a id="core-repository-migration"></a>

### ITER-035 接续 · 已移交：Core 独立仓库与必需子模块

`packages/core` 已迁至公开 [Aervox-core](https://github.com/Aervox-agent/Aervox-core)，以固定提交 submodule 接回原路径，沿用 [ADR-021](docs/reference/adr/ADR-021-aervox-core-standalone-package.md#仓库分离与主仓集成)；冷克隆验证缺 Core 明确拒绝，`mise tasks run install` 精确初始化必需子模块；源码迁移不等于公开 npm 发行或产品发布（PR #348、Core PR #1/#2）。

<a id="iter-073"></a>

### ITER-073 · 已移交：第一方插件组织集合仓与固定接入

[ADR-031](docs/reference/adr/ADR-031-first-party-plugin-repositories.md) 已接受：`Aervox-agent/Aervox-plugins` 以固定提交 submodule 挂载到 `plugins/`，保留包名、接口与默认组成，插件在根工具链与根锁下编排（PR #349）。

<a id="iter-074"></a>

### ITER-074 · 已移交：UI Surfaces 迁入 Aervox-plugins

第一方根界面表面包迁入集合仓 `plugins/surfaces/`，主仓以 workspace 消费；不改变界面行为与既有验收结论。

<a id="iter-070"></a>

### ITER-070 · 已移交：PR 终审与文档现状归档

原授权 #307～#320 已按依赖顺序合入并清理分支；PR #313/#314/#316/#321/#322 分别补 Bundle symlink 清理、ZIP 冲突、终态/水位快照、Fastify 安全升级与文档门禁。历史材料移出主仓，原字节哈希、稳定编号与失败记录见[归档包](https://github.com/3yearsZhuang/Aervox-docs-archive/tree/86d3c85d51fbc22e90cabc26736e17ff9b1dadbc/audits/2026-10-23-document-reconciliation)。

**已交付条目索引。** 以下编号全部已移交，详细交付、失败与剩余边界由对应 PR 与 CI 保存；保留锚点供历史文档引用。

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
| <a id="iter-035"></a>ITER-035 | 建立独立 `@aervox/core`、内存 HostToolRuntime、轻量出口与分层许可证；ADR-021。独立仓库迁移见[接续条目](#core-repository-migration) | [PR #244](https://github.com/3yearsZhuang/Aervox-harness/pull/244) |
| <a id="iter-036"></a>ITER-036 | 伴学 Prompt、工具契约与宿主 guidance 迁出内核，收窄内核导出面；ADR-021 | [PR #245](https://github.com/3yearsZhuang/Aervox-harness/pull/245) |
| <a id="iter-037"></a>ITER-037 | 移除 agent-loop/cli-approval 过渡壳，下游直连 core，内核类型自持与边界守卫；ADR-021 | [PR #248](https://github.com/3yearsZhuang/Aervox-harness/pull/248) |
| <a id="iter-038"></a>ITER-038 | Provider stopReason 归一与输入/输出 usage 分账 | [PR #247](https://github.com/3yearsZhuang/Aervox-harness/pull/247) |
| <a id="iter-039"></a>ITER-039 | 内核截断 fail-closed（整批拒绝截断工具调用）与 usage 缓存/成本分账 | [PR #259](https://github.com/3yearsZhuang/Aervox-harness/pull/259)、[PR #257](https://github.com/3yearsZhuang/Aervox-harness/pull/257) |
| <a id="iter-041"></a>ITER-041 | 拆分 executor 流式收集、工具管线与终态收口，统一审批裁决 | [PR #249](https://github.com/3yearsZhuang/Aervox-harness/pull/249) |
| <a id="iter-042"></a>ITER-042 | ExecuteResult interrupted 与 AttemptStatus 对齐，保留 reason；持久化枚举不变 | [PR #251](https://github.com/3yearsZhuang/Aervox-harness/pull/251) |
| <a id="iter-044"></a>ITER-044 | Core 审核整改第 1/5：执行正确性收口（审批等待后的取消/租约竞态、模型截断工具执行、父子控制传播、next-step Inbox 丢失） | [PR #257](https://github.com/3yearsZhuang/Aervox-harness/pull/257) |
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
