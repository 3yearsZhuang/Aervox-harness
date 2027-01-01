import {createDesktopApiRequest} from './api-request.js'
import {app, BrowserWindow, clipboard, desktopCapturer, dialog, ipcMain, Menu, nativeTheme, Notification, powerMonitor, screen, shell, systemPreferences} from 'electron'
import type {OpenDialogOptions} from 'electron'
import {createFetchTransport} from '@aervox/api-client/transport'
import {createApiEventStreams} from './api-event-streams'
import {registerWindowIpc} from './window-ipc'
import {chmod, mkdir, readFile, rename, writeFile} from 'node:fs/promises'
import {delimiter, dirname, join} from 'node:path'
import {createRendererBoundary} from './renderer-boundary'
import {createProactiveHost} from './proactive-host'
import {
    createProactiveSourceAdapters,
    toCapabilityProbe,
    type ProactiveWideSourceId,
} from './proactive-source-adapters'
import {startProactiveEventStream, toPetCommands} from './proactive-events'
import {createDesktopTurnBridge} from './turn-bridge.js'
import {nativeArtifactFromEnvironment, loadNativeArtifact, type NativeArtifact} from '@aervox/native-runtime'
import {createNativeAppActivityProvider} from './native-app-activity.js'
import {uploadAttachment} from './attachment-upload.js'
import {isTheme, type DesktopTheme} from './proactive-validators'
import {createProactiveApiClient} from './proactive-api'
import {registerProactiveIpc} from './proactive-ipc'
import {createProactivePollers} from './proactive-pollers'
import {createMainWindow, createPetWindow, createProactiveTray} from './desktop-shell'

let mainWindow: BrowserWindow | null = null
let petWindow: BrowserWindow | null = null
const rendererBoundary = createRendererBoundary({openExternal: url => shell.openExternal(url)})
const desktopIpc = rendererBoundary.ipc(ipcMain)
let appTheme: DesktopTheme = nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
const apiBaseUrl = (process.env.AERVOX_API_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '')
// 诊断开关：AERVOX_RENDERER_DEBUG_PORT=9222 时暴露渲染层 CDP（仅 dev 排查用）
if (process.env.AERVOX_RENDERER_DEBUG_PORT) {
    app.commandLine.appendSwitch('remote-debugging-port', process.env.AERVOX_RENDERER_DEBUG_PORT)
}
const sourceConfigPath = join(app.getPath('userData'), 'proactive', 'source-config.json')
let proactiveFileRoots = (process.env.AERVOX_PROACTIVE_FILE_ROOTS ?? '')
    .split(delimiter)
    .map((value) => value.trim())
    .filter(Boolean)

const proactiveApi = createProactiveApiClient({
    apiBaseUrl,
    getHost: () => proactiveHost,
    onStatusUpdated: (status) => {
        if (status.desiredState !== 'enabled' || status.toolApprovalMode !== 'full_access'
            || status.effectiveState === 'suspended' || status.effectiveState === 'inactive'
            || status.capabilities.find(c => c.id === 'device.app_activity')?.osStatus !== 'granted') {
            void nativeAppActivity?.revoke()
        }
    },
})

const nativeActivityArtifact = nativeArtifactFromEnvironment()
function makeNativeAppActivity(artifact: NativeArtifact) {
    return createNativeAppActivityProvider({
        artifact: {
            ...artifact,
            requireSignature: app.isPackaged,
            signature: artifact.signature ?? process.env.AERVOX_NATIVE_SIGNATURE,
            // A release trust anchor is fixed at build time, never selected by renderer or env.
            publicKey: __AERVOX_NATIVE_PUBLIC_KEY__ || undefined,
        },
        getLease: async () => {
            if (!proactiveHost.shouldCollect()) return null
            const local = proactiveApi.getLatestStatus()
            const capability = local?.capabilities.find(c => c.id === 'device.app_activity')
            if (!local?.activation || capability?.osStatus !== 'granted') return null
            const server = await proactiveApi.getServerStatus()
            const source = server.sources.find(s => s.sourceKey === 'device.app_activity')
            if (server.effectiveState !== 'active' || !server.revision || !server.activationLease
                || server.revision.deviceId !== local.host.hostId
                || source?.state !== 'granted' || server.activationLease.deviceId !== local.host.hostId
                || server.activationLease.epoch !== local.activation.epoch) return null
            const ttlMs = Math.min(15000, Date.parse(local.activation.expiresAt) - Date.now())
            if (ttlMs <= 0) return null
            return {
                deviceId: local.host.hostId,
                revisionId: server.revision.id,
                epoch: local.activation.epoch,
                ttlMs,
                source: 'device.app_activity',
            }
        },
    })
}

let nativeAppActivity = nativeActivityArtifact ? makeNativeAppActivity(nativeActivityArtifact) : undefined
function buildProactiveSourceAdapters() {
    return createProactiveSourceAdapters({
        appActivity: nativeAppActivity,
        systemPreferences,
        screen,
        desktopCapturer,
        fileRoots: proactiveFileRoots,
        screenCapture: {
            request: async () => {
                await desktopCapturer.getSources({
                    types: ['screen'],
                    thumbnailSize: {width: 1, height: 1},
                    fetchWindowIcons: false,
                })
            },
        },
    })
}
let proactiveSourceAdapters = buildProactiveSourceAdapters()
function rebuildProactiveSourceAdapters() {
    proactiveSourceAdapters = buildProactiveSourceAdapters()
}

async function loadProactiveSourceConfig(): Promise<void> {
    try {
        const parsed = JSON.parse(await readFile(sourceConfigPath, 'utf8')) as {fileRoots?: unknown}
        if (Array.isArray(parsed.fileRoots)) {
            proactiveFileRoots = parsed.fileRoots.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
            rebuildProactiveSourceAdapters()
        }
    } catch {
        // Missing/malformed source config keeps the explicit environment/default roots.
    }
}

async function persistProactiveSourceConfig(): Promise<void> {
    await mkdir(dirname(sourceConfigPath), {recursive: true, mode: 0o700})
    const temporaryPath = `${sourceConfigPath}.${process.pid}.tmp`
    await writeFile(temporaryPath, `${JSON.stringify({fileRoots: proactiveFileRoots}, null, 2)}\n`, {encoding: 'utf8', mode: 0o600})
    await chmod(temporaryPath, 0o600).catch(() => undefined)
    await rename(temporaryPath, sourceConfigPath)
    await chmod(sourceConfigPath, 0o600).catch(() => undefined)
}

const proactiveHost = createProactiveHost({
    localReady: () => proactiveApi.isLocalReady(),
    capabilityProbe: async (id) => {
        if (id === 'aervox.activity' || id === 'aervox.operation') {
            return {status: 'granted', reason: 'first_party_renderer_adapter_ready', canRequest: false}
        }
        if (id === 'device.clipboard') {
            return {status: 'granted', reason: 'electron_clipboard_adapter_ready', canRequest: false}
        }
        const probe = await proactiveSourceAdapters.probe(id)
        return probe ? toCapabilityProbe(probe) : undefined
    },
    requestCapability: async (id) => {
        if (id === 'filesystem.full_disk_watch') {
            const options: OpenDialogOptions = {
                title: '选择主动智能可观察的文件根目录',
                properties: ['openDirectory', 'multiSelections'],
            }
            const result = await (mainWindow ? dialog.showOpenDialog(mainWindow, options) : dialog.showOpenDialog(options))
            if (!result.canceled && result.filePaths.length > 0) {
                proactiveFileRoots = [...new Set([...proactiveFileRoots, ...result.filePaths])]
                rebuildProactiveSourceAdapters()
                await persistProactiveSourceConfig()
            }
            return
        }
        if ((proactiveSourceAdapters.all.map((adapter) => adapter.sourceId) as string[]).includes(id)) {
            await proactiveSourceAdapters.request(id as ProactiveWideSourceId)
        }
    },
})

function broadcastProactiveStatus(status: unknown) {
    for (const window of [mainWindow, petWindow]) {
        rendererBoundary.send(window?.webContents ?? null, 'proactive:status:changed', status)
    }
}

function broadcastTheme() {
    for (const window of [mainWindow, petWindow]) {
        rendererBoundary.send(window?.webContents ?? null, 'theme:changed', appTheme)
    }
}

const {streamAervoxTurn, observeAervoxTurn, cancelTurn, acknowledge} = createDesktopTurnBridge({
    requireAcknowledgement: true,
    apiBaseUrl,
    sessionId: () => process.env.AERVOX_SESSION_ID,
    authToken: () => process.env.AERVOX_AUTH_TOKEN,
    isTrustedSender: sender => rendererBoundary.isTrustedContents(sender as Electron.WebContents),
    onEmote: (data) => {
        rendererBoundary.send(petWindow?.webContents ?? null, 'pet:command', data)
    },
})

const forwardApiRequest = createDesktopApiRequest({apiBaseUrl, authToken: () => process.env.AERVOX_AUTH_TOKEN})
const proxyApiRequest = (_event: Electron.IpcMainInvokeEvent, payload: unknown) => forwardApiRequest(payload)

/** 多模态输入：附件上传请求校验与 IPC 处理已移至 ./attachment-upload.js (ARC-13) */

function openMainWindow() {
    mainWindow = createMainWindow({
        isPackaged: app.isPackaged,
        devRendererUrl: process.env.ELECTRON_RENDERER_URL,
        baseDir: __dirname,
        resourcesPath: process.resourcesPath,
        rendererBoundary,
        onClosed: () => {
            petWindow?.close()
            mainWindow = null
        },
    })
}

function openPetWindow() {
    petWindow = createPetWindow({
        isPackaged: app.isPackaged,
        devRendererUrl: process.env.ELECTRON_RENDERER_URL,
        baseDir: __dirname,
        rendererBoundary,
        onClosed: () => {
            petWindow = null
        },
    })
}

app.whenReady().then(async () => {
    if (!nativeAppActivity) {
        try {
            const artifact = await loadNativeArtifact(app.isPackaged ? join(process.resourcesPath, 'native', `${process.platform}-${process.arch}`, 'artifact.json') : undefined)
            if (artifact) {
                nativeAppActivity = makeNativeAppActivity(artifact)
                rebuildProactiveSourceAdapters()
            }
        } catch {
            console.warn('[native] 活动 Helper 制品不可用')
        }
    }
    Menu.setApplicationMenu(null)
    await loadProactiveSourceConfig()
    await proactiveHost.initialize()
    await proactiveApi.refreshLocalReady()

    desktopIpc.handle('theme:get', () => appTheme)
    desktopIpc.handle('theme:set', (_event, theme: unknown) => {
        if (!isTheme(theme)) return appTheme
        appTheme = theme
        nativeTheme.themeSource = appTheme
        broadcastTheme()
        return appTheme
    })

    const disposeWindowIpc = registerWindowIpc({
        ipcMain: desktopIpc,
        getMainWindow: () => mainWindow,
        getWindowForSender: (sender) => BrowserWindow.fromWebContents(sender),
        openExternal: (url) => shell.openExternal(url),
        showOpenDialog: (window, options) => dialog.showOpenDialog(window, options),
    })
    // before-quit 可能被原生 Helper 的异步关闭阻止，最终退出时再释放 IPC。
    app.once('will-quit', disposeWindowIpc)

    const proactiveIpc = registerProactiveIpc({
        ipcMain: desktopIpc,
        proactiveHost,
        proactiveApi,
        broadcastStatus: broadcastProactiveStatus,
        revokeNativeAppActivity: async () => {
            await nativeAppActivity?.revoke()
        },
        getWindowForSender: (sender) => BrowserWindow.fromWebContents(sender),
        showSaveDialog: (owner, options) => owner ? dialog.showSaveDialog(owner, options) : dialog.showSaveDialog(options),
    })
    app.once('will-quit', proactiveIpc.dispose)

    const apiEvents = createApiEventStreams(createFetchTransport(apiBaseUrl, {
        headers: process.env.AERVOX_AUTH_TOKEN?.trim() ? {Authorization: `Bearer ${process.env.AERVOX_AUTH_TOKEN.trim()}`} : {},
        redirect: 'error',
    }), {isTrustedSender: sender => rendererBoundary.isTrustedContents(sender as Electron.WebContents)})
    desktopIpc.on('aervox:events:start', (event, payload: unknown) => { void apiEvents.start(event.sender, payload) })
    desktopIpc.on('aervox:events:cancel', (event, requestId: unknown) => apiEvents.cancel(event.sender, requestId))
    desktopIpc.on('aervox:turn:start', streamAervoxTurn)
    desktopIpc.on('aervox:turn:observe', observeAervoxTurn)
    desktopIpc.on('aervox:turn:ack', (event, payload: unknown) => acknowledge(event.sender, payload))
    // CR-027：中止在途 Turn 请求（渲染层空闲超时收敛后调用，避免幽灵回合继续消耗上游 tokens）
    desktopIpc.on('aervox:turn:cancel', (event, requestId: unknown) => cancelTurn(event.sender, requestId))
    desktopIpc.handle('aervox:api:request', proxyApiRequest)
    desktopIpc.handle('aervox:attachment:upload', uploadAttachment)

    openMainWindow()
    openPetWindow()

    const proactivePollers = createProactivePollers({
        proactiveHost,
        proactiveApi,
        getSourceAdapters: () => proactiveSourceAdapters,
        getFileRoots: () => proactiveFileRoots,
        readClipboardText: () => clipboard.readText(),
        getSystemIdleTime: () => powerMonitor.getSystemIdleTime(),
        broadcastStatus: broadcastProactiveStatus,
        notify: (title, body) => {
            if (Notification.isSupported()) new Notification({title, body}).show()
        },
    })
    const disposePollers = proactivePollers.start()
    app.once('will-quit', disposePollers)

    // CR-032：主动表现事件常驻 SSE——Worker 派发的主动关怀经 API 直推桌宠
    startProactiveEventStream({
        apiBaseUrl,
        buildHeaders: () => proactiveApi.localApiHeaders(),
        onPresentation: (event) => {
            for (const command of toPetCommands(event)) {
                rendererBoundary.send(petWindow?.webContents ?? null, 'pet:command', command)
            }
        },
        log: (message) => console.warn(`[proactive-events] ${message}`),
    })

    createProactiveTray({
        appPath: app.getAppPath(),
        baseDir: __dirname,
        showMainWindow: () => mainWindow?.show(),
        quitApp: () => app.quit(),
        getStatus: () => proactiveApi.compositeStatus('full_access'),
        applyDesiredState: (state) => proactiveIpc.applyProactiveDesiredState(state),
    })

    powerMonitor.on('resume', () => {
        void proactivePollers.heartbeat(true).catch(() => undefined)
    })
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            openMainWindow()
            openPetWindow()
        }
    })
})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !proactiveHost.shouldKeepAlive()) app.quit()
})

let nativeActivityClosed = false
app.on('before-quit', event => {
    if (!nativeAppActivity || nativeActivityClosed) return
    event.preventDefault()
    nativeActivityClosed = true
    void nativeAppActivity.close().finally(() => app.quit())
})
