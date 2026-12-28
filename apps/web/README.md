# Web 工作台

Aervox Web 前端，基于 Vue 3 + Vite。桌面浏览器默认工作台布局，移动浏览器默认主动陪伴界面。

## 开发

从仓库根目录运行：

```bash
./aervox dev web   # 启动 API + Web（默认 http://127.0.0.1:5173）
```

## 只争朝夕移动端演示

从仓库根完成[项目安装](../../docs/getting-started.md)后运行以下命令。

```bash
mise exec -- pnpm demo:flowcampus
```

打开 `artifacts/demos/flowcampus.html`，也可以将这个单文件复制到手机，用浏览器离线打开。点选日程可以回到对应的课前时间。修改时钟、预留时间或勾选任务后，出发建议、步行示意与校园助手会一起更新。

默认演示时间为上海时间 07:55。08:30 上课，步行 14 分钟，提前 5 分钟到场，建议 08:11 出发。把时钟调到 08:17，可看到预计 08:31 到达。点击“重置”返回初始日程。

[演示入口](demos/flowcampus/main.ts)沿用 FlowCampus 独立原型的校园看板和模拟日程，通过[场景数据](demos/flowcampus/scenario.ts)调用 `@aervox/plugin-flowcampus/domain`。所有操作只影响当前页面内存，无需账号、定位、地图服务或模型密钥。示意图仅用于演示。构建输出与 Web 工作台和 Android 安装包分开。实际校园规划功能见[插件说明](https://github.com/Aervox-agent/Aervox-plugins/tree/main/plugins/tool/flowcampus)。

## 与桌面端的关系

Web 与桌面端均从 `@aervox/ui` 复用组件与主题，由 `@aervox/ui-host` 装配 `plugins/surfaces/*` 的根界面，并通过 `@aervox/api-client` 连接本机 API。两端各自维护平台入口，详见 [ADR-015](../../docs/reference/adr/ADR-015-vue-full-stack.md)。
