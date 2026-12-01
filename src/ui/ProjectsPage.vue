<script setup lang="ts">
import { tr } from './locale'
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowUpRight, Cloud, Download, FileJson, FolderOpen, Gamepad2, Grid2X2, List, MoreHorizontal, Plus, Upload } from '@lucide/vue'
import { nowLabel, uid, type Project } from './data'
import { exportProject, readProjectFile } from './project-file'
import { readCloudBinding, writeCloudBinding, readEngineProject, writeEngineProject } from '../engine/storage'
import { listCloudProjects, getCloudProject, restoreCloudProject, createCloudProject, updateCloudProject, deleteCloudProject, fetchPublishState, type PublishState, type RestoredProject } from '../engine/cloud'
import { useAccess } from './access'
import CloudProjects from './CloudProjects.vue'
import PublishDialog from './PublishDialog.vue'
import { useNavigation } from './navigation'
import AppLink from './AppLink.vue'
import AppModal from './AppModal.vue'
import ArtworkView from './ArtworkView.vue'
import EmptyState from './EmptyState.vue'
import SearchField from './SearchField.vue'
import TextLink from './TextLink.vue'

const { user, requireLogin } = useAccess()
const props = defineProps<{ projects: Project[] }>()
const emit = defineEmits<{
  'update:projects': [projects: Project[]]
  create: []
  notify: [message: string]
}>()

const query = ref('')
const filter = ref('all')
const view = ref<'grid' | 'list'>('grid')
const action = ref<{ type: 'rename' | 'delete'; project: Project } | null>(null)
const name = ref('')
const description = ref('')
const fileInput = ref<HTMLInputElement>()
const cloudOpen = ref(false)
const publishing = ref<{ project: Project; projectId?: string; dirty: boolean }>()
const publishLoading = ref(false)
const publication = ref<Record<string, PublishState['status'] | 'none'>>({})
async function refreshPublications() {
  const ownerId = user.value?.id
  if (!ownerId) { publication.value = {}; return }
  const next: Record<string, PublishState['status'] | 'none'> = {}
  await Promise.all(props.projects.map(async project => {
    const binding = await readCloudBinding(project.id)
    if (!binding || binding.ownerId !== ownerId) { next[project.id] = 'none'; return }
    try {
      const state = await fetchPublishState(binding.projectId)
      next[project.id] = state?.status ?? 'none'
    } catch { next[project.id] = 'none' }
  }))
  if (!gone) publication.value = next
}
function publicationLabel(project: Project) {
  const cloud = publication.value[project.id]
  if (cloud === 'published') return '已发布'
  if (cloud === 'pending') return '发布中'
  if (cloud === 'failed') return '发布失败'
  return project.status === 'published' ? '本地展示草稿' : '草稿'
}
function closePublish() { publishing.value = undefined; void refreshPublications() }
async function openPublish(project: Project) {
  if (publishLoading.value || !await requireLogin()) return
  publishLoading.value = true
  const ownerId = user.value?.id
  try {
    const binding = await readCloudBinding(project.id)
    if (gone || ownerId !== user.value?.id) return
    if (binding && binding.ownerId !== ownerId) throw new Error('此项目属于其他账号，请切换账号后打开')
    publishing.value = { project, projectId: binding?.projectId, dirty: !binding || binding.pending || !binding.etag }
  } catch (error) { emit('notify', error instanceof Error ? error.message : '读取项目失败') }
  finally { publishLoading.value = false }
}
const navigate = useNavigation()
let gone = false
onBeforeUnmount(() => { gone = true })
async function restoreCloud(restored: RestoredProject) {
  if (!await requireLogin()) return
  try {
    const id = uid()
    const project: Project = { id, name: restored.project.name, description: restored.project.description, template: restored.project.template, image: '', status: 'draft', updated: nowLabel() }
    await writeEngineProject(id, restored.document, restored.binding || null)
    setProjects(projects => [project, ...projects]); cloudOpen.value = false
    emit('notify', restored.binding ? '云端完整项目已恢复' : '历史修订已恢复，正在创建新的云端关联')
    navigate(`/editor/${id}`)
  } catch (error) { emit('notify', error instanceof Error ? error.message : '恢复失败，本地项目未更改') }
}
const filters = [['all', '全部项目'], ['draft', '草稿'], ['published', '展示草稿']]
const visible = computed(() => props.projects.filter(project =>
  (filter.value === 'all' || project.status === filter.value) &&
  project.name.toLowerCase().includes(query.value.trim().toLowerCase())))

function setProjects(update: (projects: Project[]) => Project[]) {
  if (!gone) emit('update:projects', update(props.projects))
}

async function duplicate(project: Project) {
  if (!await requireLogin()) return
  const copy: Project = { ...project, id: uid(), name: `${project.name} 副本`.slice(0, 32), status: 'draft', updated: nowLabel() }
  try {
    let engine = await readEngineProject(project.id)
    if (!engine) {
      const binding = await readCloudBinding(project.id)
      if (binding && (await getCloudProject(binding.projectId)).currentRevisionId) engine = (await restoreCloudProject(binding.projectId)).document
    }
    const cloud = await createCloudProject(copy)
    await writeCloudBinding(copy.id, { ownerId: user.value!.id, projectId: cloud.id, etag: null, pending: true })
    if (engine) await writeEngineProject(copy.id, engine)
    const scene = localStorage.getItem(`tomcat-ui-scene-${project.id}`)
    if (scene) localStorage.setItem(`tomcat-ui-scene-${copy.id}`, scene)
  } catch {
    emit('notify', '场景复制失败，请先导出原项目')
    return
  }
  setProjects(projects => [copy, ...projects])
  emit('notify', '已创建项目副本')
}

async function importFile(file: File) {
  if (!await requireLogin()) return
  if (file.size > 64 * 1024 * 1024) {
    emit('notify', '请选择不超过 64 MiB 的项目 JSON 文件')
    return
  }
  try {
    const imported = await readProjectFile(file)
    const id = uid()
    const project: Project = { id, ...imported.project, updated: nowLabel() }
    const cloud = await createCloudProject(project)
    await writeCloudBinding(id, { ownerId: user.value!.id, projectId: cloud.id, etag: null, pending: true })
    if (imported.engine) await writeEngineProject(id, imported.engine)
    if (imported.scene) localStorage.setItem(`tomcat-ui-scene-${id}`, JSON.stringify(imported.scene))
    setProjects(projects => [project, ...projects])
    emit('notify', '项目已导入并关联云端，打开编辑器保存完整内容')
  } catch {
    emit('notify', '导入失败，请使用本站导出的项目 JSON，并确认浏览器允许本地存储')
  }
}

function selectImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) void importFile(file)
  input.value = ''
}

function beginRename(project: Project) {
  name.value = project.name
  description.value = project.description
  action.value = { type: 'rename', project }
}

async function renameProject() {
  if (!await requireLogin()) return
  if (!action.value || action.value.type !== 'rename' || !name.value.trim()) return
  const id = action.value.project.id
  try {
    const binding = await readCloudBinding(id)
    if (binding) await updateCloudProject(binding.projectId, { ...action.value.project, name: name.value.trim(), description: description.value.trim() })
  } catch (error) { emit('notify', error instanceof Error ? error.message : '项目信息保存失败'); return }
  setProjects(projects => projects.map(project => project.id === id
    ? { ...project, name: name.value.trim(), description: description.value.trim(), updated: nowLabel() }
    : project))
  action.value = null
  emit('notify', '项目信息已更新')
}

async function deleteProject() {
  if (!await requireLogin()) return
  if (!action.value) return
  const id = action.value.project.id
  try {
    const binding = await readCloudBinding(id)
    if (binding) await deleteCloudProject(binding.projectId)
    await writeEngineProject(id)
  } catch { emit('notify', '项目删除失败，请重试'); return }
  setProjects(projects => projects.filter(project => project.id !== id))
  try { localStorage.removeItem(`tomcat-ui-scene-${id}`) } catch { /* Metadata removal can proceed. */ }
  action.value = null
  emit('notify', '项目已删除')
}
async function exportItem(project: Project) {
  if (!await requireLogin()) return
  try { await exportProject(project); emit('notify', '项目文件已导出') }
  catch (error) { emit('notify', error instanceof Error ? error.message : '导出失败') }
}
onMounted(async () => {
  const ownerId = user.value?.id
  if (!ownerId) return
  try {
    const cloud = await listCloudProjects()
    const linked = new Set<string>()
    for (const project of props.projects) {
      const binding = await readCloudBinding(project.id)
      if (binding && binding.ownerId === ownerId) linked.add(binding.projectId)
    }
    const added: Project[] = []
    for (const project of cloud) {
      if (linked.has(project.id)) continue
      const id = uid()
      await writeCloudBinding(id, { ownerId: ownerId!, projectId: project.id, etag: project.etag, pending: !project.currentRevisionId })
      added.push({ id, name: project.name, description: project.description, template: project.template, image: '', status: 'draft', updated: '云端项目' })
    }
    if (user.value?.id === ownerId && added.length) setProjects(projects => [...added, ...projects])
  } catch (error) { emit('notify', error instanceof Error ? error.message : '读取云端项目失败') }
  await refreshPublications()
})
watch(() => props.projects.map(project => project.id).join(), () => { void refreshPublications() })
</script>

<template>
  <main id="main-content" class="page workspace-page">
    <div class="page-topline">
      <div class="page-intro"><span class="eyebrow">YOUR CREATIVE SPACE</span><h1>{{ tr('我的项目') }}<span class="green-dot">.</span></h1><p>{{ tr('欢迎回到工作台。接着上次的灵感，继续创造。') }}</p></div>
      <div class="page-actions"><button class="button" @click="cloudOpen = true"><Cloud :size="16" />{{ tr('云端项目') }}</button><button class="button" @click="fileInput?.click()"><Upload :size="16" />{{ tr('导入项目') }}</button><button class="button button-primary" @click="emit('create')"><Plus :size="16" />{{ tr('新建项目') }}</button></div>
    </div>
    <input ref="fileInput" class="sr-only" tabindex="-1" type="file" accept=".json,application/json" :aria-label="tr('导入 TomCat 项目 JSON')" @change="selectImport" />
    <section class="workspace-overview" :aria-label="tr('项目概览')"><div><span><FolderOpen :size="16" />{{ tr('全部项目') }}</span><strong>{{ projects.length.toString().padStart(2, '0') }}</strong><p>{{ tr('每一个想法都有自己的位置') }}</p></div><div><span><FileJson :size="16" />{{ tr('创作中的草稿') }}</span><strong>{{ projects.filter(p => p.status === 'draft').length.toString().padStart(2, '0') }}</strong><p>{{ tr('随时回来，继续上次的进度') }}</p></div><button @click="emit('create')"><span class="overview-plus"><Plus :size="24" /></span><span>MAKE SOMETHING NEW<strong>{{ tr('下一个世界，由你开始') }}</strong><small>{{ tr('创建场景，把灵感变成作品') }}</small></span><ArrowUpRight :size="22" /></button></section>
    <div class="workspace-note"><span class="note-icon"><Cloud :size="20" :stroke-width="1.5" /></span><div><strong>{{ tr('一个账号，连接你的创作') }}</strong><p>{{ tr('项目保存在当前账号下，打开编辑器即可继续创作。') }}</p></div><span class="small-tag">{{ tr('云端工作空间') }}</span></div>

    <div class="filter-bar project-filter">
      <div class="filter-tabs"><button v-for="item in filters" :key="item[0]" :class="{ active: filter === item[0] }" :aria-pressed="filter === item[0]" @click="filter = item[0]">{{ tr(item[1]) }}<span class="filter-count">{{ projects.filter(project => item[0] === 'all' || project.status === item[0]).length }}</span></button></div>
      <div class="filter-tools"><SearchField v-model="query" :placeholder="tr('搜索我的项目')" /><div class="view-toggle"><button :aria-label="tr('网格视图')" :aria-pressed="view === 'grid'" :class="{ active: view === 'grid' }" @click="view = 'grid'"><Grid2X2 :size="16" /></button><button :aria-label="tr('列表视图')" :aria-pressed="view === 'list'" :class="{ active: view === 'list' }" @click="view = 'list'"><List :size="17" /></button></div></div>
    </div>

    <div v-if="visible.length" class="project-grid" :class="{ 'project-list': view === 'list' }">
      <article v-for="project in visible" :key="project.id" class="project-card">
        <AppLink class="project-cover" :href="`/editor/${project.id}`" :aria-label="tr('编辑{name}', project.name)"><ArtworkView :src="project.image" :alt="tr('{name}项目封面', project.name)" /><span class="project-template">{{ project.template === '2D' ? tr('2D 场景') : tr('空白项目') }}</span></AppLink>
        <div class="project-content">
          <div class="project-card-heading"><AppLink :href="`/editor/${project.id}`"><h3>{{ project.name }}</h3></AppLink><details class="project-menu"><summary class="icon-button" :aria-label="tr('{name}更多操作', project.name)"><MoreHorizontal :size="19" /></summary><div class="menu-options"><button @click="beginRename(project)">{{ tr('重命名') }}</button><button @click="duplicate(project)">{{ tr('创建副本') }}</button><button @click="exportItem(project)">{{ tr('导出项目') }}</button><button class="danger-text" @click="action = { type: 'delete', project }">{{ tr('删除项目') }}</button></div></details></div>
          <p class="project-description">{{ project.description || tr('一个新的好玩想法。') }}</p>
          <div class="project-status-row"><span class="status-pill" :class="{ 'status-published': publication[project.id] === 'published' || project.status === 'published' }"><span />{{ tr(publicationLabel(project)) }}</span><span>{{ project.updated }}</span></div>
          <div class="project-card-footer"><button class="text-link project-publish" :disabled="publishLoading" @click="openPublish(project)"><Upload :size="14" />{{ tr('发布') }}</button><AppLink :href="`/editor/${project.id}`" class="text-link">{{ tr('打开编辑器') }}<ArrowUpRight :size="15" /></AppLink></div>
        </div>
      </article>
    </div>
    <EmptyState v-else :title="query ? tr('没有找到这个项目') : tr('这里还没有项目')" :text="query ? tr('试试其他名称，或清空搜索。') : tr('把脑海里的第一个画面，变成一个新项目。')"><button class="button button-primary" @click="emit('create')"><Plus :size="16" />{{ tr('新建项目') }}</button></EmptyState>
    <div class="workspace-help"><span><Gamepad2 :size="18" />{{ tr('还不知道从哪里开始？') }}</span><TextLink href="/community">{{ tr('看看大家正在做什么') }}</TextLink></div>

    <CloudProjects v-if="cloudOpen" allow-restore @close="cloudOpen = false" @restored="restoreCloud" />
    <PublishDialog v-if="publishing" :project-id="publishing.projectId" :project-name="publishing.project.name" :project-description="publishing.project.description" :dirty="publishing.dirty" @close="closePublish" @notify="emit('notify', $event)" />
    <AppModal v-if="action" :title="action.type === 'rename' ? tr('编辑项目信息') : tr('删除这个项目？')" @close="action = null">
      <form v-if="action.type === 'rename'" @submit.prevent="renameProject"><label class="field-label" for="rename-project">{{ tr('项目名称') }}</label><input id="rename-project" v-model="name" class="text-input" autofocus required maxlength="32" /><label class="field-label" for="project-description">{{ tr('项目描述') }}</label><textarea id="project-description" v-model="description" class="text-input compose-textarea" rows="4" maxlength="1000" :placeholder="tr('介绍项目的玩法、目标与当前进展。')" /><div class="dialog-actions"><button type="button" class="button" @click="action = null">{{ tr('取消') }}</button><button class="button button-primary" :disabled="!name.trim()">{{ tr('保存信息') }}</button></div></form>
      <template v-else><p class="dialog-description delete-description">“{{ action.project.name }}{{ tr('”将从云端及此浏览器移除。删除后无法恢复，建议先导出项目备份。') }}</p><div class="dialog-actions"><button class="button" @click="exportItem(action.project)"><Download :size="15" />{{ tr('先导出') }}</button><button class="button" @click="action = null">{{ tr('取消') }}</button><button class="button button-danger" @click="deleteProject">{{ tr('删除项目') }}</button></div></template>
    </AppModal>
  </main>
</template>
<style scoped>
.project-publish{border:0;background:transparent;padding:4px 0;font:inherit;cursor:pointer}
</style>
