/** Цвета тем — те же значения, что в tokens.css. Нужны для проверки контраста в тестах. */
export interface Palette {
  bg: string
  text: string
  text2: string
  surfaceSolid: string
  bubbleUserSolid: string
  bubbleLunaSolid: string
  accent: string
  accentInk: string
}

export const PALETTE: Record<'dark' | 'light', Palette> = {
  dark: {
    bg: '#0b0d14',
    text: '#e9ecf5',
    text2: '#a9b0c3',
    surfaceSolid: '#161a26',
    bubbleUserSolid: '#1d2740',
    bubbleLunaSolid: '#171b29',
    accent: '#8fc8ff',
    accentInk: '#08121f'
  },
  light: {
    bg: '#f6f3fb',
    text: '#1b1d2a',
    text2: '#4d5166',
    surfaceSolid: '#ffffff',
    bubbleUserSolid: '#e3ecfb',
    bubbleLunaSolid: '#f2eefa',
    accent: '#1f5fae',
    accentInk: '#ffffff'
  }
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

/** Контраст WCAG 2.x двух цветов #rrggbb. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
