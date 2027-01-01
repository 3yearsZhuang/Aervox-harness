import type { Page } from '@playwright/test';
import { expect, openWorkbench, test } from './fixtures';

test.use({ platform: 'web', loopProvider: 'replay' });

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('the short window menu fits and opens the same focus scene as the title bar', async ({ page, servers }) => {
  await page.setViewportSize({ width: 376, height: 505 });
  await openWorkbench(page, servers.webUrl);
  await button(page, '展开菜单').click();
  const menu = page.locator('.window-menu');
  await expect(menu.locator('.workbench-destinations button')).toHaveText(['对话', '今日', '记录', '日记']);
  await expect(menu.getByRole('group', { name: '工作台布局' })).toBeVisible();
  expect(await menu.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await menu.getByRole('button', { name: '全部工具', exact: true }).click();
  const input = page.getByLabel('搜索功能、项目或会话');
  await input.fill('番茄钟');
  await expect(page.locator('.palette-row')).toHaveCount(1);
  await input.press('Enter');
  const focus = page.locator('.window-focus');
  await expect(focus).toHaveAttribute('data-status', 'idle');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(button(page, '60 分钟')).toBeInViewport({ ratio: 1 });
  await button(page, '60 分钟').click();
  await button(page, '返回').click();
  await button(page, '专注').click();
  await expect(page.getByRole('timer')).toHaveAttribute('aria-label', '60:00');
  await button(page, '开始专注').click();
  await button(page, '暂停专注').click();
  await expect(button(page, '继续专注')).toBeVisible();
  await button(page, '专注写作').click();
  await expect(page.locator('.focus-control')).toHaveAttribute('data-status', 'running');
  await button(page, '查看专注计时').click();
  await button(page, '重置专注计时').click();
  await expect(focus).toHaveAttribute('data-status', 'idle');
  await button(page, '返回').click();
  await expect(page.locator('.window-studio')).toHaveAttribute('data-window-scene', 'writing');
});

test('one round follows the learning card, narrow companion, standard and window layouts without sending a turn', async ({ page, servers }) => {
  const turns: string[] = [];
  page.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/turns')) turns.push(request.url());
  });
  const start = new Date('2026-09-21T10:00:00Z');
  await page.clock.setFixedTime(start);
  async function advance(seconds: number) {
    await page.clock.setFixedTime(new Date(start.getTime() + seconds * 1000));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  }
  await page.addInitScript(() => {
    localStorage.setItem('aervox-workbench-mode', 'companion');
    localStorage.setItem('aervox-settings', JSON.stringify({ timerMinutes: 15 }));
  });
  await openWorkbench(page, servers.webUrl);
  await button(page, '展开菜单').click();
  await button(page, '全部工具').click();
  await button(page, '扩展与小组件').click();
  const mode = page.getByRole('switch', { name: /引导式学习|专注模式/ });
  await expect(mode).toBeVisible();
  if ((await mode.getAttribute('aria-label'))?.startsWith('开启')) await mode.click();
  await page.keyboard.press('Escape');
  const study = page.locator('.focus-study-card-actions');
  const panel = page.locator('.timer-panel');
  const control = page.locator('.focus-control');
  await study.getByRole('button', { name: '开始专注' }).click();
  await expect(panel).toHaveAttribute('data-status', 'running');
  await advance(40);
  await expect(panel).toContainText('14:20');
  await page.keyboard.press('Escape');
  await study.getByRole('button', { name: '查看计时' }).click();
  await expect(panel).toContainText('14:20');
  await panel.getByRole('button', { name: '暂停专注' }).click();
  await advance(60);
  await expect(panel).toHaveAttribute('data-status', 'paused');
  await expect(panel).toContainText('14:20');
  await page.keyboard.press('Escape');
  await expect(page.locator('.side-card:has(.timer-card-ops) .side-card-summary')).toContainText('已暂停 · 14:20');
  for (const width of [320, 376, 768]) {
    await page.setViewportSize({ width, height: 505 });
    const nav = await page.locator('.window-nav').boundingBox();
    const actions = await page.locator('.floating-top-actions').boundingBox();
    expect(nav!.x + nav!.width).toBeLessThanOrEqual(actions!.x);
    await expect(control).toBeInViewport({ ratio: 1 });
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await study.getByRole('button', { name: '继续专注' }).click();
  await expect(panel).toHaveAttribute('data-status', 'running');
  await page.keyboard.press('Escape');
  await button(page, '展开菜单').click();
  await button(page, '标准').click();
  await advance(70);
  await expect(page.locator('.standard-topbar .focus-control')).toContainText('14:10');
  await button(page, '查看专注计时').click();
  await panel.getByRole('button', { name: '暂停专注' }).click();
  await page.setViewportSize({ width: 320, height: 460 });
  await expect(panel.getByRole('button', { name: '继续专注' })).toBeInViewport({ ratio: 1 });
  await panel.getByRole('button', { name: '继续专注' }).click();
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1366, height: 768 });
  await button(page, '切换工作台布局').click();
  await page.getByRole('menuitem', { name: '桌宠', exact: true }).click();
  await button(page, '展开菜单').click();
  await button(page, '窗边').click();
  await advance(920);
  await expect(control).toHaveAttribute('data-status', 'complete');
  await button(page, '查看专注计时').click();
  await expect(page.locator('.window-focus')).toContainText('休息一下');
  await button(page, '再来一轮').click();
  await expect(page.getByRole('timer')).toHaveAttribute('aria-label', '15:00');
  expect(turns).toEqual([]);
});

test('the dial supports keyboard selection, drag and a reset without dropping the selected duration', async ({ page, servers }) => {
  await page.addInitScript(() => { localStorage.setItem('aervox-workbench-mode', 'standard'); });
  await openWorkbench(page, servers.webUrl);
  await button(page, '专注').click();
  const panel = page.locator('.timer-panel');
  await expect(panel).toHaveAttribute('data-status', 'idle');
  await panel.getByRole('button', { name: '开始专注' }).click();
  await expect(panel).toHaveAttribute('data-status', 'running');
  await panel.getByRole('button', { name: '重置' }).click();
  const dial = panel.getByRole('slider', { name: '专注时长' });
  await dial.press('Home');
  await expect(dial).toHaveAttribute('aria-valuenow', '1');
  await dial.press('ArrowUp');
  await expect(dial).toHaveAttribute('aria-valuetext', '2 分钟');
  const box = (await dial.boundingBox())!;
  await page.mouse.move(box.x + box.width * .9, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * .9);
  await page.mouse.up();
  await expect(dial).toHaveAttribute('aria-valuenow', '30');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('aervox-settings')!).timerMinutes)).toBe(30);
  await panel.getByRole('button', { name: '开始专注' }).click();
  await panel.getByRole('button', { name: '重置' }).click();
  await expect(dial).toHaveAttribute('aria-valuenow', '30');
});
