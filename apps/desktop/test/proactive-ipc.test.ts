import type {ProactiveProfileStatus} from '@aervox/contracts/proactive'
import type {BrowserWindow, IpcMain, IpcMainInvokeEvent, SaveDialogOptions, WebContents} from 'electron'
import {describe, expect, it, vi} from 'vitest'
import type {ProactiveServerStatus} from '../src/main/proactive-api'
import type {ProactiveHost} from '../src/main/proactive-host'
import {registerProactiveIpc} from '../src/main/proactive-ipc'

function fakeStatus(overrides: Partial<ProactiveProfileStatus> = {}): ProactiveProfileStatus {
    return {
        version: 'full-1',
        desiredState: 'enabled',
        effectiveState: 'active',
        toolApprovalMode: 'full_access',
        updatedAt: '2027-01-02T00:00:00.000Z',
        host: {hostId: 'host-1', platform: 'darwin', localReady: true},
        capabilities: [],
        ...overrides,
    } as unknown as ProactiveProfileStatus
}

function fakeServerStatus(overrides: Partial<ProactiveServerStatus> = {}): ProactiveServerStatus {
    return {
        desiredState: 'enabled',
        effectiveState: 'active',
        reason: 'ok',
        revision: {id: 'rev-1', deviceId: 'host-1'},
        sources: [{id: 'grant-1', sourceKey: 'device.clipboard', state: 'granted'}],
        activationLease: {id: 'lease-1', epoch: '1', deviceId: 'host-1'},
        ...overrides,
    }
}

function fixture() {
    const handlers = new Map<string, Parameters<IpcMain['handle']>[1]>()
    const ipcMain = {
        handle: vi.fn((channel: string, listener: Parameters<IpcMain['handle']>[1]) => {
            if (handlers.has(channel)) throw new Error(`duplicate handler: ${channel}`)
            handlers.set(channel, listener)
        }),
        removeHandler: vi.fn((channel: string) => { handlers.delete(channel) }),
    }
    const localStatus = fakeStatus()
    const proactiveHost: ProactiveHost = {
        initialize: vi.fn(async () => undefined),
        getStatus: vi.fn(async () => localStatus),
        authorize: vi.fn(async () => localStatus),
        setDesiredState: vi.fn(async () => localStatus),
        setPersistence: vi.fn(async () => localStatus),
        requestCapability: vi.fn(async () => localStatus),
        revokeCapability: vi.fn(async () => localStatus),
        shouldCollect: vi.fn(() => true),
        shouldKeepAlive: vi.fn(() => true),
    }
    const proactiveApi = {
        refreshLocalReady: vi.fn(async () => true),
        getServerStatus: vi.fn(async () => fakeServerStatus()),
        request: vi.fn(async () => ({items: ['claim-1']}) as unknown),
        ingestCapture: vi.fn(async () => true),
        syncActivation: vi.fn(async () => fakeServerStatus()),
        syncAuthorization: vi.fn(async () => fakeServerStatus()),
        syncCapability: vi.fn(async () => undefined),
        endServerActivation: vi.fn(async () => undefined),
        compositeStatus: vi.fn(async () => localStatus),
    }
    const sender = {} as WebContents
    const owner = {id: 'owner'} as unknown as BrowserWindow
    const broadcastStatus = vi.fn()
    const revokeNativeAppActivity = vi.fn(async () => undefined)
    const getWindowForSender = vi.fn(() => owner)
    const showSaveDialog = vi.fn(async (_window: BrowserWindow | null, _options: SaveDialogOptions) => ({
        canceled: false,
        filePath: '/tmp/proactive-export.json',
    }))
    const writeExportFile = vi.fn(async () => undefined)
    const invoke = (channel: string, ...args: unknown[]) => {
        const handler = handlers.get(channel)
        if (!handler) throw new Error(`missing handler: ${channel}`)
        return handler({sender} as IpcMainInvokeEvent, ...args)
    }
    return {
        ipcMain,
        handlers,
        proactiveHost,
        proactiveApi,
        broadcastStatus,
        revokeNativeAppActivity,
        getWindowForSender,
        showSaveDialog,
        writeExportFile,
        localStatus,
        owner,
        invoke,
        deps: {
            ipcMain,
            proactiveHost,
            proactiveApi,
            broadcastStatus,
            revokeNativeAppActivity,
            getWindowForSender,
            showSaveDialog,
            writeExportFile,
            now: () => new Date('2027-01-02T03:04:05.000Z'),
        },
    }
}

describe('proactive IPC registration ownership', () => {
    it('清理幂等且保留其他通道', () => {
        const f = fixture()
        const unrelated = vi.fn()
        f.handlers.set('theme:get', unrelated)
        const {dispose} = registerProactiveIpc(f.deps)
        expect(f.handlers.size).toBe(20)
        dispose()
        dispose()
        expect([...f.handlers.keys()]).toEqual(['theme:get'])
        expect(f.handlers.get('theme:get')).toBe(unrelated)
    })

    it('中途注册失败时回滚此前成功的处理器', () => {
        const f = fixture()
        const existing = vi.fn()
        f.handlers.set('proactive:desired-state', existing)
        expect(() => registerProactiveIpc(f.deps)).toThrow('duplicate handler: proactive:desired-state')
        expect([...f.handlers.keys()]).toEqual(['proactive:desired-state'])
        expect(f.handlers.get('proactive:desired-state')).toBe(existing)
        expect(f.ipcMain.removeHandler.mock.calls).toEqual([['proactive:status'], ['proactive:authorize']])
    })
})

describe('proactive IPC handlers', () => {
    it('授权流程依次校验就绪态、更新本地 Host、同步服务端并广播', async () => {
        const f = fixture()
        registerProactiveIpc(f.deps)
        const payload = {
            acknowledged: true,
            enableAutostart: true,
            enableBackground: true,
            requestAllOsCapabilities: false,
            toolApprovalMode: 'full_access',
        }
        await expect(f.invoke('proactive:authorize', payload)).resolves.toEqual(f.localStatus)
        expect(f.proactiveHost.authorize).toHaveBeenCalledWith(payload, 'full_access')
        expect(f.proactiveApi.syncAuthorization).toHaveBeenCalledWith(f.localStatus)
        expect(f.broadcastStatus).toHaveBeenCalledWith(f.localStatus)

        f.proactiveApi.refreshLocalReady.mockResolvedValueOnce(false)
        await expect(f.invoke('proactive:authorize', payload)).rejects.toThrow('本地主动画像 Vault 尚未就绪')
        await expect(f.invoke('proactive:authorize', {acknowledged: true})).rejects.toThrow('invalid proactive authorization request')
    })

    it('desired-state 暂停时撤销原生采集并结束激活，无修订启用时回退授权同步', async () => {
        const f = fixture()
        const {applyProactiveDesiredState} = registerProactiveIpc(f.deps)

        await applyProactiveDesiredState('paused')
        expect(f.revokeNativeAppActivity).toHaveBeenCalledOnce()
        expect(f.proactiveHost.setDesiredState).toHaveBeenCalledWith('paused', 'full_access')
        expect(f.proactiveApi.request).toHaveBeenCalledWith('POST', '/v1/proactive/desired-state', {desiredState: 'paused'})
        expect(f.proactiveApi.endServerActivation).toHaveBeenCalledWith('desired_paused')
        expect(f.broadcastStatus).toHaveBeenCalledWith(f.localStatus)

        f.proactiveApi.getServerStatus.mockResolvedValueOnce(fakeServerStatus({revision: null}))
        await f.invoke('proactive:desired-state', {desiredState: 'enabled', toolApprovalMode: 'full_access'})
        expect(f.proactiveApi.syncAuthorization).toHaveBeenCalledWith(f.localStatus)

        await expect(f.invoke('proactive:desired-state', {desiredState: 'unknown'})).rejects.toThrow('invalid proactive desired state')
        await expect(f.invoke('proactive:desired-state', null)).rejects.toThrow('invalid proactive desired state request')
    })

    it('拒绝非法的持久化、能力、来源删除、活动和断言状态参数', async () => {
        const f = fixture()
        registerProactiveIpc(f.deps)

        await expect(f.invoke('proactive:persistence', {update: {autostart: 'yes'}})).rejects.toThrow('invalid proactive persistence update')
        await expect(f.invoke('proactive:capability:request', {id: 'not.a.source'})).rejects.toThrow('invalid proactive capability id')
        await expect(f.invoke('proactive:source:delete', {id: 'not.a.source'})).rejects.toThrow('invalid proactive capability id')
        await expect(f.invoke('proactive:activity', {source: 'bad'})).rejects.toThrow('invalid proactive activity capture')
        await expect(f.invoke('proactive:claims:state', {claimId: '', state: 'confirmed'})).rejects.toThrow('invalid proactive claim state request')
        await expect(f.invoke('proactive:claims:state', {claimId: 'c1', state: 'maybe'})).rejects.toThrow('invalid proactive claim state request')
    })

    it('来源删除先清理服务端数据再撤销本地能力', async () => {
        const f = fixture()
        registerProactiveIpc(f.deps)

        await expect(f.invoke('proactive:source:delete', {id: 'device.clipboard', toolApprovalMode: 'full_access'}))
            .resolves.toEqual(f.localStatus)
        expect(f.proactiveApi.request).toHaveBeenCalledWith('DELETE', '/v1/proactive/sources/grant-1/data')
        expect(f.proactiveHost.revokeCapability).toHaveBeenCalledWith('device.clipboard', 'full_access')
        expect(f.broadcastStatus).toHaveBeenCalledWith(f.localStatus)

        f.proactiveApi.getServerStatus.mockResolvedValueOnce(fakeServerStatus({sources: []}))
        await expect(f.invoke('proactive:source:delete', {id: 'device.clipboard'})).rejects.toThrow('主动画像来源授权不存在')
    })

    it('集成接口按校验结果转发到对应 API 路径', async () => {
        const f = fixture()
        registerProactiveIpc(f.deps)

        await f.invoke('proactive:ha:entity', {
            connectionId: 'conn_1',
            entityId: 'light/desk',
            patch: {enabled: false, allowedOps: ['turn_off']},
        })
        expect(f.proactiveApi.request).toHaveBeenCalledWith(
            'PATCH',
            '/v1/proactive/integrations/home-assistant/conn_1/entities/light%2Fdesk',
            {enabled: false, allowedOps: ['turn_off']},
        )

        await f.invoke('proactive:xiaomi:sync', {connectionId: 'mi_1', localDate: '2027-01-02'})
        expect(f.proactiveApi.request).toHaveBeenCalledWith(
            'POST',
            '/v1/proactive/integrations/xiaomi-health/mi_1/sync',
            {localDate: '2027-01-02'},
        )
    })

    it('导出取消返回 null，确认时写入格式化 JSON 并返回路径与清单', async () => {
        const f = fixture()
        registerProactiveIpc(f.deps)
        const payload = {manifest: {version: 1}, data: {claims: []}}
        f.proactiveApi.request.mockResolvedValue(payload)

        f.showSaveDialog.mockResolvedValueOnce({canceled: true, filePath: ''})
        await expect(f.invoke('proactive:export', {includeRaw: true})).resolves.toBeNull()
        expect(f.writeExportFile).not.toHaveBeenCalled()

        await expect(f.invoke('proactive:export', {includeRaw: true})).resolves.toEqual({
            path: '/tmp/proactive-export.json',
            manifest: {version: 1},
        })
        expect(f.proactiveApi.request).toHaveBeenCalledWith('GET', '/v1/proactive/export?includeRaw=true')
        expect(f.showSaveDialog).toHaveBeenLastCalledWith(f.owner, {
            title: '导出主动智能画像数据',
            defaultPath: 'aervox-proactive-export-2027-01-02.json',
            filters: [{name: 'JSON', extensions: ['json']}],
        })
        expect(f.writeExportFile).toHaveBeenCalledWith('/tmp/proactive-export.json', `${JSON.stringify(payload, null, 2)}\n`)
        expect(f.invoke('proactive:keep-alive')).toBe(true)
    })
})
