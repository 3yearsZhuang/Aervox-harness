import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRootScripts, assertScriptRunsAll } from './gate-config.mjs';

// Exercise modern Glob through the actual consumers, with both module conditions.
// The local manifest patch selects upstream non-bundled entry points; cancellation
// and streaming behavior come from the upstream release and are still tested.
const root = fileURLToPath(new URL('../', import.meta.url));
const self = fileURLToPath(import.meta.url);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function probe(entry, format, scenario) {
  const api = format === 'cjs'
    ? createRequire(import.meta.url)(fileURLToPath(entry))
    : await import(entry);
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aervox-glob-abort-'));
  const files = [];
  function populate(directory, depth) {
    fs.mkdirSync(directory, { recursive: true });
    const file = path.join(directory, 'f.txt');
    fs.writeFileSync(file, 'fixture');
    files.push(path.relative(cwd, file).split(path.sep).join('/'));
    if (depth) {
      populate(path.join(directory, 'a'), depth - 1);
      populate(path.join(directory, 'b'), depth - 1);
    }
  }
  const collect = async stream => {
    const values = [];
    for await (const value of stream) values.push(value);
    return values.sort();
  };
  function countedFilesystem() {
    const controller = new AbortController();
    const reason = new Error('intentional glob abort');
    const count = { calls: 0 };
    const abortFirstRead = () => {
      if (++count.calls === 1) controller.abort(reason);
    };
    return {
      count,
      controller,
      reason,
      options: {
        cwd,
        signal: controller.signal,
        fs: {
          ...fs,
          readdir(...args) {
            abortFirstRead();
            return fs.readdir(...args);
          },
          readdirSync(...args) {
            abortFirstRead();
            return fs.readdirSync(...args);
          },
        },
      },
    };
  }
  try {
    populate(cwd, 4);
    fs.writeFileSync(path.join(cwd, '.hidden.txt'), 'hidden fixture');
    if (scenario === 'matching') {
      const options = { cwd, nodir: true, posix: true, ignore: ['b/**'] };
      const expected = files.filter(file => !file.startsWith('b/')).sort();
      assert.deepEqual(api.globSync('**/*.txt', options).sort(), expected);
      assert.deepEqual((await api.glob('**/*.txt', options)).sort(), expected);
      assert.deepEqual((await collect(api.globIterate('**/*.txt', options))).sort(), expected);
      assert.deepEqual([...api.globIterateSync('**/*.txt', options)].sort(), expected);
      assert.deepEqual(api.globSync('*.txt', { cwd, dot: true }).sort(), ['.hidden.txt', 'f.txt']);
      // GHSA-ph72-6qx5-m2gq / GHSA-w4g8-mp59-hhc3: verify includeChildMatches: false
      // ignores literal and bracketed directory prefixes without leaking children or suppressing siblings.
      const bracketDir = path.join(cwd, 'dir[1]');
      fs.mkdirSync(bracketDir, { recursive: true });
      fs.writeFileSync(path.join(bracketDir, 'child.txt'), 'fixture');
      const ignoreRes = await api.glob('**', {
        cwd,
        nodir: true,
        posix: true,
        includeChildMatches: false,
        ignore: ['a/**', 'dir\\[1\\]/**'],
      });
      assert.equal(ignoreRes.some(p => p.startsWith('a/')), false, 'literal ignore prefix leaked children');
      assert.equal(ignoreRes.some(p => p.startsWith('dir[1]/')), false, 'bracketed ignore prefix leaked children');
      assert.equal(ignoreRes.includes('f.txt'), true, 'ignore suppressed unrelated sibling');
      assert.equal(ignoreRes.some(p => p.startsWith('b/')), true, 'ignore suppressed sibling directory');
      assert.equal(api.hasMagic('**/*.txt'), true);
      assert.equal(api.hasMagic('f.txt'), false);
    } else if (scenario === 'async-abort') {
      const { count, reason, options } = countedFilesystem();
      await assert.rejects(api.glob('**', options), error => error === reason);
      const atRejection = count.calls;
      await delay(100);
      assert.equal(count.calls, atRejection, 'directory reads continued after rejected abort');
      assert.equal(count.calls, 1, 'aborted traversal read a descendant directory');
    } else if (scenario === 'sync-abort') {
      const walk = countedFilesystem();
      assert.throws(() => api.globSync('**', walk.options), error => error === walk.reason);
      assert.equal(walk.count.calls, 1);
      const iterWalk = countedFilesystem();
      const iter = api.globIterateSync('**', iterWalk.options);
      assert.throws(() => { for (const _ of iter) {} }, error => error === iterWalk.reason);
      assert.equal(iterWalk.count.calls, 1, 'aborted synchronous iterator kept reading');
    } else if (scenario === 'pause-resume') {
      // Trigger read-ahead buffering in glob@15's async iterator, pause before
      // consuming the rest, and ensure draining completes without hanging.
      const iter = api.globIterate('**/*.txt', { cwd, nodir: true, posix: true });
      const first = await iter.next();
      assert.equal(first.done, false);
      await delay(50);
      const rest = await collect(iter);
      assert.deepEqual([first.value, ...rest].sort(), files.sort());
    } else if (scenario === 'pre-aborted-iterator') {
      // glob@15 removed internal walker.onResume/Minipass stream wrappers. Verify
      // pre-aborted iterators and glob() reject/throw immediately with zero reads.
      const walk = countedFilesystem();
      walk.controller.abort(walk.reason);
      await assert.rejects(api.globIterate('**', walk.options).next(), error => error === walk.reason);
      assert.throws(() => api.globIterateSync('**', walk.options).next(), error => error === walk.reason);
      await assert.rejects(api.glob('**', walk.options), error => error === walk.reason);
      assert.equal(walk.count.calls, 0, 'pre-aborted walker must not read directories');
    } else {
      throw new Error(`Unknown glob probe: ${scenario}`);
    }
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}

if (process.argv[2] === '--probe') {
  // An unresolved stream promise alone does not keep Node alive. Hold a timer
  // so the parent's subprocess timeout detects a genuine hang, then kill it.
  const keepAlive = setInterval(() => {}, 1000);
  try {
    await probe(process.argv[3], process.argv[4], process.argv[5]);
    console.log(`${process.argv[4]} ${process.argv[5]} passed`);
  } finally {
    clearInterval(keepAlive);
  }
} else {
  const consumers = [
    { label: "@vue/test-utils > js-beautify", start: "package.json", names: ["@vue/test-utils", "js-beautify"] },
    { label: "@capacitor/cli > rimraf", start: "apps/mobile/package.json", names: ["@capacitor/cli", "rimraf"] },
    { label: "app-builder-lib > asar", start: "package.json", names: ["electron-builder", "app-builder-lib", "@electron/asar"] },
    { label: "app-builder-lib > universal > asar", start: "package.json", names: ["electron-builder", "app-builder-lib", "@electron/universal", "@electron/asar"] },
    { label: "squirrel installer > asar", start: "package.json", names: ["electron-builder", "app-builder-lib", "electron-builder-squirrel-windows", "electron-winstaller", "@electron/asar"] },
    { label: "squirrel installer > temp > rimraf", start: "package.json", names: ["electron-builder", "app-builder-lib", "electron-builder-squirrel-windows", "electron-winstaller", "temp", "rimraf"] },
  ];
  const code = [
    'import { createRequire } from "node:module";',
    'import { pathToFileURL, fileURLToPath } from "node:url";',
    'import path from "node:path";',
    'const root = ' + JSON.stringify(root) + ';',
    'const consumers = ' + JSON.stringify(consumers) + ';',
    'console.log(JSON.stringify(consumers.map(consumer => {',
    '  let parent = pathToFileURL(path.join(root, consumer.start)).href;',
    '  for (const name of consumer.names) parent = import.meta.resolve(name, parent);',
    '  const require = createRequire(parent);',
    '  const entries = ["glob", "glob/raw"].flatMap(specifier => [',
    '    { specifier, format: "cjs", entry: pathToFileURL(require.resolve(specifier)).href },',
    '    { specifier, format: "esm", entry: import.meta.resolve(specifier, parent) },',
    '  ]).map(entry => ({ ...entry, minimatch: entry.format === "cjs"',
    '    ? createRequire(entry.entry).resolve("minimatch/package.json")',
    '    : fileURLToPath(import.meta.resolve("minimatch/package.json", entry.entry)) }));',
    '  return { label: consumer.label, manifest: require.resolve("glob/package.json"), entries };',
    '})));',
  ].join("\n");
  const resolved = JSON.parse(execFileSync(process.execPath, [
    "--experimental-import-meta-resolve", "--input-type=module", "-e", code,
  ], { cwd: root, encoding: "utf8", timeout: 10_000 }));

  const globPatch = "patches/glob@15.0.21.patch";
  const globHash = createHash("sha256").update(fs.readFileSync(path.join(root, globPatch))).digest("hex");
  const tempPatch = "patches/temp@0.9.4.patch";
  const tempHash = createHash("sha256").update(fs.readFileSync(path.join(root, tempPatch))).digest("hex");

  test("upstream glob and temp compatibility patches are installed before audit", () => {
    const workspace = fs.readFileSync(path.join(root, "pnpm-workspace.yaml"), "utf8");
    const lock = fs.readFileSync(path.join(root, "pnpm-lock.yaml"), "utf8");
    for (const [name, v, patch, hash] of [["glob", "15.0.21", globPatch, globHash], ["temp", "0.9.4", tempPatch, tempHash]]) {
      assert.ok(workspace.includes(name + "@" + v + ": " + patch));
      assert.ok(lock.includes(name + "@" + v + ": " + hash));
      assert.ok(lock.includes(name + "@" + v + "(patch_hash=" + hash + ")"));
    }
    assert.doesNotMatch(lock, /^  glob@(7\.2\.0|13\.0\.6|14\.0\.9):/m);
    const scripts = readRootScripts(root);
    assertScriptRunsAll(assert, scripts["check:dependency-audit"], ["scripts/check-glob-patch.test.mjs"], "check:dependency-audit");
    assertScriptRunsAll(assert, scripts["check:dependency-audit"], ["scripts/check-dependency-audit.mjs"], "check:dependency-audit");
  });

  for (const consumer of resolved) {
    test(consumer.label + " uses fixed glob with external minimatch in CJS and ESM", () => {
      const manifest = JSON.parse(fs.readFileSync(consumer.manifest, "utf8"));
      assert.equal(manifest.version, "15.0.21");
      assert.equal(manifest.license, "BlueOak-1.0.0");
      for (const { entry, minimatch, format } of consumer.entries) {
        const target = fileURLToPath(entry);
        const rel = path.relative(path.dirname(consumer.manifest), target).split(path.sep).join("/");
        // glob@15 places `module-sync` ahead of `require`, so Node 24 resolves both
        // conditions to dist/esm/index.js (older runtimes use dist/commonjs/index.js).
        const allowed = format === "cjs" ? ["dist/esm/index.js", "dist/commonjs/index.js"] : ["dist/esm/index.js"];
        assert.ok(allowed.includes(rel), `${format} resolved to unexpected entry: ${rel}`);
        assert.equal(rel.endsWith(".min.js"), false, `${format} resolved to bundled minified entry: ${rel}`);
        assert.ok(fs.realpathSync(target).split(path.sep).includes("glob@15.0.21_patch_hash=" + globHash));
        const version = JSON.parse(fs.readFileSync(minimatch, "utf8")).version;
        const [major, minor, patch] = version.split(".").map(Number);
        assert.ok(major > 11 || (major === 11 && (minor > 0 || patch >= 25)), version);
      }
    });
    for (const { specifier, entry, format } of consumer.entries) {
      for (const scenario of ["matching", "async-abort", "sync-abort", "pause-resume", "pre-aborted-iterator"]) {
        test([consumer.label, specifier,format,scenario].join(" "), () => {
          const child = spawnSync(process.execPath, [self, "--probe", entry, format, scenario], {
            cwd: root, encoding: "utf8", timeout: 8_000, maxBuffer: 1024 * 1024,
          });
          assert.equal(child.error, undefined, child.error?.message);
          assert.equal(child.status, 0, child.stderr || child.stdout);
        });
      }
    }
  }

  const rootRequire = createRequire(path.join(root, "package.json"));
  const builder = createRequire(createRequire(rootRequire.resolve("electron-builder")).resolve("app-builder-lib"));
  const universal = createRequire(builder.resolve("@electron/universal"));
  const squirrel = createRequire(builder.resolve("electron-builder-squirrel-windows"));
  const winstaller = createRequire(squirrel.resolve("electron-winstaller"));

  test("actual desktop callers can create and inspect a normal ASAR archive", async () => {
    for (const caller of [builder, universal, winstaller]) {
      const asar = caller("@electron/asar");
      const base = fs.mkdtempSync(path.join(os.tmpdir(), "aervox-asar-normal-"));
      try {
        const src = path.join(base, "input");
        const out = path.join(base, "normal.asar");
        fs.mkdirSync(src);
        fs.writeFileSync(path.join(src, "sample.txt"), "ordinary archive test");
        await asar.createPackage(src, out);
        assert.ok(asar.listPackage(out).some(p => p.endsWith("sample.txt")));
        assert.equal(asar.extractFile(out, "sample.txt").toString(), "ordinary archive test");
      } finally {
        fs.rmSync(base, { recursive: true, force: true });
      }
    }
  });

  test("the Windows installer temp adapter preserves callback and sync cleanup", async () => {
    const tEntry = winstaller.resolve("temp");
    assert.ok(fs.realpathSync(tEntry).split(path.sep).includes("temp@0.9.4_patch_hash=" + tempHash));
    const temp = winstaller("temp");
    temp.track();
    const d1 = temp.mkdirSync("aervox-test-cleanup-");
    const d2 = await new Promise((resolve, reject) =>
      temp.mkdir("aervox-test-cleanup-", (e, folder) => e ? reject(e) : resolve(folder)));
    try {
      fs.writeFileSync(path.join(d1, "marker"), "one");
      fs.writeFileSync(path.join(d2, "marker"), "two");
      await new Promise((resolve, reject) => temp.cleanup((e) => e ? reject(e) : resolve()));
      assert.equal(fs.existsSync(d1), false);
      assert.equal(fs.existsSync(d2), false);
      const d3 = temp.mkdirSync("aervox-test-cleanup-");
      temp.cleanupSync();
      assert.equal(fs.existsSync(d3), false);
    } finally {
      temp.cleanupSync();
    }
  });
}
