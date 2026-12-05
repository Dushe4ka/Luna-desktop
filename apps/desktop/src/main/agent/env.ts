/** Имена, в которых встречаются ключи, токены, пароли; плюс все настройки Луны. */
const SECRET_NAME = /KEY|TOKEN|SECRET|PASSWORD|PASSWD|PWD|CREDENTIAL|^LUNA_/i
/** PWD и OLDPWD — рабочая папка, а не пароль. */
const KEEP = new Set(['PWD', 'OLDPWD'])

/** Переменные, которые никогда не передаём командам. */
export function sanitizeEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const clean: NodeJS.ProcessEnv = {}
  for (const [name, value] of Object.entries(env)) {
    if (KEEP.has(name) || !SECRET_NAME.test(name)) clean[name] = value
  }
  return clean
}
