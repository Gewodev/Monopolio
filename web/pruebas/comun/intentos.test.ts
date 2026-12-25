import { describe, expect, it } from 'vitest'
import { primeraQueCargue } from '../../src/comun/intentos.ts'

describe('cargar imágenes y piezas sin detener la partida', () => {
  const probar = async (rutas: string[], falla: (ruta: string, vez: number) => boolean) => {
    const pedidas: string[] = []
    const r = await primeraQueCargue(rutas, ruta => { pedidas.push(ruta); return falla(ruta, pedidas.length) ? Promise.reject(new Error(ruta)) : Promise.resolve(ruta) }, 0)
    return { r, pedidas }
  }
  it('si carga a la primera no pide nada más', async () => expect(await probar(['a', 'b'], () => false)).toEqual({ r: 'a', pedidas: ['a'] }))
  it('repite una vez tras un tropiezo', async () => expect(await probar(['a', 'b'], (_, vez) => vez === 1)).toEqual({ r: 'a', pedidas: ['a', 'a'] }))
  it('pasa a la otra versión si la primera no existe', async () => expect(await probar(['a', 'b'], r => r === 'a')).toEqual({ r: 'b', pedidas: ['a', 'a', 'b'] }))
  it('devuelve null si ninguna carga', async () => expect((await probar(['a'], () => true)).r).toBeNull())
})
