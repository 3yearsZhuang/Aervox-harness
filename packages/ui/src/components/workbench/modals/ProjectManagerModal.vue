<script setup lang="ts">
import { AervoxButton, AervoxDialog } from '../../../primitives';
import { ref, watch } from 'vue';
import {
  Archive,
  Check,
  Folder,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import type { ProjectItem } from '@aervox/contracts';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { projects, sessions } = useWorkbenchContext();

const form = ref<{ id?: string; name: string; description: string; color: string }>();

const colorPresets = [
  '#6366f1', // Indigo
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ef4444', // Red
  '#ec4899', // Pink
  '#8b5cf6', // Purple
  '#06b6d4', // Cyan
];

watch(
  () => props.open,
  (val) => {
    if (val && projects) {
      void projects.fetchProjects(true);
      form.value = undefined;
    }
  }, { immediate: true },
);

function close() {
  emit('update:open', false);
}

function startEdit(project?: ProjectItem) {
  form.value = {
    id: project?.id,
    name: project?.name ?? '',
    description: project?.description ?? '',
    color: project?.color || colorPresets[0]!,
  };
}

async function save() {
  const current = form.value;
  if (!current?.name.trim() || !projects || projects.loading.value) return;
  const { id, name, description, color } = current;
  const payload = { name: name.trim(), description: description.trim(), color };
  const result = id ? await projects.updateProject(id, payload) : await projects.createProject(payload);
  if (result && current === form.value) form.value = undefined;
}

async function handleToggleArchive(p: ProjectItem) {
  if (!projects) return;
  await projects.updateProject(p.id, {
    archived: !p.archivedAt,
  });
}

async function handleDelete(id: string) {
  if (!projects) return;
  if (confirm('确认删除该项目？下属会话将保留并转为无归属。')) {
    if (await projects.deleteProject(id)) void sessions.fetchSessions();
  }
}
</script>

<template>
  <AervoxDialog :model-value="open" title="项目管理" subtitle="按项目整理会话。" :icon="Folder" @update:model-value="close">
    <p v-if="projects?.error.value" role="alert" class="project-error">{{ projects.error.value }}</p>
    <form v-if="form" class="project-edit" @submit.prevent="save">
      <label>项目名称<input v-model="form.name" type="text" class="aervox-field" maxlength="100" placeholder="项目名称" required /></label>
      <label>项目描述<input v-model="form.description" type="text" class="aervox-field" maxlength="500" placeholder="项目描述" /></label>
      <div class="project-colors" role="group" aria-label="项目颜色">
        <button v-for="color in colorPresets" :key="color" type="button" :aria-label="color" :aria-pressed="form.color === color"
          :style="{ backgroundColor: color }" @click="form.color = color">
          <Check v-if="form.color === color" :size="17" />
        </button>
      </div>
      <div class="project-actions">
        <AervoxButton variant="secondary" @click="form = undefined">取消</AervoxButton>
        <AervoxButton variant="primary" type="submit" :disabled="!form.name.trim() || projects?.loading.value">{{ form.id ? '保存' : '创建' }}</AervoxButton>
      </div>
    </form>
    <template v-else>
      <AervoxButton variant="primary" :icon="Plus" @click="startEdit()">新建项目</AervoxButton>
      <p v-if="!projects?.projects.value.length" class="project-empty">还没有项目。新建一个项目来整理会话。</p>
      <div v-for="p in projects?.projects.value" :key="p.id" class="project-record">
        <i :style="{ backgroundColor: p.color || '#6366f1' }" />
        <div class="project-description">
          <strong>{{ p.name }}</strong><small v-if="p.archivedAt">　已归档</small>
          <p v-if="p.description">{{ p.description }}</p>
        </div>
        <div class="project-actions">
          <AervoxButton variant="ghost" icon-only :icon="Pencil" title="编辑项目" aria-label="编辑项目" @click="startEdit(p)" />
          <AervoxButton variant="ghost" icon-only :icon="Archive" :title="p.archivedAt ? '取消归档' : '归档项目'"
            :aria-label="p.archivedAt ? '取消归档' : '归档项目'" @click="handleToggleArchive(p)" />
          <AervoxButton variant="ghost" icon-only :icon="Trash2" title="删除项目" aria-label="删除项目" @click="handleDelete(p.id)" />
        </div>
      </div>
    </template>
  </AervoxDialog>
</template>

<style scoped>
.project-edit, .project-edit label { display: grid; gap: 10px; font-size: 14px; }
.project-edit { gap: 18px; }
.project-edit input { width: 100%; min-height: 42px; font-size: 15px; }
.project-colors, .project-actions, .project-record { display: flex; align-items: center; gap: 8px; }
.project-colors { flex-wrap: wrap; }
.project-colors button { width: 30px; height: 30px; border-radius: 100%; display: grid; place-items: center; color: white; border: 0; cursor: pointer; }
.project-actions { justify-content: flex-end; gap: 4px; }
.project-record { border-bottom: 1px solid var(--border); padding: 14px 0; }
.project-record i { width: 10px; height: 10px; border-radius: 50%; flex: none; }
.project-description { flex: 1; font-size: 14px; min-width: 0; overflow-wrap: anywhere; }
.project-description p, .project-empty { margin: 8px 0 0; font-size: 13px; color: var(--text-secondary); }
.project-error { color: var(--danger); }
</style>
