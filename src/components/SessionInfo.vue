<template>
  <div class="session-info">
    <!-- 番茄钟模式：三段指示器 -->
    <div v-if="isPomodoroMode" class="phase-stepper">
      <div class="step" :class="{ active: phase === PHASE.FOCUS, done: phaseDone.focus }">
        <div class="step-dot"><span v-if="phaseDone.focus">✓</span><span v-else>🍅</span></div>
        <span class="step-label">专注</span>
      </div>
      <div class="step-connector" :class="{ active: phase === PHASE.SHORT_BREAK || phaseDone.short }"></div>
      <div class="step" :class="{ active: phase === PHASE.SHORT_BREAK, done: phaseDone.short }">
        <div class="step-dot"><span v-if="phaseDone.short">✓</span><span v-else>☕</span></div>
        <span class="step-label">短休息</span>
      </div>
      <div class="step-connector" :class="{ active: phase === PHASE.LONG_BREAK || phaseDone.long }"></div>
      <div class="step" :class="{ active: phase === PHASE.LONG_BREAK, done: phaseDone.long }">
        <div class="step-dot"><span v-if="phaseDone.long">✓</span><span v-else>🌿</span></div>
        <span class="step-label">长休息</span>
      </div>
    </div>

    <!-- 模板模式：模板图标和名称 -->
    <div v-else-if="isTemplateMode && activeTemplate" class="template-indicator">
      <span class="tpl-big-icon">{{ activeTemplate.icon }}</span>
      <span class="tpl-big-name">{{ activeTemplate.name }}</span>
      <span class="tpl-big-time">{{ activeTemplate.minutes }} 分钟</span>
    </div>

    <!-- 自定义模板快捷启动 -->
    <div class="quick-templates" v-if="templates.length > 0 && state === STATE.IDLE">
      <button
        v-for="tpl in templates"
        :key="tpl.id"
        class="quick-tpl-btn"
        :class="{ active: isTemplateMode && activeTemplate?.id === tpl.id }"
        @click="startTemplate(tpl)"
      >
        <span class="qt-icon">{{ tpl.icon }}</span>
        <span class="qt-name">{{ tpl.name }}</span>
        <span class="qt-time">{{ tpl.minutes }}′</span>
      </button>
    </div>

    <!-- 今日统计 -->
    <div class="stats-row">
      <div class="stat-item">
        <span class="stat-number">{{ pomodoroCount }}</span>
        <span class="stat-label">今日已完成</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { usePomodoro, STATE, PHASE } from '../composables/usePomodoro.js'
import { useSettings } from '../composables/useSettings.js'

const { pomodoroCount, phase, state, isPomodoroMode, isTemplateMode, activeTemplate, startTemplate } = usePomodoro()
const { settings } = useSettings()

const templates = computed(() => settings.templates || [])

const phaseDone = computed(() => ({
  focus: phase.value === PHASE.SHORT_BREAK || phase.value === PHASE.LONG_BREAK,
  short: phase.value === PHASE.LONG_BREAK,
  long: false
}))
</script>

<style scoped>
.session-info { text-align: center; width: 100%; }

/* ===== 三段指示器 ===== */
.phase-stepper { display: flex; align-items: center; justify-content: center; gap: 0; margin-bottom: 12px; }
.step { display: flex; flex-direction: column; align-items: center; gap: 3px; opacity: 0.35; transition: all 0.4s ease; }
.step.active { opacity: 1; transform: scale(1.06); }
.step.done { opacity: 0.6; }
.step-dot { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 14px; background: var(--bg-tertiary); border: 2px solid var(--border); transition: all 0.3s ease; }
.step:nth-child(1).active .step-dot { background: rgba(255,107,107,0.15); border-color: var(--focus-color); box-shadow: 0 0 8px rgba(255,107,107,0.2); }
.step:nth-child(3).active .step-dot { background: rgba(78,205,196,0.15); border-color: var(--short-color); box-shadow: 0 0 8px rgba(78,205,196,0.2); }
.step:nth-child(5).active .step-dot { background: rgba(69,183,209,0.15); border-color: var(--long-color); box-shadow: 0 0 8px rgba(69,183,209,0.2); }
.step.done .step-dot { border-color: var(--short-color); }
.step-label { font-size: 10px; color: var(--text-secondary); }
.step-connector { width: 20px; height: 2px; background: var(--bg-tertiary); margin: 0 3px; margin-bottom: 20px; border-radius: 1px; transition: background 0.4s; }
.step-connector.active { background: var(--short-color); }

/* ===== 模板指示器 ===== */
.template-indicator { display: flex; flex-direction: column; align-items: center; gap: 2px; margin-bottom: 12px; }
.tpl-big-icon { font-size: 32px; }
.tpl-big-name { font-size: 15px; font-weight: 700; color: var(--text-primary); }
.tpl-big-time { font-size: 11px; color: var(--text-secondary); }

/* ===== 快捷模板按钮 ===== */
.quick-templates { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin-bottom: 10px; }
.quick-tpl-btn {
  display: flex; align-items: center; gap: 5px; padding: 5px 12px;
  border-radius: 16px; border: 1px solid var(--border); background: var(--bg-tertiary);
  cursor: pointer; transition: all 0.2s;
}
.quick-tpl-btn:hover { border-color: var(--focus-color); }
.quick-tpl-btn.active { border-color: var(--focus-color); background: rgba(255,107,107,0.1); }
.qt-icon { font-size: 14px; }
.qt-name { font-size: 12px; color: var(--text-primary); }
.qt-time { font-size: 11px; color: var(--text-secondary); }

/* ===== 统计 ===== */
.stats-row { display: flex; justify-content: center; }
.stat-item { display: flex; flex-direction: column; align-items: center; background: rgba(255,107,107,0.06); border: 1px solid var(--border); border-radius: 10px; padding: 6px 20px; }
.stat-number { font-size: 24px; font-weight: 700; color: var(--focus-color); line-height: 1.2; }
.stat-label { font-size: 10px; color: var(--text-secondary); }
</style>
