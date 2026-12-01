import { ref } from 'vue'
import english from './english.json'
import statusFormats from './english-status.json'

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

// API and engine messages arrive already formatted. Match only known status
// formats and keep interpolated paths, identifiers and diagnostic logs intact.
const formats = Object.entries(statusFormats).map(([source, translation]) => ({
  fields: source.match(/\{\w+\}/g) || [],
  literals: source.split(/\{\w+\}/),
  translation,
}))

export function statusText(source: string, depth = 0): string {
  if (locale.value !== 'en') return source
  const exact = messages.get(source)
  if (exact !== undefined) return exact
  if (depth >= 4 || !/[\u3400-\u9fff]/.test(source)) return source

  for (const { fields, literals, translation } of formats) {
    const prefix = literals[0]
    const suffix = literals[literals.length - 1]
    if (!source.startsWith(prefix) || !source.endsWith(suffix)) continue

    let start = prefix.length
    const values = new Map<string, string>()
    for (const [index, field] of fields.entries()) {
      const delimiter = literals[index + 1]
      const end = index === fields.length - 1 ? source.length - suffix.length : source.indexOf(delimiter, start)
      if (end < start) break
      values.set(field, source.slice(start, end))
      start = end + delimiter.length
    }
    if (values.size === fields.length) {
      return translation.replace(/\{\w+\}/g, field => {
        const value = values.get(field)!
        return field === '{detail}' ? statusText(value, depth + 1) : value
      })
    }
  }
  return source
}
