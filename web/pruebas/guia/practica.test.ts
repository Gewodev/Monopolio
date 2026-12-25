import { describe, expect, it } from 'vitest'
import { accionesPermitidas, cima, configInicial, grupos, liquidable, nombresGrupos, patrimonio, prediosDe, totalDeuda, type Estado } from '@soles/motor'
import { semilla } from '../apoyo.ts'
import {
  BRUNO, hastaHotel, jugadorDe, jugarPractica, lanzarPractica, LOTE_SUBASTA, mesaDados, mesaDeuda, mesaObra, mesaPatrimonio, mesaSubasta, respuestaRival, ROSA, YO,
} from '../../src/guia/practica.ts'

const contestar = (e: Estado): Estado => {
  for (let r = respuestaRival(e), n = 0; r && n < 50; r = respuestaRival(e), n++) {
    const s = jugarPractica(e, r.id, r.accion)
    expect(s.error).toBeNull()
    e = s.estado
  }
  return e
}

describe('prácticas de la guía', () => {
  it('se puede lanzar sin fin: siempre queda lista para otra tirada', () => {
    for (const pozoMirador of [false, true]) {
      let e = mesaDados({ ...configInicial, pozoMirador })
      const azar = semilla(7)
      for (let i = 0; i < 1500; i++) {
        const r = lanzarPractica(e, azar)
        e = r.estado
        expect(cima(e).tipo).toBe('tirar')
        expect(r.frases.length).toBeGreaterThan(0)
      }
    }
  })
  it('la subasta siempre termina, puje yo o no', () => {
    const fuera = contestar(jugarPractica(mesaSubasta(), YO, { tipo: 'retirarse' }).estado)
    expect(fuera.titulos[LOTE_SUBASTA]!.dueno).toBe(ROSA)
    let e = mesaSubasta()
    for (let i = 0; i < 30 && cima(e).tipo === 'subasta'; i++) {
      const op = accionesPermitidas(e, YO).find(o => o.tipo === 'pujar')
      expect(op).toBeDefined()
      e = contestar(jugarPractica(e, YO, { tipo: 'pujar', monto: op!.tipo === 'pujar' ? op!.minimo : 0 }).estado)
    }
    expect(e.titulos[LOTE_SUBASTA]!.dueno).toBe(YO)
  })
  it('cada grupo llega a hotel con lo que dice la tabla y el dinero alcanza para todos sus hoteles', () => {
    for (const g of nombresGrupos) {
      let e = mesaObra(g)
      const antes = jugadorDe(e, YO).efectivo, casa = grupos[g].casa, predios = prediosDe(g)
      expect(jugarPractica(jugarPractica(e, YO, { tipo: 'construir', casilla: predios[0]!.id }).estado, YO, { tipo: 'construir', casilla: predios[0]!.id }).error).toMatch(/parejo/)
      for (let n = 0; n < 5; n++) for (const p of predios) {
        const r = jugarPractica(e, YO, { tipo: 'construir', casilla: p.id })
        expect(r.error).toBeNull()
        e = r.estado
        if (n === 4 && p === predios[0]) expect(antes - jugadorDe(e, YO).efectivo).toBe(hastaHotel(g, casa))
      }
    }
  })
  it('con tres casas la deuda se cubre; con hotel termina en quiebra a favor de Rosa', () => {
    const alcanza = mesaDeuda(true), no = mesaDeuda(false)
    const debe = (e: Estado) => { const f = cima(e); return f.tipo === 'deuda' ? totalDeuda(f) : 0 }
    expect(liquidable(alcanza, YO)).toBeGreaterThanOrEqual(debe(alcanza))
    expect(jugadorDe(alcanza, YO).efectivo).toBeLessThan(debe(alcanza))
    expect(accionesPermitidas(alcanza, YO).some(o => o.tipo === 'declararBancarrota')).toBe(false)
    const r = jugarPractica(no, YO, { tipo: 'declararBancarrota' })
    expect(r.error).toBeNull()
    expect(r.eventos.filter(e => e.tipo === 'propiedad' && e.a === ROSA)).toHaveLength(3)
  })
  it('en el ejemplo de patrimonio, quien más efectivo tiene va último', () => {
    const e = mesaPatrimonio()
    const orden = [YO, ROSA, BRUNO].sort((a, b) => patrimonio(e, b) - patrimonio(e, a))
    expect(orden.at(-1)).toBe(BRUNO)
    expect([YO, ROSA].every(id => jugadorDe(e, id).efectivo < jugadorDe(e, BRUNO).efectivo)).toBe(true)
  })
})
