/**
 * Aervox｜思隅 可移除实现与退出演练守卫（Build to Delete）
 *
 * 机器事实源：可移除插件架构设计与 ADR-016。
 * 规则：
 * 1. 试点可替换/可移除实现（如 MemoryStore 工具贡献、单个模型驱动 LlamaServerManager）
 *    仅允许在声明的装配入口（模块 index.ts / 组合根）和专用回归测试中被直接引用。
 * 2. 外部业务消费者严禁直接引用可移除实现的私有文件，确保物理移除实现后消费方无悬空导入。
 * 3. 记录数据保留与数据权利责任，确保退出时不丢失数据管理/导出/删除能力。
 *
 * 用法：
 *   node scripts/check-removable-implementation.mjs
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, relative, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { collectSourceFiles } from "./import-boundary.mjs";
import { extractSpecifiers, resolveRepoRelative } from "./source-imports.mjs";

export const REMOVABLE_TARGETS = [
  {
    id: "memory-store-tool",
    name: "MemoryStore 工具贡献",
    pilot: "BTD-03",
    implementationFiles: [
      "packages/host-runtime/src/modules/companion/memory/tool-contribution.ts",
      "packages/host-runtime/src/modules/companion/memory/memory-store-tool.ts",
    ],
    allowedAssemblyFiles: [
      "packages/host-runtime/src/modules/companion/memory/index.ts",
      "apps/api/test/memory-tool-contribution.test.ts",
      "apps/api/test/tool-runtime-lifecycle.test.ts",
    ],
    dataRetentionRule: "退出工具贡献不删除记忆数据库节点，保留查询、导出与删除等数据权利",
  },
  {
    id: "llama-server-driver",
    name: "LlamaServerManager 模型驱动",
    pilot: "BTD-04",
    implementationFiles: [
      "packages/host-runtime/src/modules/ecosystem/model-runtime/llama-server.ts",
    ],
    allowedAssemblyFiles: [
      "packages/host-runtime/src/modules/ecosystem/model-runtime/index.ts",
      "packages/host-runtime/test/ecosystem/model-runtime/llama-server.test.ts",
      "apps/api/test/model-runtime-api.test.ts",
    ],
    dataRetentionRule: "移除驱动后模型文件与侧车完整保留，不静默走远程，通过 Fake/Unavailable 驱动维持服务契约",
  },
  {
    id: "focus-mode-plugin",
    name: "专注模式第一方插件实现（服务端 + UI + 专属样式）",
    pilot: "BTD-11",
    implementationFiles: [
      "plugins/plugins/ui/focus-mode/src/contracts/terms.ts",
      "plugins/plugins/ui/focus-mode/src/server/index.ts",
      "plugins/plugins/ui/focus-mode/src/server/contracts.ts",
      "plugins/plugins/ui/focus-mode/src/server/focus-tools.ts",
      "plugins/plugins/ui/focus-mode/src/server/practice-reports-routes.ts",
      "plugins/plugins/ui/focus-mode/src/server/prompt.ts",
      "plugins/plugins/ui/focus-mode/src/server/terms-extractor.ts",
      "plugins/plugins/ui/focus-mode/src/server/terms-routes.ts",
      "plugins/plugins/ui/focus-mode/src/server/turn-plugin.ts",
      "plugins/plugins/ui/focus-mode/src/ui/index.ts",
      "plugins/plugins/ui/focus-mode/src/ui/plugin-events.ts",
      "plugins/plugins/ui/focus-mode/src/ui/plugin-state.ts",
      "plugins/plugins/ui/focus-mode/src/ui/useFocusLearning.ts",
      "plugins/plugins/ui/focus-mode/src/ui/daily-problem.ts",
      "plugins/plugins/ui/focus-mode/src/ui/FocusModeIndicator.vue",
      "plugins/plugins/ui/focus-mode/src/ui/FocusModeSwitch.vue",
      "plugins/plugins/ui/focus-mode/src/ui/FocusNavMenuItem.vue",
      "plugins/plugins/ui/focus-mode/src/ui/FocusSettingsRow.vue",
      "plugins/plugins/ui/focus-mode/src/ui/FocusStudyCardActions.vue",
      "plugins/plugins/ui/focus-mode/src/ui/FocusTaskCenterCard.vue",
      "plugins/plugins/ui/focus-mode/src/ui/FocusCompanionLearning.vue",
      "plugins/plugins/ui/focus-mode/src/ui/FocusTermsBar.vue",
      "plugins/plugins/ui/focus-mode/src/ui/LearningDrawer.vue",
      "plugins/plugins/ui/focus-mode/src/ui/ReviewLearningView.vue",
      "plugins/plugins/ui/focus-mode/src/ui/TermExploreDialog.vue",
      "plugins/plugins/ui/focus-mode/src/ui/styles.css",
    ],
    // 宿主中唯一允许接入插件实现的位置（AVX-PLUG-001 §4.1 组合根）；
    // 插件自带测试直接引用其私有文件属合法（测试随实现内聚）。
    allowedAssemblyFiles: [
      "packages/host-runtime/src/plugin-assembly.ts",
      // Exact integration tests exercise the removable public server contribution.
      "apps/api/test/study-term-plugins.test.ts",
      "packages/host-runtime/test/tool-binding-lifecycle.test.ts",
      "apps/web/src/App.vue",
      "apps/desktop/src/renderer/src/App.vue",
      "plugins/plugins/ui/focus-mode/test/focus-tools.test.ts",
      "plugins/plugins/ui/focus-mode/test/prompt.test.ts",
      "plugins/plugins/ui/focus-mode/test/terms-extractor.test.ts",
      "plugins/plugins/ui/focus-mode/test/plugin-registration.test.ts",
      "plugins/plugins/ui/focus-mode/test/ui-components.test.ts",
      "plugins/plugins/ui/focus-mode/test/focus-learning.test.ts",
      "plugins/plugins/ui/focus-mode/test/terms-contract.test.ts",
      "plugins/plugins/ui/focus-mode/test/terms-types.ts",
    ],
    /**
     * 物理移除计划（`run-removability-drill.mjs` 依此演练"代码缺席"）：
     * 删除整个插件包目录，并从三个组合根与其包清单中剥离引用——
     * 这正是发布一个不含该插件的宿主版本所做的事。
     */
    removalPlan: {
      removeDirectories: ["plugins/plugins/ui/focus-mode"],
      strips: [
        { file: "packages/host-runtime/src/plugin-assembly.ts", pattern: "^.*@aervox/plugin-focus-mode[^\\n]*\\n", flags: "gm" },
        { file: "apps/web/src/App.vue", pattern: "^.*(@aervox/plugin-focus-mode|firstPartyPlugin|firstPartyPlugins)[^\\n]*\\n", flags: "gm" },
        { file: "apps/desktop/src/renderer/src/App.vue", pattern: "^.*(@aervox/plugin-focus-mode|firstPartyPlugin|firstPartyPlugins)[^\\n]*\\n", flags: "gm" },
        { file: "apps/api/package.json", pattern: "^\\s*\"@aervox/plugin-focus-mode\": \"[^\"]*\",?\\n", flags: "gm" },
        { file: "packages/host-runtime/package.json", pattern: "^\\s*\"@aervox/plugin-focus-mode\": \"[^\"]*\",?\\n", flags: "gm" },
        { file: "apps/web/package.json", pattern: "^\\s*\"@aervox/plugin-focus-mode\": \"[^\"]*\",?\\n", flags: "gm" },
        { file: "apps/desktop/package.json", pattern: "^\\s*\"@aervox/plugin-focus-mode\": \"[^\"]*\",?\\n", flags: "gm" },
      ],
    },
    dataRetentionRule:
      "移除插件实现不删除任何数据：安装记录、配置、授权与数据管理入口保留（代码缺席容错语义）；" +
      "学习事实（questions/question_attempts/practice_reports）真源由宿主持有，不随插件删除",
  },
  {
    id: "flowcampus-plugin",
    name: "FlowCampus 第一方校园规划插件实现（确定性规划 + 服务端 + UI）",
    pilot: "BTD-12",
    implementationFiles: [
      "plugins/plugins/tool/flowcampus/src/contracts/index.ts",
      "plugins/plugins/tool/flowcampus/src/domain/departure.ts",
      "plugins/plugins/tool/flowcampus/src/domain/import.ts",
      "plugins/plugins/tool/flowcampus/src/domain/index.ts",
      "plugins/plugins/tool/flowcampus/src/domain/planner.ts",
      "plugins/plugins/tool/flowcampus/src/domain/recurrence.ts",
      "plugins/plugins/tool/flowcampus/src/domain/task-budget.ts",
      "plugins/plugins/tool/flowcampus/src/domain/time.ts",
      "plugins/plugins/tool/flowcampus/src/domain/vendor/departure.json",
      "plugins/plugins/tool/flowcampus/src/domain/vendor/task-budget.json",
      "plugins/plugins/tool/flowcampus/src/server/api-contract.ts",
      "plugins/plugins/tool/flowcampus/src/server/index.ts",
      "plugins/plugins/tool/flowcampus/src/server/routes.ts",
      "plugins/plugins/tool/flowcampus/src/server/state.ts",
      "plugins/plugins/tool/flowcampus/src/server/tools.ts",
      "plugins/plugins/tool/flowcampus/src/ui/api.ts",
      "plugins/plugins/tool/flowcampus/src/ui/CampusCard.vue",
      "plugins/plugins/tool/flowcampus/src/ui/CampusDrawer.vue",
      "plugins/plugins/tool/flowcampus/src/ui/CampusImportDialog.vue",
      "plugins/plugins/tool/flowcampus/src/ui/CampusNavItem.vue",
      "plugins/plugins/tool/flowcampus/src/ui/CampusPlanSummary.vue",
      "plugins/plugins/tool/flowcampus/src/ui/CampusScheduleManager.vue",
      "plugins/plugins/tool/flowcampus/src/ui/index.ts",
      "plugins/plugins/tool/flowcampus/src/ui/schedule-drafts.ts",
      "plugins/plugins/tool/flowcampus/src/ui/store.ts",
      "plugins/plugins/tool/flowcampus/src/ui/time.ts",
    ],
    allowedAssemblyFiles: [
      "packages/host-runtime/src/plugin-assembly.ts",
      "apps/web/src/App.vue",
      "apps/desktop/src/renderer/src/App.vue",
      "apps/web/demos/flowcampus/scenario.ts",
      "plugins/plugins/tool/flowcampus/test/calendar-host.test.ts",
      "plugins/plugins/tool/flowcampus/test/domain-fixtures.ts",
      "plugins/plugins/tool/flowcampus/test/domain-planner.test.ts",
      "plugins/plugins/tool/flowcampus/test/domain-schedule.test.ts",
      "plugins/plugins/tool/flowcampus/test/server-endpoints.test.ts",
      "plugins/plugins/tool/flowcampus/test/ui-components.test.ts",
      "plugins/plugins/tool/flowcampus/test/ui-schedule.test.ts",
      "plugins/plugins/tool/flowcampus/test/ui-store.test.ts",
      "e2e/ui/flowcampus-schedule.spec.ts",
      "e2e/ui/flowcampus.spec.ts",
    ],
    removalPlan: {
      removeDirectories: ["plugins/plugins/tool/flowcampus", "apps/web/demos/flowcampus"],
      strips: [
        { file: "packages/host-runtime/src/plugin-assembly.ts", pattern: "^.*@aervox/plugin-flowcampus[^\\n]*\\n", flags: "gm" },
        { file: "apps/web/src/App.vue", pattern: "^.*(@aervox/plugin-flowcampus|campusPlugin)[^\\n]*\\n", flags: "gm" },
        { file: "apps/desktop/src/renderer/src/App.vue", pattern: "^.*(@aervox/plugin-flowcampus|campusPlugin)[^\\n]*\\n", flags: "gm" },
        { file: "package.json", pattern: "^[ \\t]*\"demo:flowcampus\": [^\\n]+\\n", flags: "m" },
        // A dependency may be the final property: remove its preceding comma as well.
        { file: "packages/host-runtime/package.json", pattern: ",\\n[ \\t]*\"@aervox/plugin-flowcampus\": \"[^\"]*\"(?=\\n[ \\t]*})|^[ \\t]*\"@aervox/plugin-flowcampus\": \"[^\"]*\",?\\n", flags: "gm" },
        { file: "apps/web/package.json", pattern: ",\\n[ \\t]*\"@aervox/plugin-flowcampus\": \"[^\"]*\"(?=\\n[ \\t]*})|^[ \\t]*\"@aervox/plugin-flowcampus\": \"[^\"]*\",?\\n", flags: "gm" },
        { file: "apps/desktop/package.json", pattern: ",\\n[ \\t]*\"@aervox/plugin-flowcampus\": \"[^\"]*\"(?=\\n[ \\t]*})|^[ \\t]*\"@aervox/plugin-flowcampus\": \"[^\"]*\",?\\n", flags: "gm" },
      ],
    },
    dataRetentionRule:
      "移除插件实现不删除安装记录与配置；地点、具体日期日程、任务、手工路程与偏好 state 文档继续由宿主 SQLite 持有；" +
      "启用时插件可导出校园 JSON，恢复默认和显式卸载沿用宿主清除规则；缺包后宿主通用数据导出与确认卸载入口保留，不启用业务代码",
  },
  ...[
    { directory: "tool/anki-sync", packageName: "@aervox/plugin-anki-sync", id: "anki-catalog-plugin" },
    { directory: "workflow/diary-distillers", packageName: "@aervox/plugin-diary-distillers", id: "diary-catalog-plugin" },
  ].map(({ directory, packageName, id }) => ({
    id, name: `${packageName} 只读清单实现`, pilot: "ITER-075",
    implementationFiles: [`plugins/plugins/${directory}/src/server/index.ts`],
    allowedAssemblyFiles: [
      "packages/host-runtime/src/plugin-assembly.ts",
      "packages/host-runtime/test/plugin-runtime-catalogs.test.ts",
      `plugins/plugins/${directory}/test/catalog-tool.test.ts`,
    ],
    removalPlan: {
      removeDirectories: [`plugins/plugins/${directory}`],
      strips: [
        { file: "packages/host-runtime/src/plugin-assembly.ts", pattern: `^.*${packageName}[^\\n]*\\n`, flags: "gm" },
        { file: "packages/host-runtime/package.json", pattern: `,\\n[ \\t]*"${packageName}": "[^"]*"(?=\\n[ \\t]*})|^[ \\t]*"${packageName}": "[^"]*",?\\n`, flags: "gm" },
      ],
    },
    dataRetentionRule: "移除实现只释放工具绑定，不删除安装、配置、授权、学习或日记事实；缺包不是显式卸载",
  })),
];

export function auditTarget(target, fileList) {
  const violations = [];
  const implSet = new Set(target.implementationFiles);
  const allowedSet = new Set([...target.implementationFiles, ...target.allowedAssemblyFiles]);

  for (const relFile of fileList) {
    if (allowedSet.has(relFile)) continue;
    let source = "";
    try {
      source = readFileSync(relFile, "utf8");
    } catch {
      continue;
    }
    let specifiers;
    try { specifiers = extractSpecifiers(source, relFile); } catch (error) {
      violations.push({ targetId: target.id, file: relFile, message: `无法解析受审源码: ${error.message}` });
      continue;
    }
    for (const specifier of specifiers) {
      const resolved = resolveRepoRelative(relFile, specifier);
      if (resolved && implSet.has(resolved)) {
        violations.push({
          targetId: target.id,
          targetName: target.name,
          pilot: target.pilot,
          file: relFile,
          imported: resolved,
          specifier,
          message: `非装配文件禁止直接引用可移除实现私有文件（应通过模块公开 Port 装配）`,
        });
      }
    }
  }
  return violations;
}

export function runRemovabilityCheck(targets = REMOVABLE_TARGETS, files = collectSourceFiles()) {
  const allViolations = [];
  for (const target of targets) {
    const v = auditTarget(target, files);
    allViolations.push(...v);
  }
  return {
    valid: allViolations.length === 0,
    targetsAudited: targets.length,
    violations: allViolations,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = runRemovabilityCheck();
  if (!result.valid) {
    console.error(`✖ 可移除实现守卫失败：发现 ${result.violations.length} 处非法直接私有引用！`);
    for (const v of result.violations) {
      console.error(`  - [${v.pilot}/${v.targetId}] ${v.file} -> ${v.imported} (${v.message})`);
    }
    process.exit(1);
  }
  console.log(`✔ 可移除实现守卫通过：${result.targetsAudited} 个试点实现隔离完好，无越权直接引用`);
}
