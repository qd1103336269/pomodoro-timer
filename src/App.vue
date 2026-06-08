<template>
  <div class="app-container" :class="{ mini: isMini, maximized: isMaximized }">
    <template v-if="isMini">
      <MiniTimer />
    </template>
    <template v-else>
      <div class="title-bar">
        <span class="title-bar-text">🍅 番茄时钟</span>
        <div class="title-bar-actions">
          <button class="title-btn" @click="settingsVisible = true" title="设置">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
          </button>
          <button class="title-btn" @click="handleMinimize" title="最小化（可选择迷你模式）">
            <svg width="10" height="10" viewBox="0 0 10 10"><rect x="1" y="4.5" width="8" height="1" fill="currentColor"/></svg>
          </button>
          <button class="title-btn" @click="toggleMaximize" title="最大化">
            <svg width="12" height="12" viewBox="0 0 12 12"><rect x="1.5" y="1.5" width="9" height="9" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>
          </button>
          <button class="title-btn title-btn-close" @click="closeWindow" title="关闭">
            <svg width="12" height="12" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.4"/></svg>
          </button>
        </div>
      </div>

      <div class="main-content">
        <SessionInfo />
        <TimerCircle />
        <ControlButtons />
      </div>

      <SettingsPanel :visible="settingsVisible" @close="settingsVisible = false" />
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import TimerCircle from './components/TimerCircle.vue'
import ControlButtons from './components/ControlButtons.vue'
import SessionInfo from './components/SessionInfo.vue'
import MiniTimer from './components/MiniTimer.vue'
import SettingsPanel from './components/SettingsPanel.vue'
import { useSettings } from './composables/useSettings.js'

useSettings()

const isMini = ref(window.location.hash === '#/mini')
const settingsVisible = ref(false)
const isMaximized = ref(false)

function checkMaximized() {
  const t = 50
  isMaximized.value = (
    Math.abs(window.outerWidth - screen.availWidth) < t &&
    Math.abs(window.outerHeight - screen.availHeight) < t
  )
}
onMounted(() => { checkMaximized(); window.addEventListener('resize', checkMaximized) })
onUnmounted(() => window.removeEventListener('resize', checkMaximized))

window.addEventListener('hashchange', () => {
  isMini.value = window.location.hash === '#/mini'
})

// ★ 最小化时弹出迷你模式询问
function handleMinimize() {
  if (window.electronAPI?.askMiniMode) {
    window.electronAPI.askMiniMode()
  } else {
    window.electronAPI?.minimizeWindow()
  }
}

function toggleMaximize() { window.electronAPI?.toggleMaximize() }
function closeWindow() { window.electronAPI?.closeWindow() }
</script>

<style scoped>
.app-container {
  width: 100vw; height: 100vh; display: flex; flex-direction: column;
  background: linear-gradient(160deg, var(--bg-primary) 0%, var(--bg-secondary) 50%, var(--bg-tertiary) 100%);
  border-radius: var(--radius); overflow: hidden;
  border: 1px solid var(--border);
}
.app-container.maximized { border-radius: 0; }
.app-container.mini { border-radius: 8px; background: rgba(26,26,46,0.94); backdrop-filter: blur(12px); }

.title-bar {
  display: flex; align-items: center; justify-content: space-between;
  height: 36px; padding: 0 14px; background: var(--bg-secondary);
  -webkit-app-region: drag; border-bottom: 1px solid var(--border);
}
.title-bar-text { font-size: 13px; font-weight: 700; color: var(--focus-color); letter-spacing: 1px; }
.title-bar-actions { display: flex; gap: 4px; -webkit-app-region: no-drag; }

.title-btn {
  width: 28px; height: 24px; border: none; background: transparent;
  color: var(--text-secondary); cursor: pointer;
  border-radius: 4px; display: flex; align-items: center; justify-content: center;
  transition: all 0.2s;
}
.title-btn svg { flex-shrink: 0; }
.title-btn:hover { background: var(--btn-hover); color: var(--text-primary); }
.title-btn-close:hover { background: #e81123; color: #fff; }

.main-content {
  flex: 1; display: flex; flex-direction: column; align-items: center;
  justify-content: center; padding: 20px 24px; gap: 24px;
}
</style>
