/**
 * Electron 主进程
 * 窗口管理、系统托盘、桌面通知、IPC、计时
 */
const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')

const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production'

const DATA_DIR = path.join(app.getPath('userData'), 'data')
const STATS_FILE = path.join(DATA_DIR, 'pomodoro-stats.json')
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json')

let mainWindow = null
let miniWindow = null
let tray = null
let miniModeAuto = false // 用户是否开启了"最小化时询问迷你模式"

const DEFAULT_SETTINGS = {
  focusTime: 25, shortBreak: 5, longBreak: 15, longInterval: 4,
  theme: 'dark',
  miniModeAsk: true,  // 最小化时询问是否开启迷你模式
  templates: [
    { id: 'reading', name: '阅读', icon: '📖', minutes: 30, color: '#FF6B6B' },
    { id: 'meditation', name: '冥想', icon: '🧘', minutes: 15, color: '#45B7D1' },
    { id: 'stretch', name: '拉伸', icon: '🤸', minutes: 5, color: '#4ECDC4' }
  ]
}

let settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS))

const timerState = {
  state: 'idle', phase: 'focus',
  remainingSeconds: settings.focusTime * 60,
  pomodoroCount: 0, totalSeconds: settings.focusTime * 60,
  mode: 'pomodoro', activeTemplate: null
}
let timerInterval = null

function getPhaseSeconds(phase) {
  switch (phase) {
    case 'focus': return settings.focusTime * 60
    case 'short_break': return settings.shortBreak * 60
    case 'long_break': return settings.longBreak * 60
    default: return settings.focusTime * 60
  }
}

function loadSettings() {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return
    const data = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'))
    settings = { ...DEFAULT_SETTINGS, ...data }
    if (data.templates) settings.templates = data.templates
  } catch { settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) }
}
function saveSettings() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf-8')
  } catch {}
}
function loadStats() {
  try {
    if (!fs.existsSync(STATS_FILE)) return
    const data = JSON.parse(fs.readFileSync(STATS_FILE, 'utf-8'))
    if (data.date === new Date().toISOString().split('T')[0]) timerState.pomodoroCount = data.count || 0
  } catch {}
}
function saveStats() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.writeFileSync(STATS_FILE, JSON.stringify({ date: new Date().toISOString().split('T')[0], count: timerState.pomodoroCount }), 'utf-8')
  } catch {}
}

function broadcastState() {
  const payload = { ...timerState, settings }
  BrowserWindow.getAllWindows().forEach(win => {
    if (!win.isDestroyed()) win.webContents.send('timer-sync', payload)
  })
}
function broadcastSettings() {
  BrowserWindow.getAllWindows().forEach(win => {
    if (!win.isDestroyed()) win.webContents.send('settings-sync', settings)
  })
}
function broadcastToAll(ch) {
  BrowserWindow.getAllWindows().forEach(win => {
    if (!win.isDestroyed()) win.webContents.send(ch)
  })
}

function updateTrayTooltip() {
  if (!tray) return
  const m = Math.floor(timerState.remainingSeconds / 60), s = timerState.remainingSeconds % 60
  const timeStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  const label = timerState.mode === 'template' && timerState.activeTemplate
    ? `${timerState.activeTemplate.icon} ${timerState.activeTemplate.name}`
    : timerState.phase === 'focus' ? '🍅 专注' : '☕ 休息'
  tray.setToolTip(`${label} ${timeStr} · ${timerState.pomodoroCount}个番茄`)
}

function sendNotification(title, body) {
  if (Notification.isSupported()) new Notification({ title, body, silent: false }).show()
}

// ===== 计时控制 =====
function startTimer() {
  if (timerState.state === 'running') return
  timerState.state = 'running'; updateTrayTooltip(); broadcastState()
  timerInterval = setInterval(() => {
    timerState.remainingSeconds--; broadcastState()
    if (timerState.remainingSeconds <= 0) onTimerEnd()
  }, 1000)
}
function pauseTimer() {
  timerState.state = 'paused'; clearInterval(timerInterval); timerInterval = null
  updateTrayTooltip(); broadcastState()
}
function resetTimer() {
  timerState.state = 'idle'; clearInterval(timerInterval); timerInterval = null
  timerState.remainingSeconds = timerState.totalSeconds; updateTrayTooltip(); broadcastState()
}
function onTimerEnd() {
  clearInterval(timerInterval); timerInterval = null; timerState.state = 'idle'
  broadcastToAll('play-beep')
  if (timerState.mode === 'template') {
    const tpl = timerState.activeTemplate
    if (tpl) sendNotification(`${tpl.icon} ${tpl.name}完成！`, `你已完成 ${tpl.minutes} 分钟的${tpl.name}`)
    timerState.remainingSeconds = timerState.totalSeconds; broadcastState(); return
  }
  if (timerState.phase === 'focus') {
    timerState.pomodoroCount++; saveStats()
    sendNotification('🍅 专注完成！', '休息一下吧，你已经完成了一个番茄钟。')
    if (timerState.pomodoroCount % settings.longInterval === 0) {
      timerState.phase = 'long_break'; timerState.remainingSeconds = settings.longBreak * 60
    } else { timerState.phase = 'short_break'; timerState.remainingSeconds = settings.shortBreak * 60 }
  } else {
    sendNotification('☕ 休息结束！', '准备好了开始新的番茄钟吗？')
    timerState.phase = 'focus'; timerState.remainingSeconds = settings.focusTime * 60
  }
  timerState.totalSeconds = timerState.remainingSeconds; updateTrayTooltip(); broadcastState()
}
function skipPhase() {
  clearInterval(timerInterval); timerInterval = null; timerState.state = 'idle'; onTimerEnd()
}

// ===== 窗口 =====
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 420, height: 680, minWidth: 360, minHeight: 520,
    resizable: true, frame: false, transparent: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false }
  })
  if (isDev) mainWindow.loadURL('http://localhost:5173/')
  else mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  mainWindow.on('close', (e) => { if (!app.isQuitting) { e.preventDefault(); mainWindow.hide() } })
}

function createMiniWindow() {
  if (miniWindow) { miniWindow.show(); return }
  const { width: sw } = require('electron').screen.getPrimaryDisplay().workAreaSize
  miniWindow = new BrowserWindow({
    width: 200, height: 90, x: sw - 210, y: 10,
    resizable: false, frame: false, transparent: true, alwaysOnTop: true, skipTaskbar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false }
  })
  if (isDev) miniWindow.loadURL('http://localhost:5173/#/mini')
  else miniWindow.loadFile(path.join(__dirname, '../dist/index.html'), { hash: '/mini' })
  miniWindow.on('close', (e) => { if (!app.isQuitting) { e.preventDefault(); miniWindow.hide() } })
}

function showMiniWindow() {
  createMiniWindow()
  miniWindow.show()
  if (mainWindow) mainWindow.hide()
}

function showMainWindow() {
  if (miniWindow) miniWindow.hide()
  if (mainWindow) { mainWindow.show(); mainWindow.focus() }
}

// ===== 托盘 =====
function createTray() {
  tray = new Tray(createTrayIcon())
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '显示主窗口', click: () => showMainWindow() },
    { label: '迷你模式', click: () => showMiniWindow() },
    { type: 'separator' },
    { label: '开始 / 暂停', click: () => { timerState.state === 'running' ? pauseTimer() : startTimer() } },
    { label: '重置', click: () => resetTimer() },
    { type: 'separator' },
    { label: '退出', click: () => { app.isQuitting = true; app.quit() } }
  ]))
  tray.setToolTip('🍅 番茄时钟')
  tray.on('double-click', () => showMainWindow())
}

function createTrayIcon() {
  const { nativeImage } = require('electron')
  const size = 32, buf = Buffer.alloc(size * size * 4), cx = size / 2, cy = size / 2, bodyR = size * 0.38
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const idx = (y * size + x) * 4, dist = Math.sqrt((x - cx) ** 2 + (y - cy + 2) ** 2)
    if (dist <= bodyR) {
      const shade = 1 - (dist / bodyR) * 0.3
      buf[idx] = Math.floor(50 * shade); buf[idx + 1] = Math.floor(55 * shade); buf[idx + 2] = Math.floor(220 * shade); buf[idx + 3] = 255
    } else {
      const sl = cx - 3, sr = cx + 3, st = cy - bodyR - 6, sb = cy - bodyR + 4
      if (x >= sl && x <= sr && y >= st && y <= sb) {
        const inLeaf = ((x >= cx - 4 && x <= cx - 1 && y >= st && y <= sb + 2) || (x >= cx + 1 && x <= cx + 4 && y >= st && y <= sb + 2) || (x >= cx - 2 && x <= cx + 2 && y >= st && y <= st + 3))
        if (inLeaf) { buf[idx] = 60; buf[idx + 1] = 140; buf[idx + 2] = 60; buf[idx + 3] = 255 }
        else buf[idx + 3] = 0
      } else buf[idx + 3] = 0
    }
  }
  return nativeImage.createFromBuffer(buf, { width: size, height: size })
}

// ===== IPC ====
ipcMain.on('timer-action', (_, a) => {
  switch (a) {
    case 'start': startTimer(); break; case 'pause': pauseTimer(); break
    case 'toggle': timerState.state === 'running' ? pauseTimer() : startTimer(); break
    case 'reset': resetTimer(); break; case 'skip': skipPhase(); break
  }
})
ipcMain.on('request-state', (e) => e.reply('timer-sync', { ...timerState, settings }))
ipcMain.on('save-settings', (_, s) => {
  settings = { ...settings, ...s }
  if (s.templates) settings.templates = s.templates
  saveSettings()
  if (timerState.state === 'idle') {
    if (timerState.mode === 'template' && timerState.activeTemplate) {
      timerState.totalSeconds = timerState.activeTemplate.minutes * 60; timerState.remainingSeconds = timerState.totalSeconds
    } else { timerState.totalSeconds = getPhaseSeconds(timerState.phase); timerState.remainingSeconds = timerState.totalSeconds }
    broadcastState()
  }
  broadcastSettings()
})
ipcMain.on('start-template', (_, tpl) => {
  clearInterval(timerInterval); timerInterval = null
  timerState.mode = 'template'; timerState.activeTemplate = tpl
  timerState.totalSeconds = tpl.minutes * 60; timerState.remainingSeconds = timerState.totalSeconds
  startTimer()
})
ipcMain.on('back-to-pomodoro', () => {
  clearInterval(timerInterval); timerInterval = null; timerState.state = 'idle'
  timerState.mode = 'pomodoro'; timerState.activeTemplate = null; timerState.phase = 'focus'
  timerState.totalSeconds = settings.focusTime * 60; timerState.remainingSeconds = timerState.totalSeconds
  broadcastState()
})
ipcMain.on('request-settings', (e) => e.reply('settings-sync', settings))

// ★ 最小化时根据设置决定是否弹出迷你模式询问
ipcMain.handle('ask-mini-mode', async () => {
  if (!settings.miniModeAsk) {
    // 用户关闭了询问，直接最小化
    if (mainWindow) mainWindow.minimize()
    return { useMini: false }
  }
  const { response, checkboxChecked } = await dialog.showMessageBox(mainWindow, {
    type: 'question', title: '迷你模式',
    message: '是否切换到迷你悬浮窗？',
    detail: '迷你窗口会置顶显示，点击⛶按钮可返回主窗口。',
    buttons: ['使用迷你模式', '直接最小化'],
    defaultId: 0, cancelId: 1,
    checkboxLabel: '不再询问',
    checkboxChecked: false
  })
  if (checkboxChecked) {
    settings.miniModeAsk = false
    saveSettings()
    broadcastSettings()
  }
  if (response === 0) showMiniWindow()
  else if (mainWindow) mainWindow.minimize()
  return { useMini: response === 0 }
})

ipcMain.on('window-minimize', () => { if (mainWindow) mainWindow.minimize() })
ipcMain.on('window-maximize', () => { if (mainWindow) mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize() })
ipcMain.on('window-close', () => { if (mainWindow) mainWindow.hide() })
ipcMain.on('window-quit', () => { app.isQuitting = true; app.quit() })

// 迷你窗口操作
ipcMain.on('show-main-from-mini', () => showMainWindow())
ipcMain.on('close-mini', () => { if (miniWindow) miniWindow.hide() })

// ===== 生命周期 =====
app.whenReady().then(() => {
  loadSettings(); loadStats()
  timerState.totalSeconds = settings.focusTime * 60; timerState.remainingSeconds = timerState.totalSeconds
  createMainWindow(); createMiniWindow(); createTray()
  miniWindow.hide() // 默认隐藏迷你窗口
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) { createMainWindow(); createMiniWindow() }
  })
})
app.on('window-all-closed', () => {})
app.isQuitting = false
