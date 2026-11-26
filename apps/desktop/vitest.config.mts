import { defineConfig } from 'vitest/config'

// Тесты ядра запускаются в Node без Electron: всё, что зависит от Electron, внедряется снаружи.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node'
  }
})
