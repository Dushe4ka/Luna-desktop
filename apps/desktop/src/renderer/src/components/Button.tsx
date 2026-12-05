import type { ButtonHTMLAttributes, ReactElement, ReactNode, Ref } from 'react'
import { Icon, type IconName } from './Icon'

type NativeButton = ButtonHTMLAttributes<HTMLButtonElement>

export interface ButtonProps extends NativeButton {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  icon?: IconName
  children?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

const join = (...names: (string | false | undefined)[]): string => names.filter(Boolean).join(' ')

/** Кнопка с подписью. По умолчанию type="button", чтобы случайно не отправлять формы. */
export function Button({
  variant = 'secondary',
  icon,
  children,
  className,
  type = 'button',
  ...rest
}: ButtonProps): ReactElement {
  return (
    <button {...rest} type={type} className={join('btn', `btn-${variant}`, className)}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  )
}

export interface IconButtonProps extends Omit<NativeButton, 'children'> {
  icon: IconName
  /** Подпись для чтения с экрана и всплывающая подсказка. */
  label: string
  size?: 32 | 40
  ref?: Ref<HTMLButtonElement>
}

/** Круглая кнопка-иконка 32 или 40 px с обязательной подписью. */
export function IconButton({
  icon,
  label,
  size = 40,
  className,
  type = 'button',
  ...rest
}: IconButtonProps): ReactElement {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      title={label}
      className={join('icon-btn', size === 32 && 'icon-btn-32', className)}
    >
      <Icon name={icon} size={size === 32 ? 16 : 20} />
    </button>
  )
}
