/** Длительность анимаций из токена --dur в миллисекундах; при «уменьшить движение» она 0. */
export function motionDuration(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--dur').trim()
  const value = parseFloat(raw)
  if (Number.isNaN(value)) return 0
  return raw.endsWith('ms') ? value : value * 1000
}
