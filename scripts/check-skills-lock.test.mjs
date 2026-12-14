import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, existsSync, writeFileSync, rmSync, symlinkSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KNOWN_RULES, computeSkillFolderHash, inspectDocumentedRules, inspectProjectPlaybooks, inspectSkillsLock, readSkillMetadata } from './check-skills-lock.mjs';

function fixture(lock, skills) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-skills-'));
  const put = (file, text) => { mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true }); writeFileSync(path.join(cwd, file), text); };
  for (const [name, text] of Object.entries(skills)) put(path.join('.agents', 'skills', name, 'SKILL.md'), text);
  writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify(lock, null, 2));
  return cwd;
}

const skillMd = (name) => ['---', 'name: ' + name, 'description: ' + name + ' 的说明', '---', '', '# ' + name, ''].join('\n');

test('hash is stable regardless of file creation order and covers nested files', () => {
  const cwd = fixture({ version: 1, skills: {} }, { alpha: skillMd('alpha') });
  try {
    const dir = path.join(cwd, '.agents', 'skills', 'alpha');
    const before = computeSkillFolderHash(dir);
    assert.match(before, /^[a-f0-9]{64}$/);
    assert.equal(computeSkillFolderHash(dir), before);
    mkdirSync(path.join(dir, 'references'));
    writeFileSync(path.join(dir, 'references', 'note.md'), 'nested');
    assert.notEqual(computeSkillFolderHash(dir), before, '嵌套文件必须改变目录哈希');
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('guard accepts a matching lock and reports the skill count', () => {
  const cwd = fixture({ version: 1, skills: {} }, { alpha: skillMd('alpha') });
  try {
    const dir = path.join(cwd, '.agents', 'skills', 'alpha');
    const lock = { version: 1, skills: { alpha: { source: 'owner/repo', sourceType: 'github', skillPath: 'skills/alpha/SKILL.md', computedHash: computeSkillFolderHash(dir) } } };
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify(lock, null, 2));
    const result = inspectSkillsLock({ cwd });
    assert.deepEqual(result.violations, []);
    assert.equal(result.skills, 1);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('guard catches snapshot drift, missing snapshots, and unlocked snapshots', () => {
  const cwd = fixture({ version: 1, skills: {} }, { alpha: skillMd('alpha'), beta: skillMd('beta'), gamma: skillMd('gamma') });
  try {
    const skillsDir = path.join(cwd, '.agents', 'skills');
    const lock = {
      version: 1,
      skills: {
        alpha: { source: 'owner/repo', sourceType: 'github', skillPath: 'skills/alpha/SKILL.md', computedHash: computeSkillFolderHash(path.join(skillsDir, 'alpha')) },
        beta: { source: 'owner/repo', sourceType: 'github', skillPath: 'skills/beta/SKILL.md', computedHash: computeSkillFolderHash(path.join(skillsDir, 'beta')) },
        gamma: { source: 'owner/repo', sourceType: 'github', skillPath: 'skills/gamma/SKILL.md', computedHash: computeSkillFolderHash(path.join(skillsDir, 'gamma')) },
      },
    };
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify(lock, null, 2));
    assert.deepEqual(inspectSkillsLock({ cwd }).violations, [], '初始状态必须干净');
    lock.skills.deleted = { source: 'owner/repo', sourceType: 'github', skillPath: 'skills/deleted/SKILL.md', computedHash: '0'.repeat(64) };
    delete lock.skills.gamma;
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify(lock, null, 2));
    writeFileSync(path.join(skillsDir, 'beta', 'SKILL.md'), skillMd('beta') + 'drift\n');
    const rules = inspectSkillsLock({ cwd }).violations.map(v => [v.skill, v.rule]);
    assert.deepEqual(rules, [
      ['beta', 'hash-mismatch'],
      ['deleted', 'missing-snapshot'],
      ['gamma', 'unlocked-snapshot'],
    ]);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('guard rejects incomplete lock entries and broken frontmatter', () => {
  const cwd = fixture({ version: 1, skills: {} }, { alpha: skillMd('alpha'), beta: 'no frontmatter at all\n' });
  try {
    const skillsDir = path.join(cwd, '.agents', 'skills');
    const lock = {
      version: 1,
      skills: {
        alpha: { source: '', sourceType: 'github', skillPath: 'skills/alpha/SKILL.md', computedHash: computeSkillFolderHash(path.join(skillsDir, 'alpha')) },
        beta: { source: 'owner/repo', sourceType: 'github', skillPath: 'skills/beta/SKILL.md', computedHash: computeSkillFolderHash(path.join(skillsDir, 'beta')) },
      },
    };
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify(lock, null, 2));
    const rules = inspectSkillsLock({ cwd }).violations.map(v => [v.skill, v.rule]);
    assert.ok(rules.some(([s, r]) => s === 'alpha' && r === 'incomplete-lock-entry'));
    assert.ok(rules.some(([s, r]) => s === 'beta' && r === 'missing-name'));
    assert.ok(rules.some(([s, r]) => s === 'beta' && r === 'missing-description'));
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('guard fails closed on an unreadable lock', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-skills-'));
  try {
    writeFileSync(path.join(cwd, 'skills-lock.json'), '{ not json');
    assert.equal(inspectSkillsLock({ cwd }).violations[0].rule, 'unreadable-lock');
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('guard catches a documented total that no longer matches the lock', () => {
  const cwd = fixture({ version: 1, skills: {} }, { alpha: skillMd('alpha') });
  try {
    const skillsDir = path.join(cwd, '.agents', 'skills');
    const lock = { version: 1, skills: {
      alpha: { source: 'michael-denyer/pstack-claude', sourceType: 'github', skillPath: 'skills/alpha/SKILL.md', computedHash: computeSkillFolderHash(path.join(skillsDir, 'alpha')) },
    } };
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify(lock, null, 2));
    const doc = path.join(cwd, 'docs', 'reference', 'SKILLS.md');
    mkdirSync(path.dirname(doc), { recursive: true });
    writeFileSync(doc, ['# Skill 体系', '', '当前共 **1 个** skill，来自一个来源：', ''].join('\n'));
    assert.deepEqual(inspectSkillsLock({ cwd }).violations, []);
    writeFileSync(doc, ['# Skill 体系', '', '当前共 **2 个** skill，来自一个来源：', ''].join('\n'));
    assert.deepEqual(
      inspectSkillsLock({ cwd }).violations.map(v => [v.skill, v.rule]),
      [['(docs)', 'documented-total-mismatch']],
    );
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('guard catches a per-source row whose count drifted from the lock', () => {
  const skills = {};
  for (const name of ['alpha', 'beta']) skills[name] = skillMd(name);
  const cwd = fixture({ version: 1, skills: {} }, skills);
  try {
    const skillsDir = path.join(cwd, '.agents', 'skills');
    const lock = { version: 1, skills: {} };
    for (const name of ['alpha', 'beta']) {
      lock.skills[name] = { source: 'michael-denyer/pstack-claude', sourceType: 'github', skillPath: 'skills/' + name + '/SKILL.md', computedHash: computeSkillFolderHash(path.join(skillsDir, name)) };
    }
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify(lock, null, 2));
    const doc = path.join(cwd, 'docs', 'reference', 'SKILLS.md');
    mkdirSync(path.dirname(doc), { recursive: true });
    const row = (n, label = '工程工作流与质量原则') => '| [' + n + '](https://github.com/michael-denyer/pstack-claude) | ' + n + ' | ' + label + ' |';
    writeFileSync(doc, ['# Skill 体系', '', '当前共 **2 个** skill。', '', '| 来源 | 数量 | 定位 |', '|---|---|---|', row('2'), ''].join('\n'));
    assert.deepEqual(inspectSkillsLock({ cwd }).violations, []);
    writeFileSync(doc, ['# Skill 体系', '', '当前共 **2 个** skill。', '', '| 来源 | 数量 | 定位 |', '|---|---|---|', row('5'), ''].join('\n'));
    assert.deepEqual(
      inspectSkillsLock({ cwd }).violations.map(v => [v.skill, v.rule]),
      [['(docs)', 'documented-source-count-mismatch']],
    );
    // 来源由链接判定，改写描述文案不应让规则失效。
    writeFileSync(doc, ['# Skill 体系', '', '当前共 **2 个** skill。', '', '| 来源 | 数量 | 定位 |', '|---|---|---|', row('5', '完全不同的描述措辞'), ''].join('\n'));
    assert.deepEqual(
      inspectSkillsLock({ cwd }).violations.map(v => [v.skill, v.rule]),
      [['(docs)', 'documented-source-count-mismatch']],
      '改写描述后仍应按链接识别来源',
    );
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('guard catches a stale skill total in .agents/README.md', () => {
  const cwd = fixture({ version: 1, skills: {} }, { alpha: skillMd('alpha') });
  try {
    const skillsDir = path.join(cwd, '.agents', 'skills');
    const lock = { version: 1, skills: {
      alpha: { source: 'michael-denyer/pstack-claude', sourceType: 'github', skillPath: 'skills/alpha/SKILL.md', computedHash: computeSkillFolderHash(path.join(skillsDir, 'alpha')) },
    } };
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify(lock, null, 2));
    const readme = path.join(cwd, '.agents', 'README.md');
    writeFileSync(readme, '锁文件记录 1 个第三方 skill 的来源仓库、路径与内容哈希。\n');
    assert.deepEqual(inspectSkillsLock({ cwd }).violations, []);
    writeFileSync(readme, '锁文件记录 9 个第三方 skill 的来源仓库、路径与内容哈希。\n');
    assert.deepEqual(
      inspectSkillsLock({ cwd }).violations.map(v => [v.skill, v.rule]),
      [['(docs)', 'agents-readme-total-mismatch']],
    );
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('guard fails closed when skills is not a plain object', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-skills-'));
  try {
    // 数组与字符串都满足 typeof === 'object'（字符串不满足），必须显式排除，否则静默通过。
    for (const value of [[], 'x', null, 42]) {
      writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify({ version: 1, skills: value }));
      const result = inspectSkillsLock({ cwd });
      assert.deepEqual(
        result.violations.map(v => v.rule),
        ['invalid-lock-shape'],
        `skills=${JSON.stringify(value)} 必须被拒绝而不是当作空集合`,
      );
    }
    // 空对象是合法的空锁，不应报错。
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify({ version: 1, skills: {} }));
    assert.deepEqual(inspectSkillsLock({ cwd }).violations, []);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('metadata reader handles quoted, folded, literal and plain scalars', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-skills-'));
  try {
    const forms = {
      quoted: '---\nname: "quoted"\ndescription: "带引号的描述"\n---\n\n# x\n',
      folded: '---\nname: folded\ndescription: >\n  折叠描述\n  第二行\n---\n\n# x\n',
      literal: '---\nname: literal\ndescription: |\n  第一行\n  第二行\n---\n\n# x\n',
      plain: '---\nname: plain\ndescription: 普通\n---\n\n# x\n',
    };
    const skills = {};
    for (const [name, content] of Object.entries(forms)) {
      const dir = path.join(cwd, '.agents', 'skills', name);
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, 'SKILL.md'), content);
      skills[name] = { source: 'a/b', sourceType: 'github', skillPath: 'SKILL.md', computedHash: computeSkillFolderHash(dir) };
    }
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify({ version: 1, skills }));
    assert.deepEqual(inspectSkillsLock({ cwd }).violations, [], '四种合法写法都应通过');

    // 块标量必须解析出真实内容；把 '>' 当成取值会让校验拿假值当真。
    assert.equal(readSkillMetadata(path.join(cwd, '.agents', 'skills', 'folded')).description, '折叠描述 第二行');
    assert.equal(readSkillMetadata(path.join(cwd, '.agents', 'skills', 'literal')).description, '第一行\n第二行');
    assert.equal(readSkillMetadata(path.join(cwd, '.agents', 'skills', 'quoted')).description, '带引号的描述');
    assert.equal(readSkillMetadata(path.join(cwd, '.agents', 'skills', 'quoted')).name, 'quoted');
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('guard reports snapshot entries it cannot hash, instead of skipping them', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-skills-'));
  try {
    const dir = path.join(cwd, '.agents', 'skills', 's');
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'SKILL.md'), ['---', 'name: s', 'description: d', '---', ''].join('\n'));
    writeFileSync(path.join(cwd, 'target.md'), 't');
    symlinkSync(path.join(cwd, 'target.md'), path.join(dir, 'link.md'));
    const hash = computeSkillFolderHash(dir);
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify({ version: 1, skills: {
      s: { source: 'a/b', sourceType: 'github', skillPath: 'SKILL.md', computedHash: hash },
    } }));
    // 符号链接不会被 isFile() 计入哈希；若不显式报错，哈希就漏算了内容却显示一致。
    assert.deepEqual(
      inspectSkillsLock({ cwd }).violations.map(v => [v.rule, v.detail]),
      [['unsupported-snapshot-entry', 'symlink: link.md']],
    );
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('guard reports a missing SKILL.md instead of crashing the whole run', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-skills-'));
  try {
    mkdirSync(path.join(cwd, '.agents', 'skills', 'broken'), { recursive: true });
    writeFileSync(path.join(cwd, '.agents', 'skills', 'broken', 'other.md'), 'x');
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify({ version: 1, skills: {
      broken: { source: 'a/b', sourceType: 'github', skillPath: 'SKILL.md', computedHash: '0'.repeat(64) },
    } }));
    // 此前 readSkillMetadata 抛 ENOENT，整个守卫带堆栈崩溃，看不到是哪一项坏了。
    const rules = inspectSkillsLock({ cwd }).violations.map(v => v.rule);
    assert.ok(rules.includes('missing-skill-file'), rules.join(','));
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('metadata reader tolerates a UTF-8 BOM', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-skills-'));
  try {
    const dir = path.join(cwd, '.agents', 'skills', 'bom');
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'SKILL.md'), '\uFEFF---\nname: bom\ndescription: 描述\n---\n');
    // 带 BOM 的合法文件此前被判成缺少 frontmatter。
    assert.deepEqual(readSkillMetadata(dir), { name: 'bom', description: '描述' });
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('project playbooks must extend a playbook this pstack actually ships', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-pb-'));
  try {
    const bundled = path.join(cwd, '.agents', 'skills', 'poteto-mode', 'playbooks');
    mkdirSync(bundled, { recursive: true });
    writeFileSync(path.join(bundled, 'opening-a-pr.md'), 'x');
    const own = path.join(cwd, '.agents', 'playbooks');
    mkdirSync(own, { recursive: true });
    writeFileSync(path.join(own, 'ok.md'), ['---', 'extends: opening-a-pr', 'when: x', '---', '', '### t', ''].join('\n'));
    assert.deepEqual(inspectProjectPlaybooks({ cwd }), []);
    // 内置 playbook 改名或删除后，悬空的 extends 会让项目 playbook 静默失效。
    writeFileSync(path.join(own, 'stale.md'), ['---', 'extends: renamed-upstream', 'when: x', '---', '', '### t', ''].join('\n'));
    assert.deepEqual(
      inspectProjectPlaybooks({ cwd }).map((v) => v.rule),
      ['unknown-playbook-parent'],
    );
    writeFileSync(path.join(own, 'nofm.md'), '### 无 frontmatter\n');
    assert.ok(inspectProjectPlaybooks({ cwd }).some((v) => v.rule === 'missing-frontmatter'));
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('playbook delimiters tolerate trailing whitespace, per YAML', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-pb-'));
  try {
    const bundled = path.join(cwd, '.agents', 'skills', 'poteto-mode', 'playbooks');
    mkdirSync(bundled, { recursive: true });
    writeFileSync(path.join(bundled, 'opening-a-pr.md'), 'x');
    const own = path.join(cwd, '.agents', 'playbooks');
    mkdirSync(own, { recursive: true });
    // '--- ' 带尾随空白是合法 YAML；此前被判成缺 frontmatter，属误杀。
    writeFileSync(path.join(own, 'trailing.md'), '--- \nextends: opening-a-pr\n--- \n\n### t\n');
    assert.deepEqual(inspectProjectPlaybooks({ cwd }), []);
    writeFileSync(path.join(own, 'trailing-bad.md'), '--- \nextends: nope\n--- \n\n### t\n');
    assert.deepEqual(
      inspectProjectPlaybooks({ cwd }).map((v) => v.rule),
      ['unknown-playbook-parent'],
    );
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('documented rule table stays in step with the implementation, both directions', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-rules-'));
  try {
    mkdirSync(path.join(cwd, 'docs', 'reference'), { recursive: true });
    mkdirSync(path.join(cwd, 'scripts'), { recursive: true });
    const source = ['alpha-one', 'beta-two'];
    const doc = path.join(cwd, 'docs', 'reference', 'SKILLS.md');
    writeFileSync(doc, ['| 规则 | 说明 |', '|---|---|', '| `alpha-one` | a |', '| `beta-two` | b |', ''].join('\n'));
    assert.deepEqual(inspectDocumentedRules({ cwd, source }), []);
    // 实现新增规则但文档没跟上
    assert.deepEqual(
      inspectDocumentedRules({ cwd, source: [...source, 'gamma-three'] }).map((v) => [v.rule, v.detail]),
      [['undocumented-guard-rule', 'gamma-three']],
    );
    // 文档写了实现里不存在的规则
    writeFileSync(doc, ['| 规则 | 说明 |', '|---|---|', '| `alpha-one` | a |', '| `beta-two` | b |', '| `gamma-three` | c |', '| `ghost` | d |', ''].join('\n'));
    assert.deepEqual(
      inspectDocumentedRules({ cwd, source: [...source, 'gamma-three'] }).map((v) => [v.rule, v.detail]),
      [['stale-documented-rule', 'ghost']],
    );
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('guard never throws on malformed repository states, it reports instead', () => {
  const setups = {
    'empty dir': () => {},
    'lock is empty file': (t) => writeFileSync(path.join(t, 'skills-lock.json'), ''),
    'lock is truncated json': (t) => writeFileSync(path.join(t, 'skills-lock.json'), '{"version":1,"skills":{"a":'),
    'skills is nested array': (t) => writeFileSync(path.join(t, 'skills-lock.json'), '{"version":1,"skills":[[]]}'),
    'entry is null': (t) => writeFileSync(path.join(t, 'skills-lock.json'), '{"version":1,"skills":{"a":null}}'),
    'entry is string': (t) => writeFileSync(path.join(t, 'skills-lock.json'), '{"version":1,"skills":{"a":"x"}}'),
    'hash is a number': (t) => writeFileSync(path.join(t, 'skills-lock.json'), '{"version":1,"skills":{"a":{"source":"s","skillPath":"p","computedHash":1}}}'),
    'skills dir is a file': (t) => { mkdirSync(path.join(t, '.agents'), { recursive: true }); writeFileSync(path.join(t, '.agents/skills'), 'x'); },
    'playbooks is a file': (t) => { mkdirSync(path.join(t, '.agents'), { recursive: true }); writeFileSync(path.join(t, '.agents/playbooks'), 'x'); },
  };
  for (const [label, setup] of Object.entries(setups)) {
    const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-robust-'));
    try {
      setup(cwd);
      // 崩溃会把诊断埋在堆栈里；这里要求任何畸形状态都转化为**至少一条可读违规**。
      // 仅断言「返回数组」是自我实现的——函数本来就返回数组，等于什么都没验证。
      const result = inspectSkillsLock({ cwd });
      assert.ok(Array.isArray(result.violations), label);
      assert.ok(result.violations.length > 0, `${label} 必须报出至少一条违规，而不是静默通过`);
      for (const item of result.violations) {
        assert.equal(typeof item.rule, 'string', `${label} 的违规项必须带 rule`);
        assert.ok(item.rule.length > 0, `${label} 的 rule 不得为空`);
      }
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  }
});

test('guard reports every violation in one run instead of stopping at the first', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-multi-'));
  try {
    const root = path.join(cwd, '.agents', 'skills');
    for (const name of ['alpha', 'beta', 'gamma']) {
      const dir = path.join(root, name);
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, 'SKILL.md'), ['---', 'name: ' + name, 'description: d', '---', ''].join('\n'));
    }
    const hash = (n) => computeSkillFolderHash(path.join(root, n));
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify({ version: 1, skills: {
      alpha: { source: 'a/b', sourceType: 'github', skillPath: 'SKILL.md', computedHash: hash('alpha') },
      beta: { source: 'a/b', sourceType: 'github', skillPath: 'SKILL.md', computedHash: hash('beta') },
      gamma: { source: 'a/b', sourceType: 'github', skillPath: 'SKILL.md', computedHash: hash('gamma') },
    } }));
    // 三处独立损坏：一个漂移、一个删除、一个未登记。
    // 只追加内容以保持 frontmatter 完整，否则会同时触发 missing-description。
    appendFileSync(path.join(root, 'alpha', 'SKILL.md'), '\ndrift\n');
    rmSync(path.join(root, 'beta'), { recursive: true });
    mkdirSync(path.join(root, 'orphan'), { recursive: true });
    writeFileSync(path.join(root, 'orphan', 'SKILL.md'), ['---', 'name: orphan', 'description: d', '---', ''].join('\n'));
    // 一次运行报全，避免「修一个再跑一次」的多轮往返。
    const rules = inspectSkillsLock({ cwd }).violations.map((v) => v.rule).sort();
    assert.deepEqual(rules, ['hash-mismatch', 'missing-snapshot', 'unlocked-snapshot']);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('KNOWN_RULES covers every rule the code actually raises, and nothing else', () => {
  const source = readFileSync(path.join(process.cwd(), 'scripts', 'check-skills-lock.mjs'), 'utf8');
  const used = new Set([
    ...[...source.matchAll(/violation\([^,]+,\s*"([a-z][a-z-]+)"/g)].map((m) => m[1]),
    ...[...source.matchAll(/rule:\s*"([a-z][a-z-]+)"/g)].map((m) => m[1]),
  ]);
  const known = new Set(KNOWN_RULES);
  // 规则清单是文档校验的事实来源；漏登记会让新规则绕过「文档是否覆盖」的检查。
  assert.deepEqual([...used].filter((r) => !known.has(r)), [], '代码新增的规则必须登记进 KNOWN_RULES');
  assert.deepEqual([...known].filter((r) => !used.has(r)), [], 'KNOWN_RULES 不得保留代码已不产生的规则');
});

test('guard catches a frontmatter name that disagrees with its directory', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'aervox-name-'));
  try {
    const root = path.join(cwd, '.agents', 'skills');
    const dir = path.join(root, 'directory-name');
    mkdirSync(dir, { recursive: true });
    // 目录叫 directory-name，frontmatter 却声明 declared-name。
    writeFileSync(path.join(dir, 'SKILL.md'), ['---', 'name: declared-name', 'description: d', '---', ''].join('\n'));
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify({ version: 1, skills: {
      'directory-name': { source: 'a/b', sourceType: 'github', skillPath: 'SKILL.md', computedHash: computeSkillFolderHash(dir) },
    } }));
    assert.deepEqual(
      inspectSkillsLock({ cwd }).violations.map((v) => [v.rule, v.detail]),
      [['name-mismatch', 'declared-name']],
    );
    // 名称一致时不应报错。
    writeFileSync(path.join(dir, 'SKILL.md'), ['---', 'name: directory-name', 'description: d', '---', ''].join('\n'));
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify({ version: 1, skills: {
      'directory-name': { source: 'a/b', sourceType: 'github', skillPath: 'SKILL.md', computedHash: computeSkillFolderHash(dir) },
    } }));
    assert.deepEqual(inspectSkillsLock({ cwd }).violations, []);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('every rule in KNOWN_RULES is exercised by at least one test', () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const testSource = readFileSync(path.join(dir, 'check-skills-lock.test.mjs'), 'utf8');
  // 未覆盖的规则会长期存在却无人验证，等于给了一个不可信的安全承诺。
  const uncovered = KNOWN_RULES.filter((rule) => !testSource.includes(rule));
  assert.deepEqual(uncovered, [], '每条规则都要有测试，否则它的拦截能力未经证实');
});

test('vendored distributions keep their notices and omit Apple guideline copies', () => {
  const skills = JSON.parse(readFileSync('skills-lock.json', 'utf8')).skills;
  const apple = '.agents/skills/apple-design';
  assert.equal(skills['apple-design'].source, 'dickwu/apple-design-skill');
  assert.equal(skills['apple-design'].skillPath, 'plugin/skills/apple-design/SKILL.md');
  assert.deepEqual(readdirSync(apple + '/references/hig'), ['liquid-glass.md']);
  assert.equal(existsSync(apple + '/references/hig-lookup.md'), false);
  for (const [dir, files] of [
    ['.agents/licenses/taste-skill', ['LICENSE']],
    ['.agents/licenses/apple-design', ['LICENSE', 'NOTICE.md']],
    ['.agents/skills/poteto-mode/references/licenses', ['LICENSE', 'LICENSE-cursor-team-kit', 'LICENSE-thermos', 'NOTICE.md']],
  ]) {
    for (const file of files) {
      const text = readFileSync(path.join(dir, file), 'utf8');
      assert.match(text, file === 'NOTICE.md' ? /MIT/ : /Permission is hereby granted/);
    }
  }
});

test('guard rejects unsupported lock versions and untraceable GitHub entries even when the bytes match', (t) => {
  const cwd = fixture({}, { alpha: skillMd('alpha') });
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const entry = {
    source: 'owner/repo', sourceType: 'github', skillPath: 'plugins/alpha/SKILL.md',
    computedHash: computeSkillFolderHash(path.join(cwd, '.agents/skills/alpha')),
  };
  const inspect = (version, fields) => {
    writeFileSync(path.join(cwd, 'skills-lock.json'), JSON.stringify({ version, skills: { alpha: { ...entry, ...fields } } }));
    return inspectSkillsLock({ cwd }).violations;
  };
  assert.deepEqual(inspect(1, {}), []);
  for (const version of [undefined, 2, '1']) assert.equal(inspect(version, {})[0]?.rule, 'invalid-lock-shape');
  for (const fields of [
    { sourceType: undefined }, { sourceType: 'url' }, { source: 'not-a-repo' },
    { skillPath: '../other/SKILL.md' }, { skillPath: '/SKILL.md' }, { skillPath: 'other.md' },
    { computedHash: 'short' },
  ]) {
    const report = inspect(1, fields);
    assert.ok(report.some(v => v.rule === 'incomplete-lock-entry' && v.detail === Object.keys(fields)[0]), JSON.stringify(report));
  }
});

test('guard does not overlook inherited names or non-directory skills roots', (t) => {
  const cwd = fixture({ version: 1, skills: {} }, { constructor: skillMd('constructor') });
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  assert.ok(inspectSkillsLock({ cwd }).violations.some(v => v.rule === 'unlocked-snapshot'));
  const skills = path.join(cwd, '.agents/skills');
  renameSync(skills, skills + '-old');
  writeFileSync(skills, 'not a directory');
  assert.ok(inspectSkillsLock({ cwd }).violations.some(v => v.rule === 'unsupported-snapshot-entry'));
});

test('guard rejects links at the snapshot boundary and never reads linked metadata', { skip: process.platform === 'win32' }, (t) => {
  const cwd = fixture({ version: 1, skills: {} }, { alpha: skillMd('alpha') });
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const root = path.join(cwd, '.agents/skills');
  const dir = path.join(root, 'alpha');
  const md = path.join(dir, 'SKILL.md');
  const outside = path.join(cwd, 'outside.md');
  renameSync(md, outside);
  symlinkSync(outside, md);
  assert.equal(readSkillMetadata(dir).exists, false);
  symlinkSync(dir, path.join(root, 'unlisted'));
  const report = () => inspectSkillsLock({ cwd }).violations;
  assert.ok(report().some(v => v.skill === 'unlisted' && v.rule === 'unsupported-snapshot-entry'));
  renameSync(root, root + '-old');
  symlinkSync(root + '-old', root);
  assert.ok(report().some(v => v.rule === 'unsupported-snapshot-entry'));
});

test('guard checks block-list playbook parents without mistaking YAML comments for names', (t) => {
  const cwd = fixture({ version: 1, skills: {} }, {});
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const dir = path.join(cwd, '.agents/playbooks');
  const bundled = path.join(cwd, '.agents/skills/poteto-mode/playbooks');
  mkdirSync(dir, { recursive: true });
  mkdirSync(bundled, { recursive: true });
  writeFileSync(path.join(bundled, 'opening-a-pr.md'), 'Open a PR.');
  const setParents = (parents) => {
    writeFileSync(path.join(dir, 'a.md'), '---\nextends: ' + parents + '\nwhen: test\n---\n');
    return inspectProjectPlaybooks({ cwd });
  };
  assert.deepEqual(setParents('"opening-a-pr" # inline'), []);
  assert.deepEqual(setParents('[opening-a-pr] # inline'), []);
  const broken = setParents('\n  - opening-a-pr\n  # comment\n  - "not-shipped"');
  assert.equal(broken.length, 1);
  assert.equal(broken[0].rule, 'unknown-playbook-parent');
  assert.match(broken[0].detail, /not-shipped/);
});

test('Aervox playbook attaches every change to a real, straight-quoted opening-a-pr step', () => {
  const own = readFileSync('.agents/playbooks/aervox.md', 'utf8');
  const base = readFileSync('.agents/skills/poteto-mode/playbooks/opening-a-pr.md', 'utf8');
  assert.match(own, /^extends: opening-a-pr$/m);
  assert.match(own, /^when: \S/m);
  const changes = own.split('\n').filter(line => /\*\*(?:After|Before|Replace|In)\*\*/.test(line));
  assert.ok(changes.length > 0);
  for (const line of changes) {
    const anchor = line.match(/^- \*\*(?:After|Before|Replace|In)\*\* "([^"]+)"/)?.[1];
    assert.ok(anchor && base.includes(anchor), line);
  }
});
