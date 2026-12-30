import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, effectScope, ref } from 'vue';
import { useWorkbenchLayout } from '../src/composables/useWorkbenchLayout';
import { useWorkbenchComposer } from '../src/composables/useWorkbenchComposer';
import { useWorkbenchTimer } from '../src/composables/useWorkbenchTimer';
import { canUseText, insertSuggestion, undoSuggestion, useWindowStudio } from '../src/composables/useWindowStudio';
import type { StoryLine } from '../src/composables/useWorkbenchConversation';
import { useSessionHistory } from '../src/composables/useSessionHistory';
import { AervoxHttpError } from '@aervox/api-client';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('window workspace', () => {
  it('starts in the room and honors earlier explicit selections without starting a second avatar', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    const initial = (variant: 'full' | 'compact' = 'full') => useWorkbenchLayout(
      { platform: 'desktop', showCompanion: true, variant }, { recordActivity: vi.fn() },
    );
    const first = initial();
    expect(first.workbenchMode.value).toBe('window');
    expect(first.showCompanionEnabled.value).toBe(false);
    first.switchWorkbenchMode('companion');
    expect(initial().workbenchMode.value).toBe('companion');
    expect(initial().showCompanionEnabled.value).toBe(true);
    expect(initial('compact').workbenchMode.value).toBe('standard');
    expect(initial().workbenchMode.value).toBe('companion');
    first.switchWorkbenchMode('standard');
    expect(initial().workbenchMode.value).toBe('standard');
    first.switchWorkbenchMode('window');
    expect(initial().workbenchMode.value).toBe('window');
  });

  it('keeps an independent manuscript per session and never undoes over manual edits', () => {
    const studio = useWindowStudio();
    const draft = studio.draftFor('a');
    draft.body = '风吹过了窗台。';
    insertSuggestion(draft, { id: 2, turnId: 'first', text: '拂过' }, [1, 4]);
    expect(draft.body).toBe('风拂过窗台。');
    expect(studio.draftFor('a').undo?.source).toBe('first');
    undoSuggestion(draft);
    expect(draft.body).toBe('风吹过了窗台。');
    insertSuggestion(draft, { id: 3, text: '又安静下来。' });
    expect(draft.body).toBe('风吹过了窗台。\n\n又安静下来。');
    draft.body = '手动改写后';
    undoSuggestion(draft);
    expect(draft.body).toBe('手动改写后');
    expect(studio.draftFor('b').body).toBe('');
    studio.open('desk');
    studio.open('recall');
    studio.back();
    expect(studio.scene).toBe('desk');
    studio.open('writing');
    studio.open('focus');
    studio.back();
    expect(studio.scene).toBe('writing');
    studio.home();
    expect(studio.draftFor('a').body).toBe('手动改写后');
    expect(useWindowStudio().draftFor('a').body).toBe('');
  });

  it('does not offer withheld, incomplete, streaming, system or failed content for adoption', () => {
    const saved: StoryLine = { id: 2, speaker: 'assistant', text: '正文', state: 'saved', readOnly: true, savedComplete: true };
    expect(canUseText(saved)).toBe(true);
    expect(canUseText({ ...saved, withheld: true })).toBe(false);
    expect(canUseText({ ...saved, savedComplete: false })).toBe(false);
    expect(canUseText({ ...saved, speaker: 'system' })).toBe(false);
    for (const state of ['streaming', 'error', 'stopped'] as const) {
      expect(canUseText({ ...saved, readOnly: false, state })).toBe(false);
    }
  });

  it('keeps non-mobile prepared requests off disk and away from other sessions', () => {
    const setItem = vi.fn();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem });
    const id = ref('a');
    const scope = effectScope();
    const composer = scope.run(() => useWorkbenchComposer({
      draftSessionId: id, draftsEnabled: ref(false), streaming: ref(false),
      fullAccessDialogOpen: ref(false), onSendMessage: vi.fn(),
    }))!;
    composer.input.value = '未发送的选段';
    id.value = 'b';
    expect(composer.input.value).toBe('');
    composer.input.value = '另一个问题';
    id.value = 'a';
    expect(composer.input.value).toBe('未发送的选段');
    expect(setItem).not.toHaveBeenCalled();
    expect(composer.pendingAttachments.value).toEqual([]);
    scope.stop();
  });

  it('treats only the uncreated default as an empty saved page in the drawer', async () => {
    const session = ref('web_default');
    const scope = effectScope();
    const getPage = vi.fn().mockRejectedValue(new AervoxHttpError(404, '/history', {}));
    const history = scope.run(() => useSessionHistory(ref(true), session, { getPage }))!;
    await history.refresh();
    expect(history.page.value?.items).toEqual([]);
    expect(history.error.value).toBe('');
    session.value = 'explicit';
    await history.refresh();
    expect(history.page.value).toBeNull();
    expect(history.error.value).toBeTruthy();
    scope.stop();
  });

  it('uses the window scene for focus and the tools panel in other layouts', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
    const layout = useWorkbenchLayout({ platform: 'web', showCompanion: true }, { recordActivity: vi.fn() });
    layout.studio.open('desk');
    layout.openTool('timer');
    expect(layout.studio.scene).toBe('focus');
    expect(layout.toolsOpen.value).toBe(false);
    layout.studio.back();
    expect(layout.studio.scene).toBe('desk');
    layout.openTool('todo');
    layout.switchToolView('timer');
    expect(layout.studio.scene).toBe('focus');
    expect(layout.toolsOpen.value).toBe(false);
    for (const mode of ['standard', 'companion'] as const) {
      layout.switchWorkbenchMode(mode);
      layout.openTool('timer');
      expect(layout.activeToolView.value).toBe('timer');
      expect(layout.toolsOpen.value).toBe(true);
    }
  });

  it('keeps the first fractional second and the paused progress across duplicate starts', () => {
    vi.useFakeTimers();
    const save = vi.fn();
    let timer!: ReturnType<typeof useWorkbenchTimer>;
    const wrapper = mount(defineComponent({
      setup() { timer = useWorkbenchTimer({ onSaveSettings: save }); return () => null; },
    }));
    expect(timer.timerStatus.value).toBe('idle');
    expect(timer.timerAction.value).toBe('开始专注');
    expect(timer.timerSummary.value).toBe('25 分钟');
    for (const invalid of [NaN, 0, -1, 61, 1.25]) timer.selectPresetMinutes(invalid);
    expect(save).not.toHaveBeenCalled();
    timer.setDuration(1);
    timer.startTimer();
    vi.advanceTimersByTime(720);
    timer.pauseTimer();
    expect(timer.timerStatus.value).toBe('paused');
    expect(timer.timerAction.value).toBe('继续专注');
    expect(timer.timerSummary.value).toBe('已暂停 · 01:00');
    expect(timer.timerRatio.value).toBe(1);
    timer.selectPresetMinutes(1);
    vi.advanceTimersByTime(12_000);
    timer.startTimer();
    vi.advanceTimersByTime(180);
    timer.startTimer();
    vi.advanceTimersByTime(100);
    expect(timer.formattedTime.value).toBe('00:59');
    vi.advanceTimersByTime(29_000);
    timer.pauseTimer();
    expect(timer.timerRatio.value).toBe(.5);
    timer.resetTimer();
    expect(timer.timerStatus.value).toBe('idle');
    expect(timer.formattedTime.value).toBe('01:00');
    expect(vi.getTimerCount()).toBe(0);
    wrapper.unmount();
  });

  it('finishes exactly once when paused at the deadline and can choose a new duration', () => {
    vi.useFakeTimers();
    const react = vi.fn();
    let timer!: ReturnType<typeof useWorkbenchTimer>;
    const wrapper = mount(defineComponent({
      setup() { timer = useWorkbenchTimer({ onPetReact: react }); return () => null; },
    }));
    timer.setDuration(1);
    timer.startTimer();
    react.mockClear();
    vi.setSystemTime(Date.now() + 60_000);
    timer.pauseTimer();
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(4_000);
    expect(react).toHaveBeenCalledExactlyOnceWith('nod');
    expect(timer.timerAction.value).toBe('再来一轮');
    expect(timer.timerSummary.value).toBe('已完成 1 分钟');
    expect(timer.timerRatio.value).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    timer.selectPresetMinutes(60);
    expect(timer.timerStatus.value).toBe('idle');
    expect(timer.formattedTime.value).toBe('60:00');
    wrapper.unmount();
  });

  it('uses elapsed time after a hidden tab, pauses, restarts after zero and cleans up', () => {
    vi.useFakeTimers();
    let timer!: ReturnType<typeof useWorkbenchTimer>;
    const wrapper = mount(defineComponent({
      setup() { timer = useWorkbenchTimer(); return () => null; },
    }));
    timer.selectPresetMinutes(15);
    timer.toggleTimer();
    timer.selectPresetMinutes(45);
    expect(timer.timerMinutes.value).toBe(15);
    vi.setSystemTime(Date.now() + 66_000);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(timer.formattedTime.value).toBe('13:54');
    timer.toggleTimer();
    vi.advanceTimersByTime(15_000);
    expect(timer.formattedTime.value).toBe('13:54');
    timer.toggleTimer();
    vi.setSystemTime(Date.now() + 900_000);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(timer.formattedTime.value).toBe('00:00');
    expect(timer.timerRunning.value).toBe(false);
    expect(timer.timerStatus.value).toBe('complete');
    timer.startTimer();
    expect(timer.timerStatus.value).toBe('running');
    vi.setSystemTime(Date.now() + 30_000);
    timer.pauseTimer();
    expect(timer.timerStatus.value).toBe('paused');
    timer.toggleTimer();
    expect(timer.formattedTime.value).toBe('14:30');
    wrapper.unmount();
    vi.advanceTimersByTime(4000);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(timer.formattedTime.value).toBe('14:30');
  });
});
