<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { ArrowLeft, ChevronDown, Heart, LayoutGrid, ListChecks, MessagesSquare, Puzzle, Settings, X } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import ExtensionSlot from '../../extension/ExtensionSlot.vue';

defineProps<{ companion?: boolean }>();
const { layout, cards, openCommandPalette } = useWorkbenchContext();
const { menuOpen, menuPillRef, runMenuAction, studio } = layout;
const shortcut = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
const toggle = ref<HTMLButtonElement>();
const activeQuickCards = computed(() => cards?.activeQuickCards?.value ?? []);
const continueCards = computed(() => activeQuickCards.value.filter(card => card.id === 'history' || card.id === 'diary'));
const toolCards = computed(() => activeQuickCards.value.filter(card => card.id !== 'history' && card.id !== 'diary'));
const panel = ref<HTMLElement>();
watch(menuOpen, open => {
  if (open && panel.value) panel.value.scrollTop = 0;
}, { flush: 'post' });

function revealExtensions(event: Event) {
  const details = event.currentTarget as HTMLDetailsElement;
  if (details.open) details.scrollIntoView({ block: 'nearest' });
}
function close() {
  menuOpen.value = false;
  void nextTick(() => toggle.value?.focus());
}
</script>

<template>
  <nav ref="menuPillRef" class="window-nav" aria-label="主导航" @keydown.esc.stop="close">
    <button ref="toggle" type="button" class="window-brand" :aria-expanded="menuOpen"
      :aria-label="menuOpen ? '收起菜单' : '展开菜单'" @click="companion ? layout.toggleMenu() : menuOpen = !menuOpen">
      <i class="window-mark" aria-hidden="true" />思隅
      <component :is="menuOpen ? X : ChevronDown" :size="14" />
    </button>
    <div v-show="menuOpen" ref="panel" class="window-menu" aria-label="工作台菜单">
      <section class="window-menu-section" aria-labelledby="window-menu-core">
        <span id="window-menu-core" class="window-menu-section-label">常用</span>
        <button v-if="openCommandPalette" type="button" class="window-menu-item" @click="runMenuAction(openCommandPalette)">
          <MessagesSquare :size="17" />搜索会话<kbd v-if="!layout.isMobile.value">{{ shortcut }}</kbd>
        </button>
        <button type="button" class="window-menu-item" @click="runMenuAction(() => layout.openTaskCenter())">
          <ListChecks :size="17" />任务中心
        </button>
        <button v-for="card in continueCards" :key="card.id" type="button" class="window-menu-item"
          @click="runMenuAction(() => cards.activateCard(card))">
          <component :is="card.icon" :size="17" />{{ card.label }}
        </button>
      </section>

      <section v-if="toolCards.length" class="window-menu-section" aria-labelledby="window-menu-tools">
        <span id="window-menu-tools" class="window-menu-section-label">学习与工具</span>
        <button v-for="card in toolCards" :key="card.id" type="button" class="window-menu-item"
          @click="runMenuAction(() => cards.activateCard(card))">
          <component :is="card.icon" :size="17" />{{ card.label }}
        </button>
      </section>

      <section class="window-menu-section" aria-labelledby="window-menu-space">
        <span id="window-menu-space" class="window-menu-section-label">工作区</span>
        <slot v-if="companion" />
        <button v-if="!companion" type="button" class="window-menu-item" @click="runMenuAction(() => layout.openSettingsCategory('appearance'))">
          <Settings :size="17" />设置与外观
        </button>
        <button type="button" class="window-menu-item" @click="runMenuAction(() => layout.switchWorkbenchMode('standard'))">
          <LayoutGrid :size="17" />标准工作台
        </button>
        <button v-if="companion" class="window-menu-item companion-return" type="button" @click="runMenuAction(() => layout.switchWorkbenchMode('window'))">
          <ArrowLeft :size="17" />回到窗边
        </button>
        <button v-if="!companion && !layout.isMobile.value" type="button" class="window-menu-item" @click="runMenuAction(() => layout.switchWorkbenchMode('companion'))">
          <Heart :size="17" />桌宠陪伴
        </button>
        <details class="window-extensions" @toggle="revealExtensions">
          <summary class="window-menu-item"><Puzzle :size="17" />扩展<span>与小组件</span><ChevronDown :size="15" /></summary>
          <template v-if="!companion">
            <ExtensionSlot name="header:before" />
            <ExtensionSlot name="header:actions" />
            <ExtensionSlot name="nav:menu-items" />
          </template>
          <ExtensionSlot name="sidecards:widgets" :context="{ beforeOpen: close }" />
        </details>
      </section>
    </div>
    <button v-if="companion || studio.scene !== 'home'" class="window-back win-btn" type="button" aria-label="回到窗边" @click="companion ? layout.switchWorkbenchMode('window') : studio.home()">
      <span aria-hidden="true">←</span> 回到窗边
    </button>
  </nav>
</template>
