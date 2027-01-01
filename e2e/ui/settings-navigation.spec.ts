import type { Locator, Page } from '@playwright/test';
import { expect, openWorkbench, test } from './fixtures';

test.use({ platform: 'web', loopProvider: 'replay' });

const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true });

async function checkMenu(page: Page) {
  await button(page, '展开菜单').click();
  const menu = page.locator('.window-menu');
  await expect(page.getByRole('group', { name: '主要入口' }).getByRole('button')).toHaveText(['对话', '今日', '记录', '日记']);
  await expect(button(page, '查找会话、工具和设置')).toHaveCount(1);
  await expect(menu.getByRole('group', { name: '工作台布局' })).toBeInViewport({ ratio: 1 });
  const geometry = await menu.evaluate(el => {
    const bottom = Math.max(...Array.from(el.closest('nav')!.querySelectorAll('button'))
      .filter(control => !el.contains(control)).map(control => control.getBoundingClientRect().bottom));
    return { overflow: el.scrollHeight - el.clientHeight, clearance: el.getBoundingClientRect().top - bottom };
  });
  expect(geometry.overflow).toBeLessThanOrEqual(1);
  expect(geometry.clearance).toBeGreaterThanOrEqual(4);
}

for (const [width, height] of [[376, 505], [1440, 900], [568, 320]]) {
  test('settings keep one navigation level, a reachable reminder and no empty desktop metrics at ' + width, async ({ page, servers }) => {
    await page.setViewportSize({ width, height });
    await openWorkbench(page, servers.webUrl);
    await checkMenu(page);
    await page.mouse.click(width - 4, height - 4);
    await expect(page.locator('.window-menu')).toBeHidden();
    await checkMenu(page);
    await button(page, '设置').click();
    const dialog = page.getByRole('dialog', { name: '设置', exact: true });
    const categories = dialog.getByRole('navigation', { name: '设置分类' });
    await expect(categories.getByRole('button')).toHaveText(['外观与布局', '对话与陪伴', '模型服务', '扩展与连接', '主动智能'], { useInnerText: true });
    await button(categories, '主动智能').click();
    const reminder = dialog.getByRole('switch', { name: '今日提示' });
    await expect(reminder).toBeChecked();
    await expect(dialog.locator('.settings-page-switcher, .proactive-summary-grid')).toHaveCount(0);
    const banner = dialog.locator('.proactive-status-banner');
    await expect(banner).toBeInViewport({ ratio: 1 });
    await expect(banner).toContainText('仅桌面端');
    const prompt = dialog.locator('.proactive-reminder-row');
    const gap = (await banner.boundingBox())!.y - await prompt.evaluate(el => el.getBoundingClientRect().bottom);
    expect(gap).toBeGreaterThanOrEqual(8);
    await reminder.click();
    await expect(reminder).not.toBeChecked();
    if (width <= 760) {
      await expect(categories).toBeHidden();
      await page.keyboard.press('Escape');
      await expect(button(categories, '主动智能')).toBeFocused();
    }
    await button(dialog, '关闭').click();
    await page.reload();
    await button(page, '展开菜单').click();
    await button(page.locator('.window-menu'), '查找会话、工具和设置').click();
    await page.getByLabel('搜索功能、项目或会话').fill('提醒与权限');
    await button(page.locator('.palette-results'), '主动智能').click();
    await expect(reminder).not.toBeChecked();
    if (width <= 760) {
      await expect(button(dialog, '返回设置分类')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(button(categories, '主动智能')).toBeFocused();
    }
  });
}

test('compact companion and standard modes share reachable primary destinations and tools', async ({ page, servers }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openWorkbench(page, servers.webUrl);
  await button(page, '展开菜单').click();
  await button(page, '桌宠').click();
  await expect(page.locator('.mode-companion')).toBeVisible();
  await checkMenu(page);
  await button(page, '标准').click();
  await button(page, '展开侧边栏').click();
  const sidebar = page.locator('.workbench-standard-sidebar');
  await expect(sidebar.getByRole('group', { name: '主要入口' }).getByRole('button')).toHaveText(['对话', '今日', '记录', '日记']);
  await expect(button(sidebar, '全部工具')).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(button(sidebar, '全部工具')).toBeInViewport({ ratio: 1 });
  await expect(button(sidebar, '设置')).toBeInViewport({ ratio: 1 });
  await button(sidebar, '设置').click();
  await expect(sidebar).toHaveAttribute('inert', '');
  await button(page, '主动智能').click();
  await expect(page.getByRole('switch', { name: '今日提示' })).toBeInViewport({ ratio: 1 });
});

test('on a small phone the extension manager has one tab row and catalog actions never squeeze the model name', async ({ page, servers }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openWorkbench(page, servers.webUrl);
  await button(page, '展开菜单').click();
  await button(page, '设置').click();
  const dialog = page.locator('.room-settings');
  await button(dialog, '扩展与连接').click();
  await expect(dialog.getByRole('group', { name: '扩展功能分类' })).toBeVisible();
  await expect(dialog.locator('.settings-page-switcher')).toHaveCount(0);
  const title = dialog.locator('.header-text strong');
  expect(await title.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await button(dialog, '机器人连接').click();
  await expect(dialog.locator('.bot-panel')).toBeVisible();
  await button(dialog, '扩展插件').click();
  await expect(dialog.locator('.plugin-manager')).toBeVisible();
  await button(dialog, '返回设置分类').click();
  await button(dialog, '模型服务').click();
  await button(dialog, '本地模型').click();
  const row = dialog.locator('.mr-catalog-row').first();
  await expect(row).toBeInViewport({ ratio: 1 });
  const name = row.locator('.mr-catalog-name');
  expect(await name.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  const bottom = await name.evaluate(el => el.getBoundingClientRect().bottom);
  expect((await row.locator('.mr-catalog-download').boundingBox())!.y).toBeGreaterThan(bottom);
  await button(dialog, '精选模型').click();
  await expect(row).toBeHidden();
});
