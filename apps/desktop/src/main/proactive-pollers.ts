import {createHash} from 'node:crypto'
import {redactCredentialMaterial} from '@aervox/contracts'
import type {ProactiveProfileStatus} from '@aervox/contracts/proactive'
import type {ProactiveHost} from './proactive-host'
import type {ProactiveApiClient} from './proactive-api'
import type {ProactiveSourceAdapters, ProactiveWideSourceId} from './proactive-source-adapters'

export const scheduledWideSources: readonly ProactiveWideSourceId[] = [
    'device.screen_capture',
    'device.browser_activity',
    'filesystem.full_disk_watch',
    'device.app_activity',
]

export interface ProactivePollersDependencies {
    proactiveHost: Pick<ProactiveHost, 'shouldCollect' | 'getStatus'>
    proactiveApi: Pick<ProactiveApiClient, 'getLatestStatus' | 'ingestCapture' | 'compositeStatus'>
    getSourceAdapters: () => Pick<ProactiveSourceAdapters, 'capture'>
    getFileRoots: () => readonly string[]
    readClipboardText: () => string
    getSystemIdleTime: () => number
    broadcastStatus: (status: ProactiveProfileStatus) => void
    notify: (title: string, body: string) => void
    now?: () => number
}

export function createProactivePollers(deps: ProactivePollersDependencies) {
    const now = deps.now ?? Date.now
    let lastClipboardChecksum: string | undefined
    let lastIdlePresenceState: 'active' | 'idle' | 'away' | undefined
    let lastIdleHeartbeatAt = 0

    async function pollClipboard(): Promise<void> {
        if (!deps.proactiveHost.shouldCollect()) return
        const clipboardGrant = deps.proactiveApi.getLatestStatus()?.capabilities.find((capability) => capability.id === 'device.clipboard')
        if (clipboardGrant?.osStatus !== 'granted') return
        const text = deps.readClipboardText()
        if (!text) return
        const sanitized = redactCredentialMaterial(text)
        const checksum = createHash('sha256').update(sanitized, 'utf8').digest('hex')
        if (checksum === lastClipboardChecksum) return
        lastClipboardChecksum = checksum
        await deps.proactiveApi.ingestCapture('device.clipboard', {
            payloadText: sanitized,
            payload: {checksum, adapter: 'electron-clipboard-v1'},
            contentType: 'text/plain',
            checksum,
            stableId: true,
        })
    }

    // CR-038：idle 源端边沿聚合；状态变化立即发，连续状态仅每 5 分钟心跳。
    async function pollIdleState(): Promise<void> {
        if (!deps.proactiveHost.shouldCollect()) return
        const idleGrant = deps.proactiveApi.getLatestStatus()?.capabilities.find((capability) => capability.id === 'system.idle_state')
        if (idleGrant?.osStatus !== 'granted') return
        const idleSeconds = deps.getSystemIdleTime()
        const presenceState = idleSeconds < 60 ? 'active' : idleSeconds < 15 * 60 ? 'idle' : 'away'
        const nowMs = now()
        if (presenceState === lastIdlePresenceState && nowMs - lastIdleHeartbeatAt < 5 * 60_000) return
        lastIdlePresenceState = presenceState
        lastIdleHeartbeatAt = nowMs
        const observedAt = new Date(nowMs).toISOString()
        const checksum = createHash('sha256').update(`system.idle_state:${presenceState}:${observedAt}`, 'utf8').digest('hex')
        await deps.proactiveApi.ingestCapture('system.idle_state', {
            payload: {idleSeconds, presenceState, adapter: 'electron-power-monitor-v2'},
            contentType: 'application/json',
            checksum,
            stableId: true,
        })
    }

    async function pollWideSources(sourceIds: readonly ProactiveWideSourceId[] = scheduledWideSources): Promise<void> {
        if (!deps.proactiveHost.shouldCollect()) return
        const localStatus = await deps.proactiveHost.getStatus('full_access')
        const sourceAdapters = deps.getSourceAdapters()
        const fileRoots = deps.getFileRoots()
        for (const sourceId of sourceIds) {
            const capability = localStatus.capabilities.find((item) => item.id === sourceId)
            if (capability?.osStatus !== 'granted') continue
            const batch = await sourceAdapters.capture(sourceId, {
                includeContent: sourceId === 'device.screen_capture',
                allowSensitiveContent: sourceId === 'device.screen_capture',
                roots: sourceId === 'filesystem.full_disk_watch' ? [...fileRoots] : undefined,
                includePaths: false,
                maxItems: 100,
                maxDepth: 4,
            })
            for (const record of batch.records) {
                const payload = {
                    eventType: record.eventType,
                    payload: record.payload,
                    metadata: record.metadata,
                    adapterBatch: {complete: batch.complete, reason: batch.reason},
                }
                const canonical = JSON.stringify({sourceId, payload, payloadText: record.payloadText ?? ''})
                const checksum = createHash('sha256').update(canonical, 'utf8').digest('hex')
                await deps.proactiveApi.ingestCapture(sourceId, {
                    payloadText: record.payloadText,
                    payload,
                    contentType: record.contentType,
                    checksum,
                    stableId: true,
                })
            }
        }
    }

    async function heartbeat(notifyUser = false): Promise<void> {
        if (!deps.proactiveHost.shouldCollect()) return
        try {
            const status = await deps.proactiveApi.compositeStatus('full_access')
            deps.broadcastStatus(status)
            if (notifyUser) {
                const state = status.effectiveState === 'active'
                    ? '主动智能模式已恢复'
                    : status.effectiveState === 'limited'
                        ? '主动智能模式已恢复，但部分来源仍需处理'
                        : '主动智能模式当前已挂起'
                deps.notify('Aervox 主动智能', state)
            }
        } catch (error) {
            if (notifyUser) {
                deps.notify(
                    'Aervox 主动智能恢复失败',
                    error instanceof Error ? error.message : '本地 Host 无法恢复',
                )
            }
            throw error
        }
    }

    function start(): () => void {
        void heartbeat(true).catch(() => undefined)
        const timers = [
            setInterval(() => {
                void heartbeat().catch(() => undefined)
            }, 60_000),
            setInterval(() => {
                void pollClipboard().catch(() => undefined)
            }, 3_000),
            setInterval(() => {
                void pollWideSources().catch(() => undefined)
            }, 5 * 60_000),
            setInterval(() => {
                void pollWideSources(['device.app_activity']).catch(() => undefined)
            }, 5_000),
            // CR-038：5s 检测 + 边沿聚合，状态变化可在秒级进入事件流。
            setInterval(() => {
                void pollIdleState().catch(() => undefined)
            }, 5_000),
        ]
        void pollWideSources().catch(() => undefined)
        void pollIdleState().catch(() => undefined)
        return () => {
            for (const timer of timers) clearInterval(timer)
        }
    }

    return {
        pollClipboard,
        pollIdleState,
        pollWideSources,
        heartbeat,
        start,
    }
}
