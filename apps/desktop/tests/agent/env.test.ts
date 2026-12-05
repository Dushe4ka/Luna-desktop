import { describe, expect, it } from 'vitest'
import { sanitizeEnv } from '../../src/main/agent/env'

describe('sanitizeEnv', () => {
  it('убирает PGPASSWORD, MYSQL_PWD, GH_TOKEN и оставляет PWD, OLDPWD, PATH, HOME, LANG', () => {
    const out = sanitizeEnv({
      PGPASSWORD: 'p',
      MYSQL_PWD: 'p',
      GH_TOKEN: 't',
      PWD: '/w',
      OLDPWD: '/o',
      PATH: '/usr/bin',
      HOME: '/h',
      LANG: 'ru_RU.UTF-8'
    })
    expect(out).toEqual({
      PWD: '/w',
      OLDPWD: '/o',
      PATH: '/usr/bin',
      HOME: '/h',
      LANG: 'ru_RU.UTF-8'
    })
  })

  it('убирает ключи, токены, пароли и переменные Луны', () => {
    const out = sanitizeEnv({
      PATH: '/usr/bin',
      HOME: '/Users/me',
      OPENAI_API_KEY: 'sk-x',
      GITHUB_TOKEN: 't',
      DB_PASSWORD: 'p',
      AWS_SECRET_ACCESS_KEY: 's',
      LUNA_API_KEY: 'k',
      LUNA_PROVIDER: 'openai',
      MY_CREDENTIALS: 'c'
    })
    expect(out).toEqual({ PATH: '/usr/bin', HOME: '/Users/me' })
  })
})
