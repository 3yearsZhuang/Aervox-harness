#!/usr/bin/env node
/**
 * 只读文档清单与健康度快照。
 *
 * 不修改仓库、不生成受跟踪产物；用于评审前了解文档规模、入站覆盖、
 * 大文档与遗留编号分布。门禁规则由 docs-governance.mjs 负责。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PLAN_BUDGET } from "./docs-governance.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT_DOCUMENTS = ["README.md", "AGENTS.md", "CONTRIBUTING.md", "plan.md"];
const LARGE_BYTES = 50 * 1024;
const VERY_LARGE_BYTES = 100 * 1024;

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory() && /^(node_modules|dist|coverage|\.turbo)$/.test(entry.name)) return [];
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(file) : file.endsWith(".md") ? [file] : [];
  });
}

function relative(file) {
  return path.relative(rootDir, file).split(path.sep).join("/");
}

function collect(directory) {
  return walk(path.join(rootDir, directory)).map(relative);
}

const governed = [
  ...collect("docs"),
  ...ROOT_DOCUMENTS.map((name) => path.join(rootDir, name)).filter((file) => fs.existsSync(file)).map(relative),
];
const projects = [
  ...governed,
  ...collect("apps"),
  ...collect("packages"),
  ...collect("scripts"),
  ...collect("research"),
].filter((file, index, all) => all.indexOf(file) === index);

const governedSet = new Set(governed);
const inbound = new Map(governed.map((file) => [file, 0]));
for (const file of governed) {
  const text = fs.readFileSync(path.join(rootDir, file), "utf8");
  for (const match of text.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    let target = match[1].split("#")[0];
    if (!target || /^(https?:|mailto:)/.test(target)) continue;
    let resolved = path.normalize(path.join(path.dirname(path.join(rootDir, file)), target));
    let targetRel = relative(resolved);
    if (!governedSet.has(targetRel) && governedSet.has(`${targetRel}.md`)) targetRel = `${targetRel}.md`;
    if (targetRel !== file && governedSet.has(targetRel)) inbound.set(targetRel, inbound.get(targetRel) + 1);
  }
}
const exempt = new Set([...ROOT_DOCUMENTS, "docs/README.md"]);
const orphans = [...inbound].filter(([file, count]) => count === 0 && !exempt.has(file)).map(([file]) => file);

let totalBytes = 0;
const large = [];
const veryLarge = [];
for (const file of governed) {
  const bytes = fs.statSync(path.join(rootDir, file)).size;
  totalBytes += bytes;
  if (bytes > VERY_LARGE_BYTES) veryLarge.push([bytes, file]);
  else if (bytes > LARGE_BYTES) large.push([bytes, file]);
}
large.sort((a, b) => b[0] - a[0]);
veryLarge.sort((a, b) => b[0] - a[0]);

let crTotal = 0;
const crUnmarked = [];
const HISTORICAL_MARKER = /归档|历史|退役|迁移索引|原编号|原 ?CR|修订|承接|替代|删除|移除|曾|旧|之后|后不再|已完成|已实现|已落地|已取消|已终止/;
for (const file of governed) {
  const lines = fs.readFileSync(path.join(rootDir, file), "utf8").split("\n");
  for (const line of lines) {
    const hits = line.match(/CR-0\d{2}/g);
    if (!hits) continue;
    crTotal += hits.length;
    // 历史本体：ADR 决策记录与索引表
    if (/^docs\/reference\/adr\//.test(file)) continue;
    // 追踪登记：§4.2 关联 CAP 与变更编号属合法登记，非现行合同指称
    if (file === "docs/reference/REQUIREMENTS_TRACEABILITY.md") continue;
    // 链接到 ADR 锚点的导航引用属合法现行引用
    if (/\[CR-0\d{2}\]\(/.test(line)) continue;
    if (!HISTORICAL_MARKER.test(line)) crUnmarked.push(`${file}: ${line.trim().slice(0, 120)}`);
  }
}

const adrStatuses = new Map();
for (const file of governed.filter((name) => /^docs\/reference\/adr\/ADR-.*\.md$/.test(name))) {
  const match = fs.readFileSync(path.join(rootDir, file), "utf8").match(/^decision_status:\s*(\S+)/m);
  const status = match ? match[1] : "(missing)";
  adrStatuses.set(status, (adrStatuses.get(status) ?? 0) + 1);
}

const planBytes = fs.statSync(path.join(rootDir, "plan.md")).size;
console.log("== Aervox 文档清单 ==");
console.log(`受治理文档: ${governed.length} 篇，合计 ${(totalBytes / 1024).toFixed(1)} KB`);
console.log(`项目文档（含 apps/packages/scripts/research，不含 .agents 与 plugins 子模块）: ${projects.length} 篇`);
console.log(`零入站文档: ${orphans.length}${orphans.length ? `\n  ${orphans.join("\n  ")}` : ""}`);
console.log(`>50 KB 文档: ${[...veryLarge, ...large].length}`);
for (const [bytes, file] of [...veryLarge, ...large]) console.log(`  ${(bytes / 1024).toFixed(1)} KB  ${file}`);
console.log(`ADR 状态: ${[...adrStatuses].map(([status, count]) => `${status}=${count}`).join(", ")}`);
console.log(`plan.md: ${planBytes} B（预算上限 ${PLAN_BUDGET.maxBytes} B）`);
console.log(`CR-0xx 提及: ${crTotal} 处，其中未显式标注历史语境的候选行 ${crUnmarked.length}`);
if (process.argv.includes("--cr")) {
  for (const item of crUnmarked) console.log(`  ${item}`);
}
