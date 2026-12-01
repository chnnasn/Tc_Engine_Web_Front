<script setup lang="ts">
import { tr } from './locale'
import { useAccess } from './access'
import { ref } from 'vue'
import { ArrowLeft, Bookmark, Gamepad2, Play, Send } from '@lucide/vue'
import { isComments, uid, type Game, type LocalComment } from './data'
import { useLocalState } from './local-state'
import AppLink from './AppLink.vue'
import ArtworkView from './ArtworkView.vue'
import PlayerPreview from './PlayerPreview.vue'

const { user, requireLogin, openLogin } = useAccess()
const props = defineProps<{ game: Game; saved: boolean }>()
const emit = defineEmits<{ toggleSave: []; notify: [message: string] }>()
const player = ref(false)
const comment = ref('')
const { state: comments, storageError } = useLocalState<LocalComment[]>(`tomcat-ui-comments-${props.game.id}`, [], isComments)

async function submitComment() {
  if (!await requireLogin()) return
  if (!comment.value.trim()) return
  comments.value = [...comments.value, { id: uid(), text: comment.value.trim() }]
  comment.value = ''
  emit('notify', '留言已保存在此浏览器')
}
</script>

<template>
  <main id="main-content" class="page detail-page">
    <AppLink href="/" class="back-link"><ArrowLeft :size="15" />{{ tr('发现游戏') }}</AppLink>
    <div class="detail-heading"><div><div class="detail-eyebrow"><span class="topic-category">{{ tr(game.category) }}</span><span>{{ tr('示例体验 · 内置引擎场景') }}</span></div><h1>{{ game.title }}</h1><p>{{ game.subtitle }}</p></div><button class="button" :class="{ 'saved-button': saved }" :aria-pressed="saved" @click="emit('toggleSave')"><Bookmark :size="16" :fill="saved ? 'currentColor' : 'none'" />{{ saved ? tr('已收藏') : tr('收藏作品') }}</button></div>
    <div class="detail-layout">
      <div>
        <div class="detail-cover"><ArtworkView :src="game.image" :alt="tr('{name}游戏场景', game.title)" eager /><button class="cover-preview-button" @click="player = true"><Play :size="15" />{{ tr('开始游玩') }}</button></div>
        <section class="content-section"><h2>{{ tr('关于这个示例') }}</h2><p>{{ game.description }}</p><div class="game-tags"><span>{{ tr(game.category) }}</span><span>{{ tr('单人体验') }}</span><span>{{ tr('中文') }}</span><span>{{ tr('浏览器游戏') }}</span></div></section>
        <section v-if="game.controls?.length" class="content-section" aria-labelledby="controls-title">
          <h2 id="controls-title">{{ tr('操作说明') }}</h2><p>{{ tr('请使用桌面浏览器与键盘鼠标。进入后点击游戏画面，即可开始操作。') }}</p>
          <dl class="game-controls"><div v-for="control in game.controls" :key="control.key"><dt><kbd>{{ control.key }}</kbd></dt><dd>{{ control.action }}</dd></div></dl>
        </section>
        <section class="content-section comment-section">
          <div class="section-heading"><h2>{{ tr('留下你的想法') }}<span class="subtle-count">{{ comments.length }}</span></h2><span class="muted-small">{{ tr('本地留言') }}</span></div>
          <p class="comment-intro">{{ tr('一句感受，一个建议，都是创作者继续前行的动力。') }}</p>
          <button v-if="!user" class="button button-primary" @click="openLogin">{{ tr('登录后参与讨论') }}</button><form v-else @submit.prevent="submitComment"><label class="sr-only" for="game-comment">{{ tr('你的留言') }}</label><textarea id="game-comment" v-model="comment" class="text-input" maxlength="500" required :placeholder="tr('你喜欢这个世界里的哪一个瞬间？')" /><div class="comment-form-footer"><span>{{ comment.length }} / 500</span><button class="button button-primary" :disabled="!comment.trim()"><Send :size="15" />{{ tr('留下想法') }}</button></div></form>
          <p v-if="storageError" class="danger-text" role="alert">{{ tr('留言无法保存，浏览器存储不可用。') }}</p>
          <div v-for="item in comments" :key="item.id" class="comment"><span class="avatar">M</span><div><strong>{{ tr('我') }}<span>{{ tr('刚刚 · 本地') }}</span></strong><p>{{ item.text }}</p></div></div>
        </section>
      </div>
      <aside class="detail-sidebar">
        <div class="play-panel">
          <span class="small-tag">{{ tr('内置示例') }}</span><h3>{{ tr('准备好出发了吗？') }}</h3><p>{{ tr('打开这个示例，亲自体验它的玩法。') }}</p>
          <button class="button button-primary" @click="player = true"><Play :size="16" fill="currentColor" />{{ tr('开始游玩') }}</button>
          <a v-if="game.sourceUrl" class="button sample-download" :href="game.sourceUrl" download>{{ tr('下载示例工程') }}</a>
          <span class="play-footnote">{{ game.controls ? tr('桌面键盘 / 鼠标 · 首次加载请稍候') : tr('点击即可游玩，首次加载请稍候') }}</span><div class="play-stats"><span><Gamepad2 :size="15" />{{ tr(game.category) }}{{ tr('示例') }}</span><span>{{ tr('浏览器直接体验') }}</span></div>
        </div>
        <div class="creator-panel"><span class="creator-avatar"><Gamepad2 :size="23" /></span><div><span>{{ tr('内置内容') }}</span><strong>{{ tr('Tc 引擎复原示例') }}</strong></div><p>{{ tr('用于体验引擎与游玩流程，') }}<br />{{ tr('不计入玩家发布作品。示例内容和游戏包由云端提供。') }}</p></div>
        <div class="detail-facts"><div><span>{{ tr('游玩方式') }}</span><span>{{ game.controls ? tr('桌面浏览器 · 键鼠') : tr('浏览器') }}</span></div><div><span>{{ tr('支持语言') }}</span><span>{{ tr('简体中文') }}</span></div><div><span>{{ tr('作品状态') }}</span><span>{{ tr('示例作品') }}</span></div></div>
      </aside>
    </div>
    <PlayerPreview v-if="player" :game="game" @close="player = false" />
  </main>
</template>
<style scoped>
.play-panel > .sample-download{margin-top:4px}
.game-controls{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 22px;margin-top:20px}.game-controls>div{display:flex;align-items:center;gap:10px;font-size:12px}.game-controls dt{flex-shrink:0}.game-controls dd{margin:0;color:#756d63}.game-controls kbd{display:inline-block;padding:5px 8px;border:1px solid #e2ddd5;border-radius:5px;background:#faf8f4;font:11px ui-monospace,monospace;color:#514b43}@media(max-width:700px){.game-controls{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}}
</style>
