/**
 * usePomodoro.js —— 番茄钟状态管理（渲染进程侧）
 * 计时逻辑在主进程，这里接收同步 + 发送指令
 */
import { ref, computed } from 'vue'

export const STATE = { IDLE: 'idle', RUNNING: 'running', PAUSED: 'paused' }
export const PHASE = { FOCUS: 'focus', SHORT_BREAK: 'short_break', LONG_BREAK: 'long_break' }

// ===== 模块级响应式状态（跨组件单例） =====
const state = ref('idle')
const phase = ref('focus')
const remainingSeconds = ref(25 * 60)
const totalSeconds = ref(25 * 60)
const pomodoroCount = ref(0)
const mode = ref('pomodoro')
const activeTemplate = ref(null)

let initialized = false

function setupIPC() {
  if (initialized) return
  if (!window.electronAPI) return
  initialized = true

  window.electronAPI.requestState()

  window.electronAPI.onTimerSync((newState) => {
    state.value = newState.state
    phase.value = newState.phase
    remainingSeconds.value = newState.remainingSeconds
    totalSeconds.value = newState.totalSeconds
    pomodoroCount.value = newState.pomodoroCount
    mode.value = newState.mode || 'pomodoro'
    activeTemplate.value = newState.activeTemplate || null
  })

  window.electronAPI.onPlayBeep(() => playBeepSound())
}

function playBeepSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    ;[0, 0.15, 0.3].forEach((delay, i) => {
      const osc = ctx.createOscillator(); const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.frequency.value = i === 2 ? 880 : 660
      osc.type = 'sine'
      gain.gain.setValueAtTime(0.3, ctx.currentTime + delay)
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + delay + 0.2)
      osc.start(ctx.currentTime + delay); osc.stop(ctx.currentTime + delay + 0.2)
    })
  } catch {}
}

export function usePomodoro() {
  setupIPC()

  const progress = computed(() => {
    if (totalSeconds.value <= 0) return 0
    return ((totalSeconds.value - remainingSeconds.value) / totalSeconds.value) * 100
  })

  const displayTime = computed(() => {
    const m = Math.floor(remainingSeconds.value / 60)
    const s = remainingSeconds.value % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  })

  const phaseLabel = computed(() => {
    if (mode.value === 'template' && activeTemplate.value) return activeTemplate.value.name
    switch (phase.value) {
      case PHASE.FOCUS: return '专注'
      case PHASE.SHORT_BREAK: return '短休息'
      case PHASE.LONG_BREAK: return '长休息'
      default: return ''
    }
  })

  const isRunning = computed(() => state.value === STATE.RUNNING)
  const isFocusPhase = computed(() => phase.value === PHASE.FOCUS)
  const isPomodoroMode = computed(() => mode.value === 'pomodoro')
  const isTemplateMode = computed(() => mode.value === 'template')

  function toggleTimer() { window.electronAPI?.sendAction('toggle') }
  function reset() { window.electronAPI?.sendAction('reset') }
  function skipPhase() { window.electronAPI?.sendAction('skip') }

  // ★ 修复 #1：选择模板并立即开始，显式解包避免 reactive proxy 序列化问题
  function startTemplate(template) {
    const plain = { id: template.id, name: template.name, icon: template.icon, minutes: template.minutes, color: template.color }
    window.electronAPI?.startTemplate(plain)
  }

  function backToPomodoro() {
    window.electronAPI?.backToPomodoro()
  }

  return {
    state, phase, remainingSeconds, totalSeconds, pomodoroCount,
    mode, activeTemplate,
    progress, displayTime, phaseLabel,
    isRunning, isFocusPhase, isPomodoroMode, isTemplateMode,
    toggleTimer, reset, skipPhase,
    startTemplate, backToPomodoro
  }
}
