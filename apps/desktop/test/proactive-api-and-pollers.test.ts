import type {ProactiveProfileStatus} from '@aervox/contracts/proactive'
import {afterEach, describe, expect, it, vi} from 'vitest'
import {createProactiveApiClient, resolveProactiveAccessTokenPath, type ProactiveServerStatus} from '../src/main/proactive-api'
import {createProactivePollers} from '../src/main/proactive-pollers'

function fakeStatus(overrides: Partial<ProactiveProfileStatus> = {}): ProactiveProfileStatus {
    return {
        version: 'full-1',
        desiredState: 'enabled',
        effectiveState: 'active',
        toolApprovalMode: 'full_access',
        updatedAt: '2027-01-02T00:00:00.000Z',
        host: {hostId: 'host-1', platform: 'darwin', localReady: true},
        capabilities: [
            {id: 'device.clipboard', osStatus: 'granted', required: false, reason: 'ready', canRequest: false},
            {id: 'system.idle_state', osStatus: 'granted', required: false, reason: 'ready', canRequest: false},
        ],
        ...overrides,
    } as unknown as ProactiveProfileStatus
}

function fakeServerStatus(overrides: Partial<ProactiveServerStatus> = {}): ProactiveServerStatus {
    return {
        desiredState: 'enabled',
        effectiveState: 'active',
        reason: 'ok',
        revision: {id: 'rev/1', deviceId: 'host-1'},
        sources: [{id: 'grant-1', sourceKey: 'device.clipboard', state: 'granted'}],
        activationLease: {id: 'lease-1', epoch: '1', deviceId: 'host-1'},
        ...overrides,
    }
}

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}})
}

describe('createProactiveApiClient', () => {
    it('按平台解析默认主动画像 Token 路径并优先读取显式环境变量', () => {
        expect(resolveProactiveAccessTokenPath({AERVOX_PROACTIVE_ACCESS_TOKEN_PATH: ' /custom/token '}, 'linux', () => '/home/u'))
            .toBe('/custom/token')
        expect(resolveProactiveAccessTokenPath({}, 'darwin', () => '/Users/u'))
            .toBe('/Users/u/Library/Application Support/Aervox/proactive-access.token')
        expect(resolveProactiveAccessTokenPath({LOCALAPPDATA: 'C:\\Local'}, 'win32', () => 'C:\\Users\\u'))
            .toContain('proactive-access.token')
        expect(resolveProactiveAccessTokenPath({XDG_DATA_HOME: '/xdg'}, 'linux', () => '/home/u'))
            .toBe('/xdg/aervox/proactive-access.token')
    })

    it('放行 127.0.0.1 和 localhost，拒绝非回环地址', async () => {
        const fetchImpl = vi.fn(async () => jsonResponse({processingBoundary: 'local_only'}))
        const env = {AERVOX_PROACTIVE_ACCESS_TOKEN: 't'.repeat(40)}
        const loopbackClient = createProactiveApiClient({
            apiBaseUrl: 'http://localhost:3000',
            getHost: () => ({getStatus: async () => fakeStatus()}),
            env,
            fetchImpl,
        })
        expect(loopbackClient.isLoopbackApi()).toBe(true)
        await expect(loopbackClient.refreshLocalReady()).resolves.toBe(true)
        expect(loopbackClient.isLocalReady()).toBe(true)

        const remoteClient = createProactiveApiClient({
            apiBaseUrl: 'https://example.com',
            getHost: () => ({getStatus: async () => fakeStatus()}),
            env,
            fetchImpl,
        })
        expect(remoteClient.isLoopbackApi()).toBe(false)
        await expect(remoteClient.request('GET', '/v1/proactive/status')).rejects.toThrow('主动画像 API 必须运行在本机回环地址')
        await expect(remoteClient.refreshLocalReady()).resolves.toBe(false)
    })

    it('缓存有效 Token 文件并拒绝长度不足的 Token', async () => {
        const readTokenFile = vi.fn(async () => `${'a'.repeat(40)}\n`)
        const client = createProactiveApiClient({
            apiBaseUrl: 'http://127.0.0.1:3000',
            getHost: () => ({getStatus: async () => fakeStatus()}),
            env: {AERVOX_AUTH_TOKEN: 'bearer-1'},
            readTokenFile,
        })
        const first = await client.localApiHeaders()
        const second = await client.localApiHeaders()
        expect(first.Authorization).toBe('Bearer bearer-1')
        expect(first['x-aervox-proactive-token']).toBe('a'.repeat(40))
        expect(second['x-aervox-proactive-token']).toBe('a'.repeat(40))
        expect(readTokenFile).toHaveBeenCalledOnce()

        const badClient = createProactiveApiClient({
            apiBaseUrl: 'http://127.0.0.1:3000',
            getHost: () => ({getStatus: async () => fakeStatus()}),
            env: {},
            readTokenFile: async () => 'short-token',
        })
        await expect(badClient.localApiHeaders()).rejects.toThrow('本地主动画像访问 Token 无效')
    })

    it('ingestCapture 脱敏文本、生成稳定 ID 并限制 5 MiB 负载', async () => {
        const calls: Array<{url: string; body: Record<string, unknown>}> = []
        const fetchImpl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
            const url = String(input)
            if (url.endsWith('/manifest')) return jsonResponse({processingBoundary: 'local_only'})
            if (url.endsWith('/status')) return jsonResponse(fakeServerStatus())
            if (url.endsWith('/captures')) {
                calls.push({url, body: JSON.parse(String(init?.body))})
                return jsonResponse({ok: true})
            }
            return jsonResponse({}, 404)
        })
        const client = createProactiveApiClient({
            apiBaseUrl: 'http://127.0.0.1:3000',
            getHost: () => ({getStatus: async () => fakeStatus()}),
            env: {AERVOX_PROACTIVE_ACCESS_TOKEN: 't'.repeat(40)},
            fetchImpl,
            now: () => new Date('2027-01-02T01:02:03.000Z'),
        })

        const checksum = '0123456789abcdef0123456789abcdef9999'
        await expect(client.ingestCapture('device.clipboard', {
            payloadText: 'token=sk-1234567890abcdefghijklmnop',
            checksum,
            stableId: true,
        })).resolves.toBe(true)
        expect(calls).toHaveLength(1)
        expect(calls[0].body.id).toBe('pro_capture_rev_1_0123456789abcdef0123456789abcdef')
        expect(String(calls[0].body.payloadText)).not.toContain('sk-1234567890abcdefghijklmnop')
        expect(calls[0].body.observedAt).toBe('2027-01-02T01:02:03.000Z')

        await expect(client.ingestCapture('device.clipboard', {
            payload: {blob: 'x'.repeat(5 * 1024 * 1024 + 10)},
        })).rejects.toThrow('主动画像捕获批次超过 5 MiB 上限')
    })

    it('compositeStatus 根据服务端状态降级并在异常时复位 localReady', async () => {
        const onStatusUpdated = vi.fn()
        let statusResponse = fakeServerStatus({effectiveState: 'limited'})
        let shouldFail = false
        const fetchImpl = vi.fn(async (input: string | URL | Request) => {
            const url = String(input)
            if (url.endsWith('/manifest')) return jsonResponse({processingBoundary: 'local_only'})
            if (url.endsWith('/status')) {
                if (shouldFail) throw new Error('network down')
                return jsonResponse(statusResponse)
            }
            return jsonResponse({}, 404)
        })
        const client = createProactiveApiClient({
            apiBaseUrl: 'http://127.0.0.1:3000',
            getHost: () => ({getStatus: async () => fakeStatus()}),
            onStatusUpdated,
            env: {AERVOX_PROACTIVE_ACCESS_TOKEN: 't'.repeat(40)},
            fetchImpl,
        })

        await expect(client.compositeStatus('full_access')).resolves.toMatchObject({
            effectiveState: 'limited',
            suspendReason: 'os_permission',
        })
        expect(onStatusUpdated).toHaveBeenCalledOnce()

        statusResponse = fakeServerStatus({effectiveState: 'suspended'})
        await expect(client.compositeStatus('full_access')).resolves.toMatchObject({
            effectiveState: 'suspended',
            suspendReason: 'watermark',
        })

        shouldFail = true
        await expect(client.compositeStatus('full_access')).resolves.toMatchObject({effectiveState: 'active'})
        expect(client.isLocalReady()).toBe(false)
    })
})

describe('createProactivePollers', () => {
    afterEach(() => {
        vi.useRealTimers()
    })

    it('剪贴板轮询在未启用收集或内容未变化时跳过，变化后脱敏上报', async () => {
        let collect = false
        let clipText = 'hello world'
        const ingestCapture = vi.fn(async () => true)
        const pollers = createProactivePollers({
            proactiveHost: {shouldCollect: () => collect, getStatus: async () => fakeStatus()},
            proactiveApi: {
                getLatestStatus: () => fakeStatus(),
                ingestCapture,
                compositeStatus: async () => fakeStatus(),
            },
            getSourceAdapters: () => ({capture: vi.fn()}),
            getFileRoots: () => [],
            readClipboardText: () => clipText,
            getSystemIdleTime: () => 0,
            broadcastStatus: vi.fn(),
            notify: vi.fn(),
        })

        await pollers.pollClipboard()
        expect(ingestCapture).not.toHaveBeenCalled()

        collect = true
        await pollers.pollClipboard()
        await pollers.pollClipboard()
        expect(ingestCapture).toHaveBeenCalledOnce()

        clipText = 'api_key=sk-1234567890abcdefghijklmnop'
        await pollers.pollClipboard()
        expect(ingestCapture).toHaveBeenCalledTimes(2)
        expect(String(ingestCapture.mock.calls[1][1].payloadText)).not.toContain('sk-1234567890abcdefghijklmnop')
    })

    it('idle 轮询按 CR-038 边沿聚合：状态变化立即上报，同状态 5 分钟内抑制', async () => {
        let currentNow = 1_000_000
        let idleSeconds = 10
        const ingestCapture = vi.fn(async () => true)
        const pollers = createProactivePollers({
            proactiveHost: {shouldCollect: () => true, getStatus: async () => fakeStatus()},
            proactiveApi: {
                getLatestStatus: () => fakeStatus(),
                ingestCapture,
                compositeStatus: async () => fakeStatus(),
            },
            getSourceAdapters: () => ({capture: vi.fn()}),
            getFileRoots: () => [],
            readClipboardText: () => '',
            getSystemIdleTime: () => idleSeconds,
            broadcastStatus: vi.fn(),
            notify: vi.fn(),
            now: () => currentNow,
        })

        await pollers.pollIdleState()
        currentNow += 60_000
        await pollers.pollIdleState()
        expect(ingestCapture).toHaveBeenCalledTimes(1)

        idleSeconds = 120
        await pollers.pollIdleState()
        expect(ingestCapture).toHaveBeenCalledTimes(2)

        currentNow += 5 * 60_000
        await pollers.pollIdleState()
        expect(ingestCapture).toHaveBeenCalledTimes(3)

        idleSeconds = 20 * 60
        await pollers.pollIdleState()
        expect(ingestCapture).toHaveBeenCalledTimes(4)
        expect(ingestCapture.mock.calls[3][1].payload).toMatchObject({presenceState: 'away'})
    })

    it('heartbeat 广播状态并在 notifyUser 为 true 时发出通知', async () => {
        const broadcastStatus = vi.fn()
        const notify = vi.fn()
        const compositeStatus = vi.fn(async () => fakeStatus({effectiveState: 'limited'}))
        const pollers = createProactivePollers({
            proactiveHost: {shouldCollect: () => true, getStatus: async () => fakeStatus()},
            proactiveApi: {
                getLatestStatus: () => fakeStatus(),
                ingestCapture: vi.fn(async () => true),
                compositeStatus,
            },
            getSourceAdapters: () => ({capture: vi.fn()}),
            getFileRoots: () => [],
            readClipboardText: () => '',
            getSystemIdleTime: () => 0,
            broadcastStatus,
            notify,
        })

        await pollers.heartbeat(true)
        expect(broadcastStatus).toHaveBeenCalledOnce()
        expect(notify).toHaveBeenCalledWith('Aervox 主动智能', '主动智能模式已恢复，但部分来源仍需处理')

        compositeStatus.mockRejectedValueOnce(new Error('vault offline'))
        await expect(pollers.heartbeat(true)).rejects.toThrow('vault offline')
        expect(notify).toHaveBeenLastCalledWith('Aervox 主动智能恢复失败', 'vault offline')
    })

    it('start 返回的 dispose 会清理全部定时器', async () => {
        vi.useFakeTimers()
        const compositeStatus = vi.fn(async () => fakeStatus())
        const pollers = createProactivePollers({
            proactiveHost: {shouldCollect: () => true, getStatus: async () => fakeStatus()},
            proactiveApi: {
                getLatestStatus: () => fakeStatus(),
                ingestCapture: vi.fn(async () => true),
                compositeStatus,
            },
            getSourceAdapters: () => ({capture: vi.fn(async () => ({complete: true, reason: 'ok', records: []}))}),
            getFileRoots: () => [],
            readClipboardText: () => '',
            getSystemIdleTime: () => 0,
            broadcastStatus: vi.fn(),
            notify: vi.fn(),
        })

        const dispose = pollers.start()
        await Promise.resolve()
        expect(compositeStatus).toHaveBeenCalledTimes(1)

        dispose()
        await vi.advanceTimersByTimeAsync(10 * 60_000)
        expect(compositeStatus).toHaveBeenCalledTimes(1)
    })
})
