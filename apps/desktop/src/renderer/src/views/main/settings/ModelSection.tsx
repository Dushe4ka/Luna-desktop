import { useState, type ReactElement } from 'react'
import { PROVIDERS, findProvider } from '../../../../../shared/providers'
import { needsAddressField, providerLabel } from '../../../../../shared/ui/settings'
import { Button } from '../../../components/Button'
import { Field } from '../../../components/Field'
import { Select } from '../../../components/Select'
import { TextSetting, type SectionProps } from './controls'
import { useFieldSave } from './useFieldSave'

const PROVIDER_OPTIONS = PROVIDERS.map((p) => ({ value: p.id, label: providerLabel(p) }))

/** Ключ короче этого главный процесс не примет — кнопку не включаем. */
const MIN_KEY_LENGTH = 8

/** Модель и сервер: провайдер из каталога, адрес, модель, ключ и проверка подключения. */
export function ModelSection({ settings, save, reload }: SectionProps): ReactElement {
  const info = findProvider(settings.provider)
  const provider = useFieldSave(save)
  const [addressRequested, setAddressRequested] = useState(false)
  const [keyDraft, setKeyDraft] = useState('')
  const [keyNote, setKeyNote] = useState('')
  const [keyError, setKeyError] = useState('')
  const [test, setTest] = useState<{ ok: boolean; message: string } | null>(null)
  const [testing, setTesting] = useState(false)

  const chooseProvider = (id: string): void => {
    // При смене сервиса подставляем его адрес и модель по умолчанию.
    void provider.run({ provider: id, baseURL: '', model: findProvider(id)?.defaultModel ?? '' })
    setAddressRequested(false)
    setKeyDraft('')
    setKeyNote('')
    setKeyError('')
    setTest(null)
  }

  const saveKey = async (): Promise<void> => {
    // Черновик ключа стираем сразу: в интерфейсе ключ не остаётся и не показывается.
    const draft = keyDraft
    setKeyDraft('')
    let ok: boolean
    try {
      ok = await window.luna.saveProviderKey(settings.provider, draft)
    } catch {
      setKeyError('Не удалось сохранить ключ. Попробуйте ещё раз.')
      return
    }
    setKeyError(ok ? '' : 'Ключ не принят: проверьте, что он полный')
    setKeyNote(ok ? 'Ключ сохранён (зашифрован)' : '')
    // Ключ уже сохранён: сбой перечитывания настроек не выдаём за ошибку сохранения.
    if (ok) await reload().catch(() => undefined)
  }

  const runTest = async (): Promise<void> => {
    setTesting(true)
    setTest(null)
    try {
      setTest(await window.luna.testProvider())
    } catch {
      setTest({ ok: false, message: 'Проверка не удалась. Попробуйте ещё раз.' })
    } finally {
      setTesting(false)
    }
  }

  const showAddress = needsAddressField(settings.provider, settings.baseURL, addressRequested)

  return (
    <div className="st-fields">
      <Field label="Провайдер" hint={info?.note} error={provider.error}>
        <Select value={settings.provider} options={PROVIDER_OPTIONS} onChange={chooseProvider} />
      </Field>

      {showAddress ? (
        <TextSetting
          key={`url-${settings.provider}`}
          label="Адрес сервера"
          hint="Пусто — адрес по умолчанию."
          value={settings.baseURL}
          placeholder={info?.baseURL || 'https://…/v1'}
          save={(baseURL) => save({ baseURL })}
        />
      ) : (
        <div>
          <Button variant="ghost" onClick={() => setAddressRequested(true)}>
            Указать свой адрес
          </Button>
        </div>
      )}

      <TextSetting
        key={`model-${settings.provider}`}
        label="Модель"
        value={settings.model}
        placeholder="например, gpt-4.1-mini или qwen3-vl:8b"
        save={(model) => save({ model })}
      />

      {info?.needsKey && (
        <div className="field">
          <Field
            label={`Ключ для «${info.name}»`}
            hint={settings.hasKey || keyNote ? 'Ключ сохранён (зашифрован)' : undefined}
            error={keyError}
          >
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder={
                settings.hasKey ? 'Ключ сохранён — введите новый, чтобы заменить' : 'Вставьте ключ'
              }
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && keyDraft.trim().length >= MIN_KEY_LENGTH) void saveKey()
              }}
            />
          </Field>
          <div>
            <Button
              variant="secondary"
              onClick={() => void saveKey()}
              disabled={keyDraft.trim().length < MIN_KEY_LENGTH}
            >
              Сохранить ключ
            </Button>
          </div>
        </div>
      )}

      <div className="field">
        <div>
          <Button variant="secondary" onClick={() => void runTest()} disabled={testing}>
            Проверить подключение
          </Button>
        </div>
        <p
          className={test && !test.ok ? 'field-error' : 'field-hint'}
          role="status"
          aria-live="polite"
        >
          {testing ? 'Проверяю…' : (test?.message ?? '')}
        </p>
      </div>
    </div>
  )
}
