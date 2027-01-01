import { computed, nextTick } from 'vue';
import { Heart, History, LayoutGrid, MessageCircle, NotebookPen, PanelsTopLeft, Sun } from 'lucide-vue-next';
import { useWorkbenchContext } from './workbench-context';
import type { PaletteScope } from './useWorkbenchLayout';

export const destinations = [
  { id: 'chat', label: '对话', icon: MessageCircle },
  { id: 'today', label: '今日', icon: Sun },
  { id: 'records', label: '记录', icon: History },
  { id: 'diary', label: '日记', icon: NotebookPen },
] as const;
export type Destination = typeof destinations[number]['id'];

const workbenchModes = [
  { value: 'window', label: '窗边', icon: PanelsTopLeft },
  { value: 'standard', label: '标准', icon: LayoutGrid },
  { value: 'companion', label: '桌宠', icon: Heart },
] as const;

export function useWorkbenchModes() {
  const { layout } = useWorkbenchContext();
  return computed(() => workbenchModes.filter(mode => {
    if (mode.value === 'window') return layout.windowAvailable;
    if (mode.value === 'companion') return !layout.isMobile?.value && layout.canUseCompanion !== false;
    return true;
  }));
}

export function useWorkbenchNavigation() {
  const { layout, cards, composer, conversation, openCommandPalette } = useWorkbenchContext();
  const active = computed<Destination | undefined>(() => {
    if (layout.taskCenterOpen.value) return 'today';
    if (layout.historyOpen.value) return 'records';
    if (layout.toolsOpen.value) return layout.activeToolView.value === 'diary' ? 'diary' : undefined;
    return 'chat';
  });
  const attention = computed(() => {
    if (conversation.activeQuestion.value) return '有问题等你回答';
    if (conversation.pendingApproval.value) return '有操作等你确认';
    if (conversation.retryAvailable.value) return '这次发送需要处理';
    return '';
  });
  const showDot = computed(() => layout.dailyReminder.value
    && (Boolean(attention.value) || cards.reviews.visible.value.length > 0));

  function visit(destination: Destination) {
    switch (destination) {
      case 'today': return layout.openTaskCenter();
      case 'records': return layout.openRecords();
      case 'diary': return layout.openTool('diary');
      case 'chat':
        layout.closePanels();
        if (layout.workbenchMode.value === 'window' && layout.studio.scene !== 'home') layout.studio.home();
        void nextTick(() => composer.composerTextarea.value?.focus());
    }
  }

  function find(scope: PaletteScope = 'all') {
    if (!openCommandPalette) return;
    layout.closePanels();
    layout.paletteScope.value = scope;
    openCommandPalette();
  }

  return { active, attention, showDot, visit, find };
}
