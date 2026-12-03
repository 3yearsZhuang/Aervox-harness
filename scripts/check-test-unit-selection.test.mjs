import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

// `test:unit` is the fast local path. Its comment used to promise "every
// workspace except @aervox/api", which was false: packages/repositories (the
// largest suite in the repo) and packages/native-runtime were also missing, so a
// green fast path could skip the repository layer entirely. This guard derives
// the expected set from the workspaces that really declare a `test` script and
// requires each one to be either selected or listed in EXCLUSIONS with a cost.
const EXCLUSIONS = new Map([
  ['@aervox/api', 'needs an isolated PostgreSQL fixture (ci-code only)'],
  ['@aervox/repositories', 'needs the PostgreSQL fixture and a native:build dependency'],
  ['@aervox/native-runtime', 'builds native artifacts; covered by the native gates'],
]);

function run(args) {
  const result = spawnSync(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, TURBO_TELEMETRY_DISABLED: '1' },
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, `${result.stderr}\n${result.stdout}`);
  return result.stdout;
}

test('the real test:unit entry selects every workspace with tests or states why not', () => {
  const root = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).name;
  const workspaces = JSON.parse(run(['--silent', 'm', 'ls', '--depth', '-1', '--json']))
    .filter(entry => entry.path && entry.name !== root);
  const plan = JSON.parse(run(['--silent', 'run', 'test:unit', '--dry-run=json']));
  const selected = new Set(plan.tasks
    .filter(task => typeof task.taskId === 'string' && task.taskId.endsWith('#test'))
    .map(task => task.taskId.replace(/#test$/, '')));

  const withTests = workspaces.filter(entry => {
    try {
      return JSON.parse(readFileSync(path.join(entry.path, 'package.json'), 'utf8')).scripts?.test;
    } catch { return false; }
  });
  const missing = withTests
    .filter(entry => !selected.has(entry.name) && !EXCLUSIONS.has(entry.name))
    .map(entry => entry.name);
  assert.deepEqual(missing, [], `test:unit silently skipped packages that declare a test script: ${missing.join(', ')}`);

  // The exclusion table must not rot: each entry still has to exist, still has to
  // declare a test script, and must not also be selected.
  for (const [name, reason] of EXCLUSIONS) {
    const entry = workspaces.find(candidate => candidate.name === name);
    assert.ok(entry, `excluded package ${name} no longer exists (${reason})`);
    const manifest = JSON.parse(readFileSync(path.join(entry.path, 'package.json'), 'utf8'));
    assert.ok(manifest.scripts?.test, `excluded package ${name} no longer declares a test script (${reason})`);
    assert.equal(selected.has(name), false, `${name} is selected, so its exclusion entry is stale`);
  }
});

test('the documented contract matches what test:unit actually does', () => {
  const mise = readFileSync(path.join(ROOT, 'mise.toml'), 'utf8');
  // The comment must not claim "every workspace except api" while repositories
  // and native-runtime are excluded; it has to point at this guard instead.
  assert.match(mise, /check-test-unit-selection\.test\.mjs/, 'the test:unit comment must link its guard');
  assert.doesNotMatch(mise, /除 `@aervox\/api` 外的全部 workspace/, 'the stale "everything except api" claim must not come back');
});
