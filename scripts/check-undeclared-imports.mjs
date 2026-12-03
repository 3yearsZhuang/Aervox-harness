/**
 * Aervox｜思隅 — 裸依赖声明守卫。
 *
 * 规则：产品源码里的每个第三方裸 import（非相对路径、非 `@aervox/*`、非 `node:`）
 * 必须由**所属包自己**声明，或由根 `package.json` 统一声明。此前 onebot 插件
 * `import WebSocket from "ws"`、设置面板 `import { toDataURL } from 'qrcode'` 都只
 * 声明在根，靠 pnpm 提升在仓库根解析成功——本机全绿，而 ADR-031 的目标是插件仓
 * 最终能独立安装，届时这类隐式提升会在加载时直接失败，且没有任何门禁能看见。
 *
 * `check-dep-hoisting.mjs` 只查「子包重复声明根 devDeps」，方向相反，管不到这种
 * 漏声明。本脚本补上另一半，并由 `check:guards` 执行。
 *
 * 用法：
 *   node scripts/check-undeclared-imports.mjs          # 全量检查，违规退出码 1
 *   node scripts/check-undeclared-imports.mjs --list   # 打印扫描范围
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { collectFiles } from './source-files.mjs';
import { discoverWorkspaces } from './workspaces.mjs';

/** 只扫描产品源码；测试与脚本的依赖由各自入口负责，不在本规则内。 */
const SOURCE_ROOTS = ['apps', 'packages', 'plugins/plugins', 'plugins/surfaces'];
const SOURCE_EXTENSIONS = /\.(?:ts|tsx|mts|vue)$/;
const IGNORE = /(?:^|\/)(?:node_modules|dist|out|coverage|\.turbo|test|tests|scripts)(?:\/|$)/;

/** `import x from "y"`、`import "y"`、`export … from "y"`、`import("y")`。 */
const IMPORT_SPECIFIER = /(?:^|[^\w$])(?:import|export)\s+(?:[^'"()]*?\s+from\s+)?["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)/g;

export function packageNameOf(specifier) {
  if (specifier.startsWith('@')) return specifier.split('/').slice(0, 2).join('/');
  return specifier.split('/')[0];
}

export function isBareThirdParty(specifier) {
  return !specifier.startsWith('.') && !specifier.startsWith('/') && !specifier.startsWith('node:') &&
    !specifier.startsWith('@aervox/') && !specifier.startsWith('virtual:') && specifier !== '@aervox';
}

function declaredNames(manifest) {
  return new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.devDependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
    ...Object.keys(manifest.optionalDependencies ?? {}),
  ]);
}

function owningWorkspace(file, workspaces) {
  const candidates = workspaces
    .filter(workspace => file === workspace.relDir || file.startsWith(`${workspace.relDir}/`))
    .sort((left, right) => right.relDir.length - left.relDir.length);
  return candidates[0] ?? null;
}

/**
 * 根 `devDependencies` 中的工具是仓库治理要求"集中在根声明"的那一类
 * （`vitest`、`@vitejs/plugin-vue`、`playwright` 等），子包引用它们而不自行声明
 * 是**设计**，由 `check-dep-hoisting.mjs` 保证不会被重复声明。它们不属于本守卫要
 * 抓的隐式**运行时**依赖，因此视为可提升。
 *
 * 根 `dependencies`（产品运行时依赖）不在此列：子包必须自己声明，否则插件单独
 * 安装时会缺包——这正是 onebot 的 `ws` 与设置面板的 `qrcode` 的情形。
 */
function hoistedToolNames(root) {
  return new Set(Object.keys(root.devDependencies ?? {}));
}

/** 返回违规列表；每个违规带文件、依赖名与所属包。 */
export function inspectUndeclaredImports({ cwd = process.cwd(), files, workspaces, rootManifest, rootDir = cwd } = {}) {
  const root = rootManifest ?? JSON.parse(readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const packages = workspaces ?? discoverWorkspaces(cwd);
  const rootDeclared = declaredNames(root);
  const hoistedTools = hoistedToolNames(root);
  const scanned = files ?? collectFiles(SOURCE_ROOTS, { extensions: SOURCE_EXTENSIONS, ignoreDirectories: IGNORE, cwd });
  const violations = [];
  const checked = new Set();
  for (const file of scanned) {
    const owner = owningWorkspace(file, packages);
    // 根**运行时**依赖只对根直属代码有效：子包靠 pnpm 提升拿到它正是要防的隐式
    // 依赖。但根 devDependencies 里的统一工具是治理要求集中声明的，可被提升。
    const allowed = new Set([
      ...(owner ? declaredNames(owner.manifest) : rootDeclared),
      ...hoistedTools,
    ]);
    const source = readFileSync(path.join(cwd, file), 'utf8');
    for (const match of source.matchAll(IMPORT_SPECIFIER)) {
      const specifier = match[1] ?? match[2];
      if (!specifier || !isBareThirdParty(specifier)) continue;
      const name = packageNameOf(specifier);
      checked.add(name);
      if (allowed.has(name)) continue;
      // 同一 (包, 缺失依赖) 只报一次，避免一个组件树刷屏。
      const key = `${owner?.relDir ?? 'root'}|${name}`;
      if (violations.some(item => `${item.packageDir}|${item.name}` === key)) continue;
      violations.push({ file, packageDir: owner?.relDir ?? '(root)', packageName: owner?.name ?? root.name, name });
    }
  }
  return { violations, checked: [...checked].sort(), scanned: scanned.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--list')) {
    console.log(`Undeclared-import scan roots: ${SOURCE_ROOTS.join(', ')}`);
    process.exit(0);
  }
  const { violations, checked, scanned } = inspectUndeclaredImports();
  if (violations.length > 0) {
    console.error(`❌ ${violations.length} 处裸 import 未被所属包或根声明：`);
    for (const item of violations) {
      console.error(`   ${item.packageDir} (${item.packageName}): "${item.name}" imported by ${item.file}`);
    }
    console.error('   在这两个包的 dependencies 里显式声明（版本仍由根锁统一），不要依赖 pnpm 提升。');
    process.exit(1);
  }
  console.log(`✔ 裸 import 声明检查通过：${scanned} 个源码文件，${checked.length} 个第三方包均已声明`);
}
