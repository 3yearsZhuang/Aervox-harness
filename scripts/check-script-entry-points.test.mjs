import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const packageJson = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const scriptsReadme = readFileSync(path.join(ROOT, 'scripts/README.md'), 'utf8');

// The audit found an npm script with real coverage value (`test:desktop:ipc`, a
// real Electron window + renderer IPC acceptance) that no workflow, document or
// launcher referenced. It cannot join CI — it needs a window session and, in
// native mode, system dialogs — but "exists only in package.json" means nobody
// finds it. This guard keeps every npm script either gated or documented, so an
// entry point cannot silently disappear again.

function readEntrySource(entry) {
  const target = path.join(ROOT, entry);
  if (!statSync(target).isDirectory()) return readFileSync(target, 'utf8');
  // Walk one level of subdirectories: workflows live in .github/workflows/.
  const files = [];
  for (const name of readdirSync(target)) {
    const full = path.join(target, name);
    if (statSync(full).isDirectory()) {
      for (const nested of readdirSync(full)) {
        if (nested.endsWith('.yml') || nested.endsWith('.yaml')) files.push(readFileSync(path.join(full, nested), 'utf8'));
      }
    } else if (name.endsWith('.yml') || name.endsWith('.yaml')) {
      files.push(readFileSync(full, 'utf8'));
    }
  }
  return files.join('\n');
}

// CI, mise tasks and ./aervox are real entry points, not only scripts/README.md.
const ENTRY_SOURCES = readEntrySource('.github') + '\n' + readEntrySource('mise.toml') + '\n' + readEntrySource('aervox');

/** Exact token match: `test:e2e` must not be satisfied by `test:e2e:api`. */
function mentionsToken(text, token) {
  let index = text.indexOf(token);
  while (index !== -1) {
    const next = text[index + token.length] ?? '';
    const previous = index === 0 ? '' : text[index - 1];
    if (!/[\w:-]/.test(next) && !/[\w:-]/.test(previous)) return true;
    index = text.indexOf(token, index + 1);
  }
  return false;
}

test('every non-trivial npm script has a documented or gated entry point', () => {
  const unaccounted = [];
  for (const [name, command] of Object.entries(packageJson.scripts)) {
    // Pure forwarders are covered by the script or CLI they invoke.
    if (/^(?:node scripts\/core-submodule\.mjs && )?(?:turbo run|pnpm |\.\/aervox )/.test(command)) continue;
    // A composite entry counts as documented when the README names it; the two
    // Playwright projects it aggregates are gated separately.
    const documented = scriptsReadme.includes(`pnpm ${name}`) || scriptsReadme.includes(`\`${name}\``);
    if (documented || mentionsToken(ENTRY_SOURCES, name)) continue;
    unaccounted.push(name);
  }
  assert.deepEqual(unaccounted, [], `npm scripts with no documented entry point: ${unaccounted.join(', ')}`);
});

test('the Electron IPC acceptance keeps its documented manual entry point', () => {
  const command = packageJson.scripts['test:desktop:ipc'];
  assert.equal(typeof command, 'string');
  // Documenting a command is worthless if the file it runs is gone or renamed:
  // resolve the script path out of the command and require it to exist.
  const target = /node\s+(\S+\.mjs)/.exec(command)?.[1];
  assert.ok(target, `test:desktop:ipc must run a script file, got: ${command}`);
  assert.ok(existsSync(path.join(ROOT, target)), `test:desktop:ipc points at a missing file: ${target}`);
  assert.match(scriptsReadme, /pnpm test:desktop:ipc/, 'scripts/README.md must document how to run it');
  // And it must stay out of CI for the stated reason: a real window is required.
  const ci = readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  assert.doesNotMatch(ci, /test:desktop:ipc/, 'the window IPC acceptance must not be wired into CI without a display strategy');
});

test('duplicated dev entry points stay deleted', () => {
  // `dev:web` and `dev:cli` duplicated `./aervox dev web|cli` while skipping the
  // submodule check the launcher performs. One entry point, not two.
  assert.equal(packageJson.scripts['dev:web'], undefined, 'dev:web duplicates ./aervox dev web');
  assert.equal(packageJson.scripts['dev:cli'], undefined, 'dev:cli duplicates ./aervox dev cli');
  assert.equal(typeof packageJson.scripts['dev:desktop'], 'string', 'dev:desktop is still used by the mise task');
});
