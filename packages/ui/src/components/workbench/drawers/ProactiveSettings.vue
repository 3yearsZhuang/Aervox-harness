<script setup lang="ts">
import { computed } from 'vue';
import {
  Activity, AlertTriangle, BrainCircuit, Check, Database, Download, Link2, Monitor, PauseCircle,
  PlayCircle, RefreshCw, ShieldAlert, ShieldCheck, X,
} from 'lucide-vue-next';
import { AervoxButton, AervoxSettingsHeading, AervoxSettingsToggle, AervoxSwitch } from '../../../primitives';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import WorkbenchSummary from '../WorkbenchSummary.vue';
import WorkbenchDisclosure from '../WorkbenchDisclosure.vue';
import ProactiveConnections from './ProactiveConnections.vue';

const { layout, conversation, timer, proactive } = useWorkbenchContext();
const { dailyReminder, isWeb, saveSettings } = layout;
const { toolApprovalMode } = conversation;
const {
  proactiveStatus: status, proactiveActive: active, proactiveBusy: busy, proactiveClaims: claims,
  proactiveDashboard: dashboard, proactiveError, proactiveNotice, proactiveGrantedCapabilities, refreshing, capabilityHint,
  proactiveSummary, proactiveIntelligenceCapabilities, capabilityStatusLabel, proactiveStateLabel,
  proactiveSuspendHint, refreshProactiveStatus, proactiveClaimStateLabel, updateProactiveClaimState,
  openProactiveAuthorization, setProactiveDesiredState, setProactivePersistence, toggleProactiveCapability,
  proactiveCapabilitySwitchDisabled, proactiveCapabilitySwitchTitle, exportProactiveData,
  claimsAvailable,
} = proactive;
const authorized = computed(() => status.value?.desiredState === 'enabled' || status.value?.desiredState === 'paused');
const canAuthorize = computed(() => toolApprovalMode.value === 'full_access' && !busy.value && status.value?.desiredState !== 'revoking');
const reauthorize = computed(() => authorized.value &&
  (status.value?.effectiveState === 'limited' || status.value?.effectiveState === 'suspended'));
const hint = computed(() => proactiveSuspendHint(status.value) ||
  (!active.value && toolApprovalMode.value !== 'full_access' ? '请先在输入区开启「完全访问」。' : ''));
const platformName = computed(() => {
  const platform = status.value?.host.platform ?? '';
  return new Map([['darwin', 'macOS'], ['win32', 'Windows'], ['linux', 'Linux']]).get(platform) ?? platform;
});
const capabilityGroups = computed(() => {
  // Background persistence already has its own control above the source list.
  const entries = (status.value?.capabilities ?? [])
    .filter(item => item.id !== 'background.persistent')
    .map(item => ({ ...item, hint: capabilityHint(item) }));
  return [
    { title: '观察来源', entries: entries.filter(item => !item.id.startsWith('action.')) },
    { title: '主动操作', entries: entries.filter(item => item.id.startsWith('action.')) },
  ].filter(group => group.entries.length);
});
</script>

<template>
  <section class="proactive-settings" :class="{ 'proactive-web': isWeb }">
    <AervoxSettingsHeading v-if="!layout.windowAvailable || !layout.narrowSidebar.value" title="主动智能" />
    <AervoxSettingsToggle class="proactive-reminder-row" v-model="dailyReminder" label="今日提示"
      description="有待处理的请求或到期复习时显示提示点。" @change="saveSettings(timer.timerMinutes.value)" />

    <div v-if="isWeb" class="proactive-status-banner" role="status">
      <Monitor :size="21" aria-hidden="true" />
      <div>
        <strong>本机观察</strong>
        <small>请在桌面端授权。浏览器不会读取系统数据。</small>
      </div>
      <span class="device-tag">仅桌面端</span>
    </div>

    <template v-else>
      <div class="proactive-status-banner" :class="{ 'is-active': active }">
        <component :is="active ? BrainCircuit : Monitor" :size="21" aria-hidden="true" />
        <div role="status">
          <strong>{{ proactiveStateLabel(status) }}</strong>
          <small v-if="status?.host">{{ status.host.localOnly ? '数据仅在本机处理' : '本地边界未验证' }} · {{ platformName }}</small>
          <small v-if="status && hint" class="proactive-hint">{{ hint }}</small>
        </div>
        <AervoxButton variant="ghost" icon-only :icon="RefreshCw" aria-label="刷新主动智能状态"
          title="刷新状态" :disabled="busy" :loading="refreshing" @click="refreshProactiveStatus" />
        <div v-if="status" class="proactive-actions">
          <AervoxButton v-if="!authorized" variant="primary" :icon="BrainCircuit"
            :disabled="!canAuthorize" @click="openProactiveAuthorization">授权并启用</AervoxButton>
          <AervoxButton v-else-if="status.desiredState === 'paused'" :icon="PlayCircle"
            :disabled="!canAuthorize" @click="setProactiveDesiredState('enabled')">恢复观察</AervoxButton>
          <AervoxButton v-else :icon="PauseCircle" :disabled="busy" @click="setProactiveDesiredState('paused')">暂停观察</AervoxButton>
          <AervoxButton v-if="reauthorize" :disabled="!canAuthorize" @click="openProactiveAuthorization">重新确认授权</AervoxButton>
          <AervoxButton v-if="authorized" variant="ghost" class="revoke" :icon="ShieldAlert"
            :disabled="busy" @click="setProactiveDesiredState('revoked')">撤销授权</AervoxButton>
        </div>
      </div>
      <p v-if="proactiveError" class="proactive-error" role="alert">{{ proactiveError }}</p>
      <p v-if="proactiveNotice" role="status">{{ proactiveNotice }}</p>

      <template v-if="status">
        <WorkbenchSummary v-if="proactiveSummary.some(item => item.value > 0)" class="proactive-summary-grid" :items="proactiveSummary" label="主动智能摘要" />
        <WorkbenchDisclosure title="权限与来源" :icon="ShieldCheck"
          :detail="proactiveGrantedCapabilities + ' / ' + status.capabilities.length + ' 已授权'">
          <AervoxSettingsToggle label="开机自启" :model-value="status.persistence.autostart"
            :disabled="busy" @change="setProactivePersistence({ autostart: $event })" />
          <AervoxSettingsToggle label="后台持续运行" description="关闭窗口后继续已授权的观察与处理"
            :model-value="status.persistence.background" :disabled="busy" @change="setProactivePersistence({ background: $event })" />
          <section v-for="group in capabilityGroups" :key="group.title">
            <h3>{{ group.title }}</h3>
            <ul class="proactive-capability-list">
              <li v-for="capability in group.entries" :key="capability.id" class="proactive-capability-item">
                <div class="proactive-copy">
                  <strong>{{ capability.label }}<em>{{ capabilityStatusLabel(capability.osStatus) }}</em></strong>
                  <small>{{ capability.description }}</small>
                  <small v-if="capability.hint" class="proactive-hint">{{ capability.hint }}</small>
                </div>
                <AervoxSwitch :checked="capability.osStatus === 'granted'" :disabled="proactiveCapabilitySwitchDisabled(capability)"
                  :title="proactiveCapabilitySwitchTitle(capability)" :aria-label="capability.label + '授权开关'"
                  @change="toggleProactiveCapability(capability, $event)" />
              </li>
            </ul>
          </section>
        </WorkbenchDisclosure>
        <WorkbenchDisclosure title="本地画像记忆" :icon="BrainCircuit" :detail="claimsAvailable ? claims.length + ' 条' : '暂时无法读取'">
          <ul v-if="claimsAvailable && claims.length" class="proactive-claim-list">
            <li v-for="claim in claims" :key="claim.id" class="proactive-claim-item">
              <div class="proactive-copy">
                <strong>{{ claim.content }}</strong>
                <small>{{ proactiveClaimStateLabel(claim.state) }} · 置信度 {{ claim.confidence }}</small>
              </div>
              <div class="claim-actions">
                <AervoxButton icon-only variant="ghost" :icon="Check" :aria-pressed="claim.state === 'confirmed'"
                  :disabled="busy" title="确认这条画像记忆" aria-label="确认画像记忆" @click="updateProactiveClaimState(claim, 'confirmed')" />
                <AervoxButton icon-only variant="ghost" :icon="X" :aria-pressed="claim.state === 'rejected'"
                  :disabled="busy" title="拒绝这条画像记忆" aria-label="拒绝画像记忆" @click="updateProactiveClaimState(claim, 'rejected')" />
              </div>
            </li>
          </ul>
          <p v-else>{{ claimsAvailable ? '还没有画像记忆' : '请刷新后重试。' }}</p>
        </WorkbenchDisclosure>
        <template v-if="dashboard">
          <WorkbenchDisclosure title="外部连接" :icon="Link2" :detail="dashboard.connections.length + ' 个'">
            <ProactiveConnections />
          </WorkbenchDisclosure>
          <WorkbenchDisclosure title="能力概览" :icon="Activity">
            <ul class="proactive-intelligence-grid">
              <li v-for="capability in proactiveIntelligenceCapabilities" :key="capability.id">
                <component :is="capability.icon" :size="16" aria-hidden="true" />
                <span>{{ capability.label }}</span><strong>{{ capability.count }}</strong>
              </li>
            </ul>
          </WorkbenchDisclosure>
        </template>
        <p v-else role="status" class="dashboard-error"><AlertTriangle :size="17" />活动与连接暂时不可用，请刷新重试。</p>
        <WorkbenchDisclosure title="数据管理" :icon="Database">
          <p>原始副本最多保留 7 天，画像数据保存在本机。</p>
          <div class="proactive-actions">
            <AervoxButton :icon="Download" :disabled="busy" @click="exportProactiveData(false)">导出画像</AervoxButton>
            <AervoxButton :icon="Database" :disabled="busy" @click="exportProactiveData(true)">导出含原始副本</AervoxButton>
          </div>
        </WorkbenchDisclosure>
      </template>
    </template>
  </section>
</template>

<style scoped>
.proactive-settings {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  min-width: 0;
  color: var(--text-primary);
  container-type: inline-size;
}
.proactive-settings .settings-heading.settings-heading { margin: 0; }
.proactive-settings .proactive-reminder-row { padding-block: 8px; }
.proactive-settings h3 { margin: 16px 0 4px; color: var(--text-muted); font-size: 13px; font-weight: 500; }
.proactive-status-banner {
  min-width: 0; display: grid; align-items: center; grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 14px; padding: 16px; border-radius: var(--control-card-radius, 16px); background: var(--bg-soft);
}
.proactive-status-banner > svg { color: var(--accent); }
.proactive-status-banner.is-active > svg { color: var(--success); }
.proactive-status-banner > div:first-of-type,.proactive-copy { display: grid; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
.proactive-settings strong { font-size: 14px; font-weight: 550; line-height: 1.5; }
.proactive-settings small,.proactive-settings p { font-size: 13px; color: var(--text-secondary); line-height: 1.6; margin: 0; }
.proactive-settings .proactive-hint { color: var(--warning); }
.device-tag,.proactive-copy em { font-style: normal; font-size: 12px; font-weight: 500; color: var(--accent); }
.device-tag { padding: 5px 10px; background: var(--accent-soft); border-radius: 99px; }
.proactive-copy em { display: inline-block; padding-left: 8px; }
.proactive-settings .proactive-error, .proactive-settings .revoke { color: var(--danger); }
.proactive-settings [role="status"] { overflow-wrap: anywhere; }
.proactive-actions,.claim-actions,.dashboard-error { display: flex; align-items: center; gap: 8px; }
.proactive-actions { flex-wrap: wrap; grid-column: 2 / -1; }
.proactive-actions .revoke { margin-left: auto; }
.proactive-settings p + .proactive-actions { margin-top: 12px; }
.proactive-settings ul { margin: 0; padding: 0; list-style: none; }
.proactive-settings li { display: flex; gap: 12px; align-items: center; justify-content: space-between; padding-block: 10px; }
.proactive-intelligence-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 28px; font-size: 13px; }
.proactive-intelligence-grid span { flex: 1; }
.proactive-settings .is-icon-only { inline-size: 44px; block-size: 44px; }
.claim-actions [aria-pressed="true"] { color: var(--accent); background: var(--accent-soft); }
@container (max-width: 460px) {
  .proactive-status-banner { gap: 10px; padding: 14px; }
  .proactive-status-banner .proactive-actions { grid-column: 1 / -1; }
  .proactive-web .proactive-status-banner > div { display: contents; }
  .proactive-web .proactive-status-banner small { grid-column: 1 / -1; }
  .proactive-web .device-tag { grid-area: 1 / 3; align-self: center; }
  .proactive-settings .proactive-claim-item { flex-wrap: wrap; gap: 4px; }
  .claim-actions { margin-left: auto; }
  .proactive-intelligence-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
