<template>
  <div class="controls">
    <!-- 番茄钟模式：开始/暂停/继续 -->
    <button v-if="isPomodoroMode" class="main-btn" :class="btnClass" @click="toggleTimer">
      {{ buttonText }}
    </button>

    <!-- 模板模式：暂停/继续 -->
    <button v-if="isTemplateMode && state !== STATE.IDLE" class="main-btn btn-template" @click="toggleTimer">
      {{ state === STATE.RUNNING ? '暂停' : '继续' }}
    </button>

    <button v-if="state !== STATE.IDLE" class="sub-btn" @click="reset">重置</button>

    <!-- 番茄钟休息时跳过 -->
    <button v-if="isPomodoroMode && !isFocusPhase && state !== STATE.IDLE" class="sub-btn skip-btn" @click="skipPhase">跳过</button>

    <!-- 模板模式：返回番茄钟 -->
    <button v-if="isTemplateMode" class="sub-btn back-btn" @click="backToPomodoro">← 番茄钟</button>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { usePomodoro, STATE, PHASE } from '../composables/usePomodoro.js'

const {
  state, phase, isFocusPhase, isPomodoroMode, isTemplateMode,
  toggleTimer, reset, skipPhase, backToPomodoro
} = usePomodoro()

const buttonText = computed(() => {
  switch (state.value) {
    case STATE.RUNNING: return '暂停'
    case STATE.PAUSED: return '继续'
    default: return '开始专注'
  }
})

const btnClass = computed(() => ({
  'btn-focus': phase.value === PHASE.FOCUS,
  'btn-short': phase.value === PHASE.SHORT_BREAK,
  'btn-long': phase.value === PHASE.LONG_BREAK
}))
</script>

<style scoped>
.controls { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; justify-content: center; }

.main-btn {
  padding: 13px 56px; font-size: 17px; font-weight: 700; border: none;
  border-radius: 28px; cursor: pointer; color: #fff; letter-spacing: 3px;
  transition: all 0.25s ease;
}
.btn-focus  { background: var(--focus-color); box-shadow: 0 4px 20px rgba(255,107,107,0.35); }
.btn-short  { background: var(--short-color); box-shadow: 0 4px 20px rgba(78,205,196,0.35); }
.btn-long   { background: var(--long-color); box-shadow: 0 4px 20px rgba(69,183,209,0.35); }
.btn-template { background: var(--focus-color); box-shadow: 0 4px 20px rgba(255,107,107,0.35); }

.main-btn:hover { transform: translateY(-2px); }
.main-btn:active { transform: scale(0.96); }

.sub-btn {
  padding: 9px 22px; font-size: 14px; border: 1px solid var(--border);
  border-radius: 20px; cursor: pointer; background: transparent; color: var(--text-secondary);
  transition: all 0.2s;
}
.sub-btn:hover { border-color: var(--text-secondary); color: var(--text-primary); }

.skip-btn { border-color: var(--short-color); color: var(--short-color); opacity: 0.8; }
.skip-btn:hover { opacity: 1; background: rgba(78,205,196,0.1); }

.back-btn { border-color: var(--focus-color); color: var(--focus-color); opacity: 0.8; }
.back-btn:hover { opacity: 1; background: rgba(255,107,107,0.1); }
</style>
