import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inspectUndeclaredImports, isBareThirdParty, packageNameOf } from './check-undeclared-imports.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

test('only third-party bare specifiers are in scope', () => {
  for (const specifier of ['ws', 'qrcode', '@scope/pkg', '@scope/pkg/sub', 'react/jsx-runtime']) {
    assert.equal(isBareThirdParty(specifier), true, specifier);
  }
  for (const specifier of ['./local.js', '../up.js', '/abs.js', 'node:fs', '@aervox/contracts', '@aervox/ui/primitives', 'virtual:thing']) {
    assert.equal(isBareThirdParty(specifier), false, specifier);
  }
  assert.equal(packageNameOf('@scope/pkg/sub'), '@scope/pkg');
  assert.equal(packageNameOf('react/jsx-runtime'), 'react');
});

test('a bare import is allowed only by the owning package or the root manifest', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'aervox-undeclared-'));
  try {
    const pluginDir = path.join(directory, 'plugins/demo/src');
    mkdirSync(pluginDir, { recursive: true });
    writeFileSync(path.join(directory, 'package.json'), JSON.stringify({ name: 'root', dependencies: { qrcode: '1.0.0' } }));
    writeFileSync(path.join(pluginDir, 'a.ts'), 'import WebSocket from "ws";\nimport { toDataURL } from "qrcode";\n');
    const workspaces = [{ relDir: 'plugins/demo', name: '@demo/plugin', manifest: { name: '@demo/plugin', dependencies: {} } }];
    const baseline = inspectUndeclaredImports({
      cwd: directory,
      files: ['plugins/demo/src/a.ts'],
      workspaces,
      rootManifest: { name: 'root', dependencies: { qrcode: '1.0.0' } },
    });
    // qrcode is covered by the root declaration; ws is not declared anywhere.
    assert.deepEqual(baseline.violations.map(item => item.name), ['ws']);
    assert.equal(baseline.violations[0].packageDir, 'plugins/demo');

    // Declaring ws on the owning package clears that finding; qrcode must stay
    // declared somewhere too, so the root keeps it and the result is empty.
    const declared = inspectUndeclaredImports({
      cwd: directory,
      files: ['plugins/demo/src/a.ts'],
      workspaces: [{ relDir: 'plugins/demo', name: '@demo/plugin', manifest: { name: '@demo/plugin', dependencies: { ws: '^8.23.1' } } }],
      rootManifest: { name: 'root', dependencies: { qrcode: '1.0.0' } },
    });
    assert.deepEqual(declared.violations, []);

    // Dropping the root declaration brings qrcode back as a finding.
    const withoutRoot = inspectUndeclaredImports({
      cwd: directory,
      files: ['plugins/demo/src/a.ts'],
      workspaces: [{ relDir: 'plugins/demo', name: '@demo/plugin', manifest: { name: '@demo/plugin', dependencies: { ws: '^8.23.1' } } }],
      rootManifest: { name: 'root', dependencies: {} },
    });
    assert.deepEqual(withoutRoot.violations.map(item => item.name), ['qrcode']);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('the real tree declares every bare import it uses', () => {
  // This is the assertion the previous audit had no way to make: onebot imported
  // "ws" and the settings panels imported "qrcode" while neither package declared
  // them, so the tree relied on pnpm hoisting. If either declaration is removed
  // again, this fails with the file and package named.
  const { violations, checked, scanned } = inspectUndeclaredImports({ cwd: ROOT });
  assert.deepEqual(violations, [], violations.map(item => `${item.packageDir}: ${item.name} <- ${item.file}`).join('\n'));
  assert.ok(scanned > 100, `expected a real source scan, got ${scanned} files`);
  assert.ok(checked.includes('ws'), 'ws should be reachable from product source');
  assert.ok(checked.includes('qrcode'), 'qrcode should be reachable from product source');
});

test('the rule recognises the two imports this guard was written for', () => {
  // The declarations themselves live in the plugins submodule (Aervox-plugins
  // PR #22); after that PR merges and the gitlink moves, `the real tree declares
  // every bare import it uses` above enforces them. What this repository can
  // assert independently is that the rule classifies the exact specifiers:
  // "ws" and "qrcode" must be in scope, and the workspace owning each file must
  // be resolvable to a package that is asked to declare it.
  for (const specifier of ['ws', 'qrcode']) {
    assert.equal(isBareThirdParty(specifier), true, `${specifier} must be subject to the rule`);
    assert.equal(packageNameOf(specifier), specifier);
  }
  const onebot = 'plugins/plugins/bot/onebot/src/server/onebot-adapter.ts';
  const panels = 'plugins/surfaces/panels-ui/src/bot/BotConnectionsPanel.vue';
  for (const [file, specifier] of [[onebot, 'ws'], [panels, 'qrcode']]) {
    const source = readFileSync(path.join(ROOT, file), 'utf8');
    assert.match(source, new RegExp(`from \\s*["']${specifier}["']`), `${file} imports ${specifier}`);
  }
});