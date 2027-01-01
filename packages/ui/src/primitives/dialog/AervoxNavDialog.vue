<script setup lang="ts">
import { type Component, nextTick, ref, watch } from 'vue';
import { ArrowLeft, ChevronRight } from 'lucide-vue-next';
import AervoxDialog from './AervoxDialog.vue';
import AervoxDialogHeader from './AervoxDialogHeader.vue';

export interface NavDialogItem {
  id: string;
  label: string;
  description?: string;
  icon?: Component;
  badge?: string | number;
  group?: string;
}

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    title?: string;
    subtitle?: string;
    icon?: Component;
    items?: readonly NavDialogItem[];
    activeKey: string;
    detailKey?: string;
    detailTitle?: string;
    width?: string;
    height?: string;
    navAriaLabel?: string;
    contentCentered?: boolean;
    showClose?: boolean;
    customClass?: string;
    mobileFullscreen?: boolean;
    singlePane?: boolean;
    openDetail?: boolean;
  }>(),
  {
    title: '',
    subtitle: '',
    icon: undefined,
    items: () => [],
    width: 'min(860px, calc(100vw - 28px))',
    height: 'min(640px, calc(100vh - 48px))',
    navAriaLabel: '分类导航',
    contentCentered: false,
    showClose: true,
    customClass: '',
    mobileFullscreen: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  'update:activeKey': [key: string];
  change: [key: string];
  close: [];
  closed: [];
  open: [];
}>();

const detail = ref<HTMLElement>();
const sidebar = ref<HTMLElement>();
const back = ref<HTMLButtonElement>();
const inDetail = ref(false);
watch(() => [props.modelValue, props.openDetail, props.singlePane], () => {
  if (props.modelValue) inDetail.value = props.singlePane && props.openDetail;
}, { immediate: true });

function onEscape(event: KeyboardEvent) {
  if (!props.singlePane || !inDetail.value || event.defaultPrevented) return;
  event.preventDefault();
  event.stopPropagation();
  goBack();
}

function focusBack() {
  if (props.singlePane && inDetail.value) back.value?.focus({ preventScroll: true });
}

function goBack() {
  inDetail.value = false;
  void nextTick(() => sidebar.value?.querySelector<HTMLButtonElement>('[aria-current]')?.focus());
}
watch(() => props.detailKey, () => {
  if (detail.value) detail.value.scrollTop = 0;
}, { flush: 'post' });

function selectItem(id: string) {
  if (props.singlePane) {
    inDetail.value = true;
    void nextTick(() => {
      focusBack();
      if (detail.value) detail.value.scrollTop = 0;
    });
  }
  if (id !== props.activeKey) {
    emit('update:activeKey', id);
    emit('change', id);
  }
}
</script>

<template>
  <AervoxDialog
    :model-value="modelValue"
    :title="title"
    :subtitle="subtitle"
    :icon="icon"
    :width="width"
    :height="height"
    :show-close="showClose"
    size="lg"
    :custom-class="[customClass, 'aervox-nav-dialog'].filter(Boolean).join(' ')"
    body-max-height="none"
    no-padding
    :mobile-fullscreen="mobileFullscreen"
    :close-on-press-escape="!singlePane || !inDetail"
    @update:model-value="emit('update:modelValue', $event)"
    @close="emit('close')"
    @closed="emit('closed')"
    @open="emit('open')"
    @opened="focusBack"
  >
    <template v-if="(singlePane && inDetail) || $slots.header" #header>
      <AervoxDialogHeader v-if="singlePane && inDetail" :show-close="showClose"
        :title="detailTitle ?? items.find(item => item.id === activeKey)?.label" @keydown.esc="onEscape"
        @close="emit('update:modelValue', false)">
        <template #icon>
          <button type="button" class="nav-back" ref="back" :aria-label="'返回' + navAriaLabel" @click="goBack">
            <ArrowLeft :size="19" aria-hidden="true" />
          </button>
        </template>
        <template #actions><slot name="header-actions" /></template>
      </AervoxDialogHeader>
      <slot v-else name="header" />
    </template>
    <template v-if="!singlePane && $slots['header-actions']" #header-actions>
      <slot name="header-actions" />
    </template>

    <div class="aervox-nav-layout" :class="{ 'is-single-pane': singlePane }"
      @keydown.esc="onEscape">
      <nav ref="sidebar" v-show="!singlePane || !inDetail" class="aervox-nav-sidebar" :aria-label="navAriaLabel">
        <template v-for="(item, index) in items" :key="item.id">
          <span v-if="item.group && item.group !== items[index - 1]?.group" class="nav-sidebar-group">{{ item.group }}</span>
          <button
          type="button"
          class="nav-sidebar-item"
          :class="{ active: item.id === activeKey }"
          :aria-current="item.id === activeKey ? 'true' : undefined"
          @click="selectItem(item.id)"
        >
          <slot name="nav-item" :item="item" :active="item.id === activeKey">
            <component :is="item.icon" v-if="item.icon" :size="18" class="nav-item-icon" />
            <span class="nav-item-text">
              <strong>{{ item.label }}</strong>
              <small v-if="item.description">{{ item.description }}</small>
            </span>
            <span v-if="item.badge !== undefined" class="nav-item-badge">{{ item.badge }}</span>
            <ChevronRight v-if="singlePane" :size="17" aria-hidden="true" />
          </slot>
          </button>
        </template>
        <slot name="nav-footer" />
      </nav>

      <section ref="detail" v-show="!singlePane || inDetail" class="aervox-nav-detail" :class="{ 'content-centered': contentCentered }">
        <slot name="content" :active-key="activeKey" />
        <slot />
      </section>
    </div>

    <template v-if="$slots.footer" #footer>
      <slot name="footer" />
    </template>
  </AervoxDialog>
</template>

<style scoped>
.aervox-nav-layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  height: 100%;
  min-height: 0;
  flex: 1 1 auto;
  overflow: hidden;
  background: var(--bg-main, #fcfdfe);
}

.aervox-nav-sidebar {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 12px;
  border-right: 1px solid var(--border);
  background: var(--bg-soft, #f2f4f8);
  overflow-y: auto;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

.nav-sidebar-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 12px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: all 0.18s ease;
  user-select: none;
}

.nav-sidebar-item:hover {
  background: var(--bg-input, rgba(0, 0, 0, 0.04));
  color: var(--text-primary);
}

.nav-sidebar-item.active {
  background: var(--accent-soft);
  color: var(--accent);
  border-color: color-mix(in srgb, var(--accent) 30%, transparent);
}

.nav-item-icon {
  flex-shrink: 0;
}

.nav-item-text {
  display: grid;
  gap: 1px;
  min-width: 0;
  flex: 1;
}

.nav-item-text strong {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
}

.nav-item-text small {
  font-size: 11px;
  color: var(--text-secondary);
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nav-sidebar-group {
  padding: 12px 12px 4px;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
}

.nav-sidebar-group:first-child { padding-top: 2px; }
.nav-sidebar-item:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }

.nav-sidebar-item.active .nav-item-text small {
  color: color-mix(in srgb, var(--accent) 80%, black);
}

.nav-item-badge {
  padding: 2px 6px;
  border-radius: 10px;
  font-size: 10px;
  font-weight: 600;
  background: var(--border);
  color: var(--text-secondary);
}

.nav-back {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  background: transparent;
  color: var(--text-primary);
  border: 0;
  border-radius: 50%;
  cursor: pointer;
}
.nav-back:hover { background: var(--bg-hover); }
.nav-back:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }

.aervox-nav-detail {
  min-width: 0;
  overflow-anchor: none;
  padding: 20px 24px 32px;
  height: 100%;
  min-height: 0;
  overflow-y: auto;
  box-sizing: border-box;
  background: var(--bg-main, #fcfdfe);
  scrollbar-width: thin;
  scrollbar-color: var(--border-strong, var(--border)) transparent;
}

.aervox-nav-detail.content-centered {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

@media (max-width: 680px) {
  .nav-sidebar-group { display: none; }
  .aervox-nav-layout {
    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr;
  }
  .aervox-nav-sidebar {
    height: auto;
    flex-direction: row;
    overflow-x: auto;
    border-right: none;
    border-bottom: 1px solid var(--border);
    padding: 8px;
  }
  .nav-sidebar-item {
    width: auto;
    white-space: nowrap;
    flex-shrink: 0;
    min-height: 44px;
  }
  .nav-item-text small {
    display: none;
  }
}
</style>
