import {readFile} from 'node:fs/promises'
import os from 'node:os'
import {join} from 'node:path'
import {isLiteralLoopbackUrl, redactCredentialMaterial} from '@aervox/contracts'
import type {ProfileSourceId, ProactiveProfileStatus} from '@aervox/contracts/proactive'
import type {ProactiveHost} from './proactive-host'
import {profileSources, sourceGrantState, type ProactiveToolApprovalMode} from './proactive-validators'

export interface ProactiveServerStatus {
    desiredState: 'none' | 'enabled' | 'paused' | 'revoking' | 'revoked'
    effectiveState: 'inactive' | 'configuring' | 'active' | 'limited' | 'suspended' | 'revoking'
    reason: string
    revision: {id: string; deviceId: string} | null
    sources: Array<{id: string; sourceKey: string; state: string}>
    activationLease: {id: string; epoch: string; deviceId: string} | null
}

export interface ProactiveAuthorizationResponse {
    revision: {id: string; deviceId: string}
}

export interface ProactiveCaptureInput {
    payloadText?: string
    payload?: unknown
    contentType?: string
    checksum?: string
    stableId?: boolean
}

export interface ProactiveApiClientDependencies {
    apiBaseUrl: string
    getHost: () => Pick<ProactiveHost, 'getStatus'>
    onStatusUpdated?: (status: ProactiveProfileStatus) => void
    env?: NodeJS.ProcessEnv
    platform?: NodeJS.Platform
    homedir?: () => string
    readTokenFile?: (path: string) => Promise<string>
    fetchImpl?: typeof fetch
    now?: () => Date
}

export function resolveProactiveAccessTokenPath(
    env: NodeJS.ProcessEnv = process.env,
    platform: NodeJS.Platform = process.platform,
    homedir: () => string = () => os.homedir(),
): string {
    const configured = env.AERVOX_PROACTIVE_ACCESS_TOKEN_PATH?.trim()
    if (configured) return configured
    if (platform === 'darwin') {
        return join(homedir(), 'Library', 'Application Support', 'Aervox', 'proactive-access.token')
    }
    if (platform === 'win32') {
        return join(env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'Aervox', 'proactive-access.token')
    }
    return join(env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'), 'aervox', 'proactive-access.token')
}

export function createProactiveApiClient(deps: ProactiveApiClientDependencies) {
    const env = deps.env ?? process.env
    const platform = deps.platform ?? process.platform
    const homedir = deps.homedir ?? (() => os.homedir())
    const readTokenFile = deps.readTokenFile ?? ((path: string) => readFile(path, 'utf8'))
    const fetchImpl = deps.fetchImpl ?? globalThis.fetch
    const now = deps.now ?? (() => new Date())

    let proactiveLocalReady = false
    let latestProactiveStatus: ProactiveProfileStatus | null = null
    let cachedProactiveAccessToken: string | undefined

    function rememberStatus(status: ProactiveProfileStatus): ProactiveProfileStatus {
        latestProactiveStatus = status
        deps.onStatusUpdated?.(status)
        return status
    }

    // 判定本身只有一份实现（@aervox/contracts）。这里此前只认 127.0.0.1/::1，导致按
    // 常见习惯配置 AERVOX_API_URL=http://localhost:3000 时被判为非回环，整个主动画像
    // 抛错停用，而 API 侧认为同一监听地址是安全的。
    function isLoopbackApi(): boolean {
        return isLiteralLoopbackUrl(deps.apiBaseUrl)
    }

    async function getProactiveAccessToken(): Promise<string> {
        const configured = env.AERVOX_PROACTIVE_ACCESS_TOKEN?.trim()
        if (configured) return configured
        if (cachedProactiveAccessToken) return cachedProactiveAccessToken
        const token = (await readTokenFile(resolveProactiveAccessTokenPath(env, platform, homedir))).trim()
        if (token.length < 32 || token.length > 256) throw new Error('本地主动画像访问 Token 无效')
        cachedProactiveAccessToken = token
        return token
    }

    async function localApiHeaders(): Promise<Record<string, string>> {
        const headers: Record<string, string> = {Accept: 'application/json', 'Content-Type': 'application/json'}
        const authToken = env.AERVOX_AUTH_TOKEN?.trim()
        if (authToken) headers.Authorization = `Bearer ${authToken}`
        headers['x-aervox-proactive-token'] = await getProactiveAccessToken()
        return headers
    }

    async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
        if (!isLoopbackApi()) throw new Error('主动画像 API 必须运行在本机回环地址')
        const response = await fetchImpl(`${deps.apiBaseUrl}${path}`, {
            method,
            headers: await localApiHeaders(),
            body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
            redirect: 'error',
        })
        const text = await response.text()
        if (!response.ok) throw new Error(`主动画像 API ${method} ${path} 失败（HTTP ${response.status}）${text ? `: ${text.slice(0, 240)}` : ''}`)
        return (text ? JSON.parse(text) : null) as T
    }

    async function refreshLocalReady(): Promise<boolean> {
        if (!isLoopbackApi()) {
            proactiveLocalReady = false
            return false
        }
        try {
            const manifest = await request<{processingBoundary?: unknown}>('GET', '/v1/proactive/manifest')
            proactiveLocalReady = manifest.processingBoundary === 'local_only'
        } catch {
            proactiveLocalReady = false
        }
        return proactiveLocalReady
    }

    async function getServerStatus(): Promise<ProactiveServerStatus> {
        return request<ProactiveServerStatus>('GET', '/v1/proactive/status')
    }

    async function ingestCapture(
        sourceKey: ProfileSourceId,
        input: ProactiveCaptureInput,
    ): Promise<boolean> {
        if (!await refreshLocalReady()) return false
        const status = await getServerStatus()
        if (status.desiredState !== 'enabled' || !status.revision) return false
        const source = status.sources.find((grant) => grant.sourceKey === sourceKey && grant.state === 'granted')
        if (!source) return false
        const payloadText = input.payloadText === undefined
            ? undefined
            : redactCredentialMaterial(input.payloadText).slice(0, 200_000)
        const payload = input.payload
        if (payloadText === undefined && payload === undefined) return false
        if (payload !== undefined && new TextEncoder().encode(JSON.stringify(payload)).byteLength > 5 * 1024 * 1024) {
            throw new Error('主动画像捕获批次超过 5 MiB 上限')
        }
        await request('POST', '/v1/proactive/captures', {
            id: input.stableId && input.checksum
                ? `pro_capture_${status.revision.id.replace(/[^a-zA-Z0-9_-]/g, '_')}_${input.checksum.slice(0, 32)}`
                : undefined,
            revisionId: status.revision.id,
            sourceGrantId: source.id,
            sourceKey,
            contentType: input.contentType ?? (payloadText !== undefined ? 'text/plain' : 'application/json'),
            payloadText,
            payload,
            checksum: input.checksum,
            observedAt: now().toISOString(),
            deviceId: status.activationLease?.deviceId,
            activationEpoch: status.activationLease?.epoch,
        })
        return true
    }

    async function syncActivation(
        localStatus: ProactiveProfileStatus,
        serverStatus?: ProactiveServerStatus,
    ): Promise<ProactiveServerStatus | null> {
        if (!localStatus.activation || localStatus.toolApprovalMode !== 'full_access') return serverStatus ?? null
        const current = serverStatus ?? await getServerStatus()
        if (!current.revision) return current
        if (current.activationLease?.epoch === localStatus.activation.epoch) {
            await request('POST', `/v1/proactive/activation/${encodeURIComponent(current.activationLease.id)}/heartbeat`, {
                localReady: localStatus.host.localReady,
                fullAccessSnapshot: true,
                metadata: {hostId: localStatus.host.hostId, platform: localStatus.host.platform},
            })
        } else {
            await request('POST', '/v1/proactive/activation', {
                revisionId: current.revision.id,
                deviceId: localStatus.host.hostId,
                epoch: localStatus.activation.epoch,
                localReady: localStatus.host.localReady,
                fullAccessSnapshot: true,
                metadata: {hostId: localStatus.host.hostId, platform: localStatus.host.platform},
            })
        }
        return getServerStatus()
    }

    async function syncAuthorization(localStatus: ProactiveProfileStatus): Promise<ProactiveServerStatus> {
        const authorized = await request<ProactiveAuthorizationResponse>('POST', '/v1/proactive/authorize', {
            acknowledged: true,
            fullAccessConfirmed: true,
            toolApprovalMode: 'full_access',
            deviceId: localStatus.host.hostId,
            profileVersion: localStatus.version,
            manifest: {
                profileVersion: localStatus.version,
                hostId: localStatus.host.hostId,
                sources: localStatus.capabilities.map((capability) => capability.id),
            },
            sources: profileSources(localStatus),
        })
        const serverStatus = await getServerStatus()
        if (serverStatus.revision?.id !== authorized.revision.id) {
            throw new Error('主动画像授权修订未成为当前修订')
        }
        return (await syncActivation(localStatus, serverStatus)) ?? serverStatus
    }

    async function syncCapability(localStatus: ProactiveProfileStatus, sourceId: ProfileSourceId): Promise<void> {
        const serverStatus = await getServerStatus()
        const serverGrant = serverStatus.sources.find((source) => source.sourceKey === sourceId)
        const capability = localStatus.capabilities.find((source) => source.id === sourceId)
        if (!serverGrant || !capability) return
        await request('PATCH', `/v1/proactive/sources/${encodeURIComponent(serverGrant.id)}`, {
            state: sourceGrantState(capability),
            lastVerifiedAt: capability.lastVerifiedAt ?? localStatus.updatedAt,
            metadata: {
                hostId: localStatus.host.hostId,
                osStatus: capability.osStatus,
                reason: capability.reason,
                canRequest: capability.canRequest,
            },
        })
    }

    async function endServerActivation(reason: string): Promise<void> {
        const serverStatus = await getServerStatus()
        if (!serverStatus.activationLease) return
        await request(
            'POST',
            `/v1/proactive/activation/${encodeURIComponent(serverStatus.activationLease.id)}/end`,
            {reason},
        )
    }

    async function compositeStatus(toolApprovalMode: ProactiveToolApprovalMode): Promise<ProactiveProfileStatus> {
        await refreshLocalReady()
        const localStatus = await deps.getHost().getStatus(toolApprovalMode)
        if (!proactiveLocalReady) return rememberStatus(localStatus)
        try {
            let serverStatus = await getServerStatus()
            if (toolApprovalMode !== 'full_access' && serverStatus.activationLease) {
                await endServerActivation('tool_mode_disabled')
                serverStatus = await getServerStatus()
            }
            if (localStatus.activation && localStatus.desiredState === 'enabled') {
                serverStatus = (await syncActivation(localStatus, serverStatus)) ?? serverStatus
            }
            if (localStatus.effectiveState === 'active' && serverStatus.effectiveState !== 'active') {
                return rememberStatus({
                    ...localStatus,
                    effectiveState: serverStatus.effectiveState === 'limited' ? 'limited' : 'suspended',
                    suspendReason: serverStatus.effectiveState === 'limited' ? 'os_permission' : 'watermark',
                })
            }
            return rememberStatus(localStatus)
        } catch {
            proactiveLocalReady = false
            return rememberStatus(await deps.getHost().getStatus(toolApprovalMode))
        }
    }

    return {
        isLocalReady: () => proactiveLocalReady,
        getLatestStatus: () => latestProactiveStatus,
        isLoopbackApi,
        localApiHeaders,
        request,
        refreshLocalReady,
        getServerStatus,
        ingestCapture,
        syncActivation,
        syncAuthorization,
        syncCapability,
        endServerActivation,
        compositeStatus,
    }
}

export type ProactiveApiClient = ReturnType<typeof createProactiveApiClient>
