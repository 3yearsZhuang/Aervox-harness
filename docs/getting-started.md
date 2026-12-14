---
id: AVX-DOC-002
---

# 从哪开始

<a id="AVX-TUT-001"></a>

本页带你完成安装、启动和首次对话。协作规则见[贡献指南](../CONTRIBUTING.md)，任务相关契约从[文档导航](README.md)进入。

<a id="avx-tut-001"></a>

## 1. 准备工具链

先按 [mise 安装指南](https://mise.jdx.dev/getting-started.html)安装 mise；macOS 也可用 `brew install mise`。然后克隆仓库，在仓库根完成首次初始化：

```bash
git clone https://github.com/3yearsZhuang/Aervox-harness.git
cd Aervox-harness
./aervox setup
```

工具版本由 [mise.toml](../mise.toml) 锁定。`./aervox setup` 先执行 `mise install` 并初始化必需的 `packages/core` 与 `plugins` 子模块，再以 `pnpm install --no-frozen-lockfile` 重新解析和安装依赖，因此可能更新 `pnpm-lock.yaml`。

日常按已有锁文件安装依赖，在仓库根运行：

```bash
mise tasks run install
```

该任务先初始化主仓固定提交的 Core 和插件集合仓，再使用 `--frozen-lockfile`；`./aervox dev` 各目标也会先检查这两个产品子模块并按锁文件安装依赖，失败时保留原错误并退出。需要重新解析依赖时再显式运行 `./aervox setup`，不要在子包重复安装。

Core 源码维护于 [Aervox-agent/Aervox-core](https://github.com/Aervox-agent/Aervox-core)，插件源码与声明维护于 [Aervox-agent/Aervox-plugins](https://github.com/Aervox-agent/Aervox-plugins)。主仓分别以 `packages/core` 和 `plugins/` 子模块固定提交，继续通过原有 workspace 包使用；插件包名、接口与默认产品组成保持。直接运行 `pnpm` 前或切换分支后，可先显式同步必需子模块：

```bash
git submodule update --init -- packages/core plugins
```

不要在子模块有未提交改动时强制切换版本。贡献和更新子模块引用的流程见[贡献指南](../CONTRIBUTING.md#验证与交付)。

### 1.1 `mise install` 的供应链校验失败

`mise install` 会为 `[tools]` 里的 `npm:` 条目单独解析依赖，不受本仓库 `pnpm-lock.yaml` 约束。若某个传递依赖的新版本缺少 npm provenance 证明，mise 的 `no-downgrade` 信任策略会拒绝安装并报 `trust downgrade for <pkg>@<version>`。

已知案例（2026-12）：`npm:markdownlint-cli2@0.23.3` 解析到 `fastq@1.20.4`，而历史版本 `1.20.0` 有可信发布者、`1.20.4` 没有，安装因此失败。排查要点：

- `pnpm-lock.yaml` 锁的是 `fastq@1.20.1`（有证明），与 mise 安装路径解析到的版本无关，属于两条独立链路。
- 该依赖链为 `markdownlint-cli2` → `globby` → `@nodelib/fs.walk` → `fastq@^1.6.0`，不是直接依赖。
- 项目侧的 `pnpm` overrides 不作用于 mise 的独立安装，无法用它绕开。
- 放宽信任策略会削弱供应链校验；门禁工具版本按[开发约束](../CONTRIBUTING.md#development-constraints)只取 `mise.toml`，因此更换安装来源同样需要维护者决定。

有 mise 缓存的 CI job 会复用旧缓存而跳过重新解析，无缓存的 job 则每次都会失败，表现为同一工作流中部分 job 成功、部分失败。

外部 `reference/` 子模块是设计输入，默认构建无需全部拉取；阅读参考代码或运行要求真实适配库的专项测试时再按需初始化。安装依赖和启动服务都不会自动下载或安装大语言模型。

## 2. 配置与启动

### 2.1 先用 Web 工作台体验

```bash
./aervox dev web
```

保持终端运行，检查 API 与 Web 的启动结果，然后打开 [Web 工作台](http://127.0.0.1:5173)。API 默认地址为 `http://127.0.0.1:3000`；实际监听地址以终端输出为准。

桌面浏览器和 Electron 默认打开“桌宠陪伴”工作台，手机和平板浏览器默认打开主动陪伴界面。设备类型在打开页面时确定，调整窗口大小不会切换正在使用的界面；已保存的界面选择优先于设备默认值。

桌面陪伴布局采用左侧大角色、右上轻量工具卡片、底部台词框与独立输入栏。回看、运行详情和操作审批仍可使用；侧栏多会话布局通过下方的交互模式切换进入。

工作台的“设置 → 通用 → 外观”有两种切换：

- **交互模式**：在当前工作台中选择“桌宠陪伴”或侧栏多会话的“标准工作台”。
- **工作台界面**：选择桌面工作台、移动陪伴或紧凑单栏界面，切换后自动重载。也可在 URL 中用 `?surface=workbench-ui` 或 `?surface=proactive-ui` 明确选择并保存。

主动陪伴界面顶部的“设置”可配置模型、角色和语音，“回到完整工作台”可进入完整会话与工具界面。底部“悄悄话”展开输入，生成过程中点击“停止”取消本轮回复；专注建议会向模型发起请求，是否启动番茄钟以回复和工具结果为准。

首次体验可先在电脑浏览器完成。手机上的 `127.0.0.1` 指向手机本身，跨设备访问需要可达的主机 API；浏览器适配与原生移动应用的签名、网络和实机发布验收分别记录，详见[移动端边界](reference/adr/ADR-022-mobile-runtime-access.md)。

`dev web` 不启动 Worker。普通对话默认由 API 执行；异步复习、日记等后台任务需要 Worker，可在另一个仓库根终端运行 `./aervox dev worker`。

需要桌宠与完整后台服务时，停止当前开发服务后运行 `./aervox dev`，其默认目标是 `full`。各目标的范围由 [aervox 脚本](../aervox)定义：

| 命令 | 启动范围 |
|---|---|
| `./aervox dev` / `./aervox dev full` | API、Worker、Web 与 Electron 桌面端 |
| `./aervox dev web` | API 与 Web 工作台 |
| `./aervox dev desktop` | API 与 Electron 桌面端 |
| `./aervox dev cli` | API 与终端连接版客户端（`siyu chat`）；可复用已运行的 API |
| `./aervox dev worker` | 仅 Worker 后台任务进程 |
| `./aervox dev api` | 仅 API |

`desktop` 和 `cli` 也不启动 Worker。完整命令与选项用 `./aervox help` 查看。

开发启动会先检查 API 监听端口，冲突时给出进程信息；Web 端口被占用时提示浏览器地址可能顺延。确认占用的是可停止的开发服务后，可在原命令加 `--clean-ports`（或 `-k`），只向该目标使用的端口监听进程发送终止信号；未退出则停止启动。Worker 目标不清理端口。默认只显示新构建日志，需分屏面板时加 `--tui`。

### 2.2 连接模型服务

桌面工作台进入“设置 → 模型服务 → 连接配置”；移动陪伴界面点击顶部“设置”，选择“模型服务”。两处使用同一连接面板，开启“启用大模型服务”，按已准备好的服务填写：

| 字段 | 如何填写 |
|---|---|
| 模型供应商 | 选择对应供应商或自定义兼容端点；选择预设后仍需核对实际服务参数 |
| 服务基址（Base URL） | 填服务的 API 基址；OpenAI 兼容服务通常以 `/v1` 结尾，如 `http://127.0.0.1:11434/v1` |
| 模型名称（Model ID） | 填该服务实际提供的模型标识，预设推荐值不代表模型已经安装或可用 |
| API Key | 填供应商要求的密钥；无需鉴权的本地服务可留空 |

远程服务需要已有账号、可用模型与访问凭据；本地服务需要先准备模型并启动推理服务，也可在完整工作台的“设置 → 模型服务 → 本地模型”管理模型。仅填写地址不会安装模型。

点击“测试连接”，根据结果修正配置；如果检测到模型列表，选择你实际要使用的模型。随后点击“保存配置”，确认保存成功。连接测试使用当前草稿，不能代替保存；测试成功也需要通过下一步真实对话验证完整链路。

桌面首次引导也提供相同连接字段，可先测试，再“保存并进入思隅”。跳过模型配置后仍需在设置中完成配置才能验证真实模型对话。

### 2.3 按需调整连接参数

默认本地地址即可开始上述流程。需要调整端口、认证或客户端连接时，参考 [.env.example](../.env.example)，在仓库根 `.env` 中设置所需键并重启服务。桌面参数 `AERVOX_API_URL` 指向 API，`AERVOX_SESSION_ID` 若设置则应指向已有会话；Web 使用 `VITE_API_URL` 与 `VITE_SESSION_ID`。开启 Token 认证时也要配置对应客户端凭据。

当前进程已导出的环境变量优先于 `.env`，可临时覆盖某次启动配置。开发命令启动时显示目标服务与数据库配置；实际连接文件的解析规则见[数据库契约](reference/DATABASE.md#3-本地存储拓扑)。

浏览器默认只允许 HTTP(S) loopback 来源。跨设备浏览器或移动 WebView 连接 Token 部署时，还需将实际页面来源加入 `AERVOX_API_ALLOWED_ORIGINS`，填写精确 Origin（逗号分隔），并为实际请求提供 Bearer；open 模式不能追加外部来源。不要把 Token 放入 URL，或通过关闭认证解决 Page 资源加载；后者的受保护资源通道仍有[独立限制](reference/plugin-config-and-pages.md#32-已有防护与未完成边界)。

## 3. 发起第一条对话

在完整工作台新建或选择会话；使用移动陪伴界面时，展开底部“悄悄话”，界面会沿用当前会话，尚无可用会话时自动创建。输入“你好，请介绍一下你能怎样帮助我处理日常任务”并发送。确认消息成功提交、回复逐步出现并正常结束；再发一条消息，在生成过程中点击“停止”，检查取消是否生效。

移动界面在首段回复到达前显示等待提示。发送失败会保留草稿与已收到的回复，可编辑后重试；若请求已受理后连接中断，点击“查看完整工作台”检查原请求，避免重复发送。停止失败时可重试停止。

收到真实模型回复才完成首次对话验证。服务启动成功、配置保存成功或连接测试成功，都不能单独证明真实对话已通过。协议入口是创建 Turn 后消费其事件流，细节见[流式协议](reference/STREAMING_PROTOCOL.md)；复习、日记等异步任务还需查看 Worker 日志与任务结果。

遇到问题时先保留终端中的原始错误，再按下表检查：

| 现象 | 检查 |
|---|---|
| 依赖安装失败 | 查看网络与锁文件错误；日常安装保持 frozen，确需重新解析时才运行 `./aervox setup` |
| 端口被占用 | 停止自己启动的冲突进程，或按配置选择可用端口 |
| 连接测试失败或发消息无回复 | 核对模型服务已启动、Base URL、Model ID、API Key、服务启用与配置保存状态，再看 API 错误日志 |
| Web 无法连接 API | 核对 API 实际监听地址、`VITE_API_URL` 与认证配置 |
| 桌面无法连接 | 核对 API 地址、会话是否存在及 Token 配置 |
| 复习或日记未处理 | 确认 Worker 已启动；`dev web` / `desktop` / `cli` 都不会自动启动它，再检查任务日志 |
| 跨包导入出现 TS2307 | 先完成依赖安装及相关包的拓扑构建，不在子包重复安装 |
| 缺少原生制品 | 按[原生组件操作](how-to/run-native-components.md)构建；区分开发合同与平台实机验收 |

## 4. 继续开发

- 了解产品与行为：[PRD](reference/PRD.md)、[SRS](reference/SRS.md)。
- 了解组件关系：[架构](reference/ARCHITECTURE.md)、[数据流](explanation/data-flow-overview.md)。
- 开发插件或工具：[扩展指南](how-to/develop-plugin-ui-extension.md)。
- 清理构建产物与缓存：[运行手册](reference/operations.md#13-生成物与缓存清理)。
- 处理迭代依赖：[当前计划](../plan.md)；提交和检查：[贡献指南](../CONTRIBUTING.md#validation)。

<a id="7-常用开发环境变量"></a>

数据库路径与数据目录规则见[数据库契约](reference/DATABASE.md#3-本地存储拓扑)，不在入门页复制默认值表。
