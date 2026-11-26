import { describe, expect, it } from 'vitest'
import { sanitizeEnv } from '../../src/main/agent/env'

describe('sanitizeEnv', () => {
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
