<script setup lang="ts">
import { AervoxSettingsToggle, AervoxNavDialog, AervoxConfirmDialog, AervoxDialog, AervoxSettingsHeading, AervoxButton, AervoxSegmentedControl } from '../../../primitives';
import { computed, nextTick, ref, watch } from 'vue';

import {
  BrainCircuit,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Moon,
  PlayCircle,
  ArrowUpRight,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
} from 'lucide-vue-next';
import ProactiveSettings from './ProactiveSettings.vue';
import WorkbenchLayoutPicker from '../WorkbenchLayoutPicker.vue';
import ExtensionSlot from '../../extension/ExtensionSlot.vue';
import { useAervoxPlugins } from '@aervox/api-client';
import { useWorkbenchSettings } from '../../../composables/useWorkbenchSettings';
import type { CardDefinition } from '../../../composables/useWorkbenchCards';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { useMobileBackNavigation } from '../../../material3';

const props = withDefaults(
  defineProps<{
    showCompanion?: boolean;
  }>(),
  {},
);

const emit = defineEmits<{
  'replay-onboarding': [];
  'open-intro-deck': [];
}>();

const { layout, timer, cards, composer, conversation, proactive, pluginRuntime, surfaceNavigation } = useWorkbenchContext();
const mobileBack = useMobileBackNavigation();

const activeQuickCards = cards.activeQuickCards ?? cards.cardCatalog;
const availableQuickCards = cards.availableQuickCards ?? ref<CardDefinition[]>([]);
const addQuickTool = cards.addQuickTool ?? (() => {});
const removeQuickTool = cards.removeQuickTool ?? (() => {});
const moveQuickTool = cards.moveQuickTool ?? (() => {});
const resetQuickTools = cards.resetQuickTools ?? (() => {});

const isEditingQuickTools = ref(false);

function handleQuickToolClick(card: CardDefinition) {
  settingsOpen.value = false;
  card.action();
}

const {
  isWeb,
  isDark,
  compactMode,
  enterToSend,
  desktopCompanionEnabled,
  companionDisplayName,
  userAddress,
  settingsOpen,
  settingsCategory,
  switchSettingsCategory,
  setTheme,
  saveSettings,
} = layout;

const { groups } = useWorkbenchSettings();
const activeSettingsGroup = computed(() => groups.value.find(group =>
  group.pages.some(page => page.value === settingsCategory.value)) ?? groups.value[0]!);
const settingsPages = computed(() => activeSettingsGroup.value.pages);
watch([settingsOpen, activeSettingsGroup], () => {
  if (settingsOpen.value && !settingsPages.value.some(page => page.value === settingsCategory.value)) {
    switchSettingsCategory(activeSettingsGroup.value.first);
  }
}, { immediate: true });
const roomSettings = layout.windowAvailable;
// The extension manager supplies its own tabs. Keep its sibling panel in the title bar.
const extensionLink = computed(() => roomSettings && activeSettingsGroup.value.id === 'plugins'
  ? settingsPages.value.find(page => page.value !== settingsCategory.value)
  : undefined);
const separateSurfacePage = roomSettings && surfaceNavigation?.reloadsOnSelect;
const otherSurfaces = computed(() => surfaceNavigation?.options.filter(item => item.value !== surfaceNavigation.currentId) ?? []);
const pendingSurface = ref<(typeof otherSurfaces.value)[number]>();
const blocked = computed(() => conversation.historyBlocked?.value || composer?.attachmentUploading?.value);
const reloadWarning = computed(() => {
  const unsaved = [
    composer?.input?.value || composer?.pendingAttachments?.value.length ? '未发送的内容' : '',
    layout.studio?.hasDrafts ? '稿纸' : '',
    ['running', 'paused'].includes(timer.timerStatus?.value) ? '本轮计时' : '',
  ].filter(Boolean);
  return unsaved.length ? '重新载入会清除' + unsaved.join('、') + '。请先复制需要保留的内容。' : '将重新载入应用。';
});
function selectSurface(value: string) {
  if (blocked.value || !surfaceNavigation) return;
  if (surfaceNavigation.reloadsOnSelect) pendingSurface.value = otherSurfaces.value.find(item => item.value === value);
  else surfaceNavigation.select(value);
}
function confirmSurfaceChange() {
  const target = pendingSurface.value;
  pendingSurface.value = undefined;
  if (target && !blocked.value) surfaceNavigation?.select(target.value);
}
const themeOptions = [{ value: 'light', label: '亮色', icon: Sun }, { value: 'dark', label: '暗色', icon: Moon }];
function selectSettingsPage(value: string) {
  const group = groups.value.find(item => item.id === value);
  switchSettingsCategory(group?.first ?? value as typeof settingsCategory.value);
}
async function replayFirstRun() {
  settingsOpen.value = false;
  await nextTick();
  try { await mobileBack?.whenSettled(); } catch { return; }
  emit('replay-onboarding');
}

const { timerMinutes } = timer;
const { toolApprovalMode } = conversation;

const {
  proactiveDialogOpen, proactiveAcknowledged, proactiveAutostart, proactiveBackground,
  proactiveBusy, proactiveError, resetProactiveAuthorization, authorizeProactive,
} = proactive;

const pluginApi = useAervoxPlugins();

async function onPluginChange(): Promise<void> {
  if (pluginRuntime) {
    try {
      await pluginApi.loadPlugins();
      await pluginRuntime.sync(pluginApi.plugins.value, (id) => pluginApi.getConfig(id));
    } catch {
      // 忽略非致命同步异常
    }
  }
}
</script>

<template>
  <AervoxNavDialog
    v-model="settingsOpen"
    title="设置"
    :items="groups"
    :single-pane="roomSettings && layout.narrowSidebar?.value"
    :open-detail="layout.settingsTargeted?.value"
    :active-key="activeSettingsGroup.id"
    :detail-key="roomSettings ? settingsCategory : undefined"
    :detail-title="extensionLink ? settingsPages.find(page => page.value === settingsCategory)?.label : undefined"
    nav-aria-label="设置分类"
    :custom-class="roomSettings ? 'settings-dialog room-settings' : 'settings-dialog'"
    :width="roomSettings ? 'min(930px, calc(100vw - 24px))' : undefined"
    :height="roomSettings ? 'min(var(--room-settings-height, 640px), calc(100dvh - 32px - env(safe-area-inset-top) - env(safe-area-inset-bottom)))' : undefined"
    mobile-fullscreen
    @update:active-key="selectSettingsPage"
  >
    <template #nav-footer>
      <ExtensionSlot name="settings:tabs" />
    </template>
    <template v-if="extensionLink" #header-actions>
      <AervoxButton variant="ghost" class="settings-related-page" :icon="extensionLink.icon"
        @click="selectSettingsPage(extensionLink.value)">{{ extensionLink.label }}</AervoxButton>
    </template>
    <template #content>
      <AervoxSegmentedControl
        v-if="settingsPages.length > 1 && !extensionLink"
        class="settings-page-switcher"
        variant="tabs"
        :model-value="settingsCategory"
        :options="settingsPages"
        label="设置页面"
        @update:model-value="selectSettingsPage"
      />
      <!-- CR-065 切片四：设置面板经槽位注入，宿主不内建具体面板 -->
      <KeepAlive>
        <ExtensionSlot v-if="settingsCategory === 'model'" name="settings:panel:model" wrapper-class="settings-section" />
      </KeepAlive>
      <div v-if="settingsCategory === 'tools'" class="settings-section">
        <div class="quick-tools-actions">
            <AervoxButton variant="secondary"
              v-if="isEditingQuickTools"
              type="button"
              class="quick-tools-action-btn btn-reset"
              title="恢复默认快捷方式"
              @click="resetQuickTools()"
            >
              <RotateCcw :size="13" />
              <span>恢复默认</span>
            </AervoxButton>
            <AervoxButton
              type="button"
              class="quick-tools-action-btn"
              :variant="isEditingQuickTools ? 'primary' : 'secondary'"
              @click="isEditingQuickTools = !isEditingQuickTools"
            >
              <component :is="isEditingQuickTools ? Check : SlidersHorizontal" :size="13" />
              <span>{{ isEditingQuickTools ? '完成' : '自定义' }}</span>
            </AervoxButton>

        </div>

        <div v-if="!isEditingQuickTools" class="quick-tools">
          <button
            v-for="card in activeQuickCards"
            :key="card.id"
            type="button"
            @click="handleQuickToolClick(card)"
          >
            <component :is="card.icon" :size="19" />
            <span><strong>{{ card.label }}</strong><small>{{ card.summary() }}</small></span>
          </button>
          <div v-if="activeQuickCards.length === 0" class="quick-tools-empty">
            <p>还没有固定工具</p>
          </div>
        </div>

        <div v-else class="control-center-edit-container">
          <div class="control-center-group">
            <div class="control-center-group-header">
              <span>已固定</span>

            </div>
            <div class="control-center-group-list">
              <div
                v-for="(card, idx) in activeQuickCards"
                :key="card.id"
                class="control-center-item is-included"
              >
                <AervoxButton variant="danger" icon-only
                  type="button"
                  class="action-circle-btn btn-minus"
                  :title="`取消固定 ${card.label}`"
                  :aria-label="`移除 ${card.label}`"
                  @click="removeQuickTool(card.id)"
                >
                  <Minus :size="14" />
                </AervoxButton>
                <div class="control-center-item-icon">
                  <component :is="card.icon" :size="18" />
                </div>
                <div class="control-center-item-info">
                  <strong>{{ card.label }}</strong>
                  <small>{{ card.description }}</small>
                </div>
                <div class="control-center-item-order">
                  <AervoxButton variant="ghost" icon-only
                    type="button"
                    class="order-btn"
                    :disabled="idx === 0"
                    :title="`上移 ${card.label}`"
                    :aria-label="`上移 ${card.label}`"
                    @click="moveQuickTool(card.id, 'up')"
                  >
                    <ChevronUp :size="14" />
                  </AervoxButton>
                  <AervoxButton variant="ghost" icon-only
                    type="button"
                    class="order-btn"
                    :disabled="idx === activeQuickCards.length - 1"
                    :title="`下移 ${card.label}`"
                    :aria-label="`下移 ${card.label}`"
                    @click="moveQuickTool(card.id, 'down')"
                  >
                    <ChevronDown :size="14" />
                  </AervoxButton>
                </div>
              </div>
              <div v-if="activeQuickCards.length === 0" class="control-center-empty-hint">
                还没有固定工具
              </div>
            </div>
          </div>

          <div v-if="availableQuickCards.length > 0" class="control-center-group">
            <div class="control-center-group-header">
              <span>可添加</span>

            </div>
            <div class="control-center-group-list">
              <div
                v-for="card in availableQuickCards"
                :key="card.id"
                class="control-center-item is-available"
              >
                <AervoxButton variant="secondary" icon-only
                  type="button"
                  class="action-circle-btn btn-plus"
                  :title="`添加 ${card.label}`"
                  :aria-label="`添加 ${card.label}`"
                  @click="addQuickTool(card.id)"
                >
                  <Plus :size="14" />
                </AervoxButton>
                <div class="control-center-item-icon">
                  <component :is="card.icon" :size="18" />
                </div>
                <div class="control-center-item-info">
                  <strong>{{ card.label }}</strong>
                  <small>{{ card.description }}</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <ProactiveSettings v-else-if="settingsCategory === 'proactive'" />
        <div v-else-if="settingsCategory === 'appearance'" class="settings-section appearance-settings">
          <AervoxSettingsHeading v-if="!roomSettings" title="外观" description="让工作台更符合你的节奏与喜好" />
          <div v-if="roomSettings" class="settings-row settings-choice-row settings-mode-row">
            <span><strong>工作台布局</strong></span>
            <WorkbenchLayoutPicker preview />
          </div>
          <div class="settings-row settings-choice-row settings-theme-row"><span><strong>主题</strong></span><AervoxSegmentedControl :model-value="isDark ? 'dark' : 'light'" :options="themeOptions" label="主题" @update:model-value="setTheme($event as 'light' | 'dark', timerMinutes)" /></div>
          <AervoxSettingsToggle v-model="compactMode" label="紧凑布局" description="缩小面板间距" @change="saveSettings(timerMinutes)" />
          <AervoxSettingsToggle v-if="!isWeb && showCompanion" v-model="desktopCompanionEnabled" label="工作台桌宠"
            description="在主窗口显示桌宠" @change="saveSettings(timerMinutes)" />
          <div class="settings-row settings-choice-row">
            <span><strong>设置引导</strong><small>名字、称呼与模型服务</small></span>
            <AervoxButton variant="secondary" type="button" class="settings-replay-action" @click="replayFirstRun"><PlayCircle :size="15" />打开引导</AervoxButton>
          </div>
          <div v-if="surfaceNavigation && !separateSurfacePage" class="settings-row settings-choice-row settings-surface-row">
            <span><strong>运行界面</strong><small v-if="surfaceNavigation.reloadsOnSelect">切换会重新载入，请先复制未保存的内容</small></span>
            <AervoxSegmentedControl :model-value="surfaceNavigation.currentId" :options="surfaceNavigation.options" label="运行界面" :disabled="blocked" @update:model-value="selectSurface" />
          </div>
          <div v-if="!isWeb" class="settings-row settings-choice-row">
            <span><strong>产品介绍</strong><small>约 8 分钟，随时可以关闭</small></span>
            <AervoxButton variant="secondary" type="button" class="settings-replay-action" @click="emit('open-intro-deck')"><PlayCircle :size="15" />观看</AervoxButton>
          </div>
        </div>
        <div v-else-if="settingsCategory === 'surfaces'" class="settings-section">

          <p v-if="blocked" role="status">请先处理当前对话的请求。</p>
          <div role="group" aria-label="运行界面" class="settings-alternatives">
            <button v-for="option in otherSurfaces" :key="option.value" type="button" :disabled="blocked" @click="selectSurface(option.value)">
              {{ option.label }}<ArrowUpRight :size="18" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div v-else-if="settingsCategory === 'conversation'" class="settings-section">
          <AervoxSettingsHeading title="名字与称呼" />
          <!-- ADR-027：思隅是空间名；角色名与 TA 对你的称呼分开自定义 -->
          <label class="settings-field"><span><strong>TA 的名字</strong></span><input class="aervox-field" v-model="companionDisplayName" maxlength="12" placeholder="小隅" @change="saveSettings(timerMinutes)" /></label>
          <label class="settings-field"><span><strong>TA 怎么称呼你</strong></span><input class="aervox-field" v-model="userAddress" maxlength="12" placeholder="你" @change="saveSettings(timerMinutes)" /></label>
          <h3 class="settings-subheading">输入与互动</h3>
          <AervoxSettingsToggle v-model="enterToSend" label="回车发送" description="关闭后，回车只换行" @change="saveSettings(timerMinutes)" />
          <!-- CR-060：插件自有设置行经通用插槽注入，宿主不内建任何插件行 -->
          <ExtensionSlot name="settings:conversation-rows" />
        </div>
        <ExtensionSlot v-else-if="settingsCategory === 'local-models'" name="settings:panel:local-models" wrapper-class="settings-section" />
        <ExtensionSlot v-else-if="settingsCategory === 'persona'" name="settings:panel:persona" wrapper-class="settings-section" />
        <div v-else-if="settingsCategory === 'voice'" class="settings-section">
          <ExtensionSlot name="settings:panel:voice" />
        </div>
        <ExtensionSlot v-else-if="settingsCategory === 'plugins'" name="settings:panel:plugins" wrapper-class="settings-section" :context="{ onChange: onPluginChange }" />
        <ExtensionSlot v-else-if="settingsCategory === 'bots'" name="settings:panel:bots" wrapper-class="settings-section" />
    </template>
  </AervoxNavDialog>

  <AervoxConfirmDialog
    v-if="surfaceNavigation?.reloadsOnSelect"
    :model-value="!!pendingSurface"
    :title="'切换到' + (pendingSurface?.label ?? '') + '？'"
    :icon="ArrowUpRight"
    :message="reloadWarning"
    confirm-text="切换并重新载入"
    cancel-text="留在这里"
    @update:model-value="pendingSurface = undefined"
    @confirm="confirmSurfaceChange"
  />

  <!-- 完全访问确认弹窗 -->
  <AervoxConfirmDialog
    v-model="conversation.fullAccessDialogOpen.value"
    v-model:acknowledged="conversation.fullAccessAcknowledged.value"
    title="启用完全访问？"
    :icon="ShieldAlert"
    message="完全访问会减少确认步骤，允许思隅在当前会话中直接执行普通写操作。"
    description="管理员级操作、数据撤权、单用户安全隔离与其它安全限制仍然生效。仅在你信任当前任务时开启。"
    require-acknowledge
    acknowledge-text="我已了解风险，并愿意继续"
    confirm-text="启用完全访问"
    cancel-text="取消"
    custom-class="permission-confirm-dialog"
    @confirm="conversation.enableFullAccess"
    @cancel="conversation.fullAccessDialogOpen.value = false"
    @closed="conversation.resetFullAccessConfirmation"
  />

  <!-- 主动智能授权向导弹窗 -->
  <AervoxDialog
    v-model="proactiveDialogOpen"
    title="授权主动智能模式？"
    :icon="BrainCircuit"
    custom-class="permission-confirm-dialog proactive-authorization-dialog"
    width="min(620px, calc(100vw - 28px))"
    @closed="resetProactiveAuthorization"
  >
    <div class="permission-confirmation">
      <span class="permission-confirmation-icon proactive-confirmation-icon"><BrainCircuit :size="24" /></span>
      <div>
        <p>主动智能模式会在本机持续理解你的使用习惯、操作习惯和已授权私人资料，并可执行你单独授权的本地、外部、特权及不可逆动作。</p>
        <small>需要先保持“完全访问”。系统会逐项请求当前平台可以验证的权限；无法探测或未接入的来源会明确显示为“待验证”，不会静默开启。</small>
      </div>
    </div>
    <div class="proactive-authorization-scope">
      <strong>本次授权范围</strong>
      <span>应用与窗口、浏览器、键鼠与剪贴板、屏幕、文件、通信、音视频、位置、传感器、敏感私人资料，以及后台与主动动作权限。</span>
    </div>
    <AervoxSettingsToggle class="proactive-dialog-choice" v-model="proactiveAutostart" label="开机自启"
      description="登录设备时自动启动" />
    <AervoxSettingsToggle class="proactive-dialog-choice" v-model="proactiveBackground" label="后台持续运行"
      description="关闭窗口后继续已授权的观察与处理" />
    <p v-if="proactiveError" role="alert" class="proactive-error">{{ proactiveError }}</p>
    <label class="permission-acknowledgement proactive-acknowledgement">
      <input class="aervox-checkbox" v-model="proactiveAcknowledged" type="checkbox" />
      <span>我已阅读全量画像范围，确认这些来源和动作由我单独授权，并知悉数据仅在本机持久化。</span>
    </label>
    <template #footer>
      <div class="permission-confirmation-actions">
        <AervoxButton variant="secondary" @click="proactiveDialogOpen = false">取消</AervoxButton>
        <AervoxButton
          variant="primary"
          class="proactive-enable"
          :disabled="!proactiveAcknowledged || proactiveBusy || toolApprovalMode !== 'full_access'"
          :loading="proactiveBusy"
          :icon="proactiveBusy ? RefreshCw : BrainCircuit"
          @click="authorizeProactive"
        >
          {{ toolApprovalMode === 'full_access' ? '请求权限并启用' : '请先开启完全访问' }}
        </AervoxButton>
      </div>
    </template>
  </AervoxDialog>
</template>
