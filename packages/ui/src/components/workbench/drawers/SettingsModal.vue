<script setup lang="ts">
import { AervoxSwitch, AervoxNavDialog, AervoxConfirmDialog, AervoxDialog, AervoxSettingsHeading, AervoxButton, AervoxSegmentedControl } from '../../../primitives';
import { computed, nextTick, ref, watch } from 'vue';

import {
  AlertTriangle,
  Bell,
  BrainCircuit,
  Check,
  CircleCheck,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  Heart,
  LayoutGrid,
  Link2,
  MessageCircle,
  Minus,
  Moon,
  PauseCircle,
  PlayCircle,
  ArrowUpRight,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-vue-next';
import WorkbenchModePreview from '../WorkbenchModePreview.vue';
import ExtensionSlot from '../../extension/ExtensionSlot.vue';
import { useAervoxPlugins } from '@aervox/api-client';
import { useWorkbenchSettings } from '../../../composables/useWorkbenchSettings';
import type { WorkbenchMode } from '../../../composables/useWorkbenchLayout';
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
  dailyReminder,
  enterToSend,
  desktopCompanionEnabled,
  companionDisplayName,
  userAddress,
  settingsOpen,
  settingsCategory,
  switchSettingsCategory,
  openTool,
  workbenchMode,
  switchWorkbenchMode,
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
const modeOptions = [
  ...(layout.windowAvailable ? [{ value: 'window', label: '窗边' }] : []),
  { value: 'standard', label: '标准' },
  ...(!layout.isMobile?.value ? [{ value: 'companion', label: '桌宠' }] : []),
];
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
  proactiveStatus,
  proactiveClaims,
  proactiveDialogOpen,
  proactiveAcknowledged,
  proactiveAutostart,
  proactiveBackground,
  proactiveBusy,
  proactiveError,
  proactiveNotice,
  proactiveDashboard,
  proactiveView,
  homeAssistantForm,
  xiaomiHealthForm,
  homeEntityOpsDrafts,
  proactiveActive,
  homeAssistantConnections,
  xiaomiHealthConnections,
  homeAssistantEntities,
  proactiveIntelligenceCapabilities,
  capabilityStatusLabel,
  capabilityStatusClass,
  proactiveStateLabel,
  proactiveSuspendHint,
  refreshProactiveStatus,
  integrationTime,
  healthMetricLabel,
  healthMetricValue,
  connectHomeAssistant,
  connectXiaomiHealth,
  syncProactiveConnection,
  deleteProactiveConnection,
  updateHomeEntity,
  toggleHomeEntity,
  saveHomeEntityOps,
  proactiveClaimStateLabel,
  updateProactiveClaimState,
  openProactiveAuthorization,
  resetProactiveAuthorization,
  authorizeProactive,
  setProactiveDesiredState,
  setProactivePersistence,
  toggleProactiveCapability,
  proactiveCapabilitySwitchDisabled,
  proactiveCapabilitySwitchTitle,
  exportProactiveData,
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
    nav-aria-label="设置分类"
    :custom-class="roomSettings ? 'settings-dialog room-settings' : 'settings-dialog'"
    :width="roomSettings ? 'min(930px, calc(100vw - 24px))' : undefined"
    :height="roomSettings ? 'min(var(--room-settings-height, 696px), calc(100dvh - 32px - env(safe-area-inset-top) - env(safe-area-inset-bottom)))' : undefined"
    mobile-fullscreen
    @update:active-key="selectSettingsPage"
  >
    <template #nav-footer>
      <ExtensionSlot name="settings:tabs" />
    </template>
    <template #content>
      <AervoxSegmentedControl
        v-if="settingsPages.length > 1"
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
        <AervoxSettingsHeading title="固定工具">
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

        </AervoxSettingsHeading>

        <!-- Normal Mode -->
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
            <p>暂无启用的快捷工具，点击右上角「自定义」添加快捷方式。</p>
          </div>
        </div>

        <!-- Edit Mode (iOS / Android Control Center Style) -->
        <div v-else class="control-center-edit-container">
          <!-- Group 1: Included Controls -->
          <div class="control-center-group">
            <div class="control-center-group-header">
              <span>已包含的快捷工具</span>
              <small>点击减号移除，或调整展示次序</small>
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
                  :title="`从控制中心移除 ${card.label}`"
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
                暂无快捷工具，请从下方「更多可添加的快捷工具」中添加。
              </div>
            </div>
          </div>

          <!-- Group 2: More Available Controls -->
          <div v-if="availableQuickCards.length > 0" class="control-center-group">
            <div class="control-center-group-header">
              <span>更多可添加的快捷工具</span>
              <small>点击加号添加至控制中心</small>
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
                  :title="`添加 ${card.label} 至控制中心`"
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
        <div v-else-if="settingsCategory === 'proactive'" class="settings-section proactive-settings">
          <AervoxSettingsHeading title="主动智能模式" :description="isWeb ? '管理本机数据来源与主动操作权限' : '全量画像、持续本地处理与主动操作授权'" />

          <div class="proactive-status-banner" :class="`is-${proactiveStatus?.effectiveState ?? 'unavailable'}`">
            <component :is="proactiveActive ? BrainCircuit : AlertTriangle" :size="20" />
            <span>
              <strong>{{ proactiveStateLabel(proactiveStatus) }}</strong>
              <small v-if="proactiveStatus?.host">{{ proactiveStatus.host.localOnly ? '数据处理边界：仅本机' : '本地边界未验证' }} · {{ proactiveStatus.host.platform }}</small>
              <small v-else-if="isWeb">请在桌面端完成设备授权。浏览器不会读取系统级来源。</small>
              <small v-else>暂时无法连接本机服务，请刷新状态。</small>
              <small v-if="proactiveSuspendHint(proactiveStatus)" class="proactive-suspend-hint">{{ proactiveSuspendHint(proactiveStatus) }}</small>
            </span>
            <AervoxButton variant="secondary" icon-only v-if="!isWeb" type="button" class="proactive-icon-button" aria-label="刷新主动智能状态" title="刷新状态" :disabled="proactiveBusy" @click="refreshProactiveStatus"><RefreshCw :size="15" /></AervoxButton>
          </div>

          <template v-if="!isWeb">
            <p v-if="proactiveError" class="proactive-error" role="alert">{{ proactiveError }}</p>
            <p v-if="proactiveNotice" class="settings-note" role="status">{{ proactiveNotice }}</p>
            <div class="proactive-actions">
              <AervoxButton variant="primary"
                v-if="!proactiveStatus || proactiveStatus.desiredState === 'none' || proactiveStatus.desiredState === 'revoked'"
                type="button"
                class="proactive-primary-action"
                :disabled="proactiveBusy || toolApprovalMode !== 'full_access'"
                :title="toolApprovalMode !== 'full_access' ? '请先开启完全访问' : '打开全量画像授权向导'"
                @click="openProactiveAuthorization"
              ><BrainCircuit :size="15" />授权并启用</AervoxButton>
              <AervoxButton variant="secondary" v-else-if="proactiveStatus.desiredState === 'paused'" type="button" :disabled="proactiveBusy || toolApprovalMode !== 'full_access'" @click="setProactiveDesiredState('enabled')"><PlayCircle :size="15" />恢复观察</AervoxButton>
              <AervoxButton variant="secondary" v-else type="button" :disabled="proactiveBusy" @click="setProactiveDesiredState('paused')"><PauseCircle :size="15" />暂停观察</AervoxButton>
              <AervoxButton variant="secondary" v-if="proactiveStatus && (proactiveStatus.effectiveState === 'limited' || proactiveStatus.effectiveState === 'suspended') && proactiveStatus.desiredState !== 'none' && proactiveStatus.desiredState !== 'revoked'" type="button" :disabled="proactiveBusy || toolApprovalMode !== 'full_access'" @click="openProactiveAuthorization"><RefreshCw :size="15" />重新确认授权</AervoxButton>
              <AervoxButton variant="danger" v-if="proactiveStatus?.desiredState === 'enabled' || proactiveStatus?.desiredState === 'paused'" type="button" class="danger" :disabled="proactiveBusy" @click="setProactiveDesiredState('revoked')"><ShieldAlert :size="15" />撤销授权</AervoxButton>
              <AervoxButton variant="secondary" v-if="proactiveStatus" type="button" :disabled="proactiveBusy" @click="exportProactiveData(false)"><Download :size="15" />导出画像</AervoxButton>
              <AervoxButton variant="secondary" v-if="proactiveStatus" type="button" :disabled="proactiveBusy" @click="exportProactiveData(true)"><Database :size="15" />导出含原始副本</AervoxButton>
            </div>

            <div class="settings-row settings-choice-row proactive-persistence-row">
              <span><strong>开机自启</strong><small>允许 Host 在设备登录后恢复；系统实际状态以权限回执为准</small></span>
              <AervoxSwitch aria-label="开机自启" v-model="proactiveAutostart"  :disabled="proactiveBusy" @change="setProactivePersistence({ autostart: proactiveAutostart })"  />
            </div>
            <div class="settings-row settings-choice-row proactive-persistence-row">
              <span><strong>后台持续运行</strong><small>允许应用窗口关闭后保持主动 Host；平台不支持时会显示受限</small></span>
              <AervoxSwitch aria-label="后台持续运行" v-model="proactiveBackground"  :disabled="proactiveBusy" @change="setProactivePersistence({ background: proactiveBackground })"  />
            </div>

            <AervoxSegmentedControl variant="tabs" v-model="proactiveView" :options="[{ value: 'overview', label: '能力概览', icon: BrainCircuit }, { value: 'integrations', label: '外部连接', icon: Link2 }]" label="主动智能视图" />

            <template v-if="proactiveView === 'overview'">
              <div class="proactive-capability-heading"><strong>主动智能能力</strong><small>数字表示当前本地 Vault 中可用于该能力的记录数。</small></div>
              <ul class="proactive-intelligence-grid">
                <li v-for="capability in proactiveIntelligenceCapabilities" :key="capability.id" :class="{ active: capability.count > 0 }">
                  <component :is="capability.icon" :size="17" />
                  <span><strong>{{ capability.label }}</strong><small>{{ capability.count > 0 ? `${capability.count} 条本地记录` : '等待形成数据' }}</small></span>
                  <b>{{ capability.count }}</b>
                </li>
              </ul>

              <div class="proactive-capability-heading"><strong>全量画像来源与动作</strong><small>每项状态来自 OS 或已接入适配器；“待验证”不会被当作已授权。开关仅对可请求或已授权的来源可用；关闭已授权来源会撤销并删除其本地数据。</small></div>
              <ul class="proactive-capability-list">
                <li v-for="capability in proactiveStatus?.capabilities ?? []" :key="capability.id" class="proactive-capability-item">
                  <span class="proactive-capability-marker" :class="capabilityStatusClass(capability.osStatus)" aria-hidden="true"><Check v-if="capability.osStatus === 'granted'" :size="13" /><AlertTriangle v-else :size="13" /></span>
                  <span class="proactive-capability-copy"><strong>{{ capability.label }}</strong><small>{{ capability.description }}<template v-if="capability.reason"> · {{ capability.reason }}</template></small></span>
                  <span class="proactive-capability-state" :class="capabilityStatusClass(capability.osStatus)">{{ capabilityStatusLabel(capability.osStatus) }}</span>
                  <span class="proactive-capability-actions">
                    <AervoxSwitch
                      class="proactive-capability-switch"
                      :checked="capability.osStatus === 'granted'"
                      :disabled="proactiveCapabilitySwitchDisabled(capability)"
                      :title="proactiveCapabilitySwitchTitle(capability)"
                      :aria-label="`${capability.label}授权开关`"
                      @change="toggleProactiveCapability(capability, $event)"
                     />
                  </span>
                </li>
                <li v-if="!proactiveStatus" class="settings-empty-hint">等待桌面 Host 返回能力快照。</li>
              </ul>
              <div class="proactive-capability-heading"><strong>本地画像记忆</strong><small>推断可由你确认或拒绝；被拒绝的声明不会进入后续个性化上下文。</small></div>
              <ul class="proactive-claim-list">
                <li v-for="claim in proactiveClaims" :key="claim.id" class="proactive-claim-item">
                  <span class="proactive-claim-copy"><strong>{{ claim.content }}</strong><small>{{ claim.claimType }} · 置信度 {{ claim.confidence }} · {{ proactiveClaimStateLabel(claim.state) }}</small></span>
                  <span class="proactive-claim-actions">
                    <AervoxButton variant="secondary" type="button" :class="{ active: claim.state === 'confirmed' }" :disabled="proactiveBusy" title="确认这条画像记忆" aria-label="确认画像记忆" @click="updateProactiveClaimState(claim, 'confirmed')"><Check :size="14" /></AervoxButton>
                    <AervoxButton variant="secondary" type="button" :class="{ rejected: claim.state === 'rejected' }" :disabled="proactiveBusy" title="拒绝这条画像记忆" aria-label="拒绝画像记忆" @click="updateProactiveClaimState(claim, 'rejected')"><Trash2 :size="14" /></AervoxButton>
                  </span>
                </li>
                <li v-if="proactiveClaims.length === 0" class="settings-empty-hint">尚未形成画像记忆。</li>
              </ul>
              <div class="settings-note proactive-retention-note"><Database :size="16" />原始屏幕、音频、输入、剪贴板和文件副本最多保留 7 天，并在成功提炼为用户记忆后才删除；控制面与画像数据留在本机。</div>
            </template>

            <template v-else>
              <section class="proactive-integration-section">
                <div class="proactive-capability-heading"><strong>Home Assistant</strong><small>局域网状态订阅与实体级服务授权。</small></div>
                <form class="proactive-integration-form" @submit.prevent="connectHomeAssistant">
                  <label><span>名称</span><input class="aervox-field" v-model="homeAssistantForm.displayName" autocomplete="off" /></label>
                  <label class="wide"><span>实例地址</span><input class="aervox-field" v-model="homeAssistantForm.endpoint" inputmode="url" autocomplete="url" /></label>
                  <label class="wide"><span>长期访问令牌</span><input class="aervox-field" v-model="homeAssistantForm.accessToken" type="password" autocomplete="off" /></label>
                  <AervoxButton variant="secondary" type="submit" :disabled="proactiveBusy || !proactiveActive"><Link2 :size="15" />连接</AervoxButton>
                </form>
                <ul class="proactive-connection-list">
                  <li v-for="connection in homeAssistantConnections" :key="connection.id">
                    <span><strong>{{ connection.displayName }}</strong><small>{{ connection.endpoint }} · {{ integrationTime(connection.lastSyncAt) }}</small></span>
                    <em :class="`is-${connection.state}`">{{ connection.state }}</em>
                    <AervoxButton variant="secondary" type="button" title="立即同步" aria-label="立即同步 Home Assistant" :disabled="proactiveBusy" @click="syncProactiveConnection(connection.provider, connection.id)"><RefreshCw :size="14" /></AervoxButton>
                    <AervoxButton variant="danger" type="button" title="撤销连接" aria-label="撤销 Home Assistant 连接" :disabled="proactiveBusy" @click="deleteProactiveConnection(connection.provider, connection.id, connection.displayName)"><Trash2 :size="14" /></AervoxButton>
                  </li>
                  <li v-if="homeAssistantConnections.length === 0" class="settings-empty-hint">尚未连接 Home Assistant。</li>
                </ul>
                <ul v-if="homeAssistantEntities.length > 0" class="proactive-entity-list">
                  <li v-for="entity in homeAssistantEntities" :key="entity.id">
                    <AervoxSwitch :checked="entity.enabled"  :disabled="proactiveBusy" :aria-label="`授权 ${entity.displayName ?? entity.entityId}`" @change="toggleHomeEntity(entity, $event)"  />
                    <span><strong>{{ entity.displayName ?? entity.entityId }}</strong><small>{{ entity.entityId }} · {{ entity.state.state ?? 'unknown' }}</small></span>
                    <input v-model="homeEntityOpsDrafts[entity.id]" class="aervox-field proactive-ops-input" placeholder="turn_on, turn_off" :disabled="proactiveBusy || !entity.enabled" @change="saveHomeEntityOps(entity)" />
                  </li>
                </ul>
              </section>

              <section class="proactive-integration-section">
                <div class="proactive-capability-heading"><strong>小米运动健康</strong><small>使用用户自有的官方开放平台配置同步步数、睡眠与静息心率。</small></div>
                <form class="proactive-integration-form" @submit.prevent="connectXiaomiHealth">
                  <label><span>名称</span><input class="aervox-field" v-model="xiaomiHealthForm.displayName" autocomplete="off" /></label>
                  <label class="wide"><span>API 地址</span><input class="aervox-field" v-model="xiaomiHealthForm.apiBaseUrl" inputmode="url" autocomplete="url" /></label>
                  <label><span>Access Token</span><input class="aervox-field" v-model="xiaomiHealthForm.accessToken" type="password" autocomplete="off" /></label>
                  <label><span>Refresh Token</span><input class="aervox-field" v-model="xiaomiHealthForm.refreshToken" type="password" autocomplete="off" /></label>
                  <label class="wide"><span>Token Endpoint</span><input class="aervox-field" v-model="xiaomiHealthForm.tokenEndpoint" inputmode="url" autocomplete="off" /></label>
                  <label><span>Client ID</span><input class="aervox-field" v-model="xiaomiHealthForm.clientId" autocomplete="off" /></label>
                  <label><span>Client Secret</span><input class="aervox-field" v-model="xiaomiHealthForm.clientSecret" type="password" autocomplete="off" /></label>
                  <label class="wide"><span>每日汇总路径</span><input class="aervox-field" v-model="xiaomiHealthForm.dailyPath" autocomplete="off" /></label>
                  <AervoxButton variant="secondary" type="submit" :disabled="proactiveBusy || !proactiveActive"><Heart :size="15" />连接</AervoxButton>
                </form>
                <ul class="proactive-connection-list">
                  <li v-for="connection in xiaomiHealthConnections" :key="connection.id">
                    <span><strong>{{ connection.displayName }}</strong><small>{{ integrationTime(connection.lastSyncAt) }}</small></span>
                    <em :class="`is-${connection.state}`">{{ connection.state }}</em>
                    <AervoxButton variant="secondary" type="button" title="同步今日健康数据" aria-label="同步今日健康数据" :disabled="proactiveBusy" @click="syncProactiveConnection(connection.provider, connection.id)"><RefreshCw :size="14" /></AervoxButton>
                    <AervoxButton variant="danger" type="button" title="撤销连接" aria-label="撤销小米运动健康连接" :disabled="proactiveBusy" @click="deleteProactiveConnection(connection.provider, connection.id, connection.displayName)"><Trash2 :size="14" /></AervoxButton>
                  </li>
                  <li v-if="xiaomiHealthConnections.length === 0" class="settings-empty-hint">尚未连接小米运动健康。</li>
                </ul>
                <ul v-if="proactiveDashboard?.health.length" class="proactive-health-list">
                  <li v-for="sample in proactiveDashboard.health" :key="sample.id"><span>{{ healthMetricLabel(sample) }}</span><strong>{{ healthMetricValue(sample) }}</strong><small>{{ sample.localDate }}</small></li>
                </ul>
              </section>
            </template>
          </template>
        </div>
        <div v-else-if="settingsCategory === 'appearance'" class="settings-section appearance-settings">
          <AervoxSettingsHeading v-if="!roomSettings" title="外观" description="让工作台更符合你的节奏与喜好" />
          <div v-if="modeOptions.length > 1 && layout.windowAvailable" class="settings-row settings-choice-row settings-mode-row">
            <span><strong>工作台布局</strong></span>
            <AervoxSegmentedControl class="settings-modes" :model-value="workbenchMode" :options="modeOptions"
              label="工作台布局" @update:model-value="switchWorkbenchMode($event as WorkbenchMode)">
              <template v-if="roomSettings" #preview="{ option }">
                <WorkbenchModePreview :mode="option.value" />
                <CircleCheck v-if="option.value === workbenchMode" class="mode-check" :size="17" aria-hidden="true" />
              </template>
            </AervoxSegmentedControl>
          </div>
          <div class="settings-row settings-choice-row settings-theme-row"><span><strong>主题</strong></span><AervoxSegmentedControl :model-value="isDark ? 'dark' : 'light'" :options="themeOptions" label="主题" @update:model-value="setTheme($event as 'light' | 'dark', timerMinutes)" /></div>
          <label class="settings-row settings-choice-row"><span><strong>紧凑布局</strong><small>减少面板间距，让同一屏容纳更多内容</small></span><AervoxSwitch v-model="compactMode"  @change="saveSettings(timerMinutes)"  /></label>
          <label v-if="!isWeb && showCompanion" class="settings-row settings-choice-row"><span><strong>工作台桌宠</strong><small>控制桌面端主窗口中的桌宠区域</small></span><AervoxSwitch v-model="desktopCompanionEnabled"  @change="saveSettings(timerMinutes)"  /></label>
          <div class="settings-row settings-choice-row">
            <span><strong>设置引导</strong><small>重新检查名字、称呼和模型服务</small></span>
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
          <AervoxSettingsHeading title="运行界面" description="切换后会重新载入应用" />
          <p v-if="blocked" role="status">请先处理当前对话的请求。</p>
          <div role="group" aria-label="运行界面" class="settings-alternatives">
            <button v-for="option in otherSurfaces" :key="option.value" type="button" :disabled="blocked" @click="selectSurface(option.value)">
              {{ option.label }}<ArrowUpRight :size="18" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div v-else-if="settingsCategory === 'conversation'" class="settings-section">
          <AervoxSettingsHeading title="名字与称呼" description="用于当前设备上的对话和陪伴" />
          <!-- ADR-027：思隅是空间名；角色名与 TA 对你的称呼分开自定义 -->
          <label class="settings-field"><span><strong>TA 的名字</strong><small>陪伴角色的名字（默认「小隅」）</small></span><input class="aervox-field" v-model="companionDisplayName" maxlength="12" @change="saveSettings(timerMinutes)" /></label>
          <label class="settings-field"><span><strong>TA 怎么称呼你</strong><small>角色对你的称呼（默认「你」）</small></span><input class="aervox-field" v-model="userAddress" maxlength="12" placeholder="你" @change="saveSettings(timerMinutes)" /></label>
          <h3 class="settings-subheading">输入与互动</h3>
          <label class="settings-row settings-choice-row"><span><strong>回车发送</strong><small>关闭后，回车只换行</small></span><AervoxSwitch v-model="enterToSend"  @change="saveSettings(timerMinutes)"  /></label>
          <!-- CR-060：插件自有设置行经通用插槽注入，宿主不内建任何插件行 -->
          <ExtensionSlot name="settings:conversation-rows" />
        </div>
        <ExtensionSlot v-else-if="settingsCategory === 'local-models'" name="settings:panel:local-models" wrapper-class="settings-section" />
        <ExtensionSlot v-else-if="settingsCategory === 'persona'" name="settings:panel:persona" wrapper-class="settings-section" />
        <div v-else-if="settingsCategory === 'notifications'" class="settings-section">
          <label class="settings-row settings-choice-row">
            <span><strong>今日待处理提示点</strong><small>有待确认的请求或到期复习时显示</small></span>
            <AervoxSwitch v-model="dailyReminder" aria-label="今日待处理提示点" @change="saveSettings(timerMinutes)" />
          </label>
        </div>
        <div v-else-if="settingsCategory === 'voice'" class="settings-section">
          <AervoxSettingsHeading title="语音" description="多预设保存与切换本地或在线语音模型" />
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
    <label class="settings-row settings-choice-row proactive-dialog-choice"><span><strong>开机自启</strong><small>设备登录后恢复 Host（会告知系统设置结果）</small></span><AervoxSwitch aria-label="开机自启" v-model="proactiveAutostart"   /></label>
    <label class="settings-row settings-choice-row proactive-dialog-choice"><span><strong>后台持续运行</strong><small>窗口关闭后继续运行已授权观察与处理</small></span><AervoxSwitch aria-label="后台持续运行" v-model="proactiveBackground"   /></label>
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
