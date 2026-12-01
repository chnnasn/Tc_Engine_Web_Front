import { ref } from 'vue'
import english from './english.json'

type Locale = 'zh-CN' | 'en'
const storageKey = 'tomcat-ui-language'
const messages = new Map(Object.entries(english))

function initialLocale(): Locale {
  try {
    return localStorage.getItem(storageKey) === 'en' ? 'en' : 'zh-CN'
  } catch {
    return 'zh-CN'
  }
}

export const locale = ref<Locale>(initialLocale())
document.documentElement.lang = locale.value

export function toggleLanguage() {
  locale.value = locale.value === 'en' ? 'zh-CN' : 'en'
  document.documentElement.lang = locale.value
  try {
    localStorage.setItem(storageKey, locale.value)
  } catch {
    // The language selection still applies for this session.
  }
}

export function tr(source: string, name?: string | number) {
  const text = locale.value === 'en' ? (messages.get(source) ?? source) : source
  return name === undefined ? text : text.replace('{name}', () => String(name))
}
