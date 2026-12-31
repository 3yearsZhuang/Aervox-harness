<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { ArrowLeft, ChevronDown, Grid2X2, Heart, LayoutGrid, PanelsTopLeft, Search, Settings, X } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { useWorkbenchNavigation } from '../../../composables/useWorkbenchNavigation';
import WorkbenchDestinations from '../WorkbenchDestinations.vue';

defineProps<{ companion?: boolean }>();
const { layout, openCommandPalette } = useWorkbenchContext();
const { menuOpen, menuPillRef, runMenuAction, studio, narrowSidebar } = layout;
const { find } = useWorkbenchNavigation();
const shortcut = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
const toggle = ref<HTMLButtonElement>();
const panel = ref<HTMLElement>();
const layouts = computed(() => [
  { id: 'window', label: '窗边', icon: PanelsTopLeft },
  { id: 'standard', label: '标准', icon: LayoutGrid },
  ...(!layout.isMobile.value ? [{ id: 'companion', label: '桌宠', icon: Heart } as const] : []),
] as const);

watch(menuOpen, open => {
  if (open && panel.value) panel.value.scrollTop = 0;
}, { flush: 'post' });

function close() {
  if (!menuOpen.value) return;
  menuOpen.value = false;
  void nextTick(() => toggle.value?.focus());
}

function leave(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && !menuPillRef.value?.contains(event.relatedTarget)) menuOpen.value = false;
}
</script>

<template>
  <nav ref="menuPillRef" class="window-nav" aria-label="主导航" @keydown.esc.stop="close" @focusout="leave">
    <button ref="toggle" type="button" class="window-brand" :aria-expanded="menuOpen" aria-controls="window-menu"
      :aria-label="menuOpen ? '收起菜单' : '展开菜单'" @click="companion ? layout.toggleMenu() : menuOpen = !menuOpen">
      <i class="window-mark" aria-hidden="true" />思隅
      <component :is="menuOpen ? X : ChevronDown" :size="14" />
    </button>
    <div v-show="menuOpen" id="window-menu" ref="panel" class="window-menu" aria-label="工作台菜单">
      <button v-if="openCommandPalette" type="button" class="window-menu-item menu-search" @click="find()">
        <Search :size="16" />查找会话、工具和设置<kbd v-if="!layout.isMobile.value">{{ shortcut }}</kbd>
      </button>
      <WorkbenchDestinations v-if="narrowSidebar || (!companion && studio.scene !== 'home')" placement="menu" />
      <div class="window-menu-section">
        <button v-if="openCommandPalette" type="button" class="window-menu-item" @click="find('tools')">
          <Grid2X2 :size="17" />全部工具
        </button>
        <button type="button" class="window-menu-item" @click="layout.openSettings()">
          <Settings :size="17" />设置
        </button>
      </div>
      <div class="window-menu-section-label">工作台布局</div>
      <div class="window-layout-choices" role="group" aria-label="工作台布局">
        <button v-for="item in layouts" :key="item.id" type="button"
          :aria-pressed="layout.workbenchMode.value === item.id"
          @click="runMenuAction(() => layout.switchWorkbenchMode(item.id))">
          <component :is="item.icon" :size="16" />{{ item.label }}
        </button>
      </div>
    </div>
    <button v-if="!companion && studio.scene !== 'home'" class="window-back win-btn" type="button"
      aria-label="回到窗边" @click="studio.home()">
      <ArrowLeft :size="17" /> <span>回到窗边</span>
    </button>
    <WorkbenchDestinations v-else-if="!narrowSidebar" placement="top" />
  </nav>
</template>
