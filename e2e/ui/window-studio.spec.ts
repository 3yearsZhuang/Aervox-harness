import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

test.use({ platform: 'web', loopProvider: 'replay' });

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const openMenu = (page: Page) => button(page, '展开菜单').click();
function material(page: Page, selector: string) {
  return page.locator(selector).evaluate(el => {
    const css = getComputedStyle(el);
    return {
      image: css.backgroundImage, tint: css.backgroundColor,
      blur: css.backdropFilter, edge: css.borderTopStyle,
    };
  });
}
async function palette(page: Page) {
  await openMenu(page);
  await page.locator('.window-menu .menu-search').click();
  await expect(page.getByLabel('搜索功能、项目或会话', { exact: true })).toBeInViewport();
}

for (const width of [390, 1366]) {
  test(`window talk, recall, co-writing and focus share one real turn at ${width}px`, async ({ page, servers, request }) => {
    const created = await request.post(servers.apiUrl + '/v1/sessions', { data: { title: '窗边共写 ' + width } });
    expect(created.status()).toBe(201);
    const { id } = await created.json();
    const sent: string[] = [];
    page.on('request', req => {
      if (req.method() === 'POST' && new URL(req.url()).pathname.endsWith('/turns')) sent.push(req.postData() || '');
    });
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(value => localStorage.setItem('aervox_active_session_id', value), id);
    await page.goto(servers.webUrl);
    const scene = page.locator('.window-studio');
    await expect(scene).toHaveAttribute('data-window-scene', 'home');
    const glass = await material(page, '.composer-dock');
    await expect(page.locator('.immersive-pet')).toHaveCount(0);
    await expect(page.locator('.window-caption')).toContainText('小隅');
    await button(page, '调暗窗景').click();
    await expect(page.locator('.window-room')).toHaveClass(/room-dim/);
    const input = page.locator('#aervox-composer');
    await button(page, '附件与权限').click();
    await expect(button(page, '添加附件')).toBeVisible();
    await expect(button(page, '操作需确认')).toBeVisible();
    await button(page, '附件与权限').click();
    await button(page, '随手写').click();
    const body = page.getByLabel('稿件正文');
    expect(await material(page, '.window-paper')).toEqual(glass);
    await page.getByLabel('稿件标题').fill('落雨');
    await body.fill('第一段。\n雨停了。');
    await body.evaluate((node: HTMLTextAreaElement) => {
      node.setSelectionRange(0, 4);
      node.dispatchEvent(new Event('select'));
    });
    await button(page, '润色选段').click();
    await expect(page.locator('.window-guide-hint')).toBeVisible();
    if (width < 850) expect(await material(page, '.window-guide')).toEqual(glass);
    await expect(input).toHaveValue(/第一段。$/);
    await expect(input).not.toHaveValue(/雨停了/);
    await expect(input).toBeInViewport();
    expect(sent).toEqual([]);
    await button(page, '发送消息').click();
    await expect(button(page, '替换选段')).toBeVisible();
    await expect(page.locator('.window-guide-hint')).toHaveCount(0);
    expect(sent).toHaveLength(1);
    expect(sent[0]).not.toContain('雨停了');
    await button(page, '替换选段').click();
    await expect(page.locator('.window-guide')).toContainText('已采用');
    await expect(button(page, '追加到稿末')).toHaveCount(0);
    await expect(body).not.toHaveValue(/第一段/);
    await expect(body).toHaveValue(/雨停了。$/);
    if (width < 850) await button(page, '收起建议').click();
    await button(page, '收起稿件').click();
    await button(page, '接着写').click();
    if (width < 850) await button(page, '叫小隅帮忙').click();
    await expect(page.locator('.window-guide')).toContainText('已采用');
    if (width < 850) await button(page, '收起建议').click();
    await button(page, '撤销').click();
    await expect(body).toHaveValue('第一段。\n雨停了。');
    await button(page, '专注写作').click();
    await expect(scene).toHaveAttribute('data-window-scene', 'writing');
    await expect(button(page, '暂停专注')).toBeVisible();
    await expect(input).toBeHidden();
    await body.fill('手写稿');
    await button(page, '查看专注计时').click();
    await button(page, '暂停专注').click();
    expect(await material(page, '.window-presets')).toEqual(glass);
    await button(page, '15 分钟').click();
    await expect(page.getByRole('timer')).toHaveAttribute('aria-label', '15:00');
    await button(page, '返回').click();
    await expect(body).toHaveValue('手写稿');
    await button(page, '叫小隅帮忙').click();
    await button(page, '回看').click();
    await expect(page.locator('.window-moment')).toHaveCount(2);
    expect(await material(page, '.window-timeline')).toEqual(glass);
    await page.locator('.window-moment').last().press('ArrowLeft');
    await expect(page.locator('.window-quote')).toContainText('第一段。');
    await expect(page.locator('.window-brand')).toBeInViewport({ ratio: 1 });
    await button(page, '回到稿件').click();
    await expect(body).toHaveValue('手写稿');
    await button(page, '收起稿件').click();
    await button(page, '接着聊').click();
    await expect(scene).toHaveAttribute('data-window-scene', 'chat');
    await button(page, '完整对话').click();
    expect(await material(page, '.window-chat')).toEqual(glass);
    await expect(page.locator('.standard-message.user')).toContainText('第一段。');
    await page.reload();
    await expect(page.locator('.window-studio')).toHaveAttribute('data-window-scene', 'home');
    await expect(page.locator('.window-version')).toHaveCount(0);
    await button(page, '回看').click();
    await expect(page.locator('.window-version')).toContainText('版本');
    await page.locator('.window-moment').last().press('ArrowLeft');
    await button(page, '查看上下文').click();
    await expect(page.locator('.standard-message.user')).toBeFocused();
    await expect(page.locator('.standard-message.user')).toBeInViewport();
    await button(page, '回看').click();
    await button(page, '完整记录').click();
    await expect(page.locator('.vn-history-list')).toContainText('第一段。');
    expect(await material(page, '.aervox-drawer-panel')).toEqual(glass);
    expect(sent).toHaveLength(1);
  });
}

test('secondary surfaces follow the composer in both themes and honor reduced transparency', async ({ page, servers }) => {
  const client = await page.context().newCDPSession(page);
  async function setTransparency(value: 'reduce' | 'no-preference') {
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value }] });
  }
  await setTransparency('no-preference');
  await page.goto(servers.webUrl);
  const glass = await material(page, '.composer-dock');
  expect(glass.image).toContain('linear-gradient');
  expect(glass.blur).toContain('blur(');
  await openMenu(page);
  expect(await material(page, '.window-menu')).toEqual(glass);
  await button(page, '设置').click();
  const settings = page.getByRole('dialog', { name: '设置' });
  await expect(settings).toBeVisible();
  const catDisplay = () => page.locator('.composer-dock').evaluate(el => getComputedStyle(el, '::before').display);
  await expect.poll(catDisplay).toBe('none');
  for (const theme of ['暗色', '亮色']) {
    await button(page, theme).click();
    expect(await material(page, '.settings-dialog')).toEqual(glass);
    await expect(settings.locator('.aervox-nav-detail')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
  await setTransparency('reduce');
  await expect(page.locator('.settings-dialog')).toHaveCSS('backdrop-filter', 'none');
  const solid = await material(page, '.composer-dock');
  expect(solid.image).toBe('none');
  expect(solid.tint).toMatch(/^rgb\(/);
  expect(await material(page, '.settings-dialog')).toEqual(solid);
  await setTransparency('no-preference');
  await page.keyboard.press('Escape');
  await expect.poll(catDisplay).not.toBe('none');
  await palette(page);
  expect(await material(page, '.workbench-palette')).toEqual(glass);
});

test('search, import, projects and switching sessions preserve only each session’s own text', async ({ page, servers, request }) => {
  const create = async (title: string) => (await (await request.post(servers.apiUrl + '/v1/sessions', { data: { title } })).json()).id;
  const a = await create('窗边甲');
  await create('窗边乙');
  await page.addInitScript(id => localStorage.setItem('aervox_active_session_id', id), a);
  await page.goto(servers.webUrl);
  await button(page, '随手写').click();
  await page.getByLabel('稿件正文').fill('稿纸甲');
  const input = page.locator('#aervox-composer');
  await input.fill('草稿甲');
  await palette(page);
  await page.locator('.palette-results button').filter({ hasText: '窗边乙' }).click();
  const preview = page.getByRole('region', { name: '只读预览' });
  await expect(preview).toContainText('窗边乙');
  await expect(input).toHaveValue('草稿甲');
  await expect(page.getByLabel('稿件正文')).toHaveValue('稿纸甲');
  await preview.getByRole('button', { name: '接着聊' }).click();
  await expect(input).toHaveValue('');
  await button(page, '回到窗边').click();
  await button(page, '随手写').click();
  await expect(page.getByLabel('稿件正文')).toHaveValue('');
  await palette(page);
  await page.getByLabel('搜索功能、项目或会话', { exact: true }).fill('窗边甲');
  await page.keyboard.press('Enter');
  await expect(preview).toContainText('窗边甲');
  await preview.getByRole('button', { name: '接着聊' }).click();
  await expect(input).toHaveValue('草稿甲');
  await button(page, '回到窗边').click();
  await button(page, '接着写').click();
  await expect(page.getByLabel('稿件正文')).toHaveValue('稿纸甲');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/稿纸甲|草稿甲/);
  for (const name of ['项目管理', '导入外部会话']) {
    await palette(page);
    await page.locator('.palette-results button').filter({ hasText: name }).click();
    const dialog = page.getByRole('dialog', { name, exact: true });
    await expect(dialog).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
});

test('creates and edits a project, then imports a real session without generating a reply', async ({ page, servers }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const generated: string[] = [];
  page.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/turns')) generated.push(request.url());
  });
  await page.goto(servers.webUrl);
  await palette(page);
  await page.locator('.palette-results button').filter({ hasText: '项目管理' }).click();
  await button(page, '新建项目').click();
  await page.getByLabel('项目名称', { exact: true }).fill('声景笔记');
  await page.getByLabel('项目描述', { exact: true }).fill('下雨时写');
  await button(page, '创建').click();
  const project = page.locator('.project-record').filter({ hasText: '声景笔记' });
  await expect(project).toContainText('下雨时写');
  await project.getByRole('button', { name: '编辑项目' }).click();
  await page.getByLabel('项目描述', { exact: true }).fill('灯塔下的海浪声');
  await button(page, '保存').click();
  await expect(project).toContainText('灯塔下的海浪声');
  await page.keyboard.press('Escape');
  await palette(page);
  await page.locator('.palette-results button').filter({ hasText: '导入外部会话' }).click();
  await page.getByLabel(/会话标题/).fill('灯塔下');
  await page.getByLabel(/归属项目/).selectOption({ label: '声景笔记' });
  await page.getByLabel(/对话内容或导出的 JSON/).fill(JSON.stringify([
    { role: 'user', content: '这段声音留几秒？' }, { role: 'assistant', content: '先留五秒。' },
  ]));
  await button(page, '开始导入').click();
  await expect(page.getByRole('dialog', { name: '导入外部会话' })).toBeHidden();
  await expect(page.getByRole('heading', { name: '先留五秒。' })).toBeVisible();
  await button(page, '回看').click();
  await expect(page.locator('.window-moment')).toHaveCount(2);
  expect(generated).toEqual([]);
});

test('window mode can be replaced with the standard workbench and restored after reload', async ({ page, servers }) => {
  await page.goto(servers.webUrl);
  await openMenu(page);
  await button(page, '标准').click();
  await expect(page.locator('.workbench-standard-sidebar')).toBeVisible();
  await button(page, '切换工作台布局').click();
  await page.getByRole('menuitem', { name: '窗边', exact: true }).click();
  await expect(page.locator('.window-studio')).toBeVisible();
  await openMenu(page);
  await button(page, '标准').click();
  await page.reload();
  await expect(page.locator('.mode-standard.aervox-workbench')).toBeVisible();
  const glass = await material(page, '.composer-dock');
  expect(glass.blur).toContain('blur(');
  expect(await material(page, '.workbench-standard-sidebar')).toEqual(glass);
  await button(page, '回看历史记录').click();
  expect(await material(page, '.aervox-drawer-panel')).toEqual(glass);
  await page.keyboard.press('Escape');
  await button(page, '打开设置').click();
  const modes = page.getByRole('group', { name: '工作台布局' });
  await expect(modes.getByRole('button', { name: '标准' })).toHaveAttribute('aria-pressed', 'true');
  await expect(modes.locator('.mode-preview')).toHaveCount(3);
  for (const theme of ['暗色', '亮色']) {
    await button(page, theme).click();
    expect(await material(page, '.settings-dialog')).toEqual(glass);
    expect(await material(page, '.workbench-standard-sidebar')).toEqual(glass);
  }
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
  await expect(page.locator('.composer-dock')).toHaveCSS('backdrop-filter', 'none');
  const solid = await material(page, '.composer-dock');
  expect(await material(page, '.settings-dialog')).toEqual(solid);
  expect(await material(page, '.workbench-standard-sidebar')).toEqual(solid);
  await client.send('Emulation.setEmulatedMedia', { features: [] });
  await button(page, '外观与布局').click();
  await page.getByText('外观', { exact: true }).first().click();
  await page.getByRole('group', { name: '工作台布局' }).getByRole('button', { name: '窗边', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.window-studio')).toBeVisible();
  await page.reload();
  await expect(page.locator('.window-studio')).toBeVisible();
});

test('the standard reader follows a growing draft only when already at the bottom', async ({ page, servers, request }) => {
  const messages = Array.from({ length: 6 }, (_, index) => [
    { role: 'user', content: '第 ' + index + ' 段' },
    { role: 'assistant', content: '第 ' + index + ' 段的回复。' },
  ]).flat();
  const result = await request.post(servers.apiUrl + '/v1/sessions/import', { data: { title: '分段笔记', messages } });
  expect(result.ok()).toBe(true);
  const { session } = await result.json();
  await page.addInitScript(id => {
    localStorage.setItem('aervox_active_session_id', id);
    localStorage.setItem('aervox-workbench-mode', 'standard');
  }, session.id);
  await page.setViewportSize({ width: 390, height: 684 });
  await page.goto(servers.webUrl);
  const feed = page.locator('.standard-message-scroll');
  await expect(feed.locator('.standard-message')).toHaveCount(messages.length);
  const distance = () => feed.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight);
  await expect.poll(distance).toBeLessThan(2);
  const input = page.locator('#aervox-composer');
  const short = await feed.evaluate(el => el.clientHeight);
  await input.fill('给下一段留些空间。\n'.repeat(15));
  await expect.poll(() => feed.evaluate(el => el.clientHeight)).toBeLessThan(short - 40);
  await expect.poll(distance).toBeLessThan(2);
  await feed.evaluate(el => { el.scrollTop = 0; });
  await expect(button(page, '回到最新')).toBeVisible();
  await input.fill('下一段');
  await expect.poll(() => feed.evaluate(el => el.clientHeight)).toBe(short);
  await expect(feed).toHaveJSProperty('scrollTop', 0);
  await button(page, '回到最新').click();
  await expect.poll(distance).toBeLessThan(2);
});

const cors = { 'Access-Control-Allow-Origin': '*' };
test('companion keeps the draft and has read-only shortcuts without the tool shelf', async ({ page, servers }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(servers.webUrl);
  const input = page.locator('#aervox-composer');
  const draft = '留着这句话，稍后再说。';
  await input.fill(draft);
  const glass = await material(page, '.composer-dock');
  await openMenu(page);
  await button(page, '桌宠').click();
  await expect(page.locator('.mode-companion')).toBeVisible();
  await expect(page.locator('.aervox-live2d-pet[data-status="ready"]')).toBeVisible({ timeout: 20_000 });
  expect(await material(page, '.composer-dock')).toEqual(glass);
  await expect(input).toHaveValue(draft);
  const shelf = button(page, '工具卡片');
  await expect(shelf).toHaveAttribute('aria-expanded', 'true');
  await shelf.click();
  await expect(page.locator('.side-cards')).toBeHidden();
  await button(page, '收起输入框').click();
  await expect(button(page, '展开发消息输入框')).toContainText(draft);
  await button(page, '展开发消息输入框').click();
  await expect(input).toHaveValue(draft);
  const shortcuts = page.locator('.window-menu');
  await button(page, '今日').click();
  const today = page.getByRole('dialog', { name: '今日', exact: true });
  await expect(today).toBeVisible();
  expect(await material(page, '.workbench-today')).toEqual(glass);
  await expect(today).toContainText('今天没有待处理的事');
  await today.getByRole('button', { name: '全部工具' }).click();
  await expect(today).toBeHidden();
  await button(page, '待办清单').click();
  const todo = page.getByRole('dialog', { name: '待办清单', exact: true });
  await expect(todo).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(todo).toBeHidden();
  const requests: string[] = [];
  await page.route('**/v1/diaries**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    requests.push(request.method());
    if (url.searchParams.has('limit')) return route.fulfill({ headers: cors, json: { items: [{ localDate: '2020-11-01', title: '秋天' }] } });
    if (url.searchParams.get('localDate') === '2020-11-01') return route.fulfill({ headers: cors, json: { localDate: '2020-11-01', title: '秋天', content: '红叶飘下来。' } });
    return route.fulfill({ headers: cors, status: 404, json: {} });
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await openMenu(page);
  await shortcuts.getByRole('button', { name: '日记', exact: true }).click();
  await expect(button(page, '写今日日记')).toBeVisible();
  const tools = page.getByRole('dialog', { name: '日记', exact: true });
  await expect(tools.getByRole('navigation')).toHaveCount(0);
  await tools.getByRole('button', { name: /秋天/ }).click();
  await expect(tools).toContainText('红叶飘下来。');
  await expect(button(page, '重写今天的日记')).toHaveCount(0);
  await button(page, '返回今天').click();
  await expect(button(page, '写今日日记')).toBeVisible();
  expect(requests.length).toBeGreaterThanOrEqual(4);
  expect(requests.every(method => method === 'GET')).toBe(true);
  await page.keyboard.press('Escape');
  await expect(tools).toBeHidden();
  await openMenu(page);
  await shortcuts.getByRole('button', { name: '记录', exact: true }).click();
  await expect(page.getByLabel('搜索记录', { exact: true })).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(page.locator('.workbench-records')).toBeHidden();
  await openMenu(page);
  await button(page, '窗边').click();
  await expect(page.locator('.window-studio')).toBeVisible();
  await expect(input).toHaveValue(draft);
});

test('secondary surface choice warns before reload and opens the shared evening room', async ({ page, servers }) => {
  await page.goto(servers.webUrl);
  const input = page.locator('#aervox-composer');
  await input.fill('草稿仍在');
  await openMenu(page);
  await button(page, '设置').click();
  const settings = page.locator('.room-settings');
  await expect(settings.locator('.aervox-nav-sidebar')).toHaveCSS('border-right-width', '0px');
  await expect(settings.locator('.el-dialog__header')).toHaveCSS('border-bottom-width', '0px');
  await expect(settings.locator('.settings-page-switcher')).toHaveCSS('border-bottom-width', '0px');
  await button(page, '运行界面').click();
  await button(page, '思隅·主动陪伴').click();
  await expect(page.getByText(/重新载入会清除未发送的内容/)).toBeVisible();
  await button(page, '留在这里').click();
  await expect(input).toHaveValue('草稿仍在');
  await button(page, '思隅·主动陪伴').click();
  await button(page, '切换并重新载入').click();
  await expect(page).toHaveURL(/surface=proactive-ui/);
  await expect(page.locator('.proactive-companion')).toBeVisible();
  const composer = await material(page, '.pc-whisper-input');
  expect(composer.blur).toContain('blur(');
  await button(page, '打开设置').click();
  await expect(page.locator('.mobile-settings-dialog')).toBeVisible();
  expect(await material(page, '.mobile-settings-dialog')).toEqual(composer);
  await page.keyboard.press('Escape');
  await page.getByTitle('回到完整工作台').click();
  await expect(page.locator('.window-studio')).toBeVisible();
});

async function interceptTurn(page: Page, turnId: string) {
  await page.route('**/v1/sessions/*/turns', route => route.fulfill({ headers: cors, json: { turnId } }));
}

for (const mode of ['window', 'standard', 'companion'] as const) {
  test(mode + ' can retry a stop request and keep the next message', async ({ page, servers }) => {
    const turnId = 'turn_' + mode + '_stop';
    await interceptTurn(page, turnId);
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/v1/turns/*/events', async route => {
      await pending;
      await route.abort();
    });
    let attempts = 0;
    await page.route(`**/v1/turns/${turnId}/cancel`, route =>
      route.fulfill({ status: ++attempts === 1 ? 503 : 200, headers: cors, json: {} }));
    try {
      if (mode !== 'window') {
        await page.addInitScript(value => localStorage.setItem('aervox-workbench-mode', value), mode);
      }
      await page.goto(servers.webUrl);
      const input = page.locator('#aervox-composer');
      await input.fill('请帮我续写。');
      await button(page, '发送消息').click();
      await expect(button(page, '停止回复')).toBeEnabled();
      await input.fill('先不写了。');
      await button(page, '停止回复').click();
      await expect(page.locator('#aervox-composer-status')).toContainText('尚未确认停止');
      await button(page, '停止回复').click();
      const target = { window: '.window-talk', standard: '.standard-conversation', companion: '.message-panel' };
      await expect(page.locator(target[mode])).toContainText('已停止回复');
      expect(attempts).toBe(2);
      await expect(input).toHaveValue('先不写了。');
      await expect(button(page, '发送消息')).toBeEnabled();
      if (mode !== 'window') return;
      await button(page, '一起写').click();
      await expect(page.locator('.window-guide')).toContainText('已停止回复');
      await expect(button(page, '追加到稿末')).toHaveCount(0);
    } finally {
      release();
    }
  });
}

for (const mode of ['co-writing', 'companion']) {
  for (const kind of ['approval', 'question']) {
    test('reveals a pending ' + kind + ' from ' + mode, async ({ page, servers }) => {
      await page.setViewportSize({ width: 390, height: 720 });
      const turnId = 'turn_window_' + kind;
      const isQuestion = kind === 'question';
      const action = isQuestion ? 'questions/answers' : 'tool-approvals';
      const eventType = isQuestion ? 'user_question_required' : 'tool_approval_required';
      const data = isQuestion ? {
        turnId, attemptId: 'attempt_window', invocationId: 'attempt_window:1:1', step: 1,
        questions: [{ id: 'style', header: '语气', question: '想用哪种语气？', options: [
          { label: '口语', description: '像写信' }, { label: '正式', description: '像报告' },
        ] }],
      } : { approvalId: 'app_window', toolName: 'aervox_diary_write', argumentsHash: 'hash' };
      await interceptTurn(page, turnId);
      await page.route(`**/v1/turns/${turnId}/events`, route => route.fulfill({
        headers: cors, contentType: 'text/event-stream',
        body: [{ sequence: 1, eventType, data }, { sequence: 2, eventType: 'done', data: {} }]
          .map(event => 'data: ' + JSON.stringify({ turnId, payloadVersion: 1, ...event }) + '\n\n').join(''),
      }));
      let decision: unknown;
      await page.route(`**/v1/turns/${turnId}/${action}`, async route => {
        decision = route.request().postDataJSON();
        await route.fulfill({ headers: cors, status: 204 });
      });
      await page.goto(servers.webUrl);
      if (mode === 'companion') {
        await openMenu(page);
        await button(page, '桌宠').click();
        await page.locator('.side-cards').evaluate(el => { el.scrollTop = el.scrollHeight; });
        await button(page, '工具卡片').click();
        await button(page, '收起对话区域').click();
      } else {
        await button(page, '随手写').click();
        await page.getByLabel('稿件正文').fill('这是未发出的稿件。');
        await button(page, '叫小隅帮忙').click();
      }
      await page.locator('#aervox-composer').fill('帮我看看。');
      await button(page, '发送消息').click();
      if (mode === 'companion') {
        if (isQuestion) {
          await expect(page.locator('.uq-question-text')).toBeInViewport({ ratio: 1 });
          await expect(button(page, '工具卡片')).toBeDisabled();
        } else {
          await expect(button(page, '拒绝')).toBeInViewport({ ratio: 1 });
        }
        await button(page, '展开发消息输入框').click();
      } else {
        await expect(page.locator('.window-needs-action')).toHaveAttribute('data-window-scene', 'thread');
        await expect(button(page, '回到窗边')).toBeHidden();
      }
      await page.locator('#aervox-composer').fill('下一条草稿');
      await expect(button(page, '发送消息')).toBeDisabled();
      expect(decision).toBeUndefined();
      if (isQuestion) {
        await page.getByRole('button', { name: /口语.*像写信/ }).click();
        await button(page, '确认并继续').click();
        await expect.poll(() => decision).toMatchObject({ answers: [{ id: 'style', selected: ['口语'] }] });
      } else {
        await expect(button(page, '拒绝')).toBeInViewport();
        await button(page, '拒绝').click();
        await expect.poll(() => decision).toMatchObject({ approvalId: 'app_window', decision: 'denied' });
      }
      if (mode === 'companion') {
        await expect(page.locator('#aervox-composer')).toHaveValue('下一条草稿');
        await expect(page.locator('.side-cards')).toBeHidden();
      } else {
        await button(page, '一起写 ↗').click();
        await expect(page.getByLabel('稿件正文')).toHaveValue('这是未发出的稿件。');
      }
    });
  }
}

test.describe('phone browser', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148', isMobile: true, hasTouch: true });
  test('the lamp stays reachable after rotating a short or tall phone', async ({ page, servers }) => {
    await page.setViewportSize({ width: 376, height: 505 });
    await page.goto(servers.webUrl);
    const lamp = button(page, '调暗窗景');
    for (const [width, height] of [[376, 505], [844, 390], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await lamp.tap();
      await expect(lamp).toHaveAttribute('aria-pressed', 'true');
      await lamp.tap();
      await expect(lamp).toHaveAttribute('aria-pressed', 'false');
    }
  });

  test('recall keeps the lamp and navigation reachable with a running timer', async ({ page, servers }) => {
    await page.setViewportSize({ width: 376, height: 505 });
    await page.goto(servers.webUrl);
    await openMenu(page);
    await button(page, '全部工具').tap();
    await button(page, '对话回看').tap();
    async function checkNavigation() {
      const nav = await page.locator('.window-nav').boundingBox();
      const header = await page.locator('.window-header').boundingBox();
      expect(nav!.x + nav!.width).toBeLessThanOrEqual(header!.x);
      await expect(button(page, '随手写')).toBeInViewport({ ratio: 1 });
      await expect(button(page, '回到窗边')).toBeInViewport({ ratio: 1 });
    }
    await checkNavigation();
    await button(page, '专注').tap();
    await button(page, '开始专注').tap();
    await button(page, '返回').tap();
    for (const width of [320, 376, 414]) {
      await page.setViewportSize({ width, height: 505 });
      await checkNavigation();
      await button(page, '调暗窗景').tap();
      await expect(button(page, '暂停专注')).toBeInViewport({ ratio: 1 });
    }
    await button(page, '回到窗边').tap();
    await expect(page.locator('.window-studio')).toHaveAttribute('data-window-scene', 'home');
  });

  test('keeps room navigation, the standard composer and onboarding usable on a phone', async ({ page, servers }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(servers.webUrl);
    const glass = await material(page, '.composer-dock');
    const roomImage = await page.locator('.window-room').evaluate(async el => {
      const image = new Image();
      image.src = getComputedStyle(el).backgroundImage.match(/url\("([^"]+)"\)/)?.[1] ?? '';
      await image.decode();
      return image.src;
    });
    await openMenu(page);
    await button(page, '设置').tap();
    const nav = page.getByRole('navigation', { name: '设置分类' });
    const categories = nav.getByRole('button');
    await expect(categories).toHaveCount(5);
    for (const item of await categories.all()) await expect(item).toBeInViewport({ ratio: 1 });
    expect(await nav.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    await button(page, '模型服务').tap();
    const save = button(page, '保存配置');
    await save.scrollIntoViewIfNeeded();
    const model = page.locator('.settings-dialog input').filter({ visible: true }).last();
    expect((await save.boundingBox())!.y).toBeGreaterThan((await model.boundingBox())!.y);
    await button(page, '返回设置分类').tap();
    await button(page, '对话与陪伴').tap();
    await expect(page.locator('.room-settings .aervox-nav-detail')).toHaveJSProperty('scrollTop', 0);
    await button(page, '返回设置分类').tap();
    await button(page, '外观与布局').tap();
    const modes = page.getByRole('group', { name: '工作台布局' });
    await expect(modes.locator('.mode-preview')).toHaveCount(2);
    for (const preview of await modes.locator('.mode-preview').all()) {
      expect(await preview.evaluate(el => getComputedStyle(el).backgroundImage)).toContain(roomImage);
    }
    await modes.getByRole('button', { name: '标准' }).tap();
    await button(page, '关闭').tap();
    await button(page, '展开侧边栏').tap();
    expect(await material(page, '.workbench-standard-sidebar')).toEqual(glass);
    await button(page, '折叠侧边栏').tap();
    expect(await material(page, '.composer-dock')).toEqual(glass);
    const input = page.locator('#aervox-composer');
    await input.fill('保留这条消息');
    await button(page, '打开设置').tap();
    await button(page, '外观与布局').tap();
    await button(page, '打开引导').tap();
    const flow = page.locator('.window-onboarding');
    await expect(flow).toBeVisible();
    expect(await material(page, '.onboarding-panel')).toEqual(glass);
    const panel = flow.locator('.onboarding-panel');
    const character = flow.locator('.onboarding-presence');
    expect((await character.boundingBox())!.y).toBeLessThan((await panel.boundingBox())!.y);
    for (const [i, action] of ['认识彼此', '保存名字并继续', '稍后接入，保留已有配置', '返回检查'].entries()) {
      await expect(flow).toHaveAttribute('data-step', String(i + 1));
      expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
      await flow.getByRole('button', { name: action, exact: true }).tap();
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect.poll(async () => (await character.boundingBox())!.x).toBeGreaterThan(640);
    await flow.getByRole('button', { name: '退出设置' }).tap();
    await expect(input).toHaveValue('保留这条消息');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      const viewport = window.visualViewport!;
      Object.defineProperty(viewport, 'height', { value: 365, configurable: true });
      Object.defineProperty(viewport, 'offsetTop', { value: 35, configurable: true });
      viewport.dispatchEvent(new Event('resize'));
    });
    await expect.poll(async () => {
      const box = (await button(page, '发送消息').boundingBox())!;
      return box.y + box.height;
    }).toBeLessThanOrEqual(400);
  });
  test('keeps extensions in the tool directory and restores menu focus', async ({ page, servers }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(servers.webUrl);
    await openMenu(page);
    const menu = page.locator('.window-menu');
    await expect(menu).toBeInViewport({ ratio: 1 });
    await expect(menu.locator('[data-slot-name]')).toHaveCount(0);
    await menu.getByRole('button', { name: '全部工具' }).press('Escape');
    await expect(button(page, '展开菜单')).toBeFocused();
    await openMenu(page);
    await button(page, '全部工具').tap();
    await button(page, '扩展与小组件').tap();
    const extensions = page.getByRole('dialog', { name: '扩展与小组件' });
    await expect(extensions.locator('[data-slot-name="nav:menu-items"] .menu-item').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(extensions).toBeHidden();
  });
  test('tracks the keyboard viewport and restores focus when dismissing suggestions', async ({ page, servers }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(servers.webUrl);
    await button(page, '随手写').tap();
    await button(page, '叫小隅帮忙').tap();
    await expect(page.locator('.window-paper')).toHaveAttribute('inert', '');
    const input = page.locator('#aervox-composer');
    await input.fill('在手机上写下一句。');
    await page.evaluate(() => {
      const viewport = window.visualViewport!;
      Object.defineProperty(viewport, 'height', { value: 402, configurable: true });
      Object.defineProperty(viewport, 'offsetTop', { value: 52, configurable: true });
      viewport.dispatchEvent(new Event('resize'));
    });
    const send = button(page, '发送消息');
    await expect.poll(async () => {
      const box = (await send.boundingBox())!;
      return box.y + box.height;
    }).toBeLessThanOrEqual(454);
    await input.press('Escape');
    await expect(button(page, '叫小隅帮忙')).toBeFocused();
    await expect(page.locator('.window-paper')).not.toHaveAttribute('inert', '');
    await button(page, '叫小隅帮忙').click();
    await expect(input).toHaveValue('在手机上写下一句。');
  });

  test('keeps a touch timeline in bounds and a reachable composer on a short screen', async ({ page, servers }) => {
    await page.setViewportSize({ width: 360, height: 480 });
    await page.goto(servers.webUrl);
    await expect(page.locator('.mode-window.is-mobile')).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-design-system', 'material3');
    await button(page, '随手写').tap();
    await button(page, '叫小隅帮忙').tap();
    const input = page.locator('#aervox-composer');
    await input.fill('长文字\n'.repeat(40));
    await expect(input).toBeInViewport({ ratio: 1 });
    await expect(button(page, '发送消息')).toBeInViewport({ ratio: 1 });
    await button(page, '收起建议').tap();
    await button(page, '专注写作').tap();
    await expect(page.getByLabel('稿件正文')).toBeInViewport();
    await expect(button(page, '暂停专注')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  });
});
