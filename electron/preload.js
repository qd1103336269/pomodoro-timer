const { contextBridge, ipcRenderer } = require('electron')

const api = {
  sendAction: (a) => ipcRenderer.send('timer-action', a),

  onTimerSync: (cb) => {
    ipcRenderer.removeAllListeners('timer-sync')
    ipcRenderer.on('timer-sync', (_, s) => cb(s))
  },
  requestState: () => ipcRenderer.send('request-state'),

  onPlayBeep: (cb) => {
    ipcRenderer.removeAllListeners('play-beep')
    ipcRenderer.on('play-beep', () => cb())
  },

  saveSettings: (s) => ipcRenderer.send('save-settings', s),
  onSettingsSync: (cb) => {
    ipcRenderer.removeAllListeners('settings-sync')
    ipcRenderer.on('settings-sync', (_, s) => cb(s))
  },
  requestSettings: () => ipcRenderer.send('request-settings'),

  startTemplate: (tpl) => ipcRenderer.send('start-template', tpl),
  backToPomodoro: () => ipcRenderer.send('back-to-pomodoro'),

  // 窗口控制
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  toggleMaximize: () => ipcRenderer.send('window-maximize'),
  closeWindow: () => ipcRenderer.send('window-close'),
  quitApp: () => ipcRenderer.send('window-quit'),

  // ★ 迷你模式：最小化时询问
  askMiniMode: () => ipcRenderer.invoke('ask-mini-mode'),

  // 迷你窗口操作
  showMainFromMini: () => ipcRenderer.send('show-main-from-mini'),
  closeMini: () => ipcRenderer.send('close-mini')
}

try { contextBridge.exposeInMainWorld('electronAPI', api) }
catch { window.electronAPI = api }
