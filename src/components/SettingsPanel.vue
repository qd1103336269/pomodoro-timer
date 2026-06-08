<template>
  <div class="settings-overlay" v-if="visible" @click.self="$emit('close')">
    <div class="settings-panel">
      <div class="panel-header">
        <h3>⚙️ 设置</h3>
        <button class="close-btn" @click="$emit('close')">✕</button>
      </div>

      <div class="panel-body">
        <!-- ===== 番茄钟参数 ===== -->
        <section class="setting-section">
          <h4>⏱ 番茄钟参数</h4>
          <div class="form-grid">
            <div class="form-item">
              <label>专注时长（分钟）</label>
              <input type="number" v-model.number="settings.focusTime" min="1" max="120" @change="saveAll" />
            </div>
            <div class="form-item">
              <label>短休息（分钟）</label>
              <input type="number" v-model.number="settings.shortBreak" min="1" max="30" @change="saveAll" />
            </div>
            <div class="form-item">
              <label>长休息（分钟）</label>
              <input type="number" v-model.number="settings.longBreak" min="1" max="60" @change="saveAll" />
            </div>
            <div class="form-item">
              <label>长休息间隔（轮）</label>
              <input type="number" v-model.number="settings.longInterval" min="1" max="10" @change="saveAll" />
            </div>
          </div>
          <label class="checkbox-row">
            <input type="checkbox" v-model="settings.miniModeAsk" @change="saveAll" />
            <span>最小化时询问是否使用迷你悬浮窗</span>
          </label>
        </section>

        <!-- ===== 自定义模板 ===== -->
        <section class="setting-section">
          <h4>📋 自定义模板</h4>
          <div class="template-list">
            <div v-for="tpl in settings.templates" :key="tpl.id" class="template-item">
              <span class="tpl-icon">{{ tpl.icon }}</span>
              <span class="tpl-name">{{ tpl.name }}</span>
              <span class="tpl-time">{{ tpl.minutes }}′</span>
              <button class="tpl-del" @click="removeTemplate(tpl.id)" title="删除">✕</button>
            </div>
          </div>

          <div class="add-template" v-if="showAddForm">
            <div class="add-row">
              <input v-model="newTpl.name" placeholder="名称" maxlength="10" />
              <button class="icon-pick-btn" :class="{ active: showIconPicker }" @click="showIconPicker = !showIconPicker">
                {{ newTpl.icon || '选图标' }}
              </button>
              <input v-model.number="newTpl.minutes" type="number" placeholder="分钟" min="1" max="180" />
              <input v-model="newTpl.color" type="color" />
            </div>

            <!-- ★ 修复 #2：图标库 -->
            <div v-if="showIconPicker" class="icon-grid">
              <button
                v-for="icon in ICON_LIBRARY"
                :key="icon"
                class="icon-option"
                :class="{ picked: newTpl.icon === icon }"
                @click="newTpl.icon = icon; showIconPicker = false"
              >{{ icon }}</button>
            </div>

            <div class="add-actions">
              <button class="btn-confirm" @click="doAddTemplate">添加</button>
              <button class="btn-cancel" @click="showAddForm = false; showIconPicker = false">取消</button>
            </div>
          </div>
          <button v-else class="btn-add" @click="showAddForm = true">+ 新建模板</button>
        </section>

        <!-- ===== 主题选择 ===== -->
        <section class="setting-section">
          <h4>🎨 主题</h4>
          <div class="theme-grid">
            <button v-for="(t, k) in allThemes" :key="k"
              class="theme-btn" :class="{ active: settings.theme === k }" @click="setTheme(k)">
              <span class="theme-icon">{{ t.icon }}</span>
              <span class="theme-name">{{ t.name }}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useSettings } from '../composables/useSettings.js'

defineEmits(['close'])
defineProps({ visible: Boolean })

// ★ 图标库：常用计时器相关 emoji
const ICON_LIBRARY = [
  '📖','📚','📝','💻','🎨','🎵','🎧','🏃','🚶','🧘',
  '🤸','💪','🏋️','🧹','🍳','☕','🍵','💤','🌿','🌸',
  '📊','📈','💡','🔧','🛠️','📷','🎬','✍️','🗣️','🧠',
  '⏰','⏳','🎯','⭐','🔥','💎','🌈','🎪','🚀','💭'
]

const { settings, allThemes, setTheme, addTemplate, removeTemplate, saveAll } = useSettings()

const showAddForm = ref(false)
const showIconPicker = ref(false)
const newTpl = reactive({ name: '', icon: '⏰', minutes: 25, color: '#FF6B6B' })

function doAddTemplate() {
  if (!newTpl.name.trim()) return
  addTemplate({
    id: Date.now().toString(36),
    name: newTpl.name.trim(),
    icon: newTpl.icon || '⏰',
    minutes: newTpl.minutes || 25,
    color: newTpl.color || '#FF6B6B'
  })
  newTpl.name = ''; newTpl.icon = '⏰'; newTpl.minutes = 25; newTpl.color = '#FF6B6B'
  showAddForm.value = false; showIconPicker.value = false
}
</script>

<style scoped>
.settings-overlay {
  position: fixed; inset: 0; z-index: 100;
  background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center;
  backdrop-filter: blur(4px);
}
.settings-panel {
  width: 380px; max-height: 90vh; border-radius: var(--radius);
  background: var(--bg-primary); border: 1px solid var(--border);
  overflow: hidden; display: flex; flex-direction: column;
}
.panel-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 18px; background: var(--bg-secondary);
  border-bottom: 1px solid var(--border);
}
.panel-header h3 { font-size: 15px; color: var(--text-primary); margin: 0; }
.close-btn {
  width: 28px; height: 28px; border: none; border-radius: 6px;
  background: transparent; color: var(--text-secondary); font-size: 16px;
  cursor: pointer; display: flex; align-items: center; justify-content: center;
}
.close-btn:hover { background: var(--btn-hover); color: var(--focus-color); }
.panel-body { padding: 16px 18px; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 20px; }

.setting-section h4 {
  font-size: 13px; color: var(--text-secondary); margin: 0 0 10px 0;
  font-weight: 600; letter-spacing: 1px;
}

/* 表单 */
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.form-item { display: flex; flex-direction: column; gap: 3px; }
.form-item label { font-size: 11px; color: var(--text-muted); }
.form-item input {
  padding: 6px 10px; border-radius: 6px; border: 1px solid var(--border);
  background: var(--bg-tertiary); color: var(--text-primary); font-size: 14px;
  width: 100%; outline: none;
}
.form-item input:focus { border-color: var(--focus-color); }

/* checkbox 行 */
.checkbox-row {
  display: flex; align-items: center; gap: 8px; margin-top: 8px;
  font-size: 12px; color: var(--text-secondary); cursor: pointer;
}
.checkbox-row input[type="checkbox"] { width: 16px; height: 16px; accent-color: var(--focus-color); cursor: pointer; }

/* 模板列表 */
.template-list { display: flex; flex-direction: column; gap: 6px; margin-bottom: 8px; }
.template-item {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 12px; border-radius: 8px;
  background: var(--bg-tertiary); border: 1px solid var(--border);
}
.tpl-icon { font-size: 18px; }
.tpl-name { flex: 1; font-size: 13px; color: var(--text-primary); }
.tpl-time { font-size: 12px; color: var(--text-secondary); }
.tpl-del {
  width: 22px; height: 22px; border: none; border-radius: 4px;
  background: transparent; color: var(--text-muted); cursor: pointer; font-size: 12px;
}
.tpl-del:hover { background: var(--focus-color); color: #fff; }

/* 添加模板 */
.add-template {
  display: flex; flex-direction: column; gap: 8px;
  padding: 10px; border-radius: 8px; background: var(--bg-tertiary);
}
.add-row { display: flex; gap: 6px; align-items: center; }
.add-row input { padding: 6px 8px; border-radius: 4px; border: 1px solid var(--border); background: var(--bg-primary); color: var(--text-primary); font-size: 12px; outline: none; }
.add-row input[type="number"] { width: 56px; }
.add-row input[type="color"] { width: 30px; height: 30px; padding: 2px; cursor: pointer; }
.icon-pick-btn {
  min-width: 42px; height: 30px; border: 1px solid var(--border); border-radius: 4px;
  background: var(--bg-primary); color: var(--text-primary); font-size: 14px;
  cursor: pointer; transition: all 0.2s;
}
.icon-pick-btn.active, .icon-pick-btn:hover { border-color: var(--focus-color); }

/* 图标库网格 */
.icon-grid {
  display: grid; grid-template-columns: repeat(10, 1fr); gap: 4px;
  padding: 6px; border-radius: 6px; background: var(--bg-primary);
  max-height: 160px; overflow-y: auto;
}
.icon-option {
  width: 100%; aspect-ratio: 1; border: 1px solid var(--border); border-radius: 4px;
  background: var(--bg-tertiary); font-size: 16px; cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  transition: all 0.15s;
}
.icon-option:hover { border-color: var(--focus-color); background: rgba(255,107,107,0.1); }
.icon-option.picked { border-color: var(--focus-color); background: rgba(255,107,107,0.2); }

.add-actions { display: flex; gap: 8px; }
.btn-confirm, .btn-cancel {
  padding: 5px 14px; border-radius: 4px; border: none; font-size: 12px; cursor: pointer;
}
.btn-confirm { background: var(--focus-color); color: #fff; }
.btn-cancel { background: transparent; color: var(--text-secondary); border: 1px solid var(--border); }
.btn-add {
  padding: 7px 14px; border-radius: 6px; border: 1px dashed var(--border);
  background: transparent; color: var(--text-secondary); font-size: 12px;
  cursor: pointer; width: 100%;
}
.btn-add:hover { border-color: var(--focus-color); color: var(--focus-color); }

/* 主题 */
.theme-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.theme-btn {
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  padding: 12px 8px; border-radius: 10px; border: 2px solid var(--border);
  background: var(--bg-tertiary); cursor: pointer; transition: all 0.2s;
}
.theme-btn:hover { border-color: var(--text-secondary); }
.theme-btn.active { border-color: var(--focus-color); background: var(--bg-secondary); }
.theme-icon { font-size: 22px; }
.theme-name { font-size: 11px; color: var(--text-secondary); }
</style>
