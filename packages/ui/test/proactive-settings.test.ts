import { afterEach, expect, it, vi } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { FULL_PROFILE_VERSION, PROFILE_CAPABILITY_CATALOG, type ProactiveIntelligenceDashboard, type ProactiveProfileStatus } from '@aervox/contracts/proactive';
import { useWorkbenchProactive } from '../src/composables/useWorkbenchProactive';
import { WORKBENCH_CONTEXT_KEY } from '../src/composables/workbench-context';
import ProactiveSettings from '../src/components/workbench/drawers/ProactiveSettings.vue';

const platform = vi.hoisted(() => ({ proactive: {} }));
vi.mock('@aervox/api-client', async importOriginal => ({
  ...await importOriginal<typeof import('@aervox/api-client')>(),
  getClientPlatformServices: () => platform,
}));

enableAutoUnmount(afterEach);

function snapshot(): ProactiveProfileStatus {
  return {
    version: FULL_PROFILE_VERSION, desiredState: 'enabled', effectiveState: 'active', toolApprovalMode: 'full_access',
    host: { available: true, trusted: true, signed: true, platform: 'darwin', hostId: 'test', localOnly: true, localReady: true },
    persistence: { autostart: false, background: true, sleepResume: false, restartResume: false,
      rawRetentionDays: 7, rawDeleteAfterMemoryExtraction: true },
    capabilities: PROFILE_CAPABILITY_CATALOG.map(entry => ({ ...entry, osStatus: 'granted', reason: 'first_party_renderer_adapter_ready' })),
    updatedAt: '2026-12-31T14:00:00Z',
  };
}

function dashboard(): ProactiveIntelligenceDashboard {
  return {
    timeline: [], projects: [], commitments: [], workflows: [], triggers: [], verifications: [],
    conflicts: [], preparations: [], attention: [], drift: [], relationships: [], scenes: [],
    reviews: [], connections: [], homeEntities: [], health: [],
  };
}

function setup(web = false) {
  const bridge = {
    getStatus: vi.fn(async () => snapshot()),
    listClaims: vi.fn(async () => []),
    getIntelligenceDashboard: vi.fn(async () => dashboard()),
    setPersistence: vi.fn(async () => snapshot()),
    authorize: vi.fn(async () => snapshot()),
    exportData: vi.fn(),
  };
  platform.proactive = bridge;
  const isWeb = ref(web);
  const toolApprovalMode = ref<'ask' | 'full_access'>('ask');
  const dailyReminder = ref(true);
  const saveSettings = vi.fn();
  const proactive = useWorkbenchProactive({ isWeb, toolApprovalMode });
  const wrapper = mount(ProactiveSettings, {
    global: { provide: { [WORKBENCH_CONTEXT_KEY as symbol]: {
      layout: { isWeb, dailyReminder, saveSettings, narrowSidebar: ref(true), windowAvailable: true },
      conversation: { toolApprovalMode }, timer: { timerMinutes: ref(37) }, proactive,
    } } },
  });
  return { wrapper, proactive, bridge, dailyReminder, saveSettings, toolApprovalMode, isWeb };
}

it('only exposes a local reminder preference on the web and does not call any desktop methods', async () => {
  const { wrapper, proactive, bridge, dailyReminder, saveSettings } = setup(true);
  await proactive.refreshProactiveStatus();
  expect(wrapper.text()).toContain('仅桌面端');
  expect(wrapper.find('h2, details, dl').exists()).toBe(false);
  expect(wrapper.findAll('[role="switch"]')).toHaveLength(1);
  await wrapper.get('[aria-label="今日提示"]').setValue(false);
  expect(dailyReminder.value).toBe(false);
  expect(saveSettings).toHaveBeenCalledWith(37);
  for (const method of Object.values(bridge)) expect(method).not.toHaveBeenCalled();
});

it('shows each capability once, hides internal probe codes and omits an empty summary', async () => {
  const { wrapper, proactive } = setup();
  await proactive.refreshProactiveStatus();
  expect(wrapper.text()).toContain('macOS');
  expect(wrapper.text()).not.toMatch(/darwin|renderer_adapter/);
  expect(wrapper.find('dl').exists()).toBe(false);
  expect(wrapper.findAll('summary strong').map(item => item.text())).toEqual([
    '权限与来源', '本地画像记忆', '外部连接', '能力概览', '数据管理',
  ]);
  for (const item of wrapper.findAll('summary')) expect(item.findAll('.disclosure-chevron')).toHaveLength(1);
  expect(wrapper.findAll('[aria-label="后台持续运行"]')).toHaveLength(1);
  expect(wrapper.findAll('.proactive-capability-item')).toHaveLength(PROFILE_CAPABILITY_CATALOG.length - 1);
});

it('never converts a failed claims or dashboard request into a zero, and clears a stale snapshot on disconnection', async () => {
  const { wrapper, proactive, bridge } = setup();
  bridge.listClaims.mockRejectedValueOnce(new Error('unavailable'));
  bridge.getIntelligenceDashboard.mockResolvedValueOnce({
    ...dashboard(), triggers: [{ id: 't1', occurredAt: '2026-12-31', triggerType: 'review' }],
  });
  await proactive.refreshProactiveStatus();
  expect(wrapper.get('dl').text()).toContain('主动触发1');
  expect(wrapper.get('dl').text()).not.toContain('画像记忆');
  expect(wrapper.text()).toContain('暂时无法读取');
  bridge.getIntelligenceDashboard.mockRejectedValueOnce(new Error('timeout'));
  await proactive.refreshProactiveStatus();
  expect(wrapper.find('dl').exists()).toBe(false);
  expect(wrapper.text()).toContain('活动与连接暂时不可用');
  expect(wrapper.text()).toContain('权限与来源');
  bridge.getStatus.mockRejectedValueOnce(new Error('本机服务未响应'));
  await proactive.refreshProactiveStatus();
  expect(wrapper.find('details').exists()).toBe(false);
  expect(wrapper.get('[role="alert"]').text()).toBe('本机服务未响应');
  expect(proactive.claimsAvailable.value).toBe(false);
});

it('keeps the latest desktop state when a previous fetch resolves after a newer refresh or a host push', async () => {
  const { proactive, bridge } = setup();
  let finish!: (value: ProactiveProfileStatus) => void;
  const defer = () => new Promise<ProactiveProfileStatus>(resolve => { finish = resolve; });
  bridge.getStatus.mockImplementationOnce(defer);
  const old = proactive.refreshProactiveStatus();
  await proactive.refreshProactiveStatus();
  finish({ ...snapshot(), desiredState: 'revoked', effectiveState: 'inactive' });
  await old;
  expect(proactive.proactiveActive.value).toBe(true);
  bridge.getStatus.mockImplementationOnce(defer);
  const read = proactive.refreshProactiveStatus();
  proactive.proactiveStatus.value = { ...snapshot(), desiredState: 'paused', effectiveState: 'suspended' };
  finish(snapshot());
  await read;
  expect(proactive.proactiveStatus.value?.desiredState).toBe('paused');
  expect(proactive.refreshing.value).toBe(false);
});

it('preserves pending consent choices during a refresh and requires both explicit consent and full access', async () => {
  const { proactive, bridge, toolApprovalMode, wrapper } = setup();
  bridge.getStatus.mockResolvedValue({ ...snapshot(), desiredState: 'none', effectiveState: 'inactive' });
  await proactive.refreshProactiveStatus();
  expect(wrapper.get('.proactive-actions button').attributes('disabled')).toBeDefined();
  toolApprovalMode.value = 'full_access';
  await nextTick();
  await wrapper.get('.proactive-actions button').trigger('click');
  expect(proactive.proactiveDialogOpen.value).toBe(true);
  proactive.proactiveAutostart.value = true;
  proactive.proactiveBackground.value = false;
  await proactive.refreshProactiveStatus();
  await proactive.authorizeProactive();
  expect(bridge.authorize).not.toHaveBeenCalled();
  proactive.proactiveAcknowledged.value = true;
  toolApprovalMode.value = 'ask';
  await proactive.authorizeProactive();
  expect(bridge.authorize).not.toHaveBeenCalled();
  toolApprovalMode.value = 'full_access';
  await proactive.authorizeProactive();
  expect(bridge.authorize).toHaveBeenCalledWith({
    acknowledged: true, enableAutostart: true, enableBackground: false, requestAllOsCapabilities: true,
  }, 'full_access');
});

it('restores a failed persistence switch and reports export failure without showing success', async () => {
  const { proactive, wrapper, bridge } = setup();
  await proactive.refreshProactiveStatus();
  bridge.setPersistence.mockRejectedValueOnce(new Error('设置更新失败'));
  const toggle = wrapper.get<HTMLInputElement>('[aria-label="开机自启"]');
  await toggle.setValue(true);
  await flushPromises();
  expect(bridge.setPersistence).toHaveBeenCalledWith({ autostart: true }, 'ask');
  expect(toggle.element.checked).toBe(false);
  expect(wrapper.get('[role="alert"]').text()).toBe('设置更新失败');
  bridge.exportData.mockRejectedValueOnce(new Error('导出失败'));
  await proactive.exportProactiveData(false);
  expect(wrapper.get('[role="alert"]').text()).toBe('导出失败');
  expect(proactive.proactiveNotice.value).toBeNull();
  expect(proactive.proactiveBusy.value).toBe(false);
});
