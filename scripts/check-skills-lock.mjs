/**
 * Aervox｜思隅 技能锁守卫（vendored skill 快照与锁的一致性）
 *
 * 机器事实源：skills-lock.json 与 .agents/skills/ 的配对关系，见 docs/reference/SKILLS.md。
 * 锁声明每个第三方 skill 的 computedHash；快照目录必须与之逐字节对应，
 * 否则锁指向不存在或已漂移的内容，同事和 CI 无法复现同一套 skill。
 *
 * 用法：
 *   node scripts/check-skills-lock.mjs            # 全量检查，违规退出码 1
 *   node scripts/check-skills-lock.mjs --list     # 打印锁中的 skill 清单
 */

import { createHash } from "node:crypto";
import { readFileSync, readdirSync, lstatSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const LOCK_FILE = "skills-lock.json";
export const SKILLS_DIR = path.join(".agents", "skills");
export const DOC_TOTALS_FILE = path.join("docs", "reference", "SKILLS.md");
export const AGENTS_README = path.join(".agents", "README.md");
export const PLAYBOOKS_DIR = path.join(".agents", "playbooks");
export const BUNDLED_PLAYBOOKS_DIR = path.join(SKILLS_DIR, "poteto-mode", "playbooks");

/**
 * 全部规则名的单一事实来源（source of truth）。
 *
 * 此前 `inspectDocumentedRules` 用正则扫本文件源码来提取规则名，属于脆弱耦合：
 * 把 `{ rule: "x" }` 改成 `violation(scope, "x", d)` 就会让它读不到任何规则，
 * 把文档里的条目全部误报为 stale。改为显式清单后，重构不再影响这项校验。
 * 新增规则时必须同时加到这里，`check-skills-lock.test.mjs` 会核对二者一致。
 */
export const KNOWN_RULES = Object.freeze([
  "agents-readme-total-mismatch",
  "documented-source-count-mismatch",
  "documented-total-mismatch",
  "hash-mismatch",
  "incomplete-lock-entry",
  "invalid-lock-shape",
  "missing-description",
  "missing-frontmatter",
  "missing-name",
  "missing-skill-file",
  "missing-snapshot",
  "name-mismatch",
  "stale-documented-rule",
  "undocumented-guard-rule",
  "unknown-playbook-parent",
  "unlocked-snapshot",
  "unreadable-lock",
  "unsupported-snapshot-entry",
]);
const SKIP_DIRS = new Set([".git", "node_modules"]);

/** 递归收集 skill 目录内的文件，跳过 .git 与 node_modules，与安装器口径一致。 */
function collectFiles(baseDir, currentDir, results, anomalies = []) {
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, entry.name);
    const relativePath = path.relative(baseDir, full).split(path.sep).join("/");
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      collectFiles(baseDir, full, results, anomalies);
    } else if (entry.isFile()) {
      results.push({ relativePath, content: readFileSync(full) });
    } else {
      // 符号链接等既不是普通文件也不是目录的条目会被 isFile() 静默跳过，
      // 哈希因此漏算却不报错。快照必须是可复现的真实字节，遇到就显式失败。
      anomalies.push({ relativePath, kind: entry.isSymbolicLink() ? "symlink" : "special-file" });
    }
  }
  return anomalies;
}

/**
 * 计算 skill 目录哈希：按相对路径排序后，依次拼接「相对路径 + 文件原始字节」，取 SHA-256。
 * 与 skills@1.7.0 的 computeSkillFolderHash 保持同一口径，改动任一侧都会让哈希失配。
 */
export function computeSkillFolderHash(skillDir, anomalies = []) {
  const files = [];
  collectFiles(skillDir, skillDir, files, anomalies);
  files.sort((a, b) => a.relativePath.localeCompare(b.relativePath, "en"));
  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(file.relativePath);
    hash.update(file.content);
  }
  return hash.digest("hex");
}

/** 读取前端 YAML 里的 name/description，缺失即视为不可用的 skill。 */
export function readSkillMetadata(skillDir) {
  const skillMd = path.join(skillDir, "SKILL.md");
  // 缺少 SKILL.md 时返回空元数据，由调用方报 missing-snapshot 一类的明确违规；
  // 这里抛 ENOENT 会让整个守卫带堆栈崩溃，掩盖真正的问题位置。
  if (!statSafe(skillMd)?.isFile()) return { name: null, description: null, exists: false };
  // 去掉 UTF-8 BOM：带 BOM 的合法文件此前会被判成缺少 frontmatter。
  const text = readFileSync(skillMd, "utf8").replace(/^\uFEFF/, "");
  const match = text.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!match) return { name: null, description: null };
  const lines = match[1].split(/\r?\n/);
  const read = (key) => {
    const index = lines.findIndex((line) => new RegExp("^" + key + ":").test(line));
    if (index === -1) return null;
    const inline = lines[index].slice(key.length + 1).trim();
    const block = inline.match(/^([>|])[+-]?$/);
    if (block) {
      const continuation = [];
      for (const line of lines.slice(index + 1)) {
        if (!line.trim()) {
          if (continuation.length) continuation.push("");
          continue;
        }
        if (!/^\s/.test(line)) break;
        continuation.push(line.trim());
      }
      const joined = block[1] === ">" ? continuation.join(" ") : continuation.join("\n");
      return joined.trim() || null;
    }
    return inline.replace(/^["']|["']$/g, "") || null;
  };
  return { name: read("name"), description: read("description") };
}

/** 校验锁与快照的一致性，返回违规清单而不抛出，便于测试与 CI 复用。 */
export function inspectSkillsLock({ cwd = process.cwd() } = {}) {
  const violations = [];
  const lockPath = path.join(cwd, LOCK_FILE);
  let lock;
  try {
    if (!statSafe(lockPath)?.isFile()) throw new Error(LOCK_FILE + " 必须是普通文件");
    lock = JSON.parse(readFileSync(lockPath, "utf8"));
  } catch (error) {
    return { skills: 0, violations: [{ skill: "(lock)", rule: "unreadable-lock", detail: error.message }] };
  }
  // 数组也满足 typeof === "object"，必须显式排除，否则畸形的 skills: [] 会静默通过。
  if (lock?.version !== 1 || typeof lock.skills !== "object" || lock.skills === null || Array.isArray(lock.skills)) {
    return { skills: 0, violations: [{ skill: "(lock)", rule: "invalid-lock-shape", detail: "version 必须为 1，skills 必须是对象" }] };
  }

  const skillsRoot = path.join(cwd, SKILLS_DIR);
  // 先检查两层目录本身，再读取清单；不能沿链接扫描项目以外的路径。
  for (const root of [".agents", SKILLS_DIR]) {
    const stat = statSafe(path.join(cwd, root));
    if (stat && !stat.isDirectory()) {
      return { skills: Object.keys(lock.skills).length, violations: [violation("(skills)", "unsupported-snapshot-entry", root)] };
    }
  }
  const present = new Set();
  if (statSafe(skillsRoot)) {
    for (const entry of readdirSync(skillsRoot, { withFileTypes: true })) {
      if (entry.isDirectory()) present.add(entry.name);
      else if (!entry.isFile()) violations.push(violation(entry.name, "unsupported-snapshot-entry", entry.name));
    }
  }

  for (const [name, entry] of Object.entries(lock.skills)) {
    const dir = path.join(skillsRoot, name);
    if (!present.has(name)) {
      violations.push(violation(name, "missing-snapshot", SKILLS_DIR + "/" + name));
      continue;
    }
    const validFields = {
      source: typeof entry?.source === "string" && /^[\w.-]+\/[\w.-]+$/.test(entry.source),
      sourceType: entry?.sourceType === "github",
      skillPath: typeof entry?.skillPath === "string" && /^(?:[\w.-]+\/)*SKILL\.md$/.test(entry.skillPath)
        && !entry.skillPath.split("/").some(part => part === "." || part === ".."),
      computedHash: typeof entry?.computedHash === "string" && /^[a-f0-9]{64}$/.test(entry.computedHash),
    };
    for (const [field, valid] of Object.entries(validFields)) {
      if (!valid) violations.push(violation(name, "incomplete-lock-entry", field));
    }
    const metadata = readSkillMetadata(dir);
    if (metadata.exists === false) {
      violations.push(violation(name, "missing-skill-file", SKILLS_DIR + "/" + name + "/SKILL.md"));
    } else {
      if (!metadata.name) violations.push(violation(name, "missing-name", "SKILL.md 缺少 name"));
      if (!metadata.description) violations.push(violation(name, "missing-description", "SKILL.md 缺少 description"));
      if (metadata.name && metadata.name !== name) {
        violations.push(violation(name, "name-mismatch", metadata.name));
      }
    }
    if (validFields.computedHash) {
      const anomalies = [];
      const actual = computeSkillFolderHash(dir, anomalies);
      for (const anomaly of anomalies) {
        violations.push({
          skill: name,
          rule: "unsupported-snapshot-entry",
          detail: anomaly.kind + ": " + anomaly.relativePath,
        });
      }
      if (actual !== entry.computedHash) {
        violations.push(violation(name, "hash-mismatch", "computed=" + actual));
      }
    }
  }

  for (const name of present) {
    if (!Object.hasOwn(lock.skills, name)) {
      violations.push(violation(name, "unlocked-snapshot", SKILLS_DIR + "/" + name));
    }
  }

  violations.push(...inspectDocumentedTotals({ cwd, lock }));
  violations.push(...inspectAgentsReadme({ cwd, lock }));
  violations.push(...inspectProjectPlaybooks({ cwd }));
  violations.push(...inspectDocumentedRules({ cwd }));

  return { skills: Object.keys(lock.skills).length, violations };
}

/**
 * 文档里的技能总数是手写散文，锁一变就会悄悄失真。
 * 这里把它变成可检查的事实：docs/reference/SKILLS.md 声明的总数必须等于锁的实际条目数。
 */
export function inspectDocumentedTotals({ cwd = process.cwd(), lock } = {}) {
  const violations = [];
  const document = path.join(cwd, DOC_TOTALS_FILE);
  const stat = statSafe(document);
  if (!stat?.isFile()) return violations;
  const text = readFileSync(document, "utf8");
  const total = Object.keys(lock.skills).length;

  const declaredTotals = new Set();
  for (const match of text.matchAll(/当前共 \*\*(\d+)(?: 个)?\*\*/g)) declaredTotals.add(Number(match[1]));
  for (const value of declaredTotals) {
    if (value !== total) {
      violations.push({
        skill: "(docs)",
        rule: "documented-total-mismatch",
        detail: DOC_TOTALS_FILE + " 写的是 " + value + "，锁里有 " + total,
      });
    }
  }

  const sourceCounts = new Map();
  for (const entry of Object.values(lock.skills)) {
    const source = String(entry?.source ?? "(unknown)");
    sourceCounts.set(source, (sourceCounts.get(source) ?? 0) + 1);
  }
  for (const match of text.matchAll(/^\|\s*\[[^\]]+\]\(([^)]+)\)\s*\|\s*(\d+)\s*\|/gm)) {
    const declaredCount = Number(match[2]);
    const rowSource = rowSourceFor(match[1], sourceCounts);
    if (!rowSource) continue;
    const actual = sourceCounts.get(rowSource);
    if (actual !== declaredCount) {
      violations.push({
        skill: "(docs)",
        rule: "documented-source-count-mismatch",
        detail: rowSource + " 写的是 " + declaredCount + "，锁里有 " + actual,
      });
    }
  }

  return violations;
}

/**
 * 表格行里已有结构化的来源链接（owner/repo），直接据此匹配，
 * 而不是用中文描述词去猜——描述是可改的散文，链接是事实。
 * 认不出的行跳过而非误报，避免规则随文案调整脆断。
 */
function rowSourceFor(href, sourceCounts) {
  const match = href.match(/github\.com\/([^/]+\/[^/#?]+)/);
  if (!match) return null;
  const repo = match[1];
  if (sourceCounts.has(repo)) return repo;
  const normalized = repo.toLowerCase();
  for (const source of sourceCounts.keys()) {
    if (source.toLowerCase() === normalized) return source;
  }
  return null;
}

/**
 * 文档里的规则表是手写散文；新增或重命名规则时最容易漏改文档，
 * 使读者看到一份与实现不符的清单。这里把表格与实现对齐变成可检查事实。
 */
export function inspectDocumentedRules({ cwd = process.cwd(), source } = {}) {
  const violations = [];
  const document = path.join(cwd, DOC_TOTALS_FILE);
  if (!statSafe(document)?.isFile()) return violations;
  // 实现侧的规则名取自显式清单，不再正则扫源码：后者会让任何重构静默失效。
  // `source` 仅供测试注入一组规则名，用于验证双向检测本身。
  const implemented = new Set(source ?? KNOWN_RULES);
  const documented = new Set(
    [...readFileSync(document, "utf8").matchAll(/^\|\s*`([a-z][a-z-]+)`\s*\|/gm)].map((m) => m[1]),
  );
  // 文档没有规则表（如只放了别的章节的 fixture）时不适用本检查；
  // 否则会把全部规则误报成「未写入文档」。真实文档有表格，漏一条仍会被抓到。
  if (documented.size === 0) return violations;
  for (const rule of implemented) {
    if (!documented.has(rule)) {
      violations.push(violation("(docs)", "undocumented-guard-rule", rule));
    }
  }
  for (const rule of documented) {
    if (!implemented.has(rule)) {
      violations.push(violation("(docs)", "stale-documented-rule", rule));
    }
  }
  return violations;
}

// 只解析上游支持的 playbook 名称：标量、逗号分隔的行内列表、块列表。
// 文件名不含空白或 #；仅去掉以空白分隔的 YAML 注释。
function playbookParents(front) {
  const lines = front.split(/\r?\n/).map(line => line.replace(/(?:^|\s)#.*$/, "").trimEnd());
  const index = lines.findIndex(line => line.startsWith("extends:"));
  if (index < 0) return [];
  const scalar = name => name.trim().replace(/^(["'])(.*)\1$/, "$2");
  const inline = lines[index].slice("extends:".length).trim();
  if (inline) return inline.replace(/^\[(.*)\]$/, "$1").split(",").map(scalar).filter(Boolean);
  const names = [];
  for (const line of lines.slice(index + 1)) {
    if (!line.trim()) continue;
    const item = line.match(/^\s*-\s+(.+)$/);
    if (!item) break;
    names.push(scalar(item[1]));
  }
  return names;
}

/**
 * 项目 playbook 决定 pstack 流程如何套用本仓库契约。它们由 `poteto-mode` 的
 * `check-playbooks.mjs` 校验，但那个脚本属第三方快照，不在仓库门禁链路里，
 * 因此这里补一条最小校验：`extends` 必须指向确实存在的内置 playbook。
 * 上游改名或删除内置步骤时，悬空的 extends 会让项目 playbook 静默失效。
 */
export function inspectProjectPlaybooks({ cwd = process.cwd() } = {}) {
  const violations = [];
  const directory = path.join(cwd, PLAYBOOKS_DIR);
  if (!statSafe(directory)?.isDirectory()) return violations;
  const bundledDir = path.join(cwd, BUNDLED_PLAYBOOKS_DIR);
  const bundled = new Set();
  if (statSafe(path.dirname(bundledDir))?.isDirectory() && statSafe(bundledDir)?.isDirectory()) {
    for (const file of readdirSync(bundledDir, { withFileTypes: true })) {
      if (file.isFile() && file.name.endsWith(".md")) bundled.add(file.name.slice(0, -3));
    }
  }
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    const file = PLAYBOOKS_DIR + "/" + entry.name;
    const text = readFileSync(path.join(directory, entry.name), "utf8").replace(/^\uFEFF/, "");
    // YAML 允许分隔符带尾随空白，与上游 check-playbooks 的口径保持一致。
    const front = text.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
    if (!front) {
      violations.push(violation("(playbook)", "missing-frontmatter", file));
      continue;
    }
    for (const base of playbookParents(front[1])) {
      if (!bundled.has(base)) {
        violations.push(violation("(playbook)", "unknown-playbook-parent", file + " extends " + base));
      }
    }
  }
  return violations;
}

/**
 * `.agents/README.md` 是仓库自己写的说明而非第三方快照，但它在文档门禁的治理
 * 范围之外（`docs-lint-affected` 有意排除 `.agents/`，避免上游文案的历史排版误红）。
 * 这里只校验它声明的技能总数，用最小代价堵住这个无人检查的角落。
 */
export function inspectAgentsReadme({ cwd = process.cwd(), lock } = {}) {
  const violations = [];
  const file = path.join(cwd, AGENTS_README);
  if (!statSafe(file)?.isFile()) return violations;
  const text = readFileSync(file, "utf8");
  lock ??= JSON.parse(readFileSync(path.join(cwd, LOCK_FILE), "utf8"));
  const total = Object.keys(lock.skills).length;
  for (const match of text.matchAll(/记录 (\d+) 个第三方 skill/g)) {
    if (Number(match[1]) !== total) {
      violations.push({
        skill: "(docs)",
        rule: "agents-readme-total-mismatch",
        detail: AGENTS_README + " 写的是 " + match[1] + "，锁里有 " + total,
      });
    }
  }
  return violations;
}

/**
 * 违规条目的统一构造。`scope` 是被检查对象的标识：技能目录名，或用括号标注的
 * 非技能范围（锁文件、文档、playbook）。此前各构造点都把它塞进 `skill` 字段，
 * 让「技能名」同时承担「问题类别」两种含义，读代码时要靠猜。
 */
function violation(scope, rule, detail) {
  return { skill: scope, rule, detail };
}

function statSafe(target) {
  try {
    return lstatSync(target);
  } catch {
    return null;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.includes("--list")) {
    const lock = JSON.parse(readFileSync(LOCK_FILE, "utf8"));
    for (const [name, entry] of Object.entries(lock.skills)) {
      console.log(name + "\t" + entry.source);
    }
    process.exit(0);
  }
  const result = inspectSkillsLock();
  for (const violation of result.violations) {
    console.error(violation.skill + ": " + violation.rule + (violation.detail ? " (" + violation.detail + ")" : ""));
  }
  console.log("Skills lock: " + result.skills + " skills, " + result.violations.length + " violation(s)");
  if (result.violations.length) process.exitCode = 1;
}
