import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

function packageAt(entry, name) {
  let directory = path.dirname(entry);
  while (true) {
    const manifestPath = path.join(directory, "package.json");
    if (existsSync(manifestPath)) {
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      if (manifest.name === name) return { directory, manifest };
    }
    const parent = path.dirname(directory);
    if (parent === directory) throw new Error(`Cannot locate ${name} from ${entry}`);
    directory = parent;
  }
}

function temporaryDirectory(t) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "aervox-cli-dependency-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

let drizzle;
function resolveDrizzle() {
  if (drizzle) return drizzle;
  const schemaRequire = createRequire(path.join(root, "packages/schema/package.json"));
  const drizzleEntry = schemaRequire.resolve("drizzle-kit");
  const loaderEntry = createRequire(drizzleEntry).resolve("@esbuild-kit/esm-loader");
  const loaderRequire = createRequire(loaderEntry);
  const coreEntry = loaderRequire.resolve("@esbuild-kit/core-utils");
  const coreRequire = createRequire(coreEntry);
  // The old loader imports its utility as ESM. Resolve that condition from the
  // actual loader too, so a fixed root copy cannot hide a parallel old target.
  const esm = JSON.parse(execFileSync(process.execPath, [
    "--experimental-import-meta-resolve", "--input-type=module", "-e", `
      const core = import.meta.resolve('@esbuild-kit/core-utils', ${JSON.stringify(pathToFileURL(loaderEntry).href)});
      const esbuild = import.meta.resolve('esbuild', core);
      console.log(JSON.stringify({ core, esbuild }));
    `,
  ], { cwd: root, encoding: "utf8", timeout: 10_000, maxBuffer: 128 * 1024 }));
  drizzle = {
    coreEntry,
    coreRequire,
    cjsEsbuild: coreRequire.resolve("esbuild"),
    esmCore: esm.core,
    esmEsbuild: fileURLToPath(esm.esbuild),
  };
  return drizzle;
}

let mobile;
function resolveMobile() {
  if (mobile) return mobile;
  const mobileRequire = createRequire(path.join(root, "apps/mobile/package.json"));
  const cliEntry = mobileRequire.resolve("@capacitor/cli");
  const cliRequire = createRequire(cliEntry);
  const xcodeEntry = cliRequire.resolve("xcode");
  mobile = { cliRequire, xcodeEntry };
  return mobile;
}

test("Drizzle's real legacy loader consumes the fixed esbuild under CJS and ESM", () => {
  const dependency = resolveDrizzle();
  const cjs = packageAt(dependency.cjsEsbuild, "esbuild");
  const esm = packageAt(dependency.esmEsbuild, "esbuild");
  assert.equal(cjs.manifest.version, "0.25.12");
  assert.equal(esm.manifest.version, "0.25.12");
  assert.equal(realpathSync(cjs.directory), realpathSync(esm.directory));
  assert.equal(dependency.coreRequire("esbuild").version, "0.25.12");
});

test("the legacy loader preserves synchronous and asynchronous TypeScript transforms", async t => {
  const dependency = resolveDrizzle();
  const directory = temporaryDirectory(t);
  const file = path.join(directory, "fixture.ts");
  const source = "export enum State { Ready = 2 }; export const answer: number = State.Ready + 40; export default answer;";
  writeFileSync(file, source);
  const apis = [dependency.coreRequire("@esbuild-kit/core-utils"), await import(dependency.esmCore)];
  for (const api of apis) {
    for (const result of [api.transformSync(source, file, { format: "cjs" }), await api.transform(source, file, { format: "cjs" })]) {
      const module = { exports: {} };
      new Function("module", "exports", "require", result.code)(module, module.exports, createRequire(file));
      assert.equal(module.exports.answer, 42);
      assert.equal(module.exports.default, 42);
    }
  }
});

test("Capacitor uses xcode 4 without the legacy external UUID dependency", () => {
  const dependency = resolveMobile();
  const xcode = packageAt(dependency.xcodeEntry, "xcode").manifest;
  assert.match(xcode.version, /^4\./);
  assert.equal(xcode.dependencies?.uuid, undefined);
});

function resolveDesktopPackaging() {
  const rootRequire = createRequire(path.join(root, "package.json"));
  const builder = createRequire(rootRequire.resolve("electron-builder"));
  const app = createRequire(builder.resolve("app-builder-lib"));
  const rebuild = createRequire(app.resolve("@electron/rebuild"));
  const manifest = rebuild.resolve("node-gyp/package.json");
  return { app, gyp: createRequire(manifest), manifest };
}

test("the real mobile and desktop tooling callers use supported tar 8", () => {
  const { app, gyp } = resolveDesktopPackaging();
  for (const caller of [resolveMobile().cliRequire, app, gyp]) {
    assert.match(packageAt(caller.resolve("tar"), "tar").manifest.version, /^8\./);
    assert.equal(typeof caller("tar").x, "function");
    assert.equal(typeof caller("tar").c, "function");
  }
});

test("node-gyp downloads, filters and verifies headers with tar 8", { timeout: 30_000 }, async t => {
  const { manifest, gyp } = resolveDesktopPackaging();
  const directory = temporaryDirectory(t);
  const version = "24.24.0";
  const prefix = "node-v" + version;
  const archive = prefix + "-headers.tar.gz";
  const src = path.join(directory, prefix, "include", "node");
  mkdirSync(src, { recursive: true });
  const fixture = { "node.h": "sample header", "common.gypi": "{}", "notes.txt": "not a header" };
  for (const [file, data] of Object.entries(fixture)) writeFileSync(path.join(src, file), data);
  await gyp("tar").create({ file: path.join(directory, archive), gzip: true, cwd: directory }, [prefix]);

  // Exercise the real download pipeline, not the --tarball code path. Only the
  // loopback fixture serves this archive and its independently calculated digest.
  const files = new Map([[archive, readFileSync(path.join(directory, archive))]]);
  if (process.platform === "win32") {
    const arch = process.arch === "ia32" ? "x86" : process.arch;
    files.set("win-" + arch + "/node.lib", Buffer.from("fixture"));
  }
  const sha256 = data => createHash("sha256").update(data).digest("hex");
  const checksums = [...files].map(([name, data]) => sha256(data) + "  " + name).join("\n") + "\n";
  files.set("SHASUMS256.txt", Buffer.from(checksums));
  const requested = new Set();
  const server = createServer((request, response) => {
    const name = request.url.slice(("/v" + version + "/").length);
    const data = files.get(name);
    requested.add(name);
    response.writeHead(data ? 200 : 404);
    response.end(data);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const env = { HOME: directory, USERPROFILE: directory, TMPDIR: directory, TEMP: directory, TMP: directory };
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
  const install = devDir => promisify(execFile)(process.execPath, [
    path.join(path.dirname(manifest), "bin", "node-gyp.js"), "install", version,
    "--dist-url=http://127.0.0.1:" + server.address().port, "--devdir=" + devDir,
  ], { cwd: directory, env, encoding: "utf8", timeout: 12_000 });

  const devDir = path.join(directory, "valid");
  await install(devDir);
  assert.deepEqual(requested, new Set(files.keys()));
  const installed = path.join(devDir, version, "include", "node");
  assert.equal(readFileSync(path.join(installed, "node.h"), "utf8"), fixture["node.h"]);
  assert.equal(readFileSync(path.join(installed, "common.gypi"), "utf8"), fixture["common.gypi"]);
  assert.equal(existsSync(path.join(installed, "notes.txt")), false);

  requested.clear();
  const rejected = path.join(directory, "mismatch");
  const wrong = checksums.replace(sha256(files.get(archive)), sha256("different archive"));
  files.set("SHASUMS256.txt", Buffer.from(wrong));
  await assert.rejects(install(rejected), error =>
    error.stderr?.includes(archive + " local checksum ") && error.stderr.includes("not match remote"));
  assert.deepEqual(requested, new Set(files.keys()));
  assert.equal(existsSync(path.join(rejected, version, "installVersion")), false);
});

test("xcode retains project parsing, UUID identifiers and project writeback", t => {
  const directory = temporaryDirectory(t);
  const file = path.join(directory, "project.pbxproj");
  const projectId = "AAAAAAAAAAAAAAAAAAAAAAAA";
  writeFileSync(file, `// !$*UTF8*$!
{
  archiveVersion = 1;
  classes = {};
  objectVersion = 56;
  objects = {
/* Begin PBXProject section */
    ${projectId} = { isa = PBXProject; buildConfigurationList = CCCCCCCCCCCCCCCCCCCCCCCC; mainGroup = BBBBBBBBBBBBBBBBBBBBBBBB; targets = (); };
/* End PBXProject section */
/* Begin PBXGroup section */
    BBBBBBBBBBBBBBBBBBBBBBBB = { isa = PBXGroup; children = (); sourceTree = "<group>"; };
/* End PBXGroup section */
/* Begin XCConfigurationList section */
    CCCCCCCCCCCCCCCCCCCCCCCC = { isa = XCConfigurationList; buildConfigurations = (DDDDDDDDDDDDDDDDDDDDDDDD,); defaultConfigurationIsVisible = 0; defaultConfigurationName = Debug; };
/* End XCConfigurationList section */
/* Begin XCBuildConfiguration section */
    DDDDDDDDDDDDDDDDDDDDDDDD = { isa = XCBuildConfiguration; buildSettings = {}; name = Debug; };
/* End XCBuildConfiguration section */
  };
  rootObject = ${projectId};
}
`);
  const xcode = resolveMobile().cliRequire("xcode");
  const project = xcode.project(file).parseSync();
  assert.equal(project.getFirstProject().uuid, projectId);
  const ids = Array.from({ length: 128 }, () => project.generateUuid());
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.match(id, /^[A-F0-9]{24}$/);
    assert.equal(project.allUuids().includes(id), false);
  }
  project.addBuildProperty("CLI_DEPENDENCY_FIX", "YES");
  const serialized = project.writeSync();
  assert.match(serialized, /CLI_DEPENDENCY_FIX = YES;/);
  writeFileSync(file, serialized);
  const reopened = xcode.project(file).parseSync();
  assert.equal(reopened.getFirstProject().uuid, projectId);
  assert.equal(reopened.pbxXCBuildConfigurationSection().DDDDDDDDDDDDDDDDDDDDDDDD.buildSettings.CLI_DEPENDENCY_FIX, "YES");
});
