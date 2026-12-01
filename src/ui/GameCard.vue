<script setup lang="ts">
import { tr } from './locale'
import { Bookmark, Play } from '@lucide/vue'
import type { Game } from './data'
import AppLink from './AppLink.vue'
import ArtworkView from './ArtworkView.vue'

defineProps<{ game: Game; saved: boolean }>()
const emit = defineEmits<{ toggleSave: [] }>()
</script>

<template>
  <article class="game-card">
    <AppLink :href="`/games/${game.id}`" class="game-cover" :aria-label="tr('查看{name}', game.title)">
      <ArtworkView :src="game.image" :alt="tr('{name}游戏场景', game.title)" />
      <span class="cover-play"><Play :size="17" fill="currentColor" />{{ tr('体验示例') }}</span>
    </AppLink>
    <div class="game-title-row">
      <AppLink :href="`/games/${game.id}`"><h3>{{ game.title }}</h3></AppLink>
      <button class="icon-button bookmark-button" :class="{ 'is-saved': saved }"
        :aria-label="saved ? tr('取消收藏{name}', game.title) : tr('收藏{name}', game.title)" :aria-pressed="saved"
        @click="emit('toggleSave')">
        <Bookmark :size="17" :fill="saved ? 'currentColor' : 'none'" />
      </button>
    </div>
    <p class="game-subtitle">{{ game.subtitle }}</p>
    <div class="game-meta">
      <span>{{ tr('内置示例') }}<span class="meta-dot">·</span>{{ tr(game.category) }}</span>
      <span>{{ tr('示例体验') }}</span>
    </div>
  </article>
</template>
