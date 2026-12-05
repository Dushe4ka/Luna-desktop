import { useEffect, useRef, type CSSProperties, type ReactElement } from 'react'
import type { Density } from '../../../shared/types'
import {
  STAR_COUNT,
  cursorLinks,
  links,
  makeStars,
  rescaleStars,
  stepStars,
  type Star
} from '../../../shared/ui/constellation'

export interface ConstellationBackgroundProps {
  density: Density
  enabled: boolean
  /**
   * Элемент, на котором ловится курсор; уже смонтированный (например, из состояния
   * через callback-ref). Пока его нет — курсор ловится на родителе canvas.
   */
  pointerTarget?: HTMLElement | null
}

const MAX_DT = 0.05 // секунд: после паузы звёзды не «прыгают»
const LINK_ALPHA = 0.5

const canvasStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  pointerEvents: 'none'
}

/** Фон «Созвездия»: дрейфующие звёзды со связями, на canvas, за лентой чата. */
export function ConstellationBackground({
  density,
  enabled,
  pointerTarget
}: ConstellationBackgroundProps): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const container = canvas?.parentElement
    const ctx = canvas?.getContext('2d')
    if (!canvas || !container || !ctx || !enabled) return

    const target = pointerTarget ?? container
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const root = document.documentElement

    let stars: Star[] = []
    let width = 0
    let height = 0
    let dpr = 1
    let starColor = ''
    let lineColor = ''
    let cursor: { x: number; y: number } | null = null
    let frame = 0
    let last = 0

    const readColors = (): void => {
      const style = getComputedStyle(root)
      starColor = style.getPropertyValue('--star').trim()
      lineColor = style.getPropertyValue('--star-line').trim()
    }

    const draw = (): void => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.strokeStyle = lineColor
      ctx.lineWidth = 1
      for (const l of links(stars, width, height)) {
        ctx.globalAlpha = l.alpha * LINK_ALPHA
        ctx.beginPath()
        ctx.moveTo(stars[l.a].x, stars[l.a].y)
        ctx.lineTo(stars[l.b].x, stars[l.b].y)
        ctx.stroke()
      }
      if (cursor) {
        for (const c of cursorLinks(stars, width, height, cursor.x, cursor.y)) {
          ctx.globalAlpha = c.alpha * LINK_ALPHA
          ctx.beginPath()
          ctx.moveTo(cursor.x, cursor.y)
          ctx.lineTo(stars[c.i].x, stars[c.i].y)
          ctx.stroke()
        }
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = starColor
      for (const s of stars) {
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const shouldAnimate = (): boolean => !document.hidden && !reducedQuery.matches

    const tick = (now: number): void => {
      const dt = Math.min(MAX_DT, (now - last) / 1000)
      last = now
      stepStars(stars, width, height, dt)
      draw()
      frame = requestAnimationFrame(tick)
    }

    const stop = (): void => {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
    }

    /** Запускает цикл или рисует один неподвижный кадр, если движение не нужно. */
    const sync = (): void => {
      stop()
      if (width === 0 || height === 0) return
      if (shouldAnimate()) {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      } else {
        draw()
      }
    }

    /**
     * Новый размер или плотность пикселей. Звёзды создаются, когда размер впервые известен;
     * дальше только растягиваются вслед за областью — без мигания при изменении окна.
     */
    const resize = (): void => {
      const rect = container.getBoundingClientRect()
      if (stars.length === 0) {
        if (rect.width > 0 && rect.height > 0)
          stars = makeStars(STAR_COUNT[density], rect.width, rect.height, Math.random)
      } else {
        rescaleStars(stars, width, height, rect.width, rect.height)
      }
      width = rect.width
      height = rect.height
      dpr = window.devicePixelRatio || 1
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      sync()
    }

    // Окно перешло на монитор с другой плотностью пикселей: запрос на текущую плотность
    // перестаёт совпадать — пересчитываем canvas и слушаем уже новую плотность.
    let dprQuery: MediaQueryList | null = null
    const onDprChange = (): void => {
      watchDpr()
      resize()
    }
    const watchDpr = (): void => {
      dprQuery?.removeEventListener('change', onDprChange)
      dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
      dprQuery.addEventListener('change', onDprChange)
    }

    const onPointerMove = (e: PointerEvent): void => {
      const own = container.getBoundingClientRect()
      cursor = { x: e.clientX - own.left, y: e.clientY - own.top }
      if (!frame && width > 0 && !shouldAnimate()) draw()
    }
    const onPointerLeave = (): void => {
      cursor = null
      if (!frame && width > 0) draw()
    }

    readColors()
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)
    const themeObserver = new MutationObserver(() => {
      readColors()
      if (!frame && width > 0) draw()
    })
    themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    target.addEventListener('pointermove', onPointerMove)
    target.addEventListener('pointerleave', onPointerLeave)
    document.addEventListener('visibilitychange', sync)
    reducedQuery.addEventListener('change', sync)
    watchDpr()
    resize()

    return () => {
      stop()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      resizeObserver.disconnect()
      themeObserver.disconnect()
      target.removeEventListener('pointermove', onPointerMove)
      target.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', sync)
      reducedQuery.removeEventListener('change', sync)
      dprQuery?.removeEventListener('change', onDprChange)
    }
  }, [density, enabled, pointerTarget])

  return <canvas ref={canvasRef} style={canvasStyle} aria-hidden="true" />
}
