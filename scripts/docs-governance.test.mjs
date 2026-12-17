import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkAdrIndex, checkDocumentation, checkPlanBudget, checkReferenceIds, parsePorcelainStatus, PLAN_BUDGET } from "./docs-governance.mjs";
import { selectDocumentationChecks } from "./docs-lint-affected.mjs";

const scriptsDirectory = path.dirname(fileURLToPath(import.meta.url));

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "aervox-docs-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "scripts"));
  fs.mkdirSync(path.join(root, "docs/reference/adr"), { recursive: true });
  for (const name of ["docs-governance.mjs", "docs-lint-affected.mjs", "check-skills-lock.mjs"]) {
    fs.copyFileSync(path.join(scriptsDirectory, name), path.join(root, "scripts", name));
  }
  write(root, "plan.md", "# 当前计划\n\n直接维护内容。\n");
  write(root, "README.md", "# Project\n\n[当前计划](plan.md)\n");
  write(root, "CONTRIBUTING.md", "# Changelog\n");
  return root;
}

function write(root, file, text) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
}

function adr(root, id, metadata = "decision_status: accepted") {
  write(root, `docs/reference/adr/${id}-example.md`, `---\nid: ${id}\n${metadata}\n---\n\n# ${id}\n`);
}

function mockGitEnvironment(root, status, committedRename = false) {
  const bin = path.join(root, "fixture-bin");
  fs.mkdirSync(bin);
  write(root, "fixture-bin/git", `#!${process.execPath}
const args = process.argv.slice(2);
if (args[0] === "status") process.stdout.write(${JSON.stringify(status)});
else if (args[0] === "rev-parse") process.stdout.write("fixture-commit");
else if (args[0] === "diff") {
  if (${committedRename} && args.includes("--no-renames")) process.stdout.write("docs/deleted.md\\0renamed.txt\\0");
  else if (${committedRename}) process.stdout.write("renamed.txt\\0");
} else process.exitCode = 1;
`);
  fs.chmodSync(path.join(bin, "git"), 0o755);
  return { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH ?? ""}` };
}

test("普通文档和手写 plan 无需元数据、策略、队列或登记表", (t) => {
  const root = fixture(t);
  write(root, "docs/guide.md", "# 指南\n\n[计划](../plan.md)\n");
  assert.deepEqual(checkDocumentation(root).errors, []);
  const result = spawnSync(process.execPath, ["scripts/docs-governance.mjs"], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
});

test("仅校验已经声明的稳定 ID，模板占位 ID 不参与唯一性", (t) => {
  const root = fixture(t);
  write(root, "docs/first.md", "---\nid: AVX-TEST-001\n---\n\n# First\n");
  write(root, "docs/second.md", "# Second\n");
  write(root, "docs/templates/example.md", "---\nid: AVX-TEST-001\n---\n\n# Template\n");
  assert.deepEqual(checkDocumentation(root).errors, []);
  write(root, "plan.md", "---\nid: AVX-TEST-001\n---\n\n# Plan\n");
  assert.match(checkDocumentation(root).errors.join("\n"), /重复文档编号 AVX-TEST-001/);
});

test("声明了 Front Matter 时必须正确闭合", (t) => {
  const root = fixture(t);
  write(root, "docs/broken.md", "---\nid: AVX-TEST-001\n\n# Broken\n");
  assert.match(checkDocumentation(root).errors.join("\n"), /front matter 未正确闭合/);
});

test("ADR 必须声明与文件名前缀一致的稳定编号", (t) => {
  const root = fixture(t);
  const file = "docs/reference/adr/ADR-001-example.md";
  write(root, file, "---\ndecision_status: accepted\n---\n\n# ADR-001\n");
  assert.match(checkDocumentation(root).errors.join("\n"), /ADR 必须声明 id: ADR-001/);
  write(root, file, "---\nid: ADR-002\ndecision_status: accepted\n---\n\n# ADR-001\n");
  assert.match(checkDocumentation(root).errors.join("\n"), /ADR id 必须与文件名前缀 ADR-001 一致/);
  adr(root, "ADR-002");
  assert.match(checkDocumentation(root).errors.join("\n"), /重复文档编号 ADR-002/);
});

test("ADR 目录内不能通过非数字编号或普通文件名绕过决策校验", (t) => {
  for (const name of ["ADR-XYZ-test.md", "new-decision.md"]) {
    const root = fixture(t);
    write(root, `docs/reference/adr/${name}`, "# New decision\n");
    const errors = checkDocumentation(root).errors.join("\n");
    assert.match(errors, /ADR 文件名必须以 ADR-三位数字命名/);
    assert.match(errors, /ADR 必须声明 id/);
    assert.match(errors, /ADR decision_status 必须/);
  }
});

test("ADR 保留编号和决策状态，不要求日期版本或交付登记", async (t) => {
  for (const status of ["proposed", "accepted", "rejected"]) {
    await t.test(status, (child) => {
      const root = fixture(child);
      adr(root, "ADR-001", `decision_status: ${status}`);
      assert.deepEqual(checkDocumentation(root).errors, []);
    });
  }
  for (const metadata of ["", "decision_status: implemented"]) {
    const root = fixture(t);
    adr(root, "ADR-001", metadata);
    assert.match(checkDocumentation(root).errors.join("\n"), /ADR decision_status 必须/);
  }
});

test("被替代 ADR 要指明替代来源，当前 ADR 引用不能悬空或指向自身", (t) => {
  const root = fixture(t);
  adr(root, "ADR-001", "decision_status: superseded");
  assert.match(checkDocumentation(root).errors.join("\n"), /必须声明 superseded_by/);
  for (const replacement of ["ADR-001", "ADR-999", "unknown"]) {
    adr(root, "ADR-001", `decision_status: superseded\nsuperseded_by: ${replacement}`);
    assert.match(checkDocumentation(root).errors.join("\n"), /superseded_by/);
  }
  adr(root, "ADR-002");
  adr(root, "ADR-001", "decision_status: superseded\nsuperseded_by: ADR-002");
  assert.deepEqual(checkDocumentation(root).errors, []);
});

test("历史 CR 替代来源可保留原编号或归档 URL", (t) => {
  const root = fixture(t);
  for (const replacement of ["CR-030", "https://example.com/archive/CR-030.md"]) {
    adr(root, "ADR-001", `decision_status: superseded\nsuperseded_by: ${replacement}`);
    assert.deepEqual(checkDocumentation(root).errors, []);
  }
});

test("ADR 替代关系不能成环，允许多步替代终止于历史 CR", (t) => {
  const root = fixture(t);
  adr(root, "ADR-001", "decision_status: superseded\nsuperseded_by: ADR-002");
  adr(root, "ADR-002", "decision_status: superseded\nsuperseded_by: ADR-001");
  assert.match(checkDocumentation(root).errors.join("\n"), /ADR 替代关系成环：ADR-001 → ADR-002 → ADR-001/);
  adr(root, "ADR-002", "decision_status: superseded\nsuperseded_by: ADR-003");
  adr(root, "ADR-003", "decision_status: superseded\nsuperseded_by: CR-030");
  assert.deepEqual(checkDocumentation(root).errors, []);
});

test("本地链接检查覆盖根文档、引用式链接、重复标题与显式锚点", (t) => {
  const root = fixture(t);
  write(root, "docs/target page.md", '# Target\n\n## 重复\n\n## 重复\n\n<a id="stable"></a>\n');
  write(root, "plan.md", '# Plan\n\n[标题](docs/target%20page.md#重复-1)\n[显式](<docs/target page.md#stable>)\n\n[ref]: <docs/target page.md#target>\n');
  assert.deepEqual(checkDocumentation(root).errors, []);
  fs.appendFileSync(path.join(root, "plan.md"), "\n[坏锚点](docs/target%20page.md#gone)\n[坏引用]: docs/gone.md\n");
  const errors = checkDocumentation(root).errors.join("\n");
  assert.match(errors, /锚点不存在/);
  assert.match(errors, /本地链接目标不存在：docs\/gone.md/);
});

test("指向 Markdown 文档的本地链接必须带 .md 后缀，非文档资源不受限", (t) => {
  const root = fixture(t);
  write(root, "docs/guide.md", "# Guide\n");
  write(root, "docs/tool.toml", "name = 'fixture'\n");
  write(root, "plan.md", '# Plan\n\n[指南](docs/guide.md)\n[配置](docs/tool.toml)\n[目录](docs/)\n');
  assert.deepEqual(checkDocumentation(root).errors, []);
  fs.appendFileSync(path.join(root, "plan.md"), "\n[省略后缀](docs/guide)\n");
  const errors = checkDocumentation(root).errors.join("\n");
  assert.match(errors, /文档链接必须带 \.md 后缀：docs\/guide/);
  assert.doesNotMatch(errors, /docs\/tool\.toml/);
});

test("存在 docs/README.md 时，受治文档必须有入站链接", (t) => {
  const root = fixture(t);
  write(root, "docs/README.md", "# 文档导航\n\n[已链接](linked.md)\n");
  write(root, "docs/linked.md", "# Linked\n");
  write(root, "docs/orphan.md", "# Orphan\n");
  const errors = checkDocumentation(root).errors.join("\n");
  assert.match(errors, /docs\/orphan\.md: 文档未出现在任何入站链接中/);
  assert.doesNotMatch(errors, /^(?:docs\/linked\.md|docs\/README\.md|README\.md):/m);
  fs.appendFileSync(path.join(root, "docs/README.md"), "\n[补齐](orphan.md)\n");
  assert.deepEqual(checkDocumentation(root).errors, []);
});

test("HTML href/src 检查本地文档、锚点与图片，忽略代码围栏和注释", (t) => {
  const root = fixture(t);
  write(root, "docs/page.md", "# Page\n");
  write(root, "docs/image.png", "image fixture");
  write(root, "CONTRIBUTING.md", [
    "# Changelog",
    '<a href="docs/page.md#page">Page</a>',
    "<img alt='preview > detail' src='docs/image.png'>",
    "<img\n src=docs/image.png>",
    '<a href="https://example.com">External</a>',
    '<img src="data:image/png;base64,abc">',
    "<!-- <img src='docs/comment-example.png'> -->",
    "```html",
    "<a href='docs/code-example.md'>Example</a>",
    "<img src='docs/code-example.png'>",
    "```",
  ].join("\n"));
  assert.deepEqual(checkDocumentation(root).errors, []);
  fs.appendFileSync(path.join(root, "CONTRIBUTING.md"), [
    "",
    "<a href='docs/missing.md'>Missing</a>",
    '<img src="docs/missing.png">',
    "<a href=docs/page.md#missing>Missing anchor</a>",
  ].join("\n"));
  const errors = checkDocumentation(root).errors.join("\n");
  assert.match(errors, /本地链接目标不存在：docs\/missing.md/);
  assert.match(errors, /本地链接目标不存在：docs\/missing.png/);
  assert.match(errors, /锚点不存在：docs\/page.md#missing/);
});

test("代码示例内的链接和标题不当作文档链接或真实锚点", (t) => {
  const root = fixture(t);
  write(root, "docs/code.md", "# Code\n\n````md\n[示例](gone.md)\n## 虚构标题\n```\n````\n");
  assert.deepEqual(checkDocumentation(root).errors, []);
  fs.appendFileSync(path.join(root, "plan.md"), "\n[不存在的正文标题](docs/code.md#虚构标题)\n");
  assert.match(checkDocumentation(root).errors.join("\n"), /锚点不存在/);
});

test("porcelain 保留空格路径、重命名和复制两端，并去重", () => {
  assert.deepEqual(parsePorcelainStatus(" M apps/worker/src/index.ts\0?? docs/new document.md\0"), [
    "apps/worker/src/index.ts", "docs/new document.md",
  ]);
  for (const status of ["R ", " C"]) {
    assert.deepEqual(parsePorcelainStatus(`${status} docs/new-name.md\0docs/old-name.md\0`), [
      "docs/new-name.md", "docs/old-name.md",
    ]);
  }
  assert.deepEqual(parsePorcelainStatus(" M docs/README.md\0 M docs/README.md\0\0"), ["docs/README.md"]);
});

test("增量检查保留删除和文档工具输入，普通源码变动快退", () => {
  const exists = () => false;
  assert.deepEqual(selectDocumentationChecks(["docs/deleted.md"], exists), { markdownFiles: [], runGovernance: true, lintAll: false });
  assert.deepEqual(selectDocumentationChecks(["docs/deleted.png"], exists), { markdownFiles: [], runGovernance: true, lintAll: false });
  for (const file of ["scripts/docs-governance.test.mjs", "scripts/docs-lint-affected.mjs", "mise.toml", ".github/workflows/docs.yml", "packages/core", "plugins", ".gitmodules"]) {
    assert.equal(selectDocumentationChecks([file], exists).runGovernance, true, file);
  }
  assert.deepEqual(selectDocumentationChecks(["apps/api/src/app.ts"], exists), { markdownFiles: [], runGovernance: false, lintAll: false });
  assert.deepEqual(selectDocumentationChecks(["docs/README.md", "plan.md", "CONTRIBUTING.md", ".agents/example.md", "plugins/example/SKILL.md"], () => true), {
    markdownFiles: ["docs/README.md", "plan.md", "CONTRIBUTING.md"], runGovernance: true, lintAll: false,
  });
});

test("排版、术语和工具版本变化必须重查全部文档", () => {
  for (const file of [".markdownlint-cli2.jsonc", ".vale.ini", ".vale/Aervox/Terms.yml", "mise.toml"]) {
    assert.equal(selectDocumentationChecks([file], () => false).lintAll, true, file);
  }
  assert.equal(selectDocumentationChecks(["docs/guide.md"], () => true).lintAll, false);
});

test("配置单独变化时增量 CLI 也向两个 linter 传入未修改文档并传播失败", { skip: process.platform === "win32" }, (t) => {
  for (const config of [".markdownlint-cli2.jsonc", ".vale.ini", ".vale/Aervox/Terms.yml"]) {
    const root = fixture(t);
    write(root, "docs/untouched.md", "# Existing document\n");
    const env = mockGitEnvironment(root, ` M ${config}\0`);
    const calls = path.join(root, "linter-calls.jsonl");
    for (const command of ["markdownlint-cli2", "vale"]) {
      const executable = path.join(root, "fixture-bin", command);
      fs.writeFileSync(executable, `#!${process.execPath}
require("node:fs").appendFileSync(${JSON.stringify(calls)}, JSON.stringify([${JSON.stringify(command)}, ...process.argv.slice(2)]) + "\\n");
if (${JSON.stringify(command)} === "vale") process.exitCode = 7;
`, { mode: 0o755 });
    }
    const result = spawnSync(process.execPath, ["scripts/docs-lint-affected.mjs"], { cwd: root, encoding: "utf8", env });
    assert.equal(result.status, 7, result.stdout + result.stderr);
    const recorded = fs.readFileSync(calls, "utf8").trim().split("\n").map(JSON.parse);
    assert.deepEqual(recorded.map((args) => args[0]), ["markdownlint-cli2", "vale"]);
    for (const args of recorded) {
      assert.ok(args.includes("docs/untouched.md"), `${config} -> ${args[0]}`);
      assert.ok(args.includes("plan.md"));
      assert.ok(args.includes("CONTRIBUTING.md"));
    }
  }
});

test("增量 CLI 删除被引用的 plan 时仍检查入链并失败", { skip: process.platform === "win32" }, (t) => {
  const root = fixture(t);
  fs.rmSync(path.join(root, "plan.md"));
  const result = spawnSync(process.execPath, ["scripts/docs-lint-affected.mjs"], {
    cwd: root, encoding: "utf8", env: mockGitEnvironment(root, " D plan.md\0"),
  });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /无现存 Markdown 待 lint/);
  assert.match(result.stderr, /本地链接目标不存在：plan.md/);
});

test("增量 CLI 仅删除文档图片资产时也检查 HTML 入链并失败", { skip: process.platform === "win32" }, (t) => {
  const root = fixture(t);
  write(root, "docs/page.md", '# Page\n\n<img src="image.png">\n');
  write(root, "docs/image.png", "image fixture");
  assert.deepEqual(checkDocumentation(root).errors, []);
  fs.rmSync(path.join(root, "docs/image.png"));
  const result = spawnSync(process.execPath, ["scripts/docs-lint-affected.mjs"], {
    cwd: root, encoding: "utf8", env: mockGitEnvironment(root, " D docs/image.png\0"),
  });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /无现存 Markdown 待 lint/);
  assert.match(result.stderr, /本地链接目标不存在：image.png/);
});

test("增量 CLI 保留已提交重命名的旧路径并检查悬空引用", { skip: process.platform === "win32" }, (t) => {
  const root = fixture(t);
  fs.appendFileSync(path.join(root, "plan.md"), "\n[旧记录](docs/deleted.md)\n");
  write(root, "renamed.txt", "renamed document\n");
  const result = spawnSync(process.execPath, ["scripts/docs-lint-affected.mjs"], {
    cwd: root, encoding: "utf8", env: mockGitEnvironment(root, "", true),
  });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /无现存 Markdown 待 lint/);
  assert.match(result.stderr, /本地链接目标不存在：docs\/deleted.md/);
});

test("真实 Git 忽略子模块时，dirty 与已提交 gitlink 删除仍触发文档入链检查", (t) => {
  const root = fixture(t);
  const source = fs.mkdtempSync(path.join(os.tmpdir(), "aervox-docs-plugin-source-"));
  t.after(() => fs.rmSync(source, { recursive: true, force: true }));
  const git = (cwd, ...args) => execFileSync("git", args, {
    cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
  }).trim();
  for (const cwd of [root, source]) {
    git(cwd, "init", "-q", "-b", "main");
    git(cwd, "config", "user.name", "Test Fixture");
    git(cwd, "config", "user.email", "fixture@example.invalid");
  }
  write(source, "example/resource.txt", "declared plugin resource\n");
  git(source, "add", ".");
  git(source, "commit", "-qm", "fixture collection");
  git(root, "-c", "protocol.file.allow=always", "submodule", "add", "-q", source, "plugins");
  fs.appendFileSync(path.join(root, "README.md"), "\n[插件资源](plugins/example/resource.txt)\n");
  git(root, "add", ".");
  git(root, "commit", "-qm", "fixture host");
  git(root, "update-ref", "refs/remotes/origin/main", "HEAD");
  git(root, "config", "diff.ignoreSubmodules", "all");
  git(root, "config", "submodule.plugins.ignore", "all");
  assert.deepEqual(checkDocumentation(root).errors, []);

  const plugins = path.join(root, "plugins");
  fs.rmSync(path.join(plugins, "example/resource.txt"));
  assert.equal(git(root, "status", "--porcelain=v1"), "", "fixture must hide the dirty submodule by default");
  const assertBrokenLinkDetected = () => {
    const result = spawnSync(process.execPath, ["scripts/docs-lint-affected.mjs"], { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /检查文档 ID、ADR 状态与本地链接/);
    assert.match(result.stderr, /本地链接目标不存在：plugins\/example\/resource.txt/);
    assert.doesNotMatch(result.stdout, /无文档或治理输入变更/);
  };
  assertBrokenLinkDetected();

  git(plugins, "config", "user.name", "Test Fixture");
  git(plugins, "config", "user.email", "fixture@example.invalid");
  git(plugins, "add", "-u");
  git(plugins, "commit", "-qm", "remove linked resource");
  git(root, "add", "plugins");
  git(root, "commit", "-qm", "update collection revision");
  assert.equal(git(root, "status", "--porcelain=v1"), "");
  assert.equal(git(root, "diff", "--name-only", "origin/main...HEAD"), "", "fixture must hide committed gitlink differences by default");
  assertBrokenLinkDetected();
});

// plan.md 曾从 78KB 涨到 255KB，每条 ITER 追加当次运行的测试计数与提交号。
// 预算必须是可执行的，否则「压缩一次、再涨回去」会重演。
test("plan budget rejects an over-sized plan", () => {
  const bulky = `# 计划\n\n### ITER-001 · 测试\n\n${"测试计数与提交号。".repeat(PLAN_BUDGET.maxSectionBytes / 10)}\n`;
  const errors = checkPlanBudget(bulky);
  assert.ok(errors.some((error) => error.includes("超出单条预算")), errors.join("; "));
});

test("plan budget rejects per-PR subsections", () => {
  const errors = checkPlanBudget("# 计划\n\n### ITER-001 · x\n\n#### PR #324 · 接续实施\n\n正文\n");
  assert.ok(errors.some((error) => error.includes("不得用 `####` 按 PR 分节")), errors.join("; "));
});

test("plan budget accepts a compact plan", () => {
  const compact = "# 计划\n\n### ITER-001 · 已移交\n\n结论与 [PR #1](https://example.invalid/1)。\n";
  assert.deepEqual(checkPlanBudget(compact), []);
});

test("the repository plan stays inside its ratchet", () => {
  const plan = fs.readFileSync(path.join(scriptsDirectory, "..", "plan.md"), "utf8");
  assert.ok(Buffer.byteLength(plan) <= PLAN_BUDGET.maxBytes, `plan.md 已回升到 ${Buffer.byteLength(plan)} 字节`);
  assert.deepEqual(checkPlanBudget(plan), []);
});

// ADR 索引由人工维护，此前没有门禁检查它是否跟上了新增的 ADR。
// 「导航静默落后于真源」是本仓库反复出现的漂移模式，因此改为可执行检查。
test("ADR index must link every ADR file", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "adr-index-"));
  try {
    fs.mkdirSync(path.join(root, "docs/reference/adr"), { recursive: true });
    fs.writeFileSync(path.join(root, "docs/reference/adr/README.md"), "- [ADR-001](ADR-001-a.md)\n");
    fs.writeFileSync(path.join(root, "docs/reference/adr/ADR-001-a.md"), "---\nid: ADR-001\ndecision_status: accepted\n---\n");
    assert.deepEqual(checkAdrIndex(root), []);
    // 新增 ADR 但忘记补索引时必须失败，而不是静默放过。
    fs.writeFileSync(path.join(root, "docs/reference/adr/ADR-002-b.md"), "---\nid: ADR-002\ndecision_status: proposed\n---\n");
    const errors = checkAdrIndex(root);
    assert.equal(errors.length, 1, errors.join("; "));
    assert.match(errors[0], /ADR-002-b\.md.*未出现在 ADR 索引/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("the repository ADR index covers every ADR", () => {
  assert.deepEqual(checkAdrIndex(path.join(scriptsDirectory, "..")), []);
});


// 护栏必须被证明会失败，否则它只是装饰。
// 本轮审计新增的三道护栏各自都被手动验证过一次会失败。把它们固化成断言，
// 避免将来有人把阈值调松、把检查改成恒真，而没人发现。
test("plan budget guard is not vacuous", () => {
  const over = "# 计划\n\n### ITER-001 · x\n\n" + "填充文本。".repeat(PLAN_BUDGET.maxBytes / 10) + "\n";
  assert.notDeepEqual(checkPlanBudget(over), [], "超限计划必须报错");
  assert.deepEqual(checkPlanBudget("# 计划\n\n### ITER-001 · x\n\n简短。\n"), [], "合规计划不应报错");
});

test("ADR index guard is not vacuous", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "adr-vacuous-"));
  try {
    fs.mkdirSync(path.join(root, "docs/reference/adr"), { recursive: true });
    fs.writeFileSync(path.join(root, "docs/reference/adr/README.md"), "- [ADR-001](ADR-001-x.md)\n");
    fs.writeFileSync(path.join(root, "docs/reference/adr/ADR-001-x.md"), "---\nid: ADR-001\ndecision_status: accepted\n---\n");
    fs.writeFileSync(path.join(root, "docs/reference/adr/ADR-099-y.md"), "---\nid: ADR-099\ndecision_status: proposed\n---\n");
    assert.equal(checkAdrIndex(root).length, 1, "未索引的 ADR 必须报错");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});


// docs/reference/ 是契约事实源，其余 16 份都有稳定 ID，只有 API_CONVENTIONS.md
// 长期缺失。缺 ID 不影响阅读，却让「按稳定编号引用契约」对它失效。
test("reference contracts must declare a stable id", () => {
  const withId = { relative: "docs/reference/API_CONVENTIONS.md", fields: { id: "AVX-API-001" }, text: "" };
  const withAnchor = { relative: "docs/reference/adr/README.md", fields: {}, text: '<a id="AVX-GUIDE-005"></a>' };
  const missing = { relative: "docs/reference/NEW_CONTRACT.md", fields: {}, text: "# 新契约" };
  const elsewhere = { relative: "docs/how-to/steps.md", fields: {}, text: "# 步骤" };
  assert.deepEqual(checkReferenceIds([withId, withAnchor, elsewhere]), []);
  const errors = checkReferenceIds([missing]);
  assert.equal(errors.length, 1, errors.join("; "));
  assert.match(errors[0], /NEW_CONTRACT\.md.*必须声明 id/);
});

test("the repository reference docs all declare ids", () => {
  const root = path.join(scriptsDirectory, "..");
  assert.deepEqual(checkDocumentation(root).errors, []);
});

test("Docs-only CLI checks the skill catalog even when the code workflow is skipped", (t) => {
  const root = fixture(t);
  write(root, "skills-lock.json", JSON.stringify({ version: 1, skills: {} }));
  write(root, "docs/reference/SKILLS.md", "---\nid: AVX-REF-001\n---\n\n当前共 **1 个** skill。\n");
  const result = spawnSync(process.execPath, ["scripts/docs-governance.mjs"], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /documented-total-mismatch/);
});
