import { test, expect } from './fixtures';

export function registerOnboardingTests(platform: 'web' | 'mobile') {
  test.use({ onboarding: true, platform });
  test('completes shared first-run setup and replays without overwriting unsaved names', async ({ page, servers }) => {
    // This case exercises the Live2D owner's lifetime across a settings replay.
    if (platform === 'web') await page.addInitScript(() => localStorage.setItem('aervox-workbench-mode', 'companion'));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(servers.webUrl);
    const flow = page.locator('.onboarding');
    await expect(flow).toBeVisible();
    await expect(flow.locator('.aervox-companion-avatar')).toHaveAttribute('data-model-id', 'mizuki-default');
    await expect(flow.locator('.aervox-live2d-pet')).toHaveAttribute('data-status', 'ready', { timeout: 45000 });
    await flow.getByRole('button', { name: '认识彼此', exact: true }).click();
    await flow.getByLabel('角色的名字', { exact: true }).fill('小晴');
    await flow.getByLabel('我该怎么称呼你', { exact: true }).fill('阿年');
    await flow.getByRole('button', { name: '保存名字并继续', exact: true }).click();
    await page.setViewportSize({ width: 320, height: 568 });
    const provider = flow.getByRole('combobox', { name: '服务提供商', exact: true });
    await expect.poll(async () => (await provider.boundingBox())?.height).toBeGreaterThanOrEqual(48);
    const skip = flow.getByRole('button', { name: '稍后接入，保留已有配置', exact: true });
    await skip.scrollIntoViewIfNeeded();
    await expect(skip).toBeInViewport({ ratio: 1 });
    await skip.click();
    await expect(flow.locator('[data-aervox-button]').filter({ hasText: '开始相处' })).toBeInViewport({ ratio: 1 });
    await flow.getByRole('button', { name: '开始相处', exact: true }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(flow).toHaveCount(0);
    await page.reload();
    await expect(flow).toHaveCount(0);
    await expect(page.locator('.aervox-live2d-pet')).toHaveAttribute('data-status', 'ready', { timeout: 45000 });
    const apiOwner = await page.evaluateHandle(() => (window as Window & { aervoxLive2D?: unknown }).aervoxLive2D);
    expect(await apiOwner.evaluate(owner => Boolean(owner))).toBe(true);
    const composer = page.getByRole('textbox').first();
    await composer.fill('尚未发送的原会话草稿');
    const composerElement = await composer.elementHandle();
    expect(await page.evaluate(() => localStorage.getItem('aervox.onboarding.completed.v1'))).toBe('true');
    const settingsButton = page.getByRole('button', { name: '打开设置', exact: true });
    if (await settingsButton.isVisible().catch(() => false)) {
      await settingsButton.click();
    } else {
      await page.getByRole('button', { name: '展开菜单', exact: true }).click();
      await page.locator('.window-menu').getByRole('button', { name: '设置', exact: true }).click();
    }
    if (platform === 'web') {
      await page.getByRole('dialog', { name: '设置', exact: true }).getByRole('navigation', { name: '设置分类' }).getByRole('button', { name: '外观与布局', exact: true }).click();
      await page.getByRole('group', { name: '设置页面' }).getByRole('button', { name: '外观', exact: true }).click();
    }
    await page.getByRole('button', { name: '打开引导', exact: true }).click();
    await expect(page.getByRole('dialog', { name: '设置', exact: true })).toBeHidden();
    await expect(flow).toBeVisible();
    const sessionWrites: string[] = [];
    const recordSessionWrites = (request: { method(): string; url(): string }) => {
      if (request.method() === 'POST' && new URL(request.url()).pathname === '/v1/sessions') sessionWrites.push(request.url());
    };
    page.on('request', recordSessionWrites);
    for (const modifier of ['Control', 'Meta']) {
      await page.keyboard.press(`${modifier}+k`);
      await page.keyboard.press(`${modifier}+n`);
    }
    await expect(page.getByLabel('搜索功能、项目或会话', { exact: true })).toBeHidden();
    expect(sessionWrites).toEqual([]);
    page.off('request', recordSessionWrites);
    await flow.getByRole('button', { name: '认识彼此', exact: true }).click();
    await flow.getByLabel('角色的名字', { exact: true }).fill('未保存名字');
    await flow.getByRole('button', { name: '退出设置', exact: true }).click();
    await expect(flow).toHaveCount(0);
    await expect(composer).toHaveValue('尚未发送的原会话草稿');
    expect(await composer.evaluate((element, original) => element === original, composerElement)).toBe(true);
    expect(await page.evaluate(owner => (window as Window & { aervoxLive2D?: unknown }).aervoxLive2D === owner, apiOwner)).toBe(true);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('aervox-settings') || '{}'))).toMatchObject({ companionName: '小晴', userAddress: '阿年' });
  });

  test('keeps setup actions reachable when a phone rotates or the keyboard resizes only the visual viewport', async ({ page, servers }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(servers.webUrl);
    const flow = page.locator('.window-onboarding');
    const next = flow.getByRole('button', { name: '认识彼此', exact: true });
    const sizes = [[320, 568], [320, 681], [320, 360], [390, 385], [568, 320], [760, 380], [844, 390]];
    await expect(flow.locator('.aervox-live2d-pet')).toHaveAttribute('data-status', 'ready', { timeout: 45_000 });
    const resize = async (width: number, height: number) => {
      await page.setViewportSize({ width, height });
      await expect.poll(() => flow.evaluate(el => el.clientHeight)).toBe(height);
      expect(await flow.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      const panel = await flow.locator('.onboarding-panel').boundingBox();
      const avatar = await flow.locator('.onboarding-presence').boundingBox();
      if (width >= 550) expect(panel!.x + panel!.width).toBeLessThanOrEqual(avatar!.x);
      else expect(avatar!.y + avatar!.height).toBeLessThanOrEqual(panel!.y);
    };
    for (const [width, height] of sizes) {
      await resize(width, height);
      await expect(next).toBeInViewport({ ratio: 1 });
    }
    await next.click();
    const name = flow.getByLabel('角色的名字', { exact: true });
    const address = flow.getByLabel('我该怎么称呼你', { exact: true });
    // Material's inner button wraps just the label. The host owns the touch target.
    const save = flow.locator('[data-aervox-button]').filter({ hasText: '保存名字并继续' });
    await name.fill('小晴');
    await address.fill('映月');
    for (const [width, height] of sizes) {
      await resize(width, height);
      for (const element of [name, address, save]) await expect(element).toBeInViewport({ ratio: 1 });
    }
    await resize(390, 844);
    await address.focus();
    await page.evaluate(() => {
      Object.defineProperty(window.visualViewport!, 'height', { configurable: true, value: 385 });
      window.visualViewport!.dispatchEvent(new Event('resize'));
    });
    await expect.poll(() => flow.evaluate(el => el.clientHeight)).toBe(385);
    await expect(address).toBeFocused();
    for (const element of [name, address, save]) {
      const box = await element.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(48);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(385);
      expect(await element.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return [rect.top + 4, rect.bottom - 4].every(y => el.contains(document.elementFromPoint(rect.left + rect.width / 2, y)));
      })).toBe(true);
    }
    await page.evaluate(() => {
      Reflect.deleteProperty(window.visualViewport!, 'height');
      window.visualViewport!.dispatchEvent(new Event('resize'));
    });
    await expect.poll(() => flow.evaluate(el => el.clientHeight)).toBe(844);
    await expect(name).toHaveValue('小晴');
    await expect(address).toHaveValue('映月');
    await expect(save).toBeInViewport({ ratio: 1 });
  });

  test('shows the avatar retry action on a short screen and preserves the name while retrying', async ({ page, servers }) => {
    const modelRoute = '**/live2d/mizuki/mizuki.model3.json';
    await page.setViewportSize({ width: 320, height: 360 });
    await page.route(modelRoute, route => route.abort('failed'));
    await page.goto(servers.webUrl);
    const flow = page.locator('.window-onboarding');
    const retry = flow.getByRole('button', { name: '重试加载', exact: true });
    await expect(retry).toBeInViewport({ ratio: 1 });
    await flow.getByRole('button', { name: '认识彼此', exact: true }).click();
    const name = flow.getByLabel('角色的名字', { exact: true });
    await name.fill('小晴');
    await page.setViewportSize({ width: 568, height: 320 });
    await expect(retry).toBeInViewport({ ratio: 1 });
    await page.unroute(modelRoute);
    await retry.click();
    await expect(flow.locator('.aervox-live2d-pet')).toHaveAttribute('data-status', 'ready', { timeout: 45_000 });
    await expect(name).toHaveValue('小晴');
    await expect(flow.getByRole('button', { name: '保存名字并继续' })).toBeInViewport({ ratio: 1 });
  });
}
