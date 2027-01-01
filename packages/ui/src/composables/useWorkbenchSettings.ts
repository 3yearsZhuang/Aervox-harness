import { computed } from 'vue';
import { settingCategories, settingPages } from './useWorkbenchLayout';
import { useWorkbenchContext } from './workbench-context';

const panels = {
  model: 'settings:panel:model',
  'local-models': 'settings:panel:local-models',
  plugins: 'settings:panel:plugins',
  bots: 'settings:panel:bots',
  voice: 'settings:panel:voice',
  persona: 'settings:panel:persona',
} as const;

/** Search and settings must expose the same pages, including dynamically registered panels. */
export function useWorkbenchSettings() {
  const { layout, registry, surfaceNavigation } = useWorkbenchContext();
  const groups = computed(() => settingCategories.flatMap(group => {
    const pages = settingPages.filter(page => {
      const key = page.value;
      if (!(group.categories as readonly string[]).includes(key)) return false;
      if (key === 'surfaces') return layout.windowAvailable && surfaceNavigation?.reloadsOnSelect
        && surfaceNavigation.options.some(option => option.value !== surfaceNavigation.currentId);
      if (key in panels && registry) return registry.getSlotComponents(panels[key as keyof typeof panels]).length > 0;
      return true;
    });
    return pages.length ? [{ ...group, pages, first: pages[0]!.value }] : [];
  }));
  return { groups };
}
