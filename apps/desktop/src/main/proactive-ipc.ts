import type {BrowserWindow, IpcMain, SaveDialogOptions, SaveDialogReturnValue, WebContents} from 'electron'
import {chmod, writeFile} from 'node:fs/promises'
import {isProfileSourceId, type ProactiveProfileStatus} from '@aervox/contracts/proactive'
import type {ProactiveHost} from './proactive-host'
import type {ProactiveApiClient} from './proactive-api'
import {
    isProfileAuthorizationRequest,
    isProfilePersistenceUpdate,
    parseProactiveActivity,
    readToolApprovalMode,
    requiredConnectionId,
    validatedHomeAssistantEntityUpdate,
    validatedHomeAssistantInput,
    validatedXiaomiInput,
    validatedXiaomiSyncInput,
    type ProactiveDesiredStateCommand,
    type ProactiveToolApprovalMode,
} from './proactive-validators'

export interface ProactiveIpcDependencies {
    ipcMain: Pick<IpcMain, 'handle' | 'removeHandler'>
    proactiveHost: ProactiveHost
    proactiveApi: Pick<
        ProactiveApiClient,
        | 'refreshLocalReady'
        | 'getServerStatus'
        | 'request'
        | 'ingestCapture'
        | 'syncActivation'
        | 'syncAuthorization'
        | 'syncCapability'
        | 'endServerActivation'
        | 'compositeStatus'
    >
    broadcastStatus: (status: unknown) => void
    revokeNativeAppActivity: () => Promise<void>
    getWindowForSender: (sender: WebContents) => BrowserWindow | null
    showSaveDialog: (owner: BrowserWindow | null, options: SaveDialogOptions) => Promise<SaveDialogReturnValue>
    writeExportFile?: (filePath: string, content: string) => Promise<void>
    now?: () => Date
}

async function defaultWriteExportFile(filePath: string, content: string): Promise<void> {
    await writeFile(filePath, content, {encoding: 'utf8', mode: 0o600})
    await chmod(filePath, 0o600).catch(() => undefined)
}

/** 主动智能 IPC 由主进程注入；注册失败和退出时仅清理本次拥有的处理器。 */
export function registerProactiveIpc(deps: ProactiveIpcDependencies): {
    dispose: () => void
    applyProactiveDesiredState: (
        desiredState: ProactiveDesiredStateCommand,
        toolApprovalMode?: ProactiveToolApprovalMode,
    ) => Promise<ProactiveProfileStatus>
} {
    const writeExportFile = deps.writeExportFile ?? defaultWriteExportFile
    const now = deps.now ?? (() => new Date())
    const channels: string[] = []
    let disposed = false
    const dispose = () => {
        if (disposed) return
        disposed = true
        for (const channel of channels) deps.ipcMain.removeHandler(channel)
    }
    const handle = (channel: string, listener: Parameters<IpcMain['handle']>[1]) => {
        deps.ipcMain.handle(channel, listener)
        channels.push(channel)
    }

    /** CR-032：desired-state 核心逻辑（IPC 与托盘 Kill Switch 共用） */
    const applyProactiveDesiredState = async (
        desiredState: ProactiveDesiredStateCommand,
        toolApprovalMode: ProactiveToolApprovalMode = 'full_access',
    ): Promise<ProactiveProfileStatus> => {
        if (desiredState !== 'enabled') await deps.revokeNativeAppActivity()
        const status = await deps.proactiveHost.setDesiredState(desiredState, toolApprovalMode)
        if (await deps.proactiveApi.refreshLocalReady()) {
            const serverStatus = await deps.proactiveApi.getServerStatus()
            if (serverStatus.revision) {
                await deps.proactiveApi.request('POST', '/v1/proactive/desired-state', {desiredState})
                if (desiredState === 'enabled') await deps.proactiveApi.syncActivation(status)
                else await deps.proactiveApi.endServerActivation(`desired_${desiredState}`)
            } else if (desiredState === 'enabled') {
                await deps.proactiveApi.syncAuthorization(status)
            }
        }
        const composite = await deps.proactiveApi.compositeStatus(toolApprovalMode)
        deps.broadcastStatus(composite)
        return composite
    }

    try {
        // CAP-033: the renderer can only observe a broker snapshot. It cannot
        // manufacture an OS grant or write the control state directly.
        handle('proactive:status', async (_event, payload: unknown) => {
            return deps.proactiveApi.compositeStatus(readToolApprovalMode(payload))
        })
        handle('proactive:authorize', async (_event, payload: unknown) => {
            if (!isProfileAuthorizationRequest(payload)) throw new Error('invalid proactive authorization request')
            const toolApprovalMode = readToolApprovalMode(payload)
            if (!await deps.proactiveApi.refreshLocalReady()) throw new Error('本地主动画像 Vault 尚未就绪')
            const status = await deps.proactiveHost.authorize(payload, toolApprovalMode)
            await deps.proactiveApi.syncAuthorization(status)
            const composite = await deps.proactiveApi.compositeStatus(toolApprovalMode)
            deps.broadcastStatus(composite)
            return composite
        })
        handle('proactive:desired-state', async (_event, payload: unknown) => {
            if (!payload || typeof payload !== 'object') throw new Error('invalid proactive desired state request')
            const desiredState = (payload as {desiredState?: unknown}).desiredState
            if (desiredState !== 'enabled' && desiredState !== 'paused' && desiredState !== 'revoked') {
                throw new Error('invalid proactive desired state')
            }
            return applyProactiveDesiredState(desiredState, readToolApprovalMode(payload))
        })
        handle('proactive:persistence', async (_event, payload: unknown) => {
            if (!payload || typeof payload !== 'object') throw new Error('invalid proactive persistence request')
            const update = (payload as {update?: unknown}).update
            if (!isProfilePersistenceUpdate(update)) throw new Error('invalid proactive persistence update')
            const toolApprovalMode = readToolApprovalMode(payload)
            const status = await deps.proactiveHost.setPersistence(update, toolApprovalMode)
            if (await deps.proactiveApi.refreshLocalReady()) {
                await deps.proactiveApi.syncCapability(status, 'background.persistent')
            }
            const composite = await deps.proactiveApi.compositeStatus(toolApprovalMode)
            deps.broadcastStatus(composite)
            return composite
        })
        handle('proactive:capability:request', async (_event, payload: unknown) => {
            if (!payload || typeof payload !== 'object') throw new Error('invalid proactive capability request')
            const id = (payload as {id?: unknown}).id
            if (!isProfileSourceId(id)) throw new Error('invalid proactive capability id')
            const toolApprovalMode = readToolApprovalMode(payload)
            const status = await deps.proactiveHost.requestCapability(id, toolApprovalMode)
            if (await deps.proactiveApi.refreshLocalReady()) await deps.proactiveApi.syncCapability(status, id)
            const composite = await deps.proactiveApi.compositeStatus(toolApprovalMode)
            deps.broadcastStatus(composite)
            return composite
        })
        handle('proactive:source:delete', async (_event, payload: unknown) => {
            if (!payload || typeof payload !== 'object') throw new Error('invalid proactive source deletion request')
            const id = (payload as {id?: unknown}).id
            if (!isProfileSourceId(id)) throw new Error('invalid proactive capability id')
            if (!await deps.proactiveApi.refreshLocalReady()) throw new Error('本地主动画像 Vault 尚未就绪')
            const serverStatus = await deps.proactiveApi.getServerStatus()
            const source = serverStatus.sources.find((grant) => grant.sourceKey === id)
            if (!source) throw new Error('主动画像来源授权不存在')
            await deps.proactiveApi.request('DELETE', `/v1/proactive/sources/${encodeURIComponent(source.id)}/data`)
            const toolApprovalMode = readToolApprovalMode(payload)
            await deps.proactiveHost.revokeCapability(id, toolApprovalMode)
            const composite = await deps.proactiveApi.compositeStatus(toolApprovalMode)
            deps.broadcastStatus(composite)
            return composite
        })
        handle('proactive:activity', async (_event, payload: unknown) => {
            const activity = parseProactiveActivity(payload)
            if (!activity) throw new Error('invalid proactive activity capture')
            return deps.proactiveApi.ingestCapture(activity.source, {
                payloadText: activity.payloadText,
                payload: {eventType: activity.eventType, metadata: activity.metadata ?? {}},
                contentType: activity.payloadText === undefined ? 'application/json' : 'text/plain',
            })
        })
        handle('proactive:claims:list', async () => {
            if (!await deps.proactiveApi.refreshLocalReady()) throw new Error('本地主动画像 Vault 尚未就绪')
            const result = await deps.proactiveApi.request<{items: unknown[]}>('GET', '/v1/proactive/claims?limit=50')
            return result.items
        })
        handle('proactive:claims:state', async (_event, payload: unknown) => {
            if (!payload || typeof payload !== 'object') throw new Error('invalid proactive claim state request')
            const {claimId, state} = payload as {claimId?: unknown; state?: unknown}
            if (typeof claimId !== 'string' || claimId.length === 0 || (state !== 'confirmed' && state !== 'rejected')) {
                throw new Error('invalid proactive claim state request')
            }
            return deps.proactiveApi.request(
                'POST',
                `/v1/proactive/claims/${encodeURIComponent(claimId)}/state`,
                {state},
            )
        })
        handle('proactive:intelligence:dashboard', async () => {
            if (!await deps.proactiveApi.refreshLocalReady()) throw new Error('本地主动画像 Vault 尚未就绪')
            return deps.proactiveApi.request('GET', '/v1/proactive/intelligence/dashboard')
        })
        handle('proactive:ha:connect', async (_event, payload: unknown) => {
            return deps.proactiveApi.request('POST', '/v1/proactive/integrations/home-assistant', validatedHomeAssistantInput(payload))
        })
        handle('proactive:ha:sync', async (_event, payload: unknown) => {
            const connectionId = requiredConnectionId(payload)
            return deps.proactiveApi.request('POST', `/v1/proactive/integrations/home-assistant/${encodeURIComponent(connectionId)}/sync`)
        })
        handle('proactive:ha:entity', async (_event, payload: unknown) => {
            const {connectionId, entityId, patch} = validatedHomeAssistantEntityUpdate(payload)
            return deps.proactiveApi.request(
                'PATCH',
                `/v1/proactive/integrations/home-assistant/${encodeURIComponent(connectionId)}/entities/${encodeURIComponent(entityId)}`,
                patch,
            )
        })
        handle('proactive:ha:delete', async (_event, payload: unknown) => {
            const connectionId = requiredConnectionId(payload)
            await deps.proactiveApi.request('DELETE', `/v1/proactive/integrations/home-assistant/${encodeURIComponent(connectionId)}`)
            return true
        })
        handle('proactive:xiaomi:connect', async (_event, payload: unknown) => {
            return deps.proactiveApi.request('POST', '/v1/proactive/integrations/xiaomi-health', validatedXiaomiInput(payload))
        })
        handle('proactive:xiaomi:sync', async (_event, payload: unknown) => {
            const {connectionId, localDate} = validatedXiaomiSyncInput(payload)
            return deps.proactiveApi.request(
                'POST',
                `/v1/proactive/integrations/xiaomi-health/${encodeURIComponent(connectionId)}/sync`,
                localDate ? {localDate} : {},
            )
        })
        handle('proactive:xiaomi:delete', async (_event, payload: unknown) => {
            const connectionId = requiredConnectionId(payload)
            await deps.proactiveApi.request('DELETE', `/v1/proactive/integrations/xiaomi-health/${encodeURIComponent(connectionId)}`)
            return true
        })
        handle('proactive:export', async (event, payload: unknown) => {
            if (!await deps.proactiveApi.refreshLocalReady()) throw new Error('本地主动画像 Vault 尚未就绪')
            const includeRaw = Boolean(payload && typeof payload === 'object' && (payload as {includeRaw?: unknown}).includeRaw === true)
            const exported = await deps.proactiveApi.request<{manifest: Record<string, unknown>; data: unknown}>(
                'GET',
                `/v1/proactive/export?includeRaw=${includeRaw ? 'true' : 'false'}`,
            )
            const owner = deps.getWindowForSender(event.sender)
            const options: SaveDialogOptions = {
                title: '导出主动智能画像数据',
                defaultPath: `aervox-proactive-export-${now().toISOString().slice(0, 10)}.json`,
                filters: [{name: 'JSON', extensions: ['json']}],
            }
            const result = await deps.showSaveDialog(owner, options)
            if (result.canceled || !result.filePath) return null
            await writeExportFile(result.filePath, `${JSON.stringify(exported, null, 2)}\n`)
            return {path: result.filePath, manifest: exported.manifest}
        })
        handle('proactive:keep-alive', () => {
            return deps.proactiveHost.shouldKeepAlive()
        })
    } catch (error) {
        dispose()
        throw error
    }

    return {dispose, applyProactiveDesiredState}
}
