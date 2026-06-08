/**
 * Electron 主进程
 * 负责：窗口管理、系统托盘、桌面通知、IPC 通信、番茄钟计时、设置持久化
 */
const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, screen } = require('electron')
const path = require('path')
const fs = require('fs')

// 生产模式判断：Vite dev server 未启动 且 app 被打包（asar）时，视为生产
// app.isPackaged 在某些手动组装场景下可能为 false，用 asar 文件检测兜底
const isPackaged = app.isPackaged || fs.existsSync(path.join(__dirname, '../dist/index.html'))
const isDev = !isPackaged

// 数据目录
const DATA_DIR = path.join(app.getPath('userData'), 'data')
const STATS_FILE = path.join(DATA_DIR, 'pomodoro-stats.json')
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json')

let mainWindow = null
let miniWindow = null
let tray = null

// ===== 默认设置 =====
const DEFAULT_SETTINGS = {
  focusTime: 25,        // 分钟
  shortBreak: 5,
  longBreak: 15,
  longInterval: 4,      // 每 N 个番茄触发长休息
  theme: 'dark',        // dark | amber | forest | frost
  templates: [
    { id: 'reading', name: '阅读', icon: '📖', minutes: 30, color: '#FF6B6B' },
    { id: 'meditation', name: '冥想', icon: '🧘', minutes: 15, color: '#45B7D1' },
    { id: 'stretch', name: '拉伸', icon: '🤸', minutes: 5, color: '#4ECDC4' }
  ]
}

// 运行时设置（从文件加载，未加载前用默认值）
let settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS))

// ===== 番茄钟计时状态 =====
const timerState = {
  state: 'idle',
  phase: 'focus',
  remainingSeconds: settings.focusTime * 60,
  pomodoroCount: 0,
  totalSeconds: settings.focusTime * 60,
  mode: 'pomodoro',     // 'pomodoro' | 'template'
  activeTemplate: null  // 当前使用的自定义模板（仅在 mode === 'template' 时）
}
let timerInterval = null

/** 刷新总秒数（设置变更后调用） */
function refreshTotalSeconds() {
  if (timerState.mode === 'template' && timerState.activeTemplate) {
    timerState.totalSeconds = timerState.activeTemplate.minutes * 60
    timerState.remainingSeconds = timerState.totalSeconds
  } else {
    timerState.totalSeconds = getPhaseSeconds(timerState.phase)
    timerState.remainingSeconds = timerState.totalSeconds
  }
}

/** 根据阶段获取总秒数 */
function getPhaseSeconds(phase) {
  switch (phase) {
    case 'focus': return settings.focusTime * 60
    case 'short_break': return settings.shortBreak * 60
    case 'long_break': return settings.longBreak * 60
    default: return settings.focusTime * 60
  }
}

// ===== 设置持久化 =====

function loadSettings() {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return
    const data = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'))
    // 合并，确保新增字段有默认值
    settings = { ...DEFAULT_SETTINGS, ...data }
    // templates 也可能被用户自定义，保持用户版本
    if (data.templates) settings.templates = data.templates
  } catch {
    settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS))
  }
}

function saveSettings() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf-8')
  } catch { /* 静默忽略 */ }
}

// ===== 番茄计数持久化 =====

function loadStats() {
  try {
    if (!fs.existsSync(STATS_FILE)) return
    const data = JSON.parse(fs.readFileSync(STATS_FILE, 'utf-8'))
    const today = new Date().toISOString().split('T')[0]
    if (data.date === today) timerState.pomodoroCount = data.count || 0
  } catch { /* ignore */ }
}

function saveStats() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.writeFileSync(STATS_FILE, JSON.stringify({
      date: new Date().toISOString().split('T')[0],
      count: timerState.pomodoroCount
    }), 'utf-8')
  } catch { /* ignore */ }
}

// ===== 广播状态 =====

function broadcastState() {
  const payload = {
    ...timerState,
    settings // 也把设置发下去，让渲染进程拿到当前主题
  }
  BrowserWindow.getAllWindows().forEach(win => {
    if (!win.isDestroyed()) win.webContents.send('timer-sync', payload)
  })
}

function broadcastSettings() {
  BrowserWindow.getAllWindows().forEach(win => {
    if (!win.isDestroyed()) win.webContents.send('settings-sync', settings)
  })
}

// ===== 托盘 =====

function updateTrayTooltip() {
  if (!tray) return
  const tip = timerState.phase === 'focus'
    ? `🍅 专注中 - ${timerState.pomodoroCount}个番茄`
    : `☕ 休息中 - ${timerState.pomodoroCount}个番茄`
  tray.setToolTip(tip)
}

function sendNotification(title, body) {
  if (Notification.isSupported()) {
    new Notification({ title, body, silent: false }).show()
  }
}

// ===== 计时控制 =====

function startTimer() {
  if (timerState.state === 'running') return
  timerState.state = 'running'
  updateTrayTooltip()
  broadcastState()

  timerInterval = setInterval(() => {
    timerState.remainingSeconds--
    broadcastState()
    if (timerState.remainingSeconds <= 0) onTimerEnd()
  }, 1000)
}

function pauseTimer() {
  timerState.state = 'paused'
  clearInterval(timerInterval)
  timerInterval = null
  updateTrayTooltip()
  broadcastState()
}

function resetTimer() {
  timerState.state = 'idle'
  clearInterval(timerInterval)
  timerInterval = null
  timerState.remainingSeconds = timerState.totalSeconds
  updateTrayTooltip()
  broadcastState()
}

function onTimerEnd() {
  clearInterval(timerInterval)
  timerInterval = null
  timerState.state = 'idle'

  broadcastToAll('play-beep')

  if (timerState.mode === 'template') {
    // 自定义模板：计时结束，发送通知，停留在模板模式方便重复使用
    const tpl = timerState.activeTemplate
    if (tpl) {
      sendNotification(`${tpl.icon} ${tpl.name}完成！`, `你已完成 ${tpl.minutes} 分钟的${tpl.name}`)
    }
    timerState.remainingSeconds = timerState.totalSeconds
    broadcastState()
    return // 模板模式不切换阶段、不增加番茄数
  }

  // 番茄钟模式
  if (timerState.phase === 'focus') {
    timerState.pomodoroCount++
    saveStats()
    updateTrayTooltip()
    sendNotification('🍅 专注完成！', '休息一下吧，你已经完成了一个番茄钟。')

    if (timerState.pomodoroCount % settings.longInterval === 0) {
      timerState.phase = 'long_break'
      timerState.remainingSeconds = settings.longBreak * 60
    } else {
      timerState.phase = 'short_break'
      timerState.remainingSeconds = settings.shortBreak * 60
    }
  } else {
    const breakType = timerState.phase === 'long_break' ? '长休息' : '短休息'
    sendNotification('☕ 休息结束！', `${breakType}结束了，准备好开始新的番茄钟了吗？`)
    timerState.phase = 'focus'
    timerState.remainingSeconds = settings.focusTime * 60
  }

  timerState.totalSeconds = timerState.remainingSeconds
  updateTrayTooltip()
  broadcastState()
}

function skipPhase() {
  clearInterval(timerInterval)
  timerInterval = null
  timerState.state = 'idle'
  onTimerEnd()
}

function broadcastToAll(channel, payload) {
  BrowserWindow.getAllWindows().forEach(win => {
    if (!win.isDestroyed()) win.webContents.send(channel, payload)
  })
}

// ===== 窗口创建 =====

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 680,
    minWidth: 360,
    minHeight: 520,
    resizable: true,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: false,
      nodeIntegration: false
    }
  })

  loadWindow(mainWindow, '')

  mainWindow.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault()
      mainWindow.hide()
    }
  })
}

function createMiniWindow() {
  if (miniWindow) { miniWindow.show(); return }

  const { width: screenWidth } = screen.getPrimaryDisplay().workAreaSize

  miniWindow = new BrowserWindow({
    width: 180, height: 80,
    x: screenWidth - 190, y: 10,
    resizable: false, frame: false, transparent: true,
    alwaysOnTop: true, skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false
    }
  })

  if (isDev) {
    miniWindow.loadURL('http://localhost:5173/#/mini')
  } else {
    miniWindow.loadFile(path.join(__dirname, '../dist/index.html'), { hash: '/mini' })
  }

  miniWindow.on('close', (e) => {
    if (!app.isQuitting) { e.preventDefault(); miniWindow.hide() }
  })
}

function loadWindow(win, hash) {
  if (isDev) {
    win.loadURL(`http://localhost:5173/${hash}`)
  } else {
    const filePath = path.join(__dirname, '../dist/index.html')
    const hashPart = hash ? `#${hash}` : ''
    win.loadURL(`file:///${filePath.replace(/\\/g, '/')}${hashPart}`)
  }
}

// ===== 系统托盘 =====

function createTray() {
  tray = new Tray(createTrayIcon())

  const contextMenu = Menu.buildFromTemplate([
    { label: '显示主窗口', click: () => { mainWindow.show(); mainWindow.focus() } },
    { label: '迷你模式', click: () => { mainWindow.hide(); createMiniWindow() } },
    { type: 'separator' },
    { label: '开始 / 暂停', click: () => { timerState.state === 'running' ? pauseTimer() : startTimer() } },
    { label: '重置', click: () => resetTimer() },
    { type: 'separator' },
    { label: '退出', click: () => { app.isQuitting = true; app.quit() } }
  ])

  tray.setToolTip('🍅 番茄时钟')
  tray.setContextMenu(contextMenu)
  tray.on('double-click', () => { mainWindow.show(); mainWindow.focus() })
}

/** 生成托盘图标 —— 番茄形状（红色圆形 + 绿色茎） */
function createTrayIcon() {
  const { nativeImage } = require('electron')
  const size = 32 // 大尺寸适配高分屏
  const buf = Buffer.alloc(size * size * 4)
  const cx = size / 2, cy = size / 2
  const bodyR = size * 0.38   // 番茄身体半径

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      const dist = Math.sqrt((x - cx) ** 2 + (y - cy + 2) ** 2)

      if (dist <= bodyR) {
        // 番茄身体：红色（Windows nativeImage 用 BGRA 格式，所以 B/R 交换写）
        const shade = 1 - (dist / bodyR) * 0.3
        buf[idx]     = Math.floor(50 * shade)   // B
        buf[idx + 1] = Math.floor(55 * shade)   // G
        buf[idx + 2] = Math.floor(220 * shade)  // R
        buf[idx + 3] = 255
      } else {
        // 绿色茎（顶部小方块）
        const stemLeft = cx - 3, stemRight = cx + 3
        const stemTop = cy - bodyR - 6, stemBottom = cy - bodyR + 4
        if (x >= stemLeft && x <= stemRight && y >= stemTop && y <= stemBottom) {
          const inLeaf = (
            (x >= cx - 4 && x <= cx - 1 && y >= stemTop && y <= stemBottom + 2) ||
            (x >= cx + 1 && x <= cx + 4 && y >= stemTop && y <= stemBottom + 2) ||
            (x >= cx - 2 && x <= cx + 2 && y >= stemTop && y <= stemTop + 3)
          )
          if (inLeaf) {
            buf[idx]     = 60   // B
            buf[idx + 1] = 140  // G
            buf[idx + 2] = 60   // R
            buf[idx + 3] = 255
          } else {
            buf[idx + 3] = 0
          }
        } else {
          buf[idx + 3] = 0
        }
      }
    }
  }
  return nativeImage.createFromBuffer(buf, { width: size, height: size })
}

// ===== IPC 处理 =====

// 计时操作
ipcMain.on('timer-action', (_, action) => {
  switch (action) {
    case 'start': startTimer(); break
    case 'pause': pauseTimer(); break
    case 'toggle': timerState.state === 'running' ? pauseTimer() : startTimer(); break
    case 'reset': resetTimer(); break
    case 'skip': skipPhase(); break
  }
})

// 请求当前状态
ipcMain.on('request-state', (event) => {
  event.reply('timer-sync', { ...timerState, settings })
})

// 设置操作
ipcMain.on('save-settings', (_, newSettings) => {
  settings = { ...settings, ...newSettings }
  if (newSettings.templates) settings.templates = newSettings.templates
  // 确保主进程的模板列表不会意外被覆盖导致丢失
  // 如果新设置中显式传了 templates 就用新的（创建/删除模板的场景）
  saveSettings()

  // 如果当前在空闲状态，刷新总秒数以反映新设置
  if (timerState.state === 'idle') {
    refreshTotalSeconds()
    broadcastState()
  }

  // 广播设置变更到所有窗口
  broadcastSettings()
})

// 切换到自定义模板计时
ipcMain.on('select-template', (_, template) => {
  if (!template) {
    // 取消模板模式，回到番茄钟
    clearInterval(timerInterval)
    timerInterval = null
    timerState.state = 'idle'
    timerState.mode = 'pomodoro'
    timerState.activeTemplate = null
    timerState.phase = 'focus'
    timerState.totalSeconds = settings.focusTime * 60
    timerState.remainingSeconds = timerState.totalSeconds
    broadcastState()
    return
  }

  // 切换到模板模式
  clearInterval(timerInterval)
  timerInterval = null
  timerState.state = 'idle'
  timerState.mode = 'template'
  timerState.activeTemplate = template
  timerState.totalSeconds = template.minutes * 60
  timerState.remainingSeconds = timerState.totalSeconds
  broadcastState()
})

// 请求当前设置
ipcMain.on('request-settings', (event) => {
  event.reply('settings-sync', settings)
})

// 窗口控制
ipcMain.on('show-mini-window', () => { createMiniWindow(); if (mainWindow) mainWindow.hide() })
ipcMain.on('show-main-window', () => {
  if (miniWindow) miniWindow.hide()
  if (mainWindow) { mainWindow.show(); mainWindow.focus() }
})
ipcMain.on('window-minimize', () => {
  const win = BrowserWindow.getFocusedWindow()
  if (win) win.minimize()
})
ipcMain.on('window-maximize', () => {
  const win = BrowserWindow.getFocusedWindow()
  if (win) {
    win.isMaximized() ? win.unmaximize() : win.maximize()
  }
})
ipcMain.on('window-close', () => {
  const win = BrowserWindow.getFocusedWindow()
  if (win) win.hide()
})
ipcMain.on('window-quit', () => { app.isQuitting = true; app.quit() })

// ===== 应用生命周期 =====

app.whenReady().then(() => {
  loadSettings()
  loadStats()
  // 用加载的设置初始化剩余时间
  timerState.totalSeconds = settings.focusTime * 60
  timerState.remainingSeconds = timerState.totalSeconds

  createMainWindow()
  createTray()
  // TODO: 先关闭迷你窗口，测试主窗口是否正常
  // createMiniWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow(); createMiniWindow()
    }
  })
})

app.on('window-all-closed', () => { /* Windows 托盘常驻 */ })
app.isQuitting = false
