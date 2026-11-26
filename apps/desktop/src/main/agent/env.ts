/** Переменные, которые никогда не передаём командам: ключи, токены, пароли, настройки Луны. */
const SECRET_NAME = /(_API_KEY|_KEY|_TOKEN|_SECRET|_SECRET_\w+|_PASSWORD|_CREDENTIALS)$|^LUNA_/i

export function sanitizeEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const clean: NodeJS.ProcessEnv = {}
  for (const [name, value] of Object.entries(env)) {
    if (!SECRET_NAME.test(name)) clean[name] = value
  }
  return clean
}
