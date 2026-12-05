import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type TransitionEvent
} from 'react'
import type { LunaSnapshot } from '../../../../shared/luna'
import { motionDuration } from '../../state/motion'
import { useSettings } from '../../state/useSettings'
import { useSnapshot } from '../../state/useSnapshot'
import { useTheme } from '../../state/useTheme'

/** Порог в пикселях, после которого жест считается перетаскиванием, а не кликом. */
const DRAG_THRESHOLD = 4

const STATE_LABELS: Record<LunaSnapshot['state'], string> = {
  idle: 'Работает',
  listening: 'Слушаю',
  thinking: 'Думаю',
  acting: 'Действую',
  approval: 'Жду вашего «да»',
  error: 'Нет связи',
  paused: 'На паузе'
}

type Phase = 'idle' | 'entering' | 'leaving'

/** Сообщает главному процессу, что значок ушёл, — один раз за уход. */
function reportLeave(reported: { current: boolean }): void {
  if (reported.current) return
  reported.current = true
  window.luna.leaveDone('orb')
}

/** Значок Луны. Клик — ввод, правый клик — меню, перетаскивание — переместить. */
export default function OrbView(): ReactElement {
  const snapshot = useSnapshot()
  const [settings] = useSettings()
  useTheme(settings)
  const [phase, setPhase] = useState<Phase>('idle')
  const phaseRef = useRef<Phase>('idle')
  const leaveReported = useRef(false)
  // Значок уже погас (переход ухода доигран): повторная просьба уйти не ждёт transitionend.
  const hidden = useRef(false)
  const pressed = useRef(false)
  const travel = useRef(0)

  const changePhase = useCallback((next: Phase): void => {
    phaseRef.current = next
    setPhase(next)
  }, [])

  useEffect(() => {
    const offLeave = window.luna.onLeave(() => {
      // Уже погас или анимаций нет: transitionend не придёт — сообщаем сразу. Если уход
      // ещё идёт, ответ придёт по его transitionend.
      leaveReported.current = false
      pressed.current = false
      changePhase('leaving')
      if (hidden.current || motionDuration() === 0) reportLeave(leaveReported)
    })
    const offMode = window.luna.onViewModeChanged((mode) => {
      if (mode !== 'orb') return
      hidden.current = false
      changePhase(motionDuration() === 0 ? 'idle' : 'entering')
    })
    return () => {
      offLeave()
      offMode()
    }
  }, [changePhase])

  const onTransitionEnd = (e: TransitionEvent<HTMLDivElement>): void => {
    if (e.target !== e.currentTarget || e.propertyName !== 'opacity') return
    if (phaseRef.current !== 'leaving') return
    hidden.current = true
    reportLeave(leaveReported)
  }

  const state = snapshot?.state ?? 'idle'
  const full = snapshot?.fullAccess ?? false

  return (
    <div
      className={phase === 'idle' ? 'orb-stage' : `orb-stage ${phase}`}
      onTransitionEnd={onTransitionEnd}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && phaseRef.current === 'entering') changePhase('idle')
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        pressed.current = true
        travel.current = 0
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!pressed.current) return
        travel.current += Math.abs(e.movementX) + Math.abs(e.movementY)
        if (travel.current > DRAG_THRESHOLD) {
          window.luna.dragBy(e.movementX, e.movementY)
        }
      }}
      onPointerUp={(e) => {
        if (e.button !== 0 || !pressed.current) return
        pressed.current = false
        e.currentTarget.releasePointerCapture(e.pointerId)
        if (travel.current <= DRAG_THRESHOLD) window.luna.openPanel('input')
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        pressed.current = false
        window.luna.openPanel('menu')
      }}
    >
      <div
        className="orb"
        data-state={state}
        data-full={full ? 'true' : 'false'}
        role="button"
        tabIndex={0}
        aria-label={`Луна: ${STATE_LABELS[state]}${full ? ', полный доступ включён' : ''}. Клик — ввод, правый клик — меню`}
        onKeyDown={(e) => {
          if (e.key === 'Enter') window.luna.openPanel('input')
        }}
      >
        <span className="halo" />
        <span className="ring r1" />
        <span className="ring r2" />
        <span className="dot" />
        <span className="core" />
        <span className="badge" />
      </div>
    </div>
  )
}
