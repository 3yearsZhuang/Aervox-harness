# @aervox/api-client

桌面端、Web 与移动 Web 共用的 API 传输层与 Vue composable。

- SSE 帧解析统一复用 `@3yearsz/stream`。桌面主进程通过 `@aervox/api-client/sse` 读取单帧，传输层独立使用流式读取器。两处公开入口都需在 `tsconfig.transport.json` 中显式编译。
- 所有 DTO 类型从 `@aervox/contracts` 导入，不在本包重复声明。

仓库级约定见[贡献指南](../../CONTRIBUTING.md)，包间依赖方向由 `pnpm check:guards` 的架构守卫约束。
