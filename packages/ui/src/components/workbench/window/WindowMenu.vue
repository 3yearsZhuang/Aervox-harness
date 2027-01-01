<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { ArrowLeft, ChevronDown, Search, X } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { useWorkbenchNavigation } from '../../../composables/useWorkbenchNavigation';
import WorkbenchLayoutPicker from '../WorkbenchLayoutPicker.vue';
import WorkbenchMenuActions from '../WorkbenchMenuActions.vue';
import WorkbenchDestinations from '../WorkbenchDestinations.vue';
import WorkbenchMenuItem from '../WorkbenchMenuItem.vue';

const props = defineProps<{ companion?: boolean }>();
const { layout, openCommandPalette } = useWorkbenchContext();
const { menuOpen, menuPillRef, studio, narrowSidebar } = layout;
const { find } = useWorkbenchNavigation();
const shortcut = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
const toggle = ref<HTMLButtonElement>();
const panel = ref<HTMLElement>();
const showBack = computed(() => !props.companion && studio.scene !== 'home');
const showTop = computed(() => !narrowSidebar.value && !showBack.value);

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
      <WorkbenchDestinations v-if="!showTop" placement="menu" />
      <WorkbenchMenuItem v-if="openCommandPalette" class="menu-search" :icon="Search" label="查找会话、工具和设置" @click="find()">
        <template v-if="!narrowSidebar" #trailing><kbd aria-hidden="true">{{ shortcut }}</kbd></template>
      </WorkbenchMenuItem>
      <WorkbenchMenuActions />
      <WorkbenchLayoutPicker />
    </div>
    <button v-if="showBack" class="window-back win-btn" type="button"
      aria-label="回到窗边" @click="studio.home()">
      <ArrowLeft :size="17" /> <span>回到窗边</span>
    </button>
    <WorkbenchDestinations v-else-if="showTop" placement="top" />
  </nav>
</template>
