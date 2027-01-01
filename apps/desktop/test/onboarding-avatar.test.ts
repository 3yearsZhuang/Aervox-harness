// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { configureAervoxClient } from '@aervox/api-client'
import { DEFAULT_AERVOX_MODEL } from '@aervox/ui/live2d/model'
import { getLive2DFramingOptions } from '@aervox/ui/live2d/layout'

const renderer = vi.hoisted(() => ({ load: vi.fn(), destroy: vi.fn() }))
vi.mock('../../../packages/ui/src/live2d/controller', () => ({
  AervoxLive2DController: class { load = renderer.load; destroy = renderer.destroy },
}))
vi.mock('@aervox/api-client', async importOriginal => ({
  ...await importOriginal<typeof import('@aervox/api-client')>(),
  useAervoxPersonas: () => ({ loadPersonas: async () => undefined, error: { value: null }, activePersona: { value: null } }),
  useAervoxLLM: () => ({
    presetProviders: [],
    loadProviders: async () => [],
    getConfig: async () => { throw new Error('First launch') },
  }),
}))
import { OnboardingFlow } from '@aervox/plugin-panels-ui/onboarding'

enableAutoUnmount(afterEach)
afterEach(() => { vi.restoreAllMocks(); delete window.aervoxLive2D })

it('uses Mizuki in onboarding and offers retry without displaying a companion mark as a failed character', async () => {
  configureAervoxClient({ platform: {} })
  renderer.load.mockRejectedValue(new Error('GPU unavailable'))
  const wrapper = mount(OnboardingFlow)
  await flushPromises()
  expect(renderer.load).toHaveBeenCalledWith(DEFAULT_AERVOX_MODEL, {
    diversifyIdle: true,
    fit: getLive2DFramingOptions('preview'),
  })
  const character = wrapper.get('.onboarding-character')
  expect(character.get('[data-status="error"]').text()).toContain('重试加载')
  expect(character.find('img, svg, .aervox-companion-mark, .character-fallback').exists()).toBe(false)
  expect(wrapper.get('.onboarding-brand .aervox-brand-mark').exists()).toBe(true)
})
