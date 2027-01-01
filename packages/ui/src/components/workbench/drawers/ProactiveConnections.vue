<script setup lang="ts">
import { Heart, Link2 } from 'lucide-vue-next';
import { AervoxButton, AervoxSwitch } from '../../../primitives';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import ProactiveConnectionList from './ProactiveConnectionList.vue';

const { proactive } = useWorkbenchContext();
const {
  proactiveBusy, proactiveActive, proactiveDashboard, homeAssistantForm, xiaomiHealthForm,
  homeEntityOpsDrafts, homeAssistantConnections, xiaomiHealthConnections, homeAssistantEntities,
  healthMetricLabel, healthMetricValue, connectHomeAssistant, connectXiaomiHealth, toggleHomeEntity, saveHomeEntityOps,
} = proactive;
</script>

<template>
  <p v-if="!proactiveActive" class="connection-help">恢复本机观察后即可添加连接。</p>
  <section class="proactive-integration-section">
    <div class="integration-heading"><strong>Home Assistant</strong><small>在局域网内订阅状态并逐项授权操作。</small></div>
    <form class="proactive-integration-form" @submit.prevent="connectHomeAssistant">
      <label><span>名称</span><input class="aervox-field" v-model="homeAssistantForm.displayName" autocomplete="off" /></label>
      <label class="wide"><span>实例地址</span><input class="aervox-field" v-model="homeAssistantForm.endpoint" inputmode="url" autocomplete="url" /></label>
      <label class="wide"><span>长期访问令牌</span><input class="aervox-field" v-model="homeAssistantForm.accessToken" type="password" autocomplete="off" /></label>
      <AervoxButton variant="secondary" type="submit" :disabled="proactiveBusy || !proactiveActive"><Link2 :size="15" />连接</AervoxButton>
    </form>
    <ProactiveConnectionList :connections="homeAssistantConnections" provider="Home Assistant" />
    <ul v-if="homeAssistantEntities.length > 0" class="proactive-entity-list">
      <li v-for="entity in homeAssistantEntities" :key="entity.id">
        <AervoxSwitch :checked="entity.enabled" :disabled="proactiveBusy" :aria-label="`授权 ${entity.displayName ?? entity.entityId}`" @change="toggleHomeEntity(entity, $event)" />
        <span><strong>{{ entity.displayName ?? entity.entityId }}</strong><small>{{ entity.entityId }} · {{ entity.state.state ?? 'unknown' }}</small></span>
        <input v-model="homeEntityOpsDrafts[entity.id]" class="aervox-field proactive-ops-input" placeholder="turn_on, turn_off" :aria-label="(entity.displayName ?? entity.entityId) + '允许的操作'" :disabled="proactiveBusy || !entity.enabled" @change="saveHomeEntityOps(entity)" />
      </li>
    </ul>
  </section>

  <section class="proactive-integration-section">
    <div class="integration-heading"><strong>小米运动健康</strong><small>用个人开放平台配置同步步数、睡眠和静息心率。</small></div>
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
    <ProactiveConnectionList :connections="xiaomiHealthConnections" provider="小米运动健康" />
    <ul v-if="proactiveDashboard?.health.length" class="proactive-health-list">
      <li v-for="sample in proactiveDashboard.health" :key="sample.id"><span>{{ healthMetricLabel(sample) }}</span><strong>{{ healthMetricValue(sample) }}</strong><small>{{ sample.localDate }}</small></li>
    </ul>
  </section>
</template>

<style scoped>
.connection-help { margin: 0 0 12px; font-size: 13px; color: var(--text-secondary); }
.proactive-integration-section { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; container-type: inline-size; }
.proactive-integration-section + section { margin-top: 24px; }
.integration-heading, label, .proactive-entity-list span { display: grid; min-width: 0; gap: 6px; }
.integration-heading strong { font-size: 15px; }
.integration-heading small, label, li small { color: var(--text-secondary); font-size: 13px; line-height: 1.55; }
form, .proactive-health-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
form .wide { grid-column: 1 / -1; }
form button { justify-self: start; align-self: end; min-height: 42px; }
input.aervox-field { width: 100%; min-width: 0; min-height: 42px; box-sizing: border-box; font-size: 14px; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: grid; align-items: center; gap: 8px; padding-block: 8px; }
.proactive-entity-list li { grid-template-columns: auto minmax(0, 1fr) minmax(80px, 34%); }
.proactive-health-list li { grid-template-columns: 1fr auto; }
.proactive-health-list small { grid-column: 1 / -1; }
@container (max-width: 440px) {
  form, .proactive-health-list { grid-template-columns: minmax(0, 1fr); }
  input.aervox-field { font-size: 16px; min-height: 44px; }
  .proactive-entity-list li { grid-template-columns: auto minmax(0, 1fr); }
  .proactive-ops-input { grid-column: 1 / -1; }
}
</style>
