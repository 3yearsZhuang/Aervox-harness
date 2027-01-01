import { computed, type Component, type Ref } from 'vue';
import { Download, FilterX, Folder, History, MessageSquare, Moon, PenLine, Plus, Puzzle, Settings, Sun } from 'lucide-vue-next';
import type { PaletteScope } from './useWorkbenchLayout';
import { useWorkbenchSettings } from './useWorkbenchSettings';
import { useWorkbenchSessions } from './useWorkbenchSessions';
import { useWorkbenchContext } from './workbench-context';
import type { CardDefinition } from './useWorkbenchCards';

export interface DirectoryItem {
  id: string;
  title: string;
  icon: Component;
  group: string;
  keywords?: readonly string[];
  scope: Exclude<PaletteScope, 'all'>;
  color?: string;
  card?: CardDefinition;
  pinned?: boolean;
  disabled?: boolean;
  waitForSuccess?: boolean;
  run: () => unknown;
}

export function useWorkbenchDirectory(scope: Ref<PaletteScope>, query: Ref<string>) {
  const { layout, projects, sessions, conversation, cards, registry, openProjectManager, openImportSession } = useWorkbenchContext();
  const { groups } = useWorkbenchSettings();

  const { rows, filterProject: loadProject } = useWorkbenchSessions();

  async function filterProject(id: string | null) {
    await loadProject(id);
    layout.openRecords();
  }

  const catalog = computed(() => {
    const list: DirectoryItem[] = [];
    const pins = cards?.activeQuickCards.value ?? [];
    const more = cards?.availableQuickCards.value ?? [];
    const term = query.value.trim().toLowerCase();
    const locked = conversation?.historyBlocked?.value;
    for (const card of [...pins, ...more]) {
      const pinned = pins.includes(card);
      if (scope.value === 'all' && !term && !pinned && card.id === 'diary') continue;
      list.push({
        id: 'card-' + card.id, scope: 'tools', title: card.label, icon: card.icon,
        group: pinned ? '已固定' : card.group || '工具', keywords: [card.description, ...(card.keywords ?? [])],
        card, pinned, run: () => cards.activateCard(card),
      });
    }
    const mainSlot = layout.workbenchMode?.value === 'companion' ? 'companion:cards' : 'taskcenter:cards';
    if (registry && ([mainSlot, 'nav:menu-items', 'sidecards:widgets', 'header:before', 'header:actions'] as const)
      .some(slot => registry.getSlotComponents(slot).length)) {
      list.push({ id: 'widgets', title: '扩展与小组件', icon: Puzzle, scope: 'tools', group: '工具', run: layout.openExtensions });
    }
    if (layout.windowAvailable) {
      list.push({
        id: 'write', scope: 'tools', title: '随手写', icon: PenLine, group: '创作',
        keywords: ['稿纸', '随手记', '共写', '专注写作'], disabled: locked,
        run() {
          layout.switchWorkbenchMode('window');
          layout.studio.open('desk');
        },
      });
    }
    if (term) {
      list.push(
        { id: 'today', scope: 'tools', title: '今日', icon: Sun, group: '工作台',
          keywords: ['任务中心', '到期复习', '补问', '待确认'], run: layout.openTaskCenter },
        { id: 'records', scope: 'sessions', title: '记录', icon: History, group: '工作台',
          keywords: ['历史会话', '全部会话', '会话卡'], run: () => layout.openRecords() },
      );
    }
    list.push({
      id: 'new', scope: 'sessions', title: '新建会话', keywords: ['新对话'], icon: Plus,
      group: '对话', disabled: locked, waitForSuccess: true, run: () => sessions.createNewSession('新对话', undefined, projects?.selectedProjectId.value || undefined),
    });
    if (openProjectManager) list.push({ id: 'projects', scope: 'sessions', title: '项目管理', icon: Folder, group: '项目', run: openProjectManager });
    if (openImportSession) list.push({ id: 'import', scope: 'sessions', title: '导入外部会话', icon: Download, group: '会话', run: openImportSession });
    if (projects?.selectedProjectId.value) list.push({
      id: 'clear', scope: 'sessions', title: '清除当前项目筛选', icon: FilterX, group: '项目', waitForSuccess: true, run: () => filterProject(null),
    });
    for (const project of projects?.projects.value ?? []) list.push({
      id: 'project-' + project.id, scope: 'sessions', title: project.name, icon: Folder, group: '项目', color: project.color,
      keywords: [project.description ?? ''], waitForSuccess: true, run: () => filterProject(project.id),
    });
    for (const session of rows.value) list.push({
      id: 'session-' + session.id, scope: 'sessions', title: session.title || '新对话',
      icon: MessageSquare, group: '会话', run: () => layout.openRecords(session.id),
    });
    if (!term && scope.value === 'all') {
      list.push({ id: 'settings', scope: 'settings', title: '设置', group: '工作台', icon: Settings, run: layout.openSettings });
    } else {
      for (const group of groups.value) {
        const { pages } = group;
        const match = term && pages.find(page => page.label.toLowerCase().includes(term));
        const aliases = {
          appearance: ['通用', '主题', '工具布局', '更多界面'],
          conversation: ['称呼', '角色', '名字', '回车'],
          proactive: ['权限', '提醒与权限', '今日提示', '今日待处理提示点', '设备授权', '本机观察', '数据管理'],
          model: ['模型配置', '服务地址', 'API Key'],
          plugins: ['插件集市', 'MCP'],
        }[group.id];
        const target = match ? match.value : group.first;
        list.push({
          id: 'settings-' + group.id, title: match ? match.label : group.label, icon: match ? match.icon : group.icon,
          group: '设置', scope: 'settings', keywords: [group.label, group.description, ...aliases, ...pages.map(page => page.label)],
          run: () => layout.openSettingsCategory(target),
        });
      }
    }
    list.push({
      id: 'theme', scope: 'settings', title: layout.isDark.value ? '切换至亮色模式' : '切换至暗色模式',
      group: '外观', keywords: ['主题'], icon: layout.isDark.value ? Sun : Moon,
      run: () => layout.setTheme(layout.isDark.value ? 'light' : 'dark'),
    });
    const results = list.filter(item => (scope.value === 'all' || item.scope === scope.value)
      && (!term || [item.title, item.group, ...(item.keywords ?? [])].some(key => key.toLowerCase().includes(term))));
    if (!term) return results;
    const rank = (item: DirectoryItem) => {
      const name = item.title.toLowerCase();
      if (name === term || item.keywords?.some(word => word.toLowerCase() === term)) return 0;
      if (name.startsWith(term)) return 1;
      return name.includes(term) ? 2 : 3;
    };
    return results.sort((a, b) => rank(a) - rank(b));
  });

  return { catalog };
}
