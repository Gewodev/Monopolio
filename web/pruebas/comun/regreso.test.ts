import { describe, expect, it } from 'vitest'
import { leerRegreso } from '../../src/comun/regreso.ts'

describe('código de regreso', () => {
  it('entiende el enlace, también dentro de un mensaje', () => {
    expect(leerRegreso('Mi lugar: https://x.pe/jugar?s=K7QM#volver=a3.4821 (no compartir)')).toEqual({ sala: 'K7QM', asiento: 'a3', pin: '4821' })
    expect(leerRegreso('http://192.168.1.5:8080/jugar?s=K7QM')).toEqual({ sala: 'K7QM', asiento: null, pin: null })
  })
  it('entiende el código escrito', () => {
    expect(leerRegreso(' k7qm 4821 ')).toEqual({ sala: 'K7QM', asiento: null, pin: '4821' })
    expect(leerRegreso('K7QM')).toEqual({ sala: 'K7QM', asiento: null, pin: null })
  })
  it('lo que no es un código no lleva a ninguna parte', () => {
    expect(leerRegreso('hola a todos')).toBeNull()
    expect(leerRegreso('K7QM48')).toBeNull()
  })
})
