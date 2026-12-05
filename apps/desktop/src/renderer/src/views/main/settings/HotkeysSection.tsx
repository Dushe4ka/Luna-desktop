import type { ReactElement } from 'react'
import { HOTKEY_ROWS } from '../../../../../shared/ui/settings'
import { Icon } from '../../../components/Icon'
import type { SectionProps } from './controls'

/** Горячие клавиши: только просмотр и предупреждение о занятом сочетании. */
export function HotkeysSection({ snapshot }: SectionProps): ReactElement {
  const busy = snapshot?.hotkeyErrors ?? []
  return (
    <ul className="st-hotkeys">
      {HOTKEY_ROWS.map((row) => (
        <li key={row.accelerator} className="st-hotkey">
          <div className="st-hotkey-row">
            <kbd className="st-kbd">{row.keys}</kbd>
            <span>{row.action}</span>
          </div>
          {busy.includes(row.accelerator) && (
            <p className="st-warn" role="alert">
              <Icon name="alert" size={16} />
              Сочетание занято другой программой. Освободите его и перезапустите Луну.
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}
