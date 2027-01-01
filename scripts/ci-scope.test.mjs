#!/usr/bin/env node
/**
 * Aervox｜思隅 — CI / 增量门禁作用域回归测试。
 *
 * 覆盖三类缺陷：
 * 1. 包外声明的 Turbo 输入变更时，本地增量过滤器会选中 0 个任务（假绿）；
 * 2. 根级共享配置未进入 Turbo 哈希，陈旧缓存被重放；
 * 3. 工作流触发路径与 Turbo 声明漂移，CI 侧根本不会重新验证。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { execFileSync } from 'node:child_process';
import { workspacePatterns } from './workspaces.mjs';
import { miseTaskCommand, assertCommandIncludes, assertCommandOrder, assertScriptRuns } from './gate-config.mjs';
import {
  ROOT_DIR,
  buildTurboFilterArgs,
  collectRequiredCodePaths,
  findUncoveredPaths,
  globToRegExp,
  isDocumentationOnlyChange,
  loadTurboScope,
  matchesGlob,
  normalizeDeclaredInput,
  readWorkflowPaths,
  resolveChangeScope,
} from "./ci-scope.mjs";

const CI_WORKFLOW = path.join(ROOT_DIR, ".github/workflows/ci.yml");
const DOCS_WORKFLOW = path.join(ROOT_DIR, ".github/workflows/docs.yml");
const MISE_CONFIG = path.join(ROOT_DIR, "mise.toml");

test("CI executes native PostgreSQL tests against private storage and tears the server down", () => {
  const workflow = fs.readFileSync(CI_WORKFLOW, "utf8");
  const setup = workflow.indexOf("name: Start isolated PostgreSQL");
  const gate = workflow.indexOf("name: Run code gate");
  const teardown = workflow.indexOf("name: Stop isolated PostgreSQL");
  assert.ok(setup >= 0 && setup < gate && teardown > gate);
  const preparation = workflow.slice(setup, gate);
  assert.match(preparation, /initdb.*--encoding=UTF8.*--auth-local=trust.*--auth-host=reject/);
  assert.match(preparation, /mkdir -m 700.*socket/);
  assert.match(preparation, /pg_ctl.*-h ''/);
  for (const name of ["AERVOX_PG_TEST_URL", "AERVOX_TEST_POSTGRES_URL"]) {
    assert.match(preparation, new RegExp(`${name}=%s`));
    for (const pkg of ["@aervox/api#test", "@aervox/repositories#test"]) {
      assert.ok(JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "turbo.json"), "utf8")).tasks[pkg].env.includes(name));
    }
  }
  assert.match(workflow.slice(teardown), /if: always\(\).*AERVOX_CI_PG_ROOT/);
  assert.match(workflow.slice(teardown), /pg_ctl.*-m immediate -w stop/);
});

test("CI covers every package root declared in pnpm-workspace.yaml", () => {
  const roots = workspacePatterns(ROOT_DIR).map(pattern => pattern.replace(/\/\*$/, ''));
  assert.ok(roots.includes("plugins/surfaces"));
  assert.ok(roots.includes("plugins/plugins/*"), "classified business workspaces must participate in CI triggers");
  const paths = readWorkflowPaths(CI_WORKFLOW);
  for (const trigger of [paths.pullRequest, paths.push]) {
    for (const root of roots) {
      const example = `${root}/example/src/index.ts`;
      assert.ok(trigger.some(glob => matchesGlob(example, glob)), `CI does not cover ${example}`);
    }
  }
});

function syntheticScope() {
  return {
    globalDependencies: ["tsconfig.base.json", "tsconfig.base.node.json"],
    packageInputs: [{ pkg: "@aervox/api", task: "test", glob: "plugins/**", raw: "../../plugins/**" }],
    sharedInputs: [{ task: "test", glob: "vitest.shared.ts", raw: "../../vitest.shared.ts" }],
  };
}

test("glob 语义：`*` 不跨目录，`**` 跨目录且允许零层", () => {
  assert.equal(matchesGlob("plugins/plugins/tool/anki-sync/plugin.manifest.json", "plugins/**"), true);
  assert.equal(matchesGlob("plugins/readme.md", "plugins/**"), true);
  assert.equal(matchesGlob("dist/plugins/x.aervox-plugin", "plugins/**"), false);
  assert.equal(matchesGlob("apps/api/src/app.ts", "packages/**"), false);
  assert.equal(matchesGlob("vitest.shared.ts", "vitest.shared.ts"), true);
  assert.equal(matchesGlob("nested/vitest.shared.ts", "vitest.shared.ts"), false);
  assert.equal(matchesGlob("docs/a/b/c.md", "docs/**/*.md"), true);
  assert.equal(matchesGlob("docs/c.md", "docs/**/*.md"), true);
  assert.equal(matchesGlob("plan.md", "*.md"), true);
  assert.equal(matchesGlob("docs/plan.md", "*.md"), false);
  assert.equal(matchesGlob("a+b/c.ts", "a+b/**"), true, "特殊字符需转义后按字面匹配");
  assert.equal(globToRegExp("plugins/**").source.startsWith("^"), true);
});

test("包内相对声明归一化为仓库根相对 glob", () => {
  assert.equal(normalizeDeclaredInput("../../plugins/**"), "plugins/**");
  assert.equal(normalizeDeclaredInput("../../vitest.shared.ts"), "vitest.shared.ts");
  assert.equal(normalizeDeclaredInput("src/**"), "src/**");
  assert.equal(normalizeDeclaredInput("./turbo.json"), "turbo.json");
});

test("loadTurboScope 只提取包目录之外的声明", () => {
  const scope = loadTurboScope();
  const apiPluginInput = scope.packageInputs.find((decl) => decl.glob === "plugins/**" && decl.pkg === "@aervox/api");
  assert.ok(apiPluginInput, "应识别 @aervox/api#test 的 ../../plugins/** 包外输入");
  assert.equal(apiPluginInput.pkg, "@aervox/api");
  assert.equal(apiPluginInput.task, "test");

  const shared = scope.sharedInputs.map((decl) => decl.glob);
  assert.ok(shared.includes("vitest.shared.ts"), "应识别共享输入 ../../vitest.shared.ts");

  const allGlobs = [
    ...scope.globalDependencies,
    ...scope.packageInputs.map((decl) => decl.glob),
    ...scope.sharedInputs.map((decl) => decl.glob),
  ];
  assert.equal(allGlobs.some((glob) => glob.startsWith("src/")), false, "包内输入不应出现在包外声明中");

  assert.ok(
    scope.globalDependencies.includes("tsconfig.base.json") &&
      scope.globalDependencies.includes("tsconfig.base.node.json"),
    "根级共享 tsconfig 必须进入 globalDependencies，否则改动不会使缓存失效",
  );
});

test("仅插件目录变更时命中声明它的包（而非选中 0 个任务）", () => {
  const changeScope = resolveChangeScope(["plugins/plugins/tool/anki-sync/plugin.manifest.json"], syntheticScope());
  assert.equal(changeScope.mode, "scoped");
  assert.deepEqual(changeScope.packages, ["@aervox/api"]);
  assert.deepEqual(
    buildTurboFilterArgs("origin/main", changeScope),
    ["--filter=...[origin/main]", "--filter=...@aervox/api..."],
  );
});

test("桌面主进程桥接变更会重新验证 API 会话落库验收", () => {
  const scope = loadTurboScope();
  for (const file of [
    "apps/desktop/src/main/turn-bridge.ts",
    "apps/desktop/src/main/runtime-config.ts",
  ]) {
    const changeScope = resolveChangeScope([file], scope);
    assert.equal(changeScope.mode, "scoped", file);
    assert.ok(changeScope.packages.includes("@aervox/api"), `${file} must invalidate API acceptance`);
    assert.ok(buildTurboFilterArgs("origin/main", changeScope).includes("--filter=...@aervox/api..."));
  }
});

test("共享输入与根级依赖变更时收敛为全量，不按包收窄", () => {
  for (const changed of [["vitest.shared.ts"], ["tsconfig.base.json"], ["tsconfig.base.node.json"]]) {
    const changeScope = resolveChangeScope(changed, syntheticScope());
    assert.equal(changeScope.mode, "full", `${changed[0]} 变更应触发全量`);
    assert.deepEqual(buildTurboFilterArgs("origin/main", changeScope), []);
  }
});

test("仅包内变更时交给差异过滤器，不额外扩容", () => {
  const changeScope = resolveChangeScope(["apps/api/src/app.ts", "docs/README.md"], syntheticScope());
  assert.equal(changeScope.mode, "diff-only");
  assert.deepEqual(buildTurboFilterArgs("origin/main", changeScope), ["--filter=...[origin/main]"]);
});

test('Core gitlink updates explicitly select the kernel and all consumers', () => {
  const changeScope = resolveChangeScope(['packages/core'], syntheticScope());
  assert.equal(changeScope.mode, 'scoped');
  assert.deepEqual(changeScope.packages, ['@aervox/core']);
  assert.deepEqual(buildTurboFilterArgs('origin/main', changeScope), ['--filter=...[origin/main]', '--filter=...@aervox/core...']);
  assert.equal(resolveChangeScope(['.gitmodules'], syntheticScope()).mode, 'full');
});

test('plugin collection gitlink updates validate every workspace and shared declaration consumer', () => {
  const changeScope = resolveChangeScope(['plugins'], syntheticScope());
  assert.equal(changeScope.mode, 'full');
  assert.deepEqual(buildTurboFilterArgs('origin/main', changeScope), []);
  assert.equal(isDocumentationOnlyChange(['plugins'], syntheticScope()), false);
});

test('real Turbo Core gitlink selection schedules consumer typechecks, without the Git diff filter', () => {
  const changeScope = resolveChangeScope(['packages/core'], syntheticScope());
  // An actual branch diff could select the whole workspace and conceal a reversed explicit filter.
  const explicit = buildTurboFilterArgs('fixture-base', changeScope).filter(arg => !arg.includes('[fixture-base]'));
  const plan = JSON.parse(execFileSync('pnpm', ['exec', 'turbo', 'run', 'typecheck', ...explicit, '--dry=json'], {
    cwd: ROOT_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, pnpm_config_verify_deps_before_run: 'false' },
  }));
  const scheduled = new Set(plan.tasks.filter(task => task.task === 'typecheck').map(task => task.package));
  for (const pkg of ['core', 'host-agent', 'host-runtime', 'api', 'web', 'desktop', 'worker']) {
    assert.ok(scheduled.has(`@aervox/${pkg}`), `Core revision must verify @aervox/${pkg}`);
  }
});

test('product mounts and submodule configuration trigger code, docs and native verification', () => {
  for (const workflow of [CI_WORKFLOW, DOCS_WORKFLOW, path.join(ROOT_DIR, '.github/workflows/native-runtime.yml')]) {
    const paths = readWorkflowPaths(workflow);
    for (const trigger of [paths.pullRequest, paths.push]) {
      assert.deepEqual(findUncoveredPaths(trigger, ['packages/core', 'plugins', '.gitmodules']), [], workflow);
    }
  }
});

test('every checkout initializes required product submodules before dependency install or documentation scans', () => {
  for (const file of ['ci.yml', 'docs.yml', 'native-runtime.yml', 'package.yml']) {
    const source = fs.readFileSync(path.join(ROOT_DIR, '.github/workflows', file), 'utf8').split(/^jobs:\s*$/m)[1];
    assert.ok(source, `${file} must declare jobs`);
    const jobs = source.split(/(?=^  [\w-]+:\s*$)/m).slice(1);
    assert.ok(jobs.length, file);
    for (const job of jobs) {
      if (!job.includes('actions/checkout@')) continue;
      const initialization = job.indexOf('git submodule update --init -- packages/core plugins');
      const checkout = job.indexOf('actions/checkout@');
      const dependent = job.search(/(?:pnpm install|mise tasks run ci-docs)/);
      assert.ok(initialization > checkout, `${file}/${job.split('\n')[0]} must initialize product submodules after checkout`);
      assert.ok(dependent > initialization, `${file}/${job.split('\n')[0]} must initialize product submodules before install/scans`);
      const updates = [...job.matchAll(/git submodule update[^\n]+/g)].map(match => match[0].trim());
      const isCodeGate = file === 'ci.yml' && /^  build:/.test(job);
      assert.deepEqual(updates, [isCodeGate
        ? 'git submodule update --init -- packages/core plugins reference/deepseek-harness'
        : 'git submodule update --init -- packages/core plugins']);
      assert.doesNotMatch(job, /submodules:\s*(?:true|recursive)/, 'reference repositories must remain optional');
    }
  }
  const mise = fs.readFileSync(MISE_CONFIG, 'utf8');
  for (const task of ['install', 'ci-code-full']) {
    const line = mise.split('\n').find(entry => entry.startsWith(`${task} =`));
    assert.ok(line?.indexOf('node scripts/core-submodule.mjs --init') < line?.indexOf('pnpm install'), task);
    assert.ok(line?.includes('node scripts/core-submodule.mjs --init'), task);
  }
});

test("纯项目文档跳过代码检查，工具配置、锁文件和产品 Markdown 仍验证", () => {
  const scope = syntheticScope();
  assert.equal(isDocumentationOnlyChange(["docs/guide.md", "plan.md", "README.md"], scope), true);
  assert.equal(isDocumentationOnlyChange([".vale.ini", ".vale/Styles/Terms.yml"], scope), true);
  for (const file of [
    "mise.toml", "package.json", "pnpm-lock.yaml", "turbo.json", "vitest.shared.ts",
    "native/Cargo.lock", "native/crates/runtime/src/lib.rs", "plugins/example/SKILL.md",
    "apps/api/src/app.ts", "scripts/check-affected.mjs",
  ]) {
    assert.equal(isDocumentationOnlyChange(["docs/guide.md", file], scope), false, file);
  }
  scope.packageInputs.push({ pkg: "@aervox/api", task: "test", glob: "docs/fixtures/**" });
  assert.equal(isDocumentationOnlyChange(["docs/fixtures/input.md"], scope), false, "显式 Turbo 输入优先");
});

test("无基准分支时退化为全量", () => {
  const changeScope = resolveChangeScope(["plugins/x/plugin.manifest.json"], syntheticScope());
  assert.deepEqual(buildTurboFilterArgs(null, changeScope), []);
});

test("readWorkflowPaths 能解析真实工作流的 pull_request 与 push 路径", () => {
  const ci = readWorkflowPaths(CI_WORKFLOW);
  assert.ok(Array.isArray(ci.pullRequest) && ci.pullRequest.length > 0, "ci.yml 应解析出 pull_request.paths");
  assert.ok(Array.isArray(ci.push) && ci.push.length > 0, "ci.yml 应解析出 push.paths");
  assert.ok(ci.pullRequest.includes("apps/**"));

  const docs = readWorkflowPaths(DOCS_WORKFLOW);
  assert.ok(Array.isArray(docs.pullRequest) && docs.pullRequest.length > 0, "docs.yml 应解析出 pull_request.paths");
  assert.ok(docs.pullRequest.includes("docs/**"));
});

test("CI 触发路径覆盖全部包外 Turbo 输入与根级依赖", () => {
  const ci = readWorkflowPaths(CI_WORKFLOW);
  const required = collectRequiredCodePaths(loadTurboScope());
  assert.ok(required.length > 0, "应至少声明一项包外输入");

  const gaps = findUncoveredPaths(ci.pullRequest, required);
  assert.deepEqual(
    gaps,
    [],
    `以下声明为验证输入但不会触发 CI：${gaps.join(", ")}（改 .github/workflows/ci.yml 的 paths）`,
  );
});

test("工作流的 pull_request 与 push 触发路径保持一致", () => {
  for (const workflow of [CI_WORKFLOW, DOCS_WORKFLOW]) {
    const paths = readWorkflowPaths(workflow);
    assert.deepEqual(
      [...paths.pullRequest].sort(),
      [...paths.push].sort(),
      `${path.basename(workflow)} 的 pull_request / push 路径漂移`,
    );
  }
});

test("项目文档只触发 Docs，工具链与原生输入仍触发代码工作流", () => {
  for (const workflow of [CI_WORKFLOW, path.join(ROOT_DIR, ".github/workflows/native-runtime.yml")]) {
    const paths = readWorkflowPaths(workflow).pullRequest;
    for (const file of ["docs/guide.md", "README.md", "plan.md"]) {
      assert.equal(paths.some((pattern) => matchesGlob(file, pattern)), false, file);
    }
    for (const file of ["mise.toml", "pnpm-lock.yaml", "native/Cargo.lock"]) {
      assert.equal(paths.some((pattern) => matchesGlob(file, pattern)), true, file);
    }
  }
});

test("Docs 触发路径覆盖文档门禁声明的 Markdown 范围与治理输入", () => {
  const docs = readWorkflowPaths(DOCS_WORKFLOW);

  // Markdown 范围直接从 `mise tasks run ci-docs` 的命令串解析，避免与门禁双源漂移。
  const ciDocsCommand = fs
    .readFileSync(MISE_CONFIG, "utf8")
    .split(/\r?\n/)
    .filter((line) => /^ci-docs\s*=/.test(line))
    .join("\n");
  const markdownScope = [...ciDocsCommand.matchAll(/'([^']*\.md)'/g)].map((match) => match[1]);
  assert.ok(markdownScope.length > 0, "应从 mise ci-docs 解析出 Markdown 检查范围");

  const governanceInputs = [
    ".markdownlint-cli2.jsonc",
    ".lycheeignore",
    ".vale.ini",
    ".vale/**",
    "scripts/docs-governance.mjs",
    "scripts/docs-lint-affected.mjs",
    "mise.toml",
  ];

  const gaps = findUncoveredPaths(docs.pullRequest, [...new Set([...markdownScope, ...governanceInputs])]);
  assert.deepEqual(gaps, [], `Docs 触发路径未覆盖：${gaps.join(", ")}`);
});

test("无法解析路径声明时按失败处理（fail-closed）", () => {
  assert.deepEqual(findUncoveredPaths(null, ["plugins/**"]), ["plugins/**"]);
  assert.deepEqual(findUncoveredPaths([], ["plugins/**"]), ["plugins/**"]);
});

test("Rust pilot and executable contracts remain in local and CI gates", () => {
  const config = fs.readFileSync(MISE_CONFIG, "utf8");
  for (const gate of ["ci-code", "ci-code-full"]) {
    const command = config.split(/\r?\n/).find((line) => line.startsWith(`${gate} =`));
    assert.ok(command?.includes("mise tasks run native-search-check"), `${gate} must check the Rust pilot`);
  }
  const incremental = fs.readFileSync(path.join(ROOT_DIR, "scripts/check-affected.mjs"), "utf8");
  assert.match(config, /ci-fast = ".*node scripts\/check-affected\.mjs/);
  assert.match(incremental, /"native-search-check"/, "增量代码路径仍保留 Rust pilot 校验");
  assert.match(config, /rust = "\d+\.\d+\.\d+"/);
  assert.match(config, /cargo test --locked --manifest-path native\/tools\/vector-pilot\/Cargo.toml/);
  assert.match(config, /node --test scripts\/native-search.test.mjs/);
});

test("Memory deletion regression gates generate their evidence without the paper archive", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "package.json"), "utf8"));
  const command = pkg.scripts["check:memory-deletion"];
  assert.equal(typeof command, "string");
  const steps = command.split(/\s+&&\s+/);
  assert.deepEqual(steps, [
    "node scripts/core-submodule.mjs",
    "turbo run build --filter=@aervox/worker...",
    "node --test scripts/memory-deletion-research/runner.test.mjs scripts/memory-deletion-research/supplement.test.mjs scripts/memory-deletion-research/cost-test.mjs",
  ], "build dependencies before exercising the runner and production supplement");
  assert.equal(command.includes("docs/"), false, "code gates must not depend on archived paper assets");

  const config = fs.readFileSync(MISE_CONFIG, "utf8");
  for (const gate of ["ci-code", "ci-code-full"]) {
    const line = config.split(/\r?\n/).find((entry) => entry.startsWith(`${gate} =`));
    assert.ok(line?.includes("pnpm check:memory-deletion"), `${gate} must validate the research contract`);
  }
  const incremental = fs.readFileSync(path.join(ROOT_DIR, "scripts/check-affected.mjs"), "utf8");
  assert.match(incremental, /spawnSync\("pnpm", \["check:memory-deletion"\]/);
  assert.match(incremental, /if \(memoryDeletionRes\.status !== 0\) process\.exit\(memoryDeletionRes\.status \?\? 1\)/);
  const workflow = readWorkflowPaths(CI_WORKFLOW);
  for (const file of [
    "scripts/memory-deletion-research/runner.mjs",
    "scripts/memory-deletion-research/runner.test.mjs",
    "scripts/memory-deletion-research/validate-report.mjs",
    "packages/repositories/src/repositories/sqlite/memory-deletion-store.ts",
  ]) {
    assert.equal(isDocumentationOnlyChange([file], loadTurboScope()), false, file);
    for (const trigger of [workflow.pullRequest, workflow.push]) {
      assert.ok(trigger.some((glob) => matchesGlob(file, glob)), `CI must cover ${file}`);
    }
  }
});


test("Deletion fault testing runs live evidence and never reads the private paper archive", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "package.json"), "utf8"));
  const command = pkg.scripts["check:deletion-fault-testing"];
  assert.equal(command, "node scripts/core-submodule.mjs && turbo run build --filter=@aervox/worker... && node --test scripts/deletion-fault-testing/*.test.mjs");
  for (const gate of ["ci-code", "ci-code-full"]) {
    const entry = fs.readFileSync(MISE_CONFIG, "utf8").split(/\r?\n/).find(line => line.startsWith(`${gate} =`));
    assert.ok(entry?.includes("pnpm check:deletion-fault-testing"));
    assert.ok(entry?.includes("pnpm check:deletion-fault-integration"));
  }
  const incremental = fs.readFileSync(path.join(ROOT_DIR, "scripts/check-affected.mjs"), "utf8");
  assert.match(incremental, /spawnSync\("pnpm", \["check:deletion-fault-testing"\]/);
  assert.match(incremental, /spawnSync\("pnpm", \["check:deletion-fault-integration"\]/);
  assert.match(incremental, /if \(deletionIntegrationRes\.status !== 0\) process\.exit\(deletionIntegrationRes\.status \?\? 1\)/);
  assert.match(incremental, /if \(deletionFaultRes\.status !== 0\) process\.exit\(deletionFaultRes\.status \?\? 1\)/);
  for (const file of ["scripts/deletion-fault-testing/engine.mjs", "scripts/deletion-fault-testing/protocol.json"]) {
    assert.equal(isDocumentationOnlyChange([file], loadTurboScope()), false);
    const paths = readWorkflowPaths(CI_WORKFLOW);
    for (const trigger of [paths.pullRequest, paths.push]) assert.ok(trigger.some(glob => matchesGlob(file, glob)));
  }
});

test('installer settings trigger CI and invalidate shared build caches', () => {
  const scope = loadTurboScope();
  for (const file of ['.npmrc', 'pnpm-workspace.yaml']) {
    assert.equal(resolveChangeScope([file], scope).mode, 'full');
    for (const paths of Object.values(readWorkflowPaths(CI_WORKFLOW))) {
      assert.ok(paths.includes(file));
      assert.ok(findUncoveredPaths(paths.filter(path => path !== file), collectRequiredCodePaths(scope)).includes(file));
    }
  }
});

test('desktop checks both referenced projects before bundling', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'apps/desktop/package.json'), 'utf8'));
  assert.match(pkg.scripts.typecheck, /tsc --noEmit -p tsconfig\.node\.json/);
  assert.match(pkg.scripts.typecheck, /vue-tsc --noEmit -p tsconfig\.web\.json/);
  assert.ok(pkg.scripts.build.startsWith('pnpm typecheck &&'));
  const config = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'apps/desktop/tsconfig.node.json'), 'utf8'));
  assert.ok(config.include.includes('src/main/**/*.ts'));
  assert.ok(config.include.includes('src/preload/**/*.ts'));
  assert.ok(config.include.includes('../../scripts/vendor-chunks.ts'));
});

test("CI covers Playwright test directories, configs and executable root launchers", () => {
  const workflow = readWorkflowPaths(CI_WORKFLOW);
  const required = ["aervox", "siyu-chat.command"];
  const config = "playwright.config.ts";
  const configSource = fs.readFileSync(path.join(ROOT_DIR, config), "utf8");
  // 单配置多 project：每个 project 的 testDir 都必须被工作流路径过滤覆盖，
  // 否则改动某个 project 的用例会既不触发工作流、也不使缓存失效。
  const testDirs = [...configSource.matchAll(/testDir:\s*["']\.\/([^"']+)["']/g)].map((match) => match[1]);
  assert.ok(testDirs.length > 0, `${config} must declare at least one testDir`);
  for (const project of ["api", "ui"]) {
    assert.match(configSource, new RegExp(`name:\\s*["']${project}["']`), `${config} must declare the ${project} project`);
  }
  required.push(config, ...testDirs.map((dir) => `${dir}/**`));
  assert.deepEqual(findUncoveredPaths(workflow.pullRequest, required), []);
  assert.deepEqual(findUncoveredPaths(workflow.push, required), []);
  const source = fs.readFileSync(CI_WORKFLOW, "utf8");
  assert.match(source, /playwright install --with-deps chromium/);
  // 两个 project 都要在 CI 里被显式执行：合并配置后 `playwright test` 会同时跑到
  // UI 用例，而 API job 不安装浏览器二进制，因此它必须锁定 --project=api。
  assert.match(source, /pnpm run test:e2e:api/);
  assert.match(source, /pnpm test:e2e:ui/);
  assert.match(source, /pnpm check:dependency-audit/);
  // E2E 自 2026-12-02 起是强制门禁。观察期用 continue-on-error 让整道门禁不拦截，
  // 期间坏掉也不会阻止合入；这里锁住"不能再回到非阻塞"，避免它被悄悄改回去。
  const e2eJob = source.slice(source.indexOf("  e2e:"), source.indexOf("  ui-e2e:"));
  assert.ok(e2eJob.length > 0, "the api e2e job must exist");
  assert.doesNotMatch(e2eJob, /continue-on-error:\s*true/, "the API E2E job must block the PR, not warn");
});


test("API and plugin standards run after build in full and incremental gates", () => {
  const config = fs.readFileSync(MISE_CONFIG, "utf8");
  for (const gate of ["ci-code", "ci-code-full"]) {
    const command = miseTaskCommand(config, gate);
    // Ordering matters (standards must see built artifacts); exact wording does not.
    assertCommandOrder(assert, command, "pnpm build", "pnpm check:standards", gate);
  }
  const incremental = fs.readFileSync(path.join(ROOT_DIR, "scripts/check-affected.mjs"), "utf8");
  assert.ok(incremental.indexOf('["check:standards"]') > incremental.indexOf('const buildRes ='));
});

test("full local gates run the same dependency audit the CI job runs", () => {
  // A stale exemption once turned the local full gate green while CI's
  // dependency-audit job failed: the audit only ran remotely. Keep the two in
  // step so `./aervox ci all` cannot pass on an out-of-date review ledger.
  const config = fs.readFileSync(MISE_CONFIG, "utf8");
  for (const gate of ["ci-code", "ci-code-full"]) {
    assertCommandIncludes(assert, miseTaskCommand(config, gate), "pnpm check:dependency-audit", `${gate} must run the dependency audit`);
  }
  // The audit queries the registry, so the offline-capable incremental fast path
  // must stay free of it; a network hiccup cannot make `./aervox ci` fail.
  const fast = miseTaskCommand(config, "ci-fast");
  assert.ok(fast, "ci-fast task must exist");
  assert.ok(!fast.includes("check:dependency-audit"), "ci-fast must stay offline-capable");
  const incremental = fs.readFileSync(path.join(ROOT_DIR, "scripts/check-affected.mjs"), "utf8");
  assert.doesNotMatch(incremental, /check:dependency-audit/);
  // The CI job and the local gate must call the identical script entry.
  const workflow = fs.readFileSync(CI_WORKFLOW, "utf8");
  assertCommandIncludes(assert, workflow, "pnpm check:dependency-audit", "ci.yml");
  const scripts = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "package.json"), "utf8")).scripts;
  assertScriptRuns(assert, scripts["check:dependency-audit"], "scripts/check-dependency-audit.mjs", "check:dependency-audit");
});

test('Android emulator commands resolve Gradle from the repository root without a persistent cd', () => {
  const source = fs.readFileSync(path.join(ROOT_DIR, '.github/workflows/android.yml'), 'utf8');
  const script = source.split('          script: |')[1]?.split(/\n      - /)[0];
  assert.ok(script, 'emulator script must be declared');
  const command = script.split('\n').map(line => line.trim()).find(line => line.includes('connectedDebugAndroidTest'));
  assert.ok(command);
  assertCommandIncludes(assert, command, "mise exec -- ./apps/mobile/android/gradlew -p apps/mobile/android", "emulator run");
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'apps/mobile/android/gradlew')));
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'apps/mobile/android/settings.gradle')));
});

test('CI triggers on vendored skill snapshots and their lock', () => {
  const paths = readWorkflowPaths(CI_WORKFLOW);
  for (const trigger of [paths.pullRequest, paths.push]) {
    for (const required of ['.agents/**', 'skills-lock.json']) {
      assert.ok(
        trigger.includes(required),
        `CI must trigger on ${required}; otherwise a skill change skips check:guards entirely`,
      );
    }
  }
  assert.match(miseTaskCommand(fs.readFileSync(MISE_CONFIG, 'utf8'), 'ci-code'), /check:guards/);
  const scripts = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8')).scripts;
  assertScriptRuns(assert, scripts['check:guards'], 'scripts/check-skills-lock.mjs', 'check:guards');
});

test('技能快照与锁不是纯文档变更，增量门禁不会跳过守卫', () => {
  const scope = loadTurboScope();
  for (const file of ['.agents/skills/deslop/SKILL.md', '.agents/README.md', '.agents/playbooks/aervox.md', 'skills-lock.json']) {
    assert.equal(
      isDocumentationOnlyChange([file], scope),
      false,
      `${file} must run check:guards; treating it as docs-only would skip the skills lock guard`,
    );
  }
  // 文档本身仍应走文档门禁，保持既有分类不被扩大。
  assert.equal(isDocumentationOnlyChange(['docs/reference/SKILLS.md'], scope), true);
});

test('CI jobs cache mise installs, pnpm store, turbo cache, and Playwright browsers', () => {
  const source = fs.readFileSync(CI_WORKFLOW, 'utf8').split(/^jobs:\s*$/m)[1];
  assert.ok(source, 'ci.yml must declare jobs');
  const jobs = source.split(/(?=^  [\w-]+:\s*$)/m).slice(1);
  assert.ok(jobs.length >= 4, 'ci.yml must declare build, e2e, ui-e2e, and dependency-audit jobs');
  for (const job of jobs) {
    const name = job.split('\n')[0].trim();
    const miseInstallIndex = job.indexOf('mise install');
    if (miseInstallIndex >= 0) {
      const miseCacheIndex = job.indexOf("key: mise-${{ runner.os }}-${{ hashFiles('mise.toml') }}");
      assert.ok(miseCacheIndex >= 0 && miseCacheIndex < miseInstallIndex, `${name} must restore mise cache before mise install`);
    }
    const pnpmInstallIndex = job.indexOf('pnpm install');
    if (pnpmInstallIndex >= 0) {
      const pnpmCacheIndex = job.indexOf('path: ~/.local/share/pnpm/store');
      assert.ok(pnpmCacheIndex >= 0 && pnpmCacheIndex < pnpmInstallIndex, `${name} must cache pnpm store before pnpm install`);
    }
  }
  const uiE2eJob = jobs.find(job => /^  ui-e2e:/.test(job));
  assert.ok(uiE2eJob, 'ui-e2e job must exist');
  assert.ok(uiE2eJob.includes('actions/cache/restore@v4'), 'ui-e2e must restore turbo cache');
  assert.ok(uiE2eJob.includes('path: ${{ runner.temp }}/turbo-cache'), 'ui-e2e must restore turbo-cache path');
  assert.ok(uiE2eJob.includes('TURBO_CACHE_DIR: ${{ runner.temp }}/turbo-cache'), 'ui-e2e must pass TURBO_CACHE_DIR to turbo build');
  const playwrightInstallIndex = uiE2eJob.indexOf('playwright install --with-deps chromium');
  const playwrightCacheIndex = uiE2eJob.indexOf('path: ~/.cache/ms-playwright');
  assert.ok(playwrightCacheIndex >= 0 && playwrightCacheIndex < playwrightInstallIndex, 'ui-e2e must cache Playwright browsers before install');
});
