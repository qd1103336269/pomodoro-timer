<template>
  <!--
    TimerCircle.vue —— 圆形进度计时器
    颜色跟随 CSS 变量，三阶段自动切换
  -->
  <div class="timer-circle-wrapper">
    <div class="glow-ring" :class="glowClass"></div>

    <svg class="timer-svg" viewBox="0 0 200 200">
      <circle cx="100" cy="100" r="84" fill="none" stroke="var(--bg-tertiary)" stroke-width="6" />
      <circle cx="100" cy="100" r="84" fill="none"
        :stroke="progressColor"
        stroke-width="6"
        stroke-linecap="round"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="dashOffset"
        class="progress-circle"
        transform="rotate(-90 100 100)"
      />
    </svg>

    <div class="timer-center">
      <div class="time-display" :class="timeClass">{{ displayTime }}</div>
      <div class="phase-label" :class="labelClass">{{ phaseLabel }}</div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { usePomodoro, PHASE } from '../composables/usePomodoro.js'

const { progress, displayTime, phaseLabel, phase, isTemplateMode, activeTemplate } = usePomodoro()

const circumference = 2 * Math.PI * 84

const dashOffset = computed(() => circumference * (1 - progress.value / 100))

// 颜色：模板模式用模板自定义色，否则跟阶段走
const progressColor = computed(() => {
  if (isTemplateMode.value && activeTemplate.value) {
    return activeTemplate.value.color
  }
  switch (phase.value) {
    case PHASE.FOCUS: return 'var(--focus-color)'
    case PHASE.SHORT_BREAK: return 'var(--short-color)'
    case PHASE.LONG_BREAK: return 'var(--long-color)'
    default: return 'var(--focus-color)'
  }
})

const glowClass = computed(() => ({
  'glow-focus': !isTemplateMode.value && phase.value === PHASE.FOCUS,
  'glow-short': !isTemplateMode.value && phase.value === PHASE.SHORT_BREAK,
  'glow-long': !isTemplateMode.value && phase.value === PHASE.LONG_BREAK,
  'glow-template': isTemplateMode.value
}))

const timeClass = computed(() => ({
  'c-focus': !isTemplateMode.value && phase.value === PHASE.FOCUS,
  'c-short': !isTemplateMode.value && phase.value === PHASE.SHORT_BREAK,
  'c-long': !isTemplateMode.value && phase.value === PHASE.LONG_BREAK,
  'c-template': isTemplateMode.value
}))

const labelClass = computed(() => ({
  'l-focus': !isTemplateMode.value && phase.value === PHASE.FOCUS,
  'l-short': !isTemplateMode.value && phase.value === PHASE.SHORT_BREAK,
  'l-long': !isTemplateMode.value && phase.value === PHASE.LONG_BREAK,
  'l-template': isTemplateMode.value
}))
</script>

<style scoped>
.timer-circle-wrapper { position: relative; width: 210px; height: 210px; }

.glow-ring { position: absolute; inset: -10px; border-radius: 50%; filter: blur(20px); opacity: 0.15; transition: all 0.5s ease; }
.glow-focus   { background: var(--focus-color); }
.glow-short   { background: var(--short-color); }
.glow-long    { background: var(--long-color); }
.glow-template { background: var(--focus-color); }

.timer-svg { width: 100%; height: 100%; position: relative; z-index: 1; }
.progress-circle { transition: stroke-dashoffset 0.3s ease, stroke 0.5s ease; }

.timer-center { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); text-align: center; z-index: 2; }
.time-display { font-size: 46px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: 2px; transition: color 0.5s ease; }
.c-focus    { color: var(--focus-color); }
.c-short    { color: var(--short-color); }
.c-long     { color: var(--long-color); }
.c-template { color: var(--focus-color); }
.phase-label { font-size: 13px; font-weight: 600; margin-top: 2px; transition: color 0.5s ease; }
.l-focus    { color: var(--focus-color); opacity: 0.7; }
.l-short    { color: var(--short-color); opacity: 0.7; }
.l-long     { color: var(--long-color); opacity: 0.7; }
.l-template { color: var(--focus-color); opacity: 0.7; }
</style>
