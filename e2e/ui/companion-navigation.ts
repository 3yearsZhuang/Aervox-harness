import { expect, type Page } from '@playwright/test';

export async function companionTabs(page: Page) {
  const tabs = page.getByRole('tablist', { name: '卡片切换' });
  await expect(tabs.getByRole('tab')).toHaveCount(4);
  const current = await tabs.getByRole('tab', { name: '切换到今日' }).count() > 0;
  return { tabs, current };
}

/** The separately versioned companion plugin also ships a previous four-card layout. */
export async function visitCompanion(page: Page, destination: '今日' | '日记' | '记录' | '接着上次') {
  await expect(page.locator('.proactive-companion')).toBeVisible();
  const material = await page.locator('html').getAttribute('data-design-system') === 'material3';
  if (material) {
    const { tabs, current } = await companionTabs(page);
    const card = !current ? '工具' : destination === '接着上次' ? '记录' : destination;
    await tabs.getByRole('tab', { name: '切换到' + card, exact: true }).click();
    if (current) {
      if (destination === '今日') await page.locator('.pc-today-learning').click();
      if (destination === '记录') await page.getByRole('button', { name: '会话列表', exact: true }).click();
      if (destination === '接着上次') await page.getByRole('button', { name: '回看当前对话', exact: true }).click();
      return;
    }
  }
  await page.getByRole('navigation', { name: '首页入口' }).getByRole('button', { name: new RegExp('^' + destination) }).click();
}
