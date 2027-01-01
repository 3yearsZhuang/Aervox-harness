import { afterEach, expect, it, vi } from 'vitest'
import { MizukiMotion } from '../src/live2d/model'
import { petReact, petReactSignal } from '../src/live2d/petReactions'

afterEach(() => vi.restoreAllMocks())

it('translates software events into semantic Live2D reactions', () => {
  const listener = vi.fn()
  window.addEventListener('aervox:pet-react', listener)

  petReactSignal('approval', { lookDuration: 3200 })

  const detail = (listener.mock.calls[0]?.[0] as CustomEvent).detail
  expect([MizukiMotion.w_cute_forward01, MizukiMotion.w_normal_forward01, MizukiMotion.w_happy_forward01]).toContain(detail.motion)
  expect(detail.dedupeKey).toBe('approval')
  expect(detail.lookDuration).toBe(3200)
  window.removeEventListener('aervox:pet-react', listener)
})

it('keeps low-level speech updates independent from pose deduplication', () => {
  const listener = vi.fn()
  window.addEventListener('aervox:pet-react', listener)

  petReact({ speak: '正在输出' })

  expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toEqual({ speak: '正在输出' })
  window.removeEventListener('aervox:pet-react', listener)
})
