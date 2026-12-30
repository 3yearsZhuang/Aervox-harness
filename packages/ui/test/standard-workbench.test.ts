import { describe, expect, it, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { ref, computed, defineComponent } from 'vue';
import { useWorkbenchLayout } from '../src/composables/useWorkbenchLayout';
import { WORKBENCH_CONTEXT_KEY, type WorkbenchContext } from '../src/composables/workbench-context';
import { createUIRegistry, UI_REGISTRY_KEY } from '../src/registry/ui-registry';
import WorkbenchSidebar from '../src/components/workbench/WorkbenchSidebar.vue';
import TaskCenterDrawer from '../src/components/workbench/drawers/TaskCenterDrawer.vue';
import type { SessionItem } from '@aervox/contracts';

describe('Standard Workbench Mode (CR-035 / W1 & W2)', () => {
  it('useWorkbenchLayout supports mode switching, sidebar collapse and task center', () => {
    const storage: Record<string, string> = {};
    const mockLocalStorage = {
      getItem: (k: string) => storage[k] ?? null,
      setItem: (k: string, v: string) => { storage[k] = v; },
    };
    const origStorage = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', { value: mockLocalStorage, configurable: true });

    try {
      const recordActivity = vi.fn();
      const layout = useWorkbenchLayout(
        { platform: 'web', showCompanion: false, companionName: '小隅' },
        { recordActivity },
      );

      // 默认初始模式
      expect(layout.workbenchMode.value).toBe('window');
      expect(layout.standardSidebarCollapsed.value).toBe(false);
      expect(layout.taskCenterOpen.value).toBe(false);

      // 切换至标准工作台模式
      layout.switchWorkbenchMode('standard');
      expect(layout.workbenchMode.value).toBe('standard');
      expect(storage['aervox-workbench-mode']).toBe('standard');
      expect(recordActivity).toHaveBeenCalledWith('aervox.operation', 'workbench.mode_switched', undefined, { mode: 'standard' });

      // 切换侧边栏折叠
      layout.toggleStandardSidebar();
      expect(layout.standardSidebarCollapsed.value).toBe(true);
      layout.toggleStandardSidebar();
      expect(layout.standardSidebarCollapsed.value).toBe(false);

      // 打开与关闭任务中心
      layout.openTaskCenter();
      expect(layout.taskCenterOpen.value).toBe(true);
      expect(recordActivity).toHaveBeenCalledWith('aervox.operation', 'workbench.task_center_opened', undefined);
      layout.closeTaskCenter();
      expect(layout.taskCenterOpen.value).toBe(false);

      // openTool('task_center')
      layout.openTool('task_center');
      expect(layout.taskCenterOpen.value).toBe(true);

      // toggleWorkbenchMode
      layout.toggleWorkbenchMode();
      expect(layout.workbenchMode.value).toBe('window');
      layout.switchWorkbenchMode('companion');
      layout.toggleWorkbenchMode();
      layout.toggleWorkbenchMode();
      expect(layout.workbenchMode.value).toBe('companion');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: origStorage, configurable: true });
    }
  });

  it('WorkbenchSidebar.vue renders session list, creates new session and switches active session', async () => {
    const mockSessions = ref<SessionItem[]>([
      {
        id: 'ses_1',
        title: '微积分导数分析',
        isPinned: true,
        createdAt: '2026-09-14T10:00:00.000Z',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'ses_2',
        title: '线性代数特征值',
        createdAt: '2026-09-10T10:00:00.000Z',
        updatedAt: '2026-09-10T10:00:00.000Z',
      },
    ]);

    const activeSessionId = ref('ses_1');
    const createNewSession = vi.fn().mockResolvedValue({ id: 'ses_new', title: '新对话' });
    const switchSession = vi.fn((id: string) => { activeSessionId.value = id; });
    const renameSession = vi.fn();
    const deleteSession = vi.fn();
    const switchWorkbenchMode = vi.fn();
    const toggleStandardSidebar = vi.fn();
    const openSettings = vi.fn();
    const toggleTaskCenter = vi.fn();

    const mockContext: WorkbenchContext = {
      layout: {
        workbenchMode: ref('standard'),
        standardSidebarCollapsed: ref(false),
        taskCenterOpen: ref(false),
        isDark: ref(false),
        toggleStandardSidebar,
        switchWorkbenchMode,
        openSettings,
        toggleTaskCenter,
        setTheme: vi.fn(),
      } as any,
      sessions: {
        sessions: mockSessions,
        activeSessionId,
        activeSession: computed(() => mockSessions.value.find((s) => s.id === activeSessionId.value) ?? null),
        loading: ref(false),
        error: ref(null),
        fetchSessions: vi.fn(),
        createNewSession,
        switchSession,
        renameSession,
        deleteSession,
      },
      timer: {} as any,
      composer: {} as any,
      conversation: {} as any,
      cards: {} as any,
      proactive: {} as any,
      registry: {} as any,
      sendMessage: vi.fn(),
    };

    const wrapper = mount(WorkbenchSidebar, {
      global: {
        provide: {
          [WORKBENCH_CONTEXT_KEY as symbol]: mockContext,
        },
      },
    });

    // 检查品牌标题与新建会话按钮
    expect(wrapper.find('.brand-title').text()).toBe('Aervox 思隅');
    expect(wrapper.find('.new-chat-btn').text()).toContain('新对话');

    // 检查会话项渲染
    const items = wrapper.findAll('.session-item');
    expect(items.length).toBe(2);
    expect(items[0].text()).toContain('微积分导数分析');
    expect(items[0].classes()).toContain('is-active');

    // 点击新建会话
    await wrapper.find('.new-chat-btn').trigger('click');
    expect(createNewSession).toHaveBeenCalled();

    // 点击第二个会话切换
    expect(items[0].find('.session-select').attributes('aria-current')).toBe('page');
    expect(items[1].find('.session-select').element.tagName).toBe('BUTTON');
    await items[1].find('.session-select').trigger('click');
    expect(switchSession).toHaveBeenCalledWith('ses_2');
    expect(items[1].find('.session-select').attributes('aria-current')).toBe('page');

    // 点击底部切换模式按钮
    await wrapper.find('.mode-switch-btn').trigger('click');
    expect(switchWorkbenchMode).toHaveBeenCalledWith('companion');
  });

  it('sidebar shows a loading skeleton instead of the empty state, then the composed empty state', async () => {
    const sessions = ref<SessionItem[]>([]);
    const loading = ref(true);
    const activeSessionId = ref('');
    const mockContext: WorkbenchContext = {
      layout: {
        workbenchMode: ref('standard'),
        standardSidebarCollapsed: ref(false),
        taskCenterOpen: ref(false),
        isDark: ref(false),
        toggleStandardSidebar: vi.fn(),
        switchWorkbenchMode: vi.fn(),
        openSettings: vi.fn(),
        toggleTaskCenter: vi.fn(),
        setTheme: vi.fn(),
      } as any,
      sessions: {
        sessions,
        activeSessionId,
        activeSession: computed(() => null),
        loading,
        error: ref(null),
        fetchSessions: vi.fn(),
        createNewSession: vi.fn(),
        switchSession: vi.fn(),
        renameSession: vi.fn(),
        deleteSession: vi.fn(),
      },
      timer: {} as any,
      composer: {} as any,
      conversation: {} as any,
      cards: {} as any,
      proactive: {} as any,
      registry: {} as any,
      sendMessage: vi.fn(),
    };

    const wrapper = mount(WorkbenchSidebar, {
      global: {
        provide: {
          [WORKBENCH_CONTEXT_KEY as symbol]: mockContext,
        },
      },
    });

    // 加载中：骨架可见，且不得闪现空态
    expect(wrapper.find('.sidebar-sessions-skeleton').exists()).toBe(true);
    expect(wrapper.find('.empty-sessions').exists()).toBe(false);
    expect(wrapper.get('.sidebar-sessions-scroll').attributes('aria-busy')).toBe('true');

    // 加载完成且确实没有会话：切换为组合空态（图标 + 说明 + 新建入口）
    loading.value = false;
    await flushPromises();
    expect(wrapper.find('.sidebar-sessions-skeleton').exists()).toBe(false);
    expect(wrapper.get('.sidebar-sessions-scroll').attributes('aria-busy')).toBeUndefined();
    const empty = wrapper.get('.empty-sessions');
    expect(empty.text()).toContain('还没有对话');
    expect(empty.find('.empty-sessions-icon').exists()).toBe(true);
    expect(empty.find('.empty-sessions-action').exists()).toBe(true);
    // A failed request is not evidence that the user has no sessions.
    mockContext.sessions.error.value = '列表加载失败';
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe('会话列表加载失败，请稍后重试。');
    expect(wrapper.find('.empty-sessions').exists()).toBe(false);

    // Refreshing existing data keeps navigation available without a second skeleton.
    sessions.value = [{ id: 'cached', title: '已有对话', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];
    loading.value = true;
    await flushPromises();
    expect(wrapper.find('.sidebar-sessions-skeleton').exists()).toBe(false);
    expect(wrapper.find('.session-select').text()).toContain('已有对话');
    wrapper.unmount();
  });

  it('TaskCenterDrawer.vue renders unified cards and deep links', async () => {
    const openTool = vi.fn();
    const openSettingsCategory = vi.fn();

    const registry = createUIRegistry();

    const mockContext: WorkbenchContext = {
      layout: {
        taskCenterOpen: ref(true),
        openTool,
        openSettingsCategory,
      } as any,
      cards: {
        todayDiary: ref({ content: '今日学习了微积分极限。' }),
        syncReviewCount: ref(3),
      } as any,
      timer: {
        timerRunning: ref(false),
        timerStatus: ref('idle'),
        timerSummary: ref('25 分钟'),
        focusSessionAction: ref('开始专注'),
        startTimer: vi.fn(),
      } as any,
      proactive: {} as any,
      sessions: {} as any,
      composer: {} as any,
      conversation: {} as any,
      registry: {} as any,
      sendMessage: vi.fn(),
    };

    const wrapper = mount(TaskCenterDrawer, {
      global: {
        provide: {
          [WORKBENCH_CONTEXT_KEY as symbol]: mockContext,
          [UI_REGISTRY_KEY as symbol]: registry,
        },
        stubs: {
          'el-dialog': {
            props: ['title'],
            template: '<div class="el-dialog-stub"><h3>{{ title }}</h3><slot /></div>',
          },
        },
      },
    });

    // 默认未注册插件时，任务中心只展示核心卡片，不包含硬编码的学习错题卡片（完全解耦）
    expect(wrapper.text()).toContain('任务中心');
    expect(wrapper.text()).not.toContain('间隔复习与错题排期');
    expect(wrapper.text()).toContain('已写好');
    expect(wrapper.text()).toContain('专注计时');
    expect(wrapper.text()).toContain('25 分钟');
    expect(wrapper.text()).not.toContain('SQLite');
    const focus = wrapper.findAll('button').find(button => button.text().includes('开始专注'));
    await focus!.trigger('click');
    expect(openTool).toHaveBeenCalledWith('timer');
    expect(mockContext.timer.startTimer).toHaveBeenCalledOnce();
    expect(mockContext.layout.taskCenterOpen.value).toBe(false);
    mockContext.layout.taskCenterOpen.value = true;

    // 任意插件贡献的任务卡声明式注入 taskcenter:cards 槽位（CR-060 用通用桩验证接缝）
    const PluginTaskCard = defineComponent({
      props: { label: { type: String, default: '插件任务卡' } },
      template: '<div class="plugin-task-card">{{ label }}</div>',
    });
    const unregister = registry.registerSlotComponent('taskcenter:cards', PluginTaskCard, {
      id: 'plugin-a:task-card',
      priority: 100,
      props: { label: '插件任务卡内容' },
    });
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('插件任务卡内容');

    // 卸载插件后，自动清除该卡片
    unregister();
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).not.toContain('插件任务卡内容');
  });
});
