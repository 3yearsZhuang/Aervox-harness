// Installs Pixi 7's static uniform synchronizer, which replaces the `new Function`
// compilation Pixi otherwise performs for shader uniforms. Every renderer (Web,
// Desktop, mobile APK) ships a CSP without 'unsafe-eval', so this import is a
// functional requirement, not an optimization. It must come before any Application
// is constructed; the import order here guarantees that.
import '@pixi/unsafe-eval'
import { Application, Container } from 'pixi.js'
import type { Live2DModel as Live2DModelType } from '@sekai-world/pixi-live2d-display-mulmotion/cubism4'
import { fetchModel3Json, type AervoxLive2DModel, type Live2DPose, type ResolvedCubismAsset } from './model'
import { fitLive2DModelToViewport, type Live2DViewportFitOptions } from './layout'

export type Live2DControllerStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface Live2DInteractionOptions {
  /** 同一窗口内两次动作的最短间隔，避免连续点击抢占动画。 */
  motionCooldownMs?: number
  /** 自动待机调度的最短和最长间隔。 */
  idleDelayMs?: readonly [number, number]
  /** 待机调度时实际播放手部动作的概率。 */
  idleMotionChance?: number
  /** 待机调度时移动视线的概率。 */
  gazeChance?: number
}

type ResolvedLive2DInteractionOptions = Required<Live2DInteractionOptions>

const DEFAULT_INTERACTION_OPTIONS: ResolvedLive2DInteractionOptions = {
  motionCooldownMs: 480,
  idleDelayMs: [55_000, 95_000] as const,
  idleMotionChance: 0.16,
  gazeChance: 0.45,
}

/**
 * 待机手部动作样式池：每个池一种风格，节拍间切换风格避免重复。
 * 依次为：摆姿势 / 小摆弄 / 挥手互动 / 轻松摇摆 / 默认体态。
 */
const IDLE_HAND_STYLES: readonly (readonly string[])[] = [
  ['w-normal-pose01', 'w-normal-pose02', 'w-normal-pose03', 'w-normal-pose04', 'w-normal-pose05', 'w-normal-pose06'],
  ['w-normal-fidget01', 'w-cute-fidget01', 'w-animal-fidget01', 'w-animal-fidget02'],
  ['w-adult-shakehand01', 'w-cool-shakehand01', 'w-happy-shakehand01', 'w-happy-wandahoi01'],
  ['w-normal-yurayura01', 'w-normal-default01', 'w-happy-purpose01'],
  ['w-normal-armescape01n', 'w-normal-armescape02n', 'w-normal-armescape03ln', 'w-normal-armescape03rn'],
]

export class AervoxLive2DController {
  readonly app: Application
  readonly stage: Container
  status: Live2DControllerStatus = 'idle'
  model: Live2DModelType | null = null
  assets: ResolvedCubismAsset | null = null
  private destroyed = false
  private resizeListener: (() => void) | null = null
  private resizeObserver: ResizeObserver | null = null
  private visibilityListener: (() => void) | null = null
  private idleTimer: number | null = null
  private blinkTimer: number | null = null
  private blinkReleaseTimer: number | null = null
  private speakingTimer: number | null = null
  private speakingUntil = 0
  private idleEnabled = true
  private interactionOptions: ResolvedLive2DInteractionOptions = { ...DEFAULT_INTERACTION_OPTIONS }
  private lastMotionAt = 0
  private lastMotionToken = ''
  /** 上一次待机手部风格池下标：节拍间切换风格，避免连续同风格 */
  private lastIdleStyleIndex: number | null = null
  /** 上一次播放的待机手部动作名：同风格内也避开立即重复 */
  private lastIdleMotionName: string | null = null
  /** 视线占用截止时间戳：操作反馈看向卡片期间，待机视线游移不打断 */
  private gazeHoldUntil = 0
  /** 平滑视线跟随：目标点与当前点按帧插值，避免 focus() 瞬移 */
  private focusCurrent: { x: number; y: number } | null = null
  private focusTarget: { x: number; y: number } | null = null
  private readonly focusTicker = (): void => {
    if (!this.model || !this.focusCurrent || !this.focusTarget) return
    const dx = this.focusTarget.x - this.focusCurrent.x
    const dy = this.focusTarget.y - this.focusCurrent.y
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return
    this.focusCurrent.x += dx * 0.12
    this.focusCurrent.y += dy * 0.12
    this.model.focus(this.focusCurrent.x, this.focusCurrent.y)
  }

  constructor(private readonly host: HTMLElement) {
    const width = host.clientWidth
    const height = host.clientHeight
    this.app = new Application({
      antialias: true,
      autoStart: false,
      autoDensity: true,
      backgroundAlpha: 0,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      // A hidden ancestor has zero client size. Keep a valid framebuffer until
      // the host becomes measurable; all resizing is owned by our listener.
      width: Number.isFinite(width) && width > 0 ? width : 1,
      height: Number.isFinite(height) && height > 0 ? height : 1,
    })
    host.appendChild(this.app.view as HTMLCanvasElement)
    this.stage = this.app.stage as Container
  }

  async load(modelDefinition: AervoxLive2DModel, options?: { diversifyIdle?: boolean; fit?: Live2DViewportFitOptions; interaction?: Live2DInteractionOptions }): Promise<void> {
    if (this.destroyed) throw new DOMException('Live2D disposed', 'AbortError')
    this.status = 'loading'
    try {
      const assets = await fetchModel3Json(modelDefinition)
      if (this.destroyed) throw new DOMException('Live2D disposed', 'AbortError')
      this.assets = assets
      this.interactionOptions = resolveInteractionOptions(options?.interaction)
      // 运行时会在每个动作结束后自动重播 Idle 组。模型资产只有一个
      // 待机动作时，这条内部循环会让角色持续晃动，宿主定时器也无法真正
      // 控制节奏。这里交给宿主统一调度，保留呼吸参数和低频反馈即可。
      this.configureCalmIdleGroup()
      // The validated model3 contract needs only Cubism Core, not the aggregate
      // entry's Cubism 2 runtime. Keep loading lazy so failures reach the retry UI.
      const { Live2DModel } = await import('@sekai-world/pixi-live2d-display-mulmotion/cubism4')
      if (this.destroyed) throw new DOMException('Live2D disposed', 'AbortError')
      // Pass the validated JSON so external motion metadata reaches the runtime.
      const loadedModel = await Live2DModel.from({ ...this.assets.manifest, url: this.assets.manifestUrl }, {
        autoHitTest: false,
        autoFocus: false,
        autoUpdate: true,
        ticker: this.app.ticker,
      })
      if (this.destroyed) {
        loadedModel.destroy({ children: true })
        throw new DOMException('Live2D disposed', 'AbortError')
      }
      this.model = loadedModel
      this.stage.addChild(loadedModel)
      const scaleFactor = modelDefinition.scale ?? 1
      const fitOptions = { ...options?.fit, scaleFactor: scaleFactor * (options?.fit?.scaleFactor ?? 1) }
      this.resizeListener = () => {
        if (this.destroyed || !this.model) return
        const width = this.host.clientWidth
        const height = this.host.clientHeight
        // display:none does not change document.hidden. Never fit or render a
        // zero viewport: a singular model transform can poison Cubism focus.
        if (document.hidden || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
          this.app.stop()
          return
        }
        this.app.renderer.resize(width, height)
        fitLive2DModelToViewport(this.app, this.model, fitOptions)
        this.resetFocusPoint()
        this.app.render()
        this.app.start()
      }
      this.resizeListener()
      window.addEventListener('resize', this.resizeListener)
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(this.resizeListener)
        this.resizeObserver.observe(this.host)
      }
      this.visibilityListener = () => {
        if (typeof document === 'undefined') return
        this.resizeListener?.()
      }
      document.addEventListener('visibilitychange', this.visibilityListener)
      this.model.eventMode = 'static'
      this.model.cursor = 'pointer'
      this.status = 'ready'
      this.resetFocusPoint()
      this.app.ticker.add(this.focusTicker)
      this.configureNaturalMovements()
      if (options?.diversifyIdle !== false) this.scheduleIdleMotion()
      this.scheduleBlink()
    } catch (error) {
      this.status = 'error'
      this.destroy()
      throw error
    }
  }

  playMotion(group: string, index = 0, priority = 2): boolean {
    const definitions = this.model?.internalModel.motionManager?.definitions[group] ?? []
    const definition = definitions[index] as { Name?: string; name?: string; File?: string } | undefined
    if (!definition || !this.model) return false
    const token = `${group}:${definition.Name ?? definition.name ?? definition.File ?? index}`
    if (!this.acceptMotion(token, priority)) return false
    void this.model.motion(group, index, priority)
    return true
  }

  playExpression(index: number): void {
    if (this.model) void this.model.expression(index)
  }

  playExpressionByName(name: string): void {
    const definitions = this.model?.internalModel.motionManager?.expressionManager?.definitions ?? []
    const index = definitions.findIndex((definition: { Name?: string; name?: string }) =>
      definition.Name === name || definition.name === name || definition.Name?.toLowerCase() === name.toLowerCase() || definition.name?.toLowerCase() === name.toLowerCase())
    if (index >= 0) {
      this.playExpression(index)
      return
    }
    this.playFacialByName(name)
  }

  playFacialByName(name: string): void {
    this.playNamedMotion('Facial', name)
  }

  playNamedMotion(group: string, name: string, priority = 2): boolean {
    const definitions = this.model?.internalModel.motionManager?.definitions[group] ?? []
    const index = definitions.findIndex((definition: { Name?: string; name?: string; File?: string }) =>
      definition.Name === name || definition.name === name || definition.File?.endsWith(`/${name}.motion3.json`) || definition.File?.endsWith(`/${name}`))
    return index >= 0 ? this.playMotion(group, index, priority) : false
  }

  playPose(pose: Live2DPose): void {
    if (pose.expression) this.playFacialByName(pose.expression)
    if (pose.motion) this.playNamedMotion('Motion', pose.motion)
  }

  private acceptMotion(token: string, priority: number): boolean {
    const now = Date.now()
    const elapsed = now - this.lastMotionAt
    if (priority < 3 && elapsed < this.interactionOptions.motionCooldownMs) return false
    if (priority < 3 && token === this.lastMotionToken && elapsed < this.interactionOptions.motionCooldownMs * 2) return false
    this.lastMotionAt = now
    this.lastMotionToken = token
    return true
  }

  listMotions(): string[] {
    return Object.values(this.model?.internalModel.motionManager?.definitions ?? {}).flatMap((definitions) =>
      (definitions ?? []).map((definition: { Name?: string; name?: string; File?: string }) => definition.Name ?? definition.name ?? definition.File ?? ''))
  }

  listExpressions(): string[] {
    const facial = this.model?.internalModel.motionManager?.definitions.Facial ?? []
    return facial.map((definition: { Name?: string; name?: string; File?: string }) => definition.Name ?? definition.name ?? definition.File ?? '')
  }

  setIdleEnabled(enabled: boolean): void {
    this.idleEnabled = enabled
    if (!enabled && this.idleTimer !== null) {
      window.clearTimeout(this.idleTimer)
      this.idleTimer = null
    }
    if (enabled) this.scheduleIdleMotion()
  }

  setFocus(x: number, y: number): void {
    this.model?.focus(x, y)
  }

  /** 将视线平滑移向视口坐标（自动换算为画布局部坐标）；holdMs 期间待机视线游移不打断 */
  focusViewportPoint(clientX: number, clientY: number, holdMs = 0): void {
    const rect = this.host.getBoundingClientRect()
    this.focusTarget = { x: clientX - rect.left, y: clientY - rect.top }
    if (holdMs > 0) this.gazeHoldUntil = Date.now() + holdMs
  }

  /** 视线回到画布中心偏上（默认朝向观众） */
  focusViewportCenter(): void {
    const rect = this.host.getBoundingClientRect()
    this.focusTarget = { x: rect.width / 2, y: rect.height * 0.38 }
  }

  private resetFocusPoint(): void {
    const rect = this.host.getBoundingClientRect()
    const center = { x: rect.width / 2, y: rect.height * 0.38 }
    this.focusCurrent = { ...center }
    this.focusTarget = center
  }

  setMouthOpen(value: number): void {
    const core = this.model?.internalModel?.coreModel as { setParameterValueById?: (id: string, value: number, weight?: number) => void } | undefined
    core?.setParameterValueById?.('ParamMouthOpenY', Math.max(0, Math.min(1, value)), 1)
  }

  speakText(text: string): void {
    if (!text.trim()) return
    this.speakingUntil = Math.max(this.speakingUntil, Date.now() + Math.min(5_000, Math.max(650, text.length * 55)))
    if (this.speakingTimer !== null) return
    this.speakingTimer = window.setInterval(() => {
      if (Date.now() >= this.speakingUntil) {
        if (this.speakingTimer !== null) window.clearInterval(this.speakingTimer)
        this.speakingTimer = null
        this.speakingUntil = 0
        this.setMouthOpen(0)
        return
      }
      this.setMouthOpen(0.2 + Math.random() * 0.8)
    }, 85)
  }

  private configureNaturalMovements(): void {
    const internal = this.model?.internalModel as { breath?: { setParameters: (params: unknown[]) => void } } | undefined
    internal?.breath?.setParameters([
      { parameterId: 'ParamAngleX', offset: 0, peak: 4.5, cycle: 10, weight: 0.42 },
      { parameterId: 'ParamAngleY', offset: 0, peak: 2.8, cycle: 7, weight: 0.38 },
      { parameterId: 'ParamAngleZ', offset: 0, peak: 2.2, cycle: 11, weight: 0.38 },
      { parameterId: 'ParamBodyAngleX', offset: 0, peak: 1.8, cycle: 24, weight: 0.34 },
      { parameterId: 'ParamBreath', offset: 0, peak: 0.28, cycle: 5.5, weight: 0.38 },
    ])
  }

  private scheduleIdleMotion(): void {
    if (!this.idleEnabled || !this.model || this.idleTimer !== null) return
    this.idleTimer = window.setTimeout(() => {
      this.idleTimer = null
      // 大多数待机节拍保持不动。偶尔换一种不同于上次风格的手部动作，
      // 视线也只在少数节拍里游移，避免桌宠像在持续响应不存在的事件。
      if (Math.random() < this.interactionOptions.idleMotionChance) {
        this.playIdleHandMotion()
      }
      if (Math.random() < this.interactionOptions.gazeChance) {
        this.wanderGaze()
      }
      this.scheduleIdleMotion()
    }, randomBetween(...this.interactionOptions.idleDelayMs))
  }

  /**
   * 播放一种待机手部动作：先切换到不同于上次的风格池，再在池内避开上次的动作名。
   * 用 NORMAL 优先级保证能打断库的 idle 自动循环（IDLE 级），又不会打断用户操作反馈（同级被拒）。
   * 找不到具名动作（模型不含该 Motion）时返回 false，保持当前安静姿态。
   */
  private playIdleHandMotion(): boolean {
    if (IDLE_HAND_STYLES.length === 0) return false
    let styleIndex = Math.floor(Math.random() * IDLE_HAND_STYLES.length)
    if (IDLE_HAND_STYLES.length > 1 && styleIndex === this.lastIdleStyleIndex) {
      styleIndex = (styleIndex + 1 + Math.floor(Math.random() * (IDLE_HAND_STYLES.length - 1))) % IDLE_HAND_STYLES.length
    }
    const pool = IDLE_HAND_STYLES[styleIndex]
    const candidates = pool.filter((name) => name !== this.lastIdleMotionName)
    const choices = candidates.length > 0 ? candidates : pool
    const name = choices[Math.floor(Math.random() * choices.length)]
    if (!this.playNamedMotion('Motion', name, 2)) return false
    this.lastIdleStyleIndex = styleIndex
    this.lastIdleMotionName = name
    return true
  }

  /**
   * 清空模型 manifest 的 Idle 组。
   * Live2D 运行时会在动作结束后自动再次播放 Idle 组，因此不能保留一个
   * 看似安静、实际仍会循环的动作。低频手部反馈由宿主定时器单独触发。
   */
  private configureCalmIdleGroup(): void {
    const motions = this.assets?.manifest.FileReferences.Motions
    if (!motions) return
    motions.Idle = []
  }

  /** 待机视线游移：在中心附近随机取一个点缓慢漂过去，操作反馈占用期间不打断 */
  private wanderGaze(): void {
    if (!this.model || Date.now() < this.gazeHoldUntil) return
    const rect = this.host.getBoundingClientRect()
    this.focusTarget = {
      x: rect.width * (0.5 + (Math.random() - 0.5) * 0.32),
      y: rect.height * (0.38 + (Math.random() - 0.5) * 0.24),
    }
  }

  private scheduleBlink(): void {
    if (!this.model || this.blinkTimer !== null) return
    this.blinkTimer = window.setTimeout(() => {
      this.blinkTimer = null
      const internal = this.model?.internalModel as { coreModel?: { setParameterValueById?: (id: string, value: number, weight?: number) => void }; settings?: { getEyeBlinkParameters?: () => string[] | undefined } } | undefined
      const core = internal?.coreModel
      const parameterIds = internal?.settings?.getEyeBlinkParameters?.() ?? ['ParamEyeLOpen', 'ParamEyeROpen']
      parameterIds.forEach((id) => core?.setParameterValueById?.(id, 0, 1))
      this.blinkReleaseTimer = window.setTimeout(() => {
        parameterIds.forEach((id) => core?.setParameterValueById?.(id, 1, 1))
        this.blinkReleaseTimer = null
      }, 120)
      this.scheduleBlink()
    }, 10_000 + Math.random() * 8_000)
  }

  playFirstAvailableMotion(pattern: RegExp): boolean {
    const groups = this.model?.internalModel.motionManager?.definitions ?? {}
    const directGroup = Object.entries(groups).find(([name, definitions]) => pattern.test(name) && (definitions ?? []).length > 0)
    if (directGroup) {
      return this.playMotion(directGroup[0], Math.floor(Math.random() * (directGroup[1] ?? []).length))
    }
    for (const [group, definitions] of Object.entries(groups)) {
      const matchIndex = (definitions ?? []).findIndex((definition: { Name?: string; name?: string; File?: string }) =>
        pattern.test(definition.Name ?? definition.name ?? definition.File ?? ''))
      if (matchIndex >= 0) {
        return this.playMotion(group, matchIndex)
      }
    }
    return false
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.app.ticker.remove(this.focusTicker)
    if (this.idleTimer !== null) window.clearTimeout(this.idleTimer)
    if (this.blinkTimer !== null) window.clearTimeout(this.blinkTimer)
    if (this.blinkReleaseTimer !== null) window.clearTimeout(this.blinkReleaseTimer)
    if (this.speakingTimer !== null) window.clearInterval(this.speakingTimer)
    if (this.resizeListener) window.removeEventListener('resize', this.resizeListener)
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    if (this.visibilityListener && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener)
      this.visibilityListener = null
    }
    this.model?.destroy({ children: true })
    this.app.destroy(true, { children: true, texture: true, baseTexture: true })
    this.resizeListener = null
    this.model = null
    this.assets = null
    this.blinkTimer = null
    this.blinkReleaseTimer = null
    this.idleTimer = null
    this.speakingTimer = null
    this.speakingUntil = 0
    this.lastMotionAt = 0
    this.lastMotionToken = ''
  }
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * Math.max(max - min, 0)
}

function resolveInteractionOptions(options?: Live2DInteractionOptions): ResolvedLive2DInteractionOptions {
  const cooldown = Number.isFinite(options?.motionCooldownMs) ? Math.max(0, options!.motionCooldownMs!) : DEFAULT_INTERACTION_OPTIONS.motionCooldownMs
  const requestedRange = options?.idleDelayMs
  const minDelay = Number.isFinite(requestedRange?.[0]) ? Math.max(5_000, requestedRange![0]) : DEFAULT_INTERACTION_OPTIONS.idleDelayMs[0]
  const maxDelay = Number.isFinite(requestedRange?.[1]) ? Math.max(minDelay, requestedRange![1]) : DEFAULT_INTERACTION_OPTIONS.idleDelayMs[1]
  const motionChance = Number.isFinite(options?.idleMotionChance) ? Math.min(Math.max(options!.idleMotionChance!, 0), 1) : DEFAULT_INTERACTION_OPTIONS.idleMotionChance
  const gazeChance = Number.isFinite(options?.gazeChance) ? Math.min(Math.max(options!.gazeChance!, 0), 1) : DEFAULT_INTERACTION_OPTIONS.gazeChance
  return {
    motionCooldownMs: cooldown,
    idleDelayMs: [minDelay, maxDelay],
    idleMotionChance: motionChance,
    gazeChance,
  }
}
