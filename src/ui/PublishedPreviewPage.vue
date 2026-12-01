<script setup lang="ts">
import { tr } from './locale'
import { computed, ref } from 'vue'
import { ArrowLeft, ArrowUpRight, Check, Play } from '@lucide/vue'
import type { Game, Project } from './data'
import AppLink from './AppLink.vue'
import ArtworkView from './ArtworkView.vue'
import PlayerPreview from './PlayerPreview.vue'

const props = defineProps<{ project: Project }>()
const player = ref(false)
const game = computed<Game>(() => ({ id: props.project.id, title: props.project.name, subtitle: props.project.description, author: '我', category: props.project.template === '2D' ? '2D 游戏' : '创作原型', image: props.project.image, color: '#eef1e8', plays: '0', likes: 0, duration: '待设置', description: props.project.description }))
</script>

<template>
  <main id="main-content" class="page detail-page"><AppLink href="/projects" class="back-link"><ArrowLeft :size="15" />{{ tr('返回我的项目') }}</AppLink><div class="workspace-note"><span class="note-icon"><Check :size="20" /></span><div><strong>{{ tr('这是本地作品展示草稿') }}</strong><p>{{ tr('此页面仅展示作品介绍。公开发布功能尚未接入。') }}</p></div><span class="small-tag">{{ tr('尚未公开发布') }}</span></div><div class="detail-heading"><div><div class="detail-eyebrow"><span class="topic-category">{{ tr(game.category) }}</span><span>{{ tr('由我创作') }}</span></div><h1>{{ project.name }}</h1><p>{{ project.description || tr('一个新的好玩想法，正在慢慢发生。') }}</p></div><AppLink :href="`/editor/${project.id}`" class="button">{{ tr('继续编辑') }}<ArrowUpRight :size="16" /></AppLink></div><div class="detail-layout"><div><div class="detail-cover"><ArtworkView :src="project.image" :alt="tr('{name}作品封面', project.name)" eager /></div><section class="content-section"><h2>{{ tr('关于这个小世界') }}</h2><p>{{ project.description || tr('还没有写下作品介绍。') }}</p><div class="game-tags"><span>{{ tr(game.category) }}</span><span>{{ tr('创作者：我') }}</span><span>{{ tr('本地预览') }}</span></div></section></div><aside class="detail-sidebar"><div class="play-panel"><span class="small-tag">{{ tr('作品界面预览') }}</span><h3>{{ tr('你的想法，有了模样。') }}</h3><p>{{ tr('先看看作品的展示效果，') }}<br />{{ tr('再回到编辑器继续完善。') }}</p><button class="button button-primary" @click="player = true"><Play :size="16" />{{ tr('打开播放器') }}</button><span class="play-footnote">{{ tr('作品介绍为本地预览，游戏包由后端提供') }}</span></div></aside></div><PlayerPreview v-if="player" :game="game" @close="player = false" /></main>
</template>
