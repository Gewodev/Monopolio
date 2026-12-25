import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { olvidarMesa, perfilRecordado, recordarMesa, recordarPerfil, ultimaMesa } from '../../src/comun/memoria.ts'

const datos = new Map<string, string>()
beforeEach(() => {
  datos.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => { datos.set(k, v) }, removeItem: (k: string) => { datos.delete(k) } })
})
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

test('ofrece la última mesa hasta que se sale de ella o pasa un día', () => {
  vi.useFakeTimers()
  recordarMesa('ACDE')
  expect(ultimaMesa()).toBe('ACDE')
  olvidarMesa('XXXX')
  expect(ultimaMesa()).toBe('ACDE')
  vi.advanceTimersByTime(25 * 60 * 60_000)
  expect(ultimaMesa()).toBeNull()
  recordarMesa('ACDE')
  olvidarMesa('ACDE')
  expect(ultimaMesa()).toBeNull()
})

test('recuerda el perfil y aguanta datos rotos o sin almacén', () => {
  recordarPerfil({ nombre: 'Ana', ficha: 'alpaca', color: 'maiz', acabado: 'oro' })
  expect(perfilRecordado()).toEqual({ nombre: 'Ana', ficha: 'alpaca', color: 'maiz', acabado: 'oro' })
  datos.set('perupoly.perfil', '{roto')
  datos.set('perupoly.mesa', '{"sala":"<b>","cuando":1}')
  expect(perfilRecordado().nombre).toBeUndefined()
  expect(ultimaMesa()).toBeNull()
  vi.stubGlobal('localStorage', undefined)
  recordarMesa('ACDE')
  expect(ultimaMesa()).toBeNull()
})
