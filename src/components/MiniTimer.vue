<template>
  <div class="mini-container">
    <!-- 标题栏：时间 + 展开按钮 -->
    <div class="mini-bar">
      <span class="mini-title">🍅</span>
      <button class="mini-expand" @click="showMain" title="展开为主窗口">⛶</button>
    </div>
    <!-- 核心信息 -->
    <div class="mini-body" @click="showMain">
      <div class="mini-time" :class="timeClass">{{ displayTime }}</div>
      <div class="mini-info">
        <span class="mini-phase" :class="phaseClass">{{ phaseLabel }}</span>
        <span class="mini-count">🍅×{{ pomodoroCount }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { usePomodoro, PHASE } from '../composables/usePomodoro.js'

const { displayTime, phaseLabel, pomodoroCount, phase, isTemplateMode } = usePomodoro()

const timeClass = computed(() => ({
  'c-focus': !isTemplateMode.value && phase.value === PHASE.FOCUS,
  'c-short': !isTemplateMode.value && phase.value === PHASE.SHORT_BREAK,
  'c-long': !isTemplateMode.value && phase.value === PHASE.LONG_BREAK,
  'c-template': isTemplateMode.value
}))
const phaseClass = computed(() => ({
  'c-focus': !isTemplateMode.value && phase.value === PHASE.FOCUS,
  'c-short': !isTemplateMode.value && phase.value === PHASE.SHORT_BREAK,
  'c-long': !isTemplateMode.value && phase.value === PHASE.LONG_BREAK,
  'c-template': isTemplateMode.value
}))

function showMain() { window.electronAPI?.showMainFromMini() }
</script>

<style scoped>
.mini-container {
  width: 100%; height: 100%; display: flex; flex-direction: column;
  user-select: none;
}
.mini-bar {
  display: flex; align-items: center; justify-content: space-between;
  padding: 4px 8px 0 10px; height: 20px;
  -webkit-app-region: drag;
}
.mini-title { font-size: 11px; }
.mini-expand {
  width: 18px; height: 18px; border: none; border-radius: 3px;
  background: rgba(255,255,255,0.08); color: var(--text-secondary);
  font-size: 11px; cursor: pointer; display: flex; align-items: center; justify-content: center;
  -webkit-app-region: no-drag; transition: all 0.2s;
}
.mini-expand:hover { background: var(--focus-color); color: #fff; }
.mini-body {
  flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  cursor: pointer; gap: 1px; padding-bottom: 6px;
}
.mini-time { font-size: 24px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: 1px; transition: color 0.4s; }
.c-focus { color: var(--focus-color); }
.c-short { color: var(--short-color); }
.c-long  { color: var(--long-color); }
.c-template { color: var(--focus-color); }
.mini-info { display: flex; gap: 6px; align-items: center; }
.mini-phase { font-size: 10px; font-weight: 600; }
.mini-count { font-size: 10px; color: var(--text-secondary); }
</style>
