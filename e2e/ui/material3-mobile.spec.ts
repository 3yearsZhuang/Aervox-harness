import { companionTabs } from './companion-navigation';
import { test, expect, openWorkbench } from './fixtures';

test.use({ platform: 'mobile' });
test.setTimeout(60_000);

test('phone tabs share the composer glass, stay reachable above the keyboard and preserve a draft', async ({ page, servers }) => {
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(servers.webUrl);
  const input = page.locator('.pc-whisper-input textarea');
  const draft = '明天想继续聊的事';
  await input.fill(draft);
  const tab = (name: string) => page.getByRole('tab', { name: '切换到' + name, exact: true });
  const deck = page.locator('.pc-deck-track');
  const box = (await deck.boundingBox())!;
  const y = Math.round(box.y + box.height / 2);
  // Swipe on the scrollable card itself, then use the four named targets.
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 320, y }] });
  for (let x = 300; x >= 60; x -= 20) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => deck.evaluate(el => Math.round(el.scrollLeft / el.clientWidth))).toBeGreaterThan(0);
  await expect(tab('对话')).toHaveAttribute('aria-selected', 'false');
  const { current } = await companionTabs(page);
  const order = current ? ['对话', '今日', '记录', '日记'] : ['对话', '会话', '工具', '日记'];
  for (const name of [...order.slice(1), '对话']) {
    const target = tab(name);
    await expect(target).toBeInViewport({ ratio: 1 });
    if (current) await expect(target).toHaveText(name);
    else expect(await target.evaluate(el => getComputedStyle(el, '::before').content)).toContain(name);
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    await target.click();
    const index = order.indexOf(name);
    await expect.poll(() => deck.evaluate((el, i) => {
      const card = el.children[i]!;
      return Math.abs(card.getBoundingClientRect().left - el.getBoundingClientRect().left);
    }, index)).toBeLessThan(1);
    await expect(target).toHaveAttribute('aria-selected', 'true');
    await expect(input).toHaveValue(draft);
  }
  await page.setViewportSize({ width: 320, height: 360 });
  await expect(page.locator('.pc-stage')).toBeHidden();
  await expect(page.locator('.pc-deck-dots')).toBeInViewport({ ratio: 1 });
  await expect(input).toBeInViewport({ ratio: 1 });
  await expect(input).toHaveValue(draft);
  for (const value of ['no-preference', 'reduce']) {
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value }] });
    const panels = page.locator('.pc-dialogue-box, .pc-whisper-input');
    await expect(panels).toHaveCount(5);
    const glass = await panels.evaluateAll(els => els.map(el => {
      const style = getComputedStyle(el);
      return [style.backgroundImage, style.backgroundColor, style.backdropFilter, style.borderTopColor];
    }));
    expect(glass.slice(0, 4)).toEqual(Array(4).fill(glass[4]));
    expect(glass[4]![2]).toBe(value === 'reduce' ? 'none' : 'blur(18px)');
    if (value === 'reduce') expect(glass[4]![1]).toBe('rgb(40, 59, 76)');
  }
});

test('keeps the tablet character in the left third and the same glass deck and draft on the right', async ({ page, servers }, testInfo) => {
  await page.setViewportSize({ width: 1069, height: 620 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(servers.webUrl);
  const input = page.locator('.pc-whisper-input textarea');
  await input.fill('窗口变化后仍保留的草稿');
  const { tabs, current } = await companionTabs(page);
  const toolsTab = tabs.getByRole('tab', { name: current ? '切换到今日' : '切换到工具', exact: true });
  await toolsTab.click();
  for (const viewport of [{ width: 1069, height: 620 }, { width: 668, height: 1040 }, { width: 731, height: 360 }]) {
    await page.setViewportSize(viewport);
    await expect(toolsTab).toHaveAttribute('aria-selected', 'true');
    await expect(input).toHaveValue('窗口变化后仍保留的草稿');
    const stage = (await page.locator('.pc-stage').boundingBox())!;
    const deck = (await page.locator('.pc-deck-track').boundingBox())!;
    const composer = (await page.locator('.pc-whisper-input').boundingBox())!;
    expect(stage.width).toBeCloseTo(viewport.width / 3, 0);
    expect(deck.x).toBeGreaterThanOrEqual(stage.x + stage.width);
    expect(composer.x).toBeGreaterThanOrEqual(stage.x + stage.width);
    expect(deck.y + deck.height).toBeLessThanOrEqual(composer.y);
    for (const button of await page.locator('.pc-deck-box--tools .pc-home-entry').all()) {
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 1 });
      expect(await button.evaluate(el => {
        const box = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      })).toBe(true);
    }
    await expect(input).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.pc-deck-box--tools')).toHaveCSS('backdrop-filter', 'blur(18px)');
    await page.screenshot({ path: testInfo.outputPath(`split-${viewport.width}-${viewport.height}.png`) });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(input).toHaveValue('窗口变化后仍保留的草稿');
  const stage = (await page.locator('.pc-stage').boundingBox())!;
  expect(stage.width).toBeGreaterThan(350);
});

test('keeps rejected-message recovery inside the dialogue and the mobile composer clear', async ({ page, servers }, testInfo) => {
  await page.setViewportSize({ width: 411, height: 838 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const cors = { 'Access-Control-Allow-Origin': '*' };
  let submissions = 0;
  await page.route('**/v1/sessions/*/turns', async route => {
    submissions++;
    await route.fulfill(submissions === 1
      ? { status: 503, headers: cors, contentType: 'application/problem+json', body: JSON.stringify({ status: 503, title: '暂时无法接收消息' }) }
      : { headers: cors, contentType: 'application/json', body: JSON.stringify({ turnId: 'turn_visible_retry' }) });
  });
  await page.route('**/v1/turns/turn_visible_retry/events', route => route.fulfill({ contentType: 'text/event-stream', headers: cors,
    body: [
      { turnId: 'turn_visible_retry', sequence: 1, eventType: 'delta', payloadVersion: 1, data: { text: '已收到保留的草稿。' } },
      { turnId: 'turn_visible_retry', sequence: 2, eventType: 'done', payloadVersion: 1, data: {} },
    ].map(event => `data: ${JSON.stringify(event)}\n\n`).join(''),
  }));
  await page.goto(servers.webUrl);
  await expect(page.locator('.pc-content > .pc-home-nav')).toHaveCount(0);
  const { tabs, current } = await companionTabs(page);
  const toolsTab = tabs.getByRole('tab', { name: current ? '切换到今日' : '切换到工具', exact: true });
  await toolsTab.click();
  const homeActions = page.locator('.pc-deck-box--tools .pc-home-entry');
  await expect(homeActions).toHaveCount(current ? 1 : 4);
  for (const button of await homeActions.all()) await expect(button).toBeInViewport({ ratio: 1 });
  await page.getByRole('tab', { name: '切换到对话', exact: true }).click();
  const draft = '保留这段未提交的多行草稿。\n连接恢复后再继续发送。\n第三行仍然属于原草稿。\n第四行也不能丢失。\n第五行需要在编辑框内滚动。\n最后一行保持完整。';
  const input = page.locator('.pc-whisper-input textarea');
  await input.fill(draft);
  await page.getByRole('button', { name: '发送', exact: true }).click();
  const feedback = page.locator('.pc-feedback');
  const retry = feedback.locator('.pc-retry');
  await expect(feedback).toContainText('未能收到回复，请重试。');
  await expect(page.locator('.pc-dialogue-box .pc-feedback')).toHaveCount(1);
  await expect(page.locator('.proactive-companion > .pc-mobile-feedback')).toHaveCount(0);
  await expect(page.locator('.pc-whisper-input .pc-whisper-label, .pc-whisper-input .pc-attachment-chip')).toHaveCount(0);
  await expect(input).toHaveValue(draft);
  const expectControlsInView = async () => {
    await expect(feedback).toBeInViewport({ ratio: 1, timeout: 5000 });
    await expect(retry).toBeInViewport({ ratio: 1 });
    await expect(input).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: '发送', exact: true })).toBeInViewport({ ratio: 1 });
    const visible = await page.evaluate(() => ({
      top: window.visualViewport?.offsetTop ?? 0,
      bottom: (window.visualViewport?.offsetTop ?? 0) + (window.visualViewport?.height ?? window.innerHeight),
    }));
    for (const control of [feedback, retry, input, page.getByRole('button', { name: '发送', exact: true })]) {
      const bounds = (await control.boundingBox())!;
      expect(bounds.y).toBeGreaterThanOrEqual(visible.top - 1);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(visible.bottom + 1);
    }
    expect(await page.locator('.pc-content').evaluate(el => el.scrollTop)).toBe(0);
    expect(await retry.evaluate(el => {
      const box = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    })).toBe(true);
  };
  for (const viewport of [{ width: 411, height: 838 }, { width: 320, height: 568 }, { width: 320, height: 360 }, { width: 731, height: 360 }, { width: 1069, height: 400 }, { width: 1052, height: 300 }]) {
    await page.setViewportSize(viewport);
    await expectControlsInView();
    if (viewport.width >= 600) {
      const stage = (await page.locator('.pc-stage').boundingBox())!;
      expect(stage.width).toBeCloseTo(viewport.width / 3, 0);
      expect((await retry.boundingBox())!.x).toBeGreaterThanOrEqual(stage.x + stage.width);
      expect((await page.locator('.pc-feedback-copy').boundingBox())!.height).toBeGreaterThanOrEqual(24);
    }
    await page.screenshot({ path: testInfo.outputPath(`feedback-${viewport.width}-${viewport.height}.png`) });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport!, 'height', { configurable: true, value: 400 });
    window.visualViewport!.dispatchEvent(new Event('resize'));
  });
  await expect(page.locator('.proactive-companion')).toHaveClass(/pc-viewport--short/);
  await expectControlsInView();
  await page.screenshot({ path: testInfo.outputPath('mobile-feedback-visible.png') });
  await retry.click();
  await expect.poll(() => submissions).toBe(2);
  await expect(page.locator('.pc-dialogue-text')).toContainText('已收到保留的草稿。');
  await expect(feedback).toHaveCount(0);
  await expect(page.locator('.proactive-companion > .pc-mobile-feedback')).toHaveCount(0);
  await expect(input).toHaveValue('');
});

  test('uses the actual Material components in both themes and keeps short-screen IME input and dialog focus usable', async ({ page, servers }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(servers.webUrl, { timeout: 90_000 });
    await expect(page.locator('html')).toHaveAttribute('data-design-system', 'material3');
    await expect(page.locator('.proactive-companion')).toHaveAttribute('data-design-system', 'material3');
    for (const surface of ['.pc-dialogue-box', '.pc-whisper-input']) {
      await expect(page.locator(surface).first()).toHaveCSS('background-image', /linear-gradient/);
      await expect(page.locator(surface).first()).toHaveCSS('backdrop-filter', 'blur(18px)');
    }
    await expect.poll(() => page.locator('.pc-whisper-input md-filled-button').evaluate(el => el.matches(':defined') && Boolean(el.shadowRoot?.querySelector('button')))).toBe(true);
    await expect(page.locator('.pc-header md-icon-button').first()).toHaveCSS('height', '48px');
    const lightSurface = await page.locator('html').evaluate(el => getComputedStyle(el).getPropertyValue('--md-sys-color-surface').trim());
    await expect(page.locator('.pc-dialogue-text')).toContainText('想聊什么，直接告诉我。');
    const character = (await page.locator('.pc-pet-wrap').boundingBox())!;
    const dialogue = (await page.locator('.pc-dialogue').boundingBox())!;
    // ADR-022 mobile contract: the character is enlarged past its visible window
    // (the stage clips it), and the dialogue sits in the lower part of that stage,
    // deliberately overlapping the character's lower body instead of below it.
    const stage = (await page.locator('.pc-stage').boundingBox())!;
    expect(character.height).toBeGreaterThanOrEqual(500);
    expect(dialogue.y).toBeLessThan(character.y + character.height);
    expect(dialogue.y).toBeGreaterThan(stage.y + stage.height * .55);
    expect(dialogue.y).toBeGreaterThan(character.y + character.height * .4);
    const composer = (await page.locator('.pc-whisper-input').boundingBox())!;
    expect(dialogue.y + dialogue.height).toBeLessThanOrEqual(composer.y + 1);
    expect(composer.y + composer.height).toBeLessThanOrEqual(845);
    expect(await page.locator('.pc-dialogue').evaluate(el => {
      const box = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + 40));
    })).toBe(true);
    await page.screenshot({ path: '/tmp/aervox-material3-light.png', fullPage: true });
    await page.locator('.pc-whisper-input textarea').click();
    const input = page.locator('.pc-whisper-input textarea');
    await expect(input).toBeFocused();
    await input.fill('中文输入草稿');
    await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true, keyCode: 229 });
    await expect(input).toHaveValue('中文输入草稿');
    await page.setViewportSize({ width: 320, height: 360 });
    await expect(page.locator('.pc-stage')).toBeHidden();
    await expect(page.locator('.pc-dialogue')).toHaveCSS('margin-block-start', '0px');
    await expect.poll(async () => (await page.locator('.pc-dialogue').boundingBox())!.y - (await page.locator('.pc-content').boundingBox())!.y).toBeGreaterThanOrEqual(0);
    await expect.poll(async () => { const bounds = await page.locator('.pc-whisper-input').boundingBox(); return bounds!.y + bounds!.height; }).toBeLessThanOrEqual(361);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
    await page.screenshot({ path: '/tmp/aervox-material3-short.png', fullPage: true });
    // A software keyboard may shrink visualViewport without changing CSS height.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      Object.defineProperty(window.visualViewport!, 'height', { configurable: true, value: 400 });
      window.visualViewport!.dispatchEvent(new Event('resize'));
    });
    await expect(page.locator('.proactive-companion')).toHaveClass(/pc-viewport--short/);
    await expect(page.locator('.pc-stage')).toBeHidden();
    await expect(page.locator('.pc-dialogue')).toHaveCSS('margin-block-start', '0px');
    await expect.poll(async () => (await page.locator('.pc-dialogue').boundingBox())!.y - (await page.locator('.pc-content').boundingBox())!.y).toBeGreaterThanOrEqual(0);
    await page.evaluate(() => {
      Reflect.deleteProperty(window.visualViewport!, 'height');
      window.visualViewport!.dispatchEvent(new Event('resize'));
    });
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 844 });
    const settings = page.getByRole('button', { name: '打开设置', exact: true });
    await settings.click();
    const dialog = page.getByRole('dialog', { name: '设置', exact: true });
    await expect(dialog).toBeVisible();
    await expect(page.locator('md-dialog.mobile-settings-dialog')).toHaveCount(1);
    const dialogContent = page.locator('md-dialog.mobile-settings-dialog');
    await expect.poll(() => dialogContent.evaluate(el => (el as HTMLElement & { quick: boolean }).quick)).toBe(true);
    const baseUrl = dialogContent.getByRole('textbox', { name: '服务基址', exact: true });
    await baseUrl.fill('https://example.invalid/v1');
    await dialogContent.getByRole('tab', { name: '角色', exact: true }).click();
    await dialogContent.getByRole('tab', { name: '模型服务', exact: true }).click();
    await expect(baseUrl).toHaveValue('https://example.invalid/v1');
    await page.screenshot({ path: '/tmp/aervox-material3-settings.png', fullPage: true });
    await dialogContent.evaluate(el => {
      const counts = { close: 0, closed: 0 };
      (window as unknown as { dialogLifecycle: typeof counts }).dialogLifecycle = counts;
      el.addEventListener('close', () => counts.close++);
      el.addEventListener('closed', () => counts.closed++);
    });
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as unknown as { dialogLifecycle: { close: number; closed: number } }).dialogLifecycle)).toEqual({ close: 1, closed: 1 });
    await expect(settings).toBeFocused();
    await page.evaluate(() => { localStorage.setItem('aervox-theme', 'dark'); document.documentElement.dataset.theme = 'dark'; });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect.poll(() => page.locator('html').evaluate(el => getComputedStyle(el).getPropertyValue('--md-sys-color-surface').trim())).not.toBe(lightSurface);
    await expect.poll(() => page.locator('.pc-today-learning, .pc-home-nav .pc-home-entry:nth-child(2)').first().evaluate(el => {
      // Compare against the computed token instead of merely "different from light".
      const expected = document.createElement('div');
      expected.style.backgroundColor = 'var(--md-sys-color-surface-container)';
      document.body.append(expected);
      const settled = getComputedStyle(el).backgroundColor === getComputedStyle(expected).backgroundColor;
      expected.remove(); return settled;
    })).toBe(true);
    await page.screenshot({ path: '/tmp/aervox-material3-dark.png', fullPage: true, animations: 'disabled' });
  });


test('follows the system theme until a user chooses an explicit theme', async ({ page, servers }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(servers.webUrl);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.evaluate(() => { localStorage.setItem('aervox-theme', 'light'); document.documentElement.dataset.theme = 'light'; });
  const chosenSurface = await page.locator('html').evaluate(el => getComputedStyle(el).getPropertyValue('--md-sys-color-surface').trim());
  await page.emulateMedia({ colorScheme: 'light' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.locator('html').evaluate(el => getComputedStyle(el).getPropertyValue('--md-sys-color-surface').trim())).toBe(chosenSurface);
  await page.evaluate(() => localStorage.removeItem('aervox-theme'));
  await page.emulateMedia({ colorScheme: 'light' });
  await openWorkbench(page, servers.webUrl);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => localStorage.getItem('aervox-theme'))).toBeNull();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: '打开设置' }).click();
  const settings = page.locator('md-dialog[data-aria-label="设置"]');
  await settings.getByRole('button', { name: '外观与布局', exact: false }).click();
  await settings.getByRole('button', { name: '外观', exact: true }).click();
  await expect(settings.getByRole('button', { name: '暗色', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('keeps a real Material switch controlled through existing settings handlers', async ({ page, servers }) => {
  await page.addInitScript(() => localStorage.setItem('aervox-workbench-mode', 'standard'));
  await openWorkbench(page, servers.webUrl);
  await page.getByRole('button', { name: '打开设置' }).click();
  const settings = page.locator('md-dialog[data-aria-label="设置"]');
  await settings.getByRole('button', { name: '外观与布局', exact: false }).click();
  await settings.getByRole('button', { name: '外观', exact: true }).click();
  for (const item of await settings.locator('.aervox-segmented button').all()) expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  const control = settings.locator('.settings-choice-row').filter({ hasText: '紧凑布局' }).locator('md-switch');
  await expect(control).toBeVisible();
  const before = await control.evaluate(el => (el as HTMLElement & { selected: boolean }).selected);
  await control.click();
  await expect.poll(() => control.evaluate((el, previous) => (el as HTMLElement & { selected: boolean; checked: boolean }).selected === !previous && (el as HTMLElement & { checked: boolean }).checked === !previous, before)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();
  await page.getByRole('button', { name: '打开设置' }).click();
  await expect.poll(() => control.evaluate(el => (el as HTMLElement & { selected: boolean }).selected)).toBe(!before);
});


test('renders readable dark questions and sends the chosen answer', async ({ page, servers }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('aervox-theme', 'dark'));
  const cors = { 'Access-Control-Allow-Origin': '*' };
  let answered = false;
  await page.route('**/v1/sessions/*/turns', route => route.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ turnId: 'turn_material_question' }) }));
  await page.route('**/v1/turns/turn_material_question/events', route => route.fulfill({ contentType: 'text/event-stream', headers: cors,
    body: (answered ? [
      { turnId: 'turn_material_question', sequence: 3, eventType: 'delta', payloadVersion: 1, data: { text: '收到回答，继续学习。' } },
      { turnId: 'turn_material_question', sequence: 4, eventType: 'done', payloadVersion: 1, data: {} },
    ] : [
      { turnId: 'turn_material_question', sequence: 1, eventType: 'user_question_required', payloadVersion: 1, data: { turnId: 'turn_material_question', attemptId: 'attempt_material_question', invocationId: 'attempt_material_question:1:1', step: 1, questions: [{ id: 'topic', header: '学习主题', question: '接下来学习什么？', detail: '选择一个主题，也可以补充说明。', options: [{ label: '变量与类型', description: '从简单例子开始' }, { label: '函数', description: '学习组合与复用' }] }] } },
      { turnId: 'turn_material_question', sequence: 2, eventType: 'done', payloadVersion: 1, data: {} },
    ]).map(event => `data: ${JSON.stringify(event)}\n\n`).join(''),
  }));
  let saved: unknown;
  await page.route('**/v1/turns/turn_material_question/questions/answers', async route => { saved = route.request().postDataJSON(); answered = true; await route.fulfill({ status: 204, headers: cors }); });
  await page.goto(servers.webUrl);
  await page.locator('.pc-whisper-input textarea').click();
  await page.locator('.pc-whisper-input textarea').fill('帮我选择一个主题');
  await page.getByRole('button', { name: '发送', exact: true }).click();
  const option = page.getByRole('button', { name: '变量与类型 从简单例子开始' });
  await expect(option).toBeVisible();
  expect((await option.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await option.click();
  await expect(option).toHaveAttribute('aria-pressed', 'true');
  const contrast = await option.evaluate(el => {
    const rgb = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(value => { const v=value/255; return v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4; });
    const l = (color: string) => { const c=rgb(color); return .2126*c[0]!+.7152*c[1]!+.0722*c[2]!; };
    const a=l(getComputedStyle(el.querySelector('.uq-option-label')!).color), b=l(getComputedStyle(el).backgroundColor);
    return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  await page.screenshot({ path: '/tmp/aervox-material3-question-dark.png', fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: '确认并继续' }).click();
  await expect.poll(() => saved).toMatchObject({ attemptId: 'attempt_material_question', invocationId: 'attempt_material_question:1:1', step: 1, answers: [{ id: 'topic', selected: ['变量与类型'] }] });
  await expect(page.locator('.pc-dialogue-text')).toContainText('收到回答，继续学习。');
  await expect(page.locator('.pc-interaction')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '发送', exact: true })).toBeDisabled();
});


test('preserves accessible pressed state without enabling access until confirmation', async ({ page, servers }) => {
  await page.addInitScript(() => localStorage.setItem('aervox-workbench-mode', 'standard'));
  await openWorkbench(page, servers.webUrl);
  const access = page.getByRole('button', { name: '操作需确认', exact: true, pressed: false });
  await expect(access).toBeVisible();
  await expect(page.getByRole('button', { name: '语音输入', exact: true, pressed: false })).toBeVisible();
  await access.click();
  const dialog = page.locator('md-dialog.permission-confirm-dialog');
  await expect(page.getByRole('dialog', { name: '启用完全访问？', exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('aervox-tool-approval-mode'))).not.toBe('full_access');
  await dialog.getByRole('button', { name: '取消', exact: true }).click();
  await expect(access).toBeVisible();
  await expect(access).toBeFocused();
  await expect(page.getByRole('button', { name: '完全访问', exact: true, pressed: true })).toHaveCount(0);
});
