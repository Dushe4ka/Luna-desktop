import type { ModeOrigin } from '../../shared/luna'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** Сторона экрана, где центр значка: от неё полное окно «растёт» при входе. */
export function screenSide(orb: Rect, area: Rect): ModeOrigin {
  const orbCenter = orb.x + orb.width / 2
  const areaCenter = area.x + area.width / 2
  return orbCenter < areaCenter ? 'left' : 'right'
}
