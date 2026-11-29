export const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
]

export function timeOf(ts) {
  const d = new Date(ts || Date.now())
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function dayKey(ts) {
  const d = new Date(ts || Date.now())
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function dayLabel(ts) {
  const d = new Date(ts || Date.now())
  const today = new Date()
  if (dayKey(ts) === dayKey(today.getTime())) return 'Сегодня'
  const yesterday = new Date(today.getTime() - 86400000)
  if (dayKey(ts) === dayKey(yesterday.getTime())) return 'Вчера'
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

export function timeAgo(ts) {
  const diff = Date.now() - (ts || 0)
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'только что'
  if (min < 60) return `${min} мин назад`
  const hours = Math.floor(min / 60)
  if (hours < 24) return `${hours} ч назад`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days} дн назад`
  return dayLabel(ts)
}

export function short(text, len = 60) {
  const value = String(text || '')
  return value.length > len ? `${value.slice(0, len - 1)}…` : value
}

export function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function plural(count, one, few, many) {
  const n = Math.abs(count) % 100
  const n1 = n % 10
  if (n > 10 && n < 20) return many
  if (n1 > 1 && n1 < 5) return few
  if (n1 === 1) return one
  return many
}
