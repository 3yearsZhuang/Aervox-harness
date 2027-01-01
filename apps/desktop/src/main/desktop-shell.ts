import {BrowserWindow, Menu, nativeImage, screen, Tray} from 'electron'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import type {ProactiveProfileStatus} from '@aervox/contracts/proactive'
import {rendererEntryArgument} from '../shared/renderer-trust'
import type {createRendererBoundary} from './renderer-boundary'
import type {ProactiveDesiredStateCommand} from './proactive-validators'

export function resolveRendererEntry(
    page: 'index.html' | 'pet.html',
    options: {isPackaged: boolean; devRendererUrl?: string; baseDir: string},
): string {
    const baseUrl = !options.isPackaged && options.devRendererUrl
    if (baseUrl) {
        const url = new URL(`${baseUrl.replace(/\/$/, '')}/${page}`)
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
            throw new Error('invalid desktop development renderer URL')
        }
        return url.href
    }
    return pathToFileURL(join(options.baseDir, '../renderer', page)).href
}

export function createMainWindow(options: {
    isPackaged: boolean
    devRendererUrl?: string
    baseDir: string
    resourcesPath: string
    rendererBoundary: ReturnType<typeof createRendererBoundary>
    onClosed: () => void
}): BrowserWindow {
    const entry = resolveRendererEntry('index.html', options)
    const iconPath = options.isPackaged
        ? join(options.resourcesPath, 'icon.ico')
        : join(options.baseDir, '../../build/icon.ico')
    const mainWindow = new BrowserWindow({
        width: 1440,
        height: 880,
        minWidth: 760,
        minHeight: 620,
        backgroundColor: '#f5f7f4',
        frame: false,
        autoHideMenuBar: true,
        title: 'Aervox｜思隅',
        icon: iconPath,
        webPreferences: {
            preload: join(options.baseDir, '../preload/index.js'),
            additionalArguments: [rendererEntryArgument(entry)],
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    })
    options.rendererBoundary.attach(mainWindow.webContents, entry)
    void mainWindow.loadURL(entry)
    mainWindow.on('closed', options.onClosed)
    return mainWindow
}

export function createPetWindow(options: {
    isPackaged: boolean
    devRendererUrl?: string
    baseDir: string
    rendererBoundary: ReturnType<typeof createRendererBoundary>
    onClosed: () => void
}): BrowserWindow {
    const entry = resolveRendererEntry('pet.html', options)
    const petWindow = new BrowserWindow({
        width: 300,
        height: 380,
        minWidth: 300,
        minHeight: 380,
        maxWidth: 300,
        maxHeight: 380,
        frame: false,
        transparent: true,
        resizable: false,
        movable: true,
        skipTaskbar: true,
        hasShadow: false,
        alwaysOnTop: true,
        webPreferences: {
            preload: join(options.baseDir, '../preload/index.js'),
            additionalArguments: [rendererEntryArgument(entry)],
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    })
    petWindow.setAlwaysOnTop(true, 'floating')
    const {workArea} = screen.getPrimaryDisplay()
    petWindow.setPosition(workArea.x + workArea.width - 320, workArea.y + workArea.height - 400)
    options.rendererBoundary.attach(petWindow.webContents, entry)
    void petWindow.loadURL(entry)
    petWindow.on('closed', options.onClosed)
    return petWindow
}

// CR-032：托盘 Kill Switch（ADR-009 全局熔断；一键暂停/恢复全部主动智能调度）
export function createProactiveTray(options: {
    appPath: string
    baseDir: string
    showMainWindow: () => void
    quitApp: () => void
    getStatus: () => Promise<ProactiveProfileStatus>
    applyDesiredState: (state: ProactiveDesiredStateCommand) => Promise<ProactiveProfileStatus>
    logWarn?: (message: string) => void
}): {tray: Tray | null; refreshMenu: () => void} {
    const logWarn = options.logWarn ?? ((message: string) => console.warn(message))
    let proactiveTray: Tray | null = null
    const refreshMenu = (): void => {
        void (async () => {
            let desiredState = 'none'
            try {
                desiredState = (await options.getStatus()).desiredState
            } catch {
                // 状态不可用时仍渲染基础菜单
            }
            if (!proactiveTray) return
            proactiveTray.setContextMenu(Menu.buildFromTemplate([
                {label: '打开 Aervox 工作台', click: options.showMainWindow},
                {type: 'separator'},
                {
                    label: '暂停主动智能（熔断）',
                    enabled: desiredState === 'enabled',
                    click: () => {
                        void options.applyDesiredState('paused')
                            .then(refreshMenu)
                            .catch(() => undefined)
                    },
                },
                {
                    label: '恢复主动智能',
                    enabled: desiredState === 'paused',
                    click: () => {
                        void options.applyDesiredState('enabled')
                            .then(refreshMenu)
                            .catch(() => undefined)
                    },
                },
                {type: 'separator'},
                {label: '退出', click: options.quitApp},
            ]))
        })()
    }
    try {
        const trayIconPaths = [join(options.appPath, 'build', 'icon.png'), join(options.baseDir, '../../build/icon.png')]
        let trayIcon = nativeImage.createEmpty()
        for (const iconPath of trayIconPaths) {
            const candidate = nativeImage.createFromPath(iconPath)
            if (!candidate.isEmpty()) {
                trayIcon = candidate.resize({width: 16, height: 16})
                break
            }
        }
        proactiveTray = new Tray(trayIcon)
        proactiveTray.setToolTip('Aervox｜思隅')
        proactiveTray.on('click', options.showMainWindow)
        refreshMenu()
    } catch (error) {
        logWarn(`[tray] 初始化失败（不影响主功能）: ${error instanceof Error ? error.message : String(error)}`)
    }
    return {tray: proactiveTray, refreshMenu}
}
