<script setup lang="ts">
import { Languages } from '@lucide/vue'
import { locale, toggleLanguage } from './locale'
</script>

<template>
  <button type="button" class="language-toggle" :lang="locale === 'en' ? 'zh-CN' : 'en'"
    :aria-label="locale === 'en' ? '切换到中文' : 'Switch to English'" @click="toggleLanguage">
    <Languages :size="16" aria-hidden="true" />{{ locale === 'en' ? '中文' : 'EN' }}
  </button>
</template>

<style scoped>
.language-toggle { display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 6px 8px; min-height: 34px; border: 1px solid currentColor; border-radius: 7px; background: transparent; color: inherit; font: inherit; font-size: 13px; white-space: nowrap; cursor: pointer; }
</style>
