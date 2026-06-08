/**
 * useSettings.js —— 设置管理和主题切换
 *
 * 管理番茄钟配置（时长、长休息间隔）和 UI 主题
 * 数据存储在主进程的 JSON 文件中，通过 IPC 读写
 */
import { ref, reactive, computed, watch } from 'vue'

// ===== 预置主题 =====
export const THEMES = {
  dark: {
    name: '暗夜紫',
    icon: '🌙',
    css: {
      '--bg-primary': '#1a1a2e',
      '--bg-secondary': '#16213e',
      '--bg-tertiary': '#1e2a4a',
      '--text-primary': '#eee',
      '--text-secondary': '#888',
      '--text-muted': '#555',
      '--border': 'rgba(255,255,255,0.06)',
      '--focus-color': '#FF6B6B',
      '--short-color': '#4ECDC4',
      '--long-color': '#45B7D1',
      '--btn-hover': 'rgba(255,255,255,0.08)',
      '--radius': '12px'
    }
  },
  amber: {
    name: '琥珀暖',
    icon: '🟠',
    css: {
      '--bg-primary': '#1f1a14',
      '--bg-secondary': '#2c2318',
      '--bg-tertiary': '#3a2e1e',
      '--text-primary': '#f5e6d3',
      '--text-secondary': '#b8a590',
      '--text-muted': '#6b5d4f',
      '--border': 'rgba(200,160,100,0.12)',
      '--focus-color': '#F0A050',
      '--short-color': '#C8A96E',
      '--long-color': '#D4956B',
      '--btn-hover': 'rgba(200,160,100,0.1)',
      '--radius': '8px'
    }
  },
  forest: {
    name: '森绿',
    icon: '🌲',
    css: {
      '--bg-primary': '#1a241a',
      '--bg-secondary': '#1e2e1e',
      '--bg-tertiary': '#2a3a2a',
      '--text-primary': '#d4e8d4',
      '--text-secondary': '#90a890',
      '--text-muted': '#556855',
      '--border': 'rgba(100,160,100,0.1)',
      '--focus-color': '#6ECF6E',
      '--short-color': '#8EBF8E',
      '--long-color': '#5EBFBF',
      '--btn-hover': 'rgba(100,160,100,0.1)',
      '--radius': '16px'
    }
  },
  frost: {
    name: '霜白',
    icon: '❄️',
    css: {
      '--bg-primary': '#e8ecf1',
      '--bg-secondary': '#dde3e8',
      '--bg-tertiary': '#c8d1da',
      '--text-primary': '#2c3e50',
      '--text-secondary': '#7f8c8d',
      '--text-muted': '#bdc3c7',
      '--border': 'rgba(0,0,0,0.08)',
      '--focus-color': '#e74c3c',
      '--short-color': '#27ae60',
      '--long-color': '#2980b9',
      '--btn-hover': 'rgba(0,0,0,0.06)',
      '--radius': '12px'
    }
  }
}

// ===== 默认设置 =====
const DEFAULT_SETTINGS = {
  focusTime: 25,
  shortBreak: 5,
  longBreak: 15,
  longInterval: 4,
  theme: 'dark',
  templates: [
    { id: 'reading', name: '阅读', icon: '📖', minutes: 30, color: '#FF6B6B' },
    { id: 'meditation', name: '冥想', icon: '🧘', minutes: 15, color: '#45B7D1' },
    { id: 'stretch', name: '拉伸', icon: '🤸', minutes: 5, color: '#4ECDC4' }
  ]
}

// ===== 响应式设置（渲染进程侧镜像） =====
const settings = reactive(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)))
let initialized = false

/** 应用主题 CSS 变量到 document 根元素 */
function applyTheme(themeName) {
  const theme = THEMES[themeName] || THEMES.dark
  const root = document.documentElement
  Object.entries(theme.css).forEach(([key, value]) => {
    root.style.setProperty(key, value)
  })
  root.setAttribute('data-theme', themeName)
}

function setupIPC() {
  if (initialized) return
  if (!window.electronAPI) return
  initialized = true

  // 请求当前设置
  window.electronAPI.requestSettings()

  // 接收设置同步
  window.electronAPI.onSettingsSync((newSettings) => {
    Object.assign(settings, newSettings)
    applyTheme(settings.theme)
  })

  // 首次也通过 timer-sync 拿到 settings（主进程启动时附带发）
  // 作为 fallback：如果 settings-sync 先到就用它
}

/** 保存设置到主进程 */
function saveToDisk() {
  window.electronAPI?.saveSettings(JSON.parse(JSON.stringify(settings)))
}

/** 切换主题 */
function setTheme(name) {
  settings.theme = name
  applyTheme(name)
  saveToDisk()
}

// ===== 公开给组件的 API =====
export function useSettings() {
  setupIPC()

  // 首次加载时应用主题
  if (!initialized || settings.theme) {
    applyTheme(settings.theme || 'dark')
  }

  /** 添加自定义模板 */
  function addTemplate(tpl) {
    settings.templates.push(tpl)
    saveToDisk()
  }

  /** 删除自定义模板 */
  function removeTemplate(id) {
    const idx = settings.templates.findIndex(t => t.id === id)
    if (idx !== -1) {
      settings.templates.splice(idx, 1)
      saveToDisk()
    }
  }

  /** 保存常规设置 */
  function saveAll() {
    saveToDisk()
  }

  return {
    settings,
    theme: computed(() => settings.theme),
    currentTheme: computed(() => THEMES[settings.theme] || THEMES.dark),
    allThemes: THEMES,
    setTheme,
    addTemplate,
    removeTemplate,
    saveAll
  }
}
