<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus/es/components/message/index.mjs'
import { useMaterial3, useMobileBackNavigation } from '@aervox/ui/material3'
import type { BuiltinUIPlugin } from '@aervox/ui/plugin-api'
import { createMobileSurfaceLocation } from './mobile-surface-location'
import {createSurfaceNavigation, resolveSurfaceChoice, resolveWebPlatform, UISurfaceHost} from '@aervox/ui-host'
import defaultSurface, {compactSurface} from '@aervox/plugin-workbench-ui'
import proactiveSurface from '@aervox/plugin-proactive-ui'
// CR-060：第一方插件按**包路径**装配，宿主不绑定插件私有符号（见 check-host-domain-purity）
import * as firstPartyPlugin from '@aervox/plugin-focus-mode/ui'
import * as campusPlugin from '@aervox/plugin-flowcampus/ui'
// CR-065 切片四：内置设置面板同为受信构建输入，由组合根显式注入
import { settingsPanels } from '@aervox/plugin-panels-ui'
import { hasCompletedOnboarding, markOnboardingCompleted } from '@aervox/plugin-panels-ui/onboarding/state'
import NativeRuntimePanel from './mobile/NativeRuntimePanel.vue'
import NativeLearningPanel from './mobile/NativeLearningPanel.vue'
import { nativeStorage, nativeStorageFailed } from './mobile/native-storage'
import { notifyNativeUiReady } from './mobile/native-startup'

const reloadSurface = () => { if (mobileLocation) mobileLocation.reload(); else window.location.reload() }
const nativeRuntime = 'AervoxM0Native' in window && window.AervoxM0Native != null
const startupEvents = nativeRuntime ? { ready: notifyNativeUiReady, failed: notifyNativeUiReady } : {}
const hostSettingsPanels = nativeRuntime ? [{ category: 'model', component: NativeRuntimePanel }] : settingsPanels
const pluginDefinitions: BuiltinUIPlugin[] = nativeRuntime ? [] : [
  firstPartyPlugin.default,
  campusPlugin.default,
]

const platform = resolveWebPlatform({
  configuredPlatform: import.meta.env.VITE_AERVOX_PLATFORM,
  userAgent: window.navigator.userAgent,
  maxTouchPoints: window.navigator.maxTouchPoints,
})
let surfaceStorage: Storage | undefined
try { surfaceStorage = window.localStorage } catch { /* 浏览器禁止存储时仍按平台或 URL 打开 */ }
const OnboardingFlow = defineAsyncComponent(() => import('@aervox/plugin-panels-ui/onboarding').then(module => module.OnboardingFlow))
const surfaceStarted = ref(hasCompletedOnboarding(surfaceStorage))
const showOnboarding = ref(!surfaceStarted.value)
function completeOnboarding() { markOnboardingCompleted(surfaceStorage); surfaceStarted.value = true; showOnboarding.value = false }
function replayOnboarding() { showOnboarding.value = true }
onMounted(() => window.addEventListener('aervox:configure-companion', replayOnboarding))
onBeforeUnmount(() => window.removeEventListener('aervox:configure-companion', replayOnboarding))
// CR-065 切片六：组合根显式持有受信界面清单，按用户选择（?surface= 或本地存储）装配根界面
const availableSurfaces = nativeRuntime ? [proactiveSurface] : [defaultSurface, compactSurface, proactiveSurface]
const material = useMaterial3()
const defaultSurfaceId = nativeRuntime || material ? proactiveSurface.id : defaultSurface.id
const mainSurface = resolveSurfaceChoice(availableSurfaces, surfaceStorage, {
  storageKey: 'aervox.surface.main',
  defaultSurfaceId,
  queryValue: new URLSearchParams(window.location.search).get('surface'),
})
// Surface selection can be requested by any registered settings panel. Keep the
// barrier at the composition root so every mobile replace shares the same policy.
const mobileBack = useMobileBackNavigation()
const mobileLocation = material && mobileBack ? createMobileSurfaceLocation(
  window.location,
  () => mobileBack.whenSettled(),
  () => { ElMessage.error('暂时无法更新界面，请重试。') },
) : undefined
onBeforeUnmount(() => mobileLocation?.dispose())
const surfaceNavigation = createSurfaceNavigation(availableSurfaces, {
  currentSurfaceId: mainSurface.id, defaultSurfaceId, storageKey: 'aervox.surface.main',
  storage: surfaceStorage, location: mobileLocation?.location ?? window.location,
})
</script>

<template>
  <p v-if="nativeRuntime && nativeStorageFailed" class="native-storage-warning" role="alert">草稿暂未保存到手机，请保持应用打开并复制待发送内容。</p>
  <!-- CR-060：第一方插件由组合根显式注入 -->
  <OnboardingFlow
    v-if="showOnboarding"
    class="window-onboarding"
    :replay="hasCompletedOnboarding(surfaceStorage)"
    :model-setup="nativeRuntime ? NativeRuntimePanel : undefined"
    @complete="completeOnboarding"
    @dismiss="showOnboarding = false"
    v-on="startupEvents"
  />
  <UISurfaceHost
    v-if="surfaceStarted"
    v-show="!showOnboarding"
    :plugin="mainSurface"
    :request-reload="reloadSurface"
    surface="main"
    :platform="platform"
    :view-props="{ interactionSuspended: showOnboarding, showCompanion: platform === 'web', surfaceNavigation, nativeRuntime, draftStorage: nativeRuntime ? nativeStorage : undefined, learningPanel: nativeRuntime ? NativeLearningPanel : undefined }"
    :plugins="pluginDefinitions"
    :settings-panels="hostSettingsPanels"
    @replay-onboarding="replayOnboarding"
    v-on="startupEvents"
  />
</template>

<style scoped>
.native-storage-warning {
  position: fixed;
  z-index: 1000;
  inset-inline: 16px;
  top: calc(env(safe-area-inset-top, 0px) + 56px);
  margin: 0;
  padding: 12px 16px;
  border-radius: 16px;
  color: var(--md-sys-color-on-error-container, #410e0b);
  background: var(--md-sys-color-error-container, #f9dedc);
  font-size: 14px;
  line-height: 20px;
}
</style>
