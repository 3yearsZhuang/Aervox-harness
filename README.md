# Aervox｜思隅

<div align="center">

<img src="docs/assets/readme/cat.png" width="76" height="76" alt="思隅的猫猫图标">

## 一个会记得上下文，也懂得安静陪伴的个人工作台

把对话、写作、学习、专注和日常记录放在同一片窗景里。你可以从上一句话继续，也可以切换到更完整的工作台，把下一步做完。

![思隅的窗边工作台](docs/assets/readme/hero.svg)

[开始体验](docs/getting-started.md) · [文档导航](docs/README.md) · [参与贡献](CONTRIBUTING.md)

[![TypeScript](https://skillicons.dev/icons?i=ts)](docs/reference/ARCHITECTURE.md)
[![Vue](https://skillicons.dev/icons?i=vue)](docs/reference/ARCHITECTURE.md)
[![Electron](https://skillicons.dev/icons?i=electron)](docs/reference/ARCHITECTURE.md)
[![Node.js](https://skillicons.dev/icons?i=nodejs)](docs/reference/ARCHITECTURE.md)
[![Rust](https://skillicons.dev/icons?i=rust)](docs/reference/ARCHITECTURE.md)
[![SQLite](https://skillicons.dev/icons?i=sqlite)](docs/reference/ARCHITECTURE.md)

</div>

> 当前仓库处于开发者预览阶段。连续对话、会话历史、记忆、日记、学习插件和多种工作台入口已经接入。更广泛的主动能力、家居连接、健康连接和原生移动发布仍在持续验收。

## 先看界面

思隅现在有一套共享的窗景与磨砂玻璃材质。输入框、菜单、抽屉、设置、工具卡、时间轴和移动端卡片使用同一组层级。每个入口都保留自己的节奏，同时不会把用户带到另一套视觉语言里。

### 窗边工作台

![窗边工作台](docs/assets/readme/window-workbench.webp)

窗边是浏览器和 Electron 的默认入口。它把最近一句对话放在窗前，输入框常驻底部。你可以接着聊、随手写、回看时间轴，或者进入专注写作。稿纸、对话和计时会共享当前会话，不需要在不同页面之间搬运上下文。

### 标准工作台

![标准工作台](docs/assets/readme/standard-workbench.webp)

标准工作台适合需要管理多个会话的场景。左侧侧栏负责搜索、切换和整理会话，正文区域负责阅读和发送。窄屏会把侧栏收进抽屉，输入、草稿、历史和补问状态仍保持在同一个工作流中。

### 桌宠陪伴

![桌宠陪伴](docs/assets/readme/workbench.webp)

桌宠陪伴把角色放在工作区一侧，工具卡和当前对话放在另一侧。学习规划、错题本、待办、日记、日程和专注入口可以按需收起。卡片收起后，导航仍然可用。

### 主动陪伴与移动端

<img src="docs/assets/readme/proactive-companion.webp" width="390" alt="移动端主动陪伴界面">

手机和平板使用主动陪伴布局。对话、会话、工具和日记收入同一组可滑动入口，常驻输入栏保留在底部。平板会把角色放在左侧，短屏会优先保证正文、输入和当前动作可见。

## 一套前端，几种工作方式

| 入口 | 适合的状态 | 主要动作 |
| --- | --- | --- |
| 窗边 | 想快速接着聊或开始写 | 继续对话、随手写、回看、专注写作 |
| 标准工作台 | 需要管理会话和上下文 | 搜索会话、切换项目、查看完整记录 |
| 桌宠陪伴 | 想让角色在身边 | 学习卡片、日记、待办、日程和专注 |
| 主动陪伴 | 手机和平板上的轻量入口 | 对话、会话、工具、日记和常驻输入 |

左上角的“思隅”菜单负责入口切换。菜单按照“常用”“学习与工具”“工作区”分组，扩展与小组件收在工作区末尾。入口复用同一种菜单行，工作区切换、任务和学习工具不会混排。

## 专注模式和计时

专注模式和计时现在是一条工作流。学习卡片中的“开始专注”会直接启动统一计时回合，并打开专注面板。窗边、标准工作台和桌宠陪伴共用同一枚计时状态，可选择 15、25、45、60 分钟或自定义时长。

专注回合可以继续用于学习规划、错题重练、专注写作和普通对话。计时状态会在窗边标题栏、工具卡和桌面通知中复用，不会产生多个互相独立的倒计时。

## 可以做什么

- **接着聊**。从本机保存的会话继续，保留角色、项目、草稿和当前上下文。
- **把想法写下来**。随手写和专注写作共享输入区，可以请求润色，再由你确认后发送。
- **安排今天**。待办、日记、学习目标、复习计划和校园日程可以在同一套工具卡里使用。
- **按自己的节奏学习**。专注模式提供学习规划、概念探索、刷题、错题重练和间隔复习。
- **把主动能力留在授权范围内**。插件、Skill、MCP 工具和需要确认的动作都经过宿主能力边界与授权流程。
- **保留本地所有权**。个人会话和配置以本地 SQLite 为真源，模型是否出网取决于你配置的模型服务。

## 快速开始

先安装 [mise](https://mise.jdx.dev/getting-started.html)，然后在仓库根目录运行。

```bash
git clone https://github.com/3yearsZhuang/Aervox-harness.git
cd Aervox-harness
./aervox setup
./aervox dev web
```

打开 [Web 工作台](http://localhost:5173)，进入“设置与外观 → 模型服务”，填写供应商、Base URL、Model ID 和必要的 API Key。完成连接测试并保存后，就可以发送第一条消息。

要一次启动 API、Web、Electron 调试窗口和 Worker，可以运行。

```bash
./aervox dev full
```

准备一个可用的本地或远程模型服务。安装项目不会替你安装模型，也不会默认打开外部连接。完整安装、配置、端口和排错步骤见[入门指南](docs/getting-started.md)。

## 同一本机服务，多种入口

```mermaid
flowchart LR
    Window[窗边] --> API[本机 API]
    Standard[标准工作台] --> API
    Companion[桌宠陪伴] --> API
    Mobile[主动陪伴与移动端] --> API
    CLI[终端连接版] --> API
    API --> Model[本地或远程模型服务]
    API --> Plugins[插件、Skill 与工具]
    API --> DB[(SQLite)]
    Worker[后台 Worker] --> DB
```

UI 由共享 `@aervox/ui` 提供，具体入口由 `@aervox/ui-host` 装配。插件通过注册表、事件总线和受限能力端口接入，不直接拥有宿主数据。架构边界见[架构说明](docs/reference/ARCHITECTURE.md)。

## 继续了解

| 主题 | 文档 |
| --- | --- |
| 安装、配置和首次对话 | [入门指南](docs/getting-started.md) |
| 产品范围和数据责任 | [文档导航](docs/README.md) |
| 工作台视觉系统 | [设计规范](docs/reference/DESIGN.md) |
| 模块关系和 Agent 内核 | [架构说明](docs/reference/ARCHITECTURE.md) |
| 开发插件和 UI 扩展 | [扩展指南](docs/how-to/develop-plugin-ui-extension.md) |
| 提交贡献和运行检查 | [贡献指南](CONTRIBUTING.md) |
| 当前进展和交付边界 | [需求追踪](docs/reference/REQUIREMENTS_TRACEABILITY.md) · [当前计划](plan.md) |

## 许可

独立内核 `packages/core` 使用 [Apache-2.0](packages/core/LICENSE)。其余主仓源码使用 [AGPL-3.0-or-later](LICENSE)。文档使用 [CC BY-NC-SA 4.0](docs/LICENSE)。第三方资源遵循各自的许可和来源声明。
