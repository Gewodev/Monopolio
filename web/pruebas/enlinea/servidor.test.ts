import { accionPorDefecto, esperandoA } from '@soles/motor'
import { afterEach, expect, test } from 'vitest'
import { crearMesaCelular, type Abridor } from '../../src/comun/red.ts'
import type { MesaCelular } from '../../src/comun/contrato.ts'
import { depositoEnMemoria, Linea, type Conexion } from '../../src/enlinea/servidor.ts'
import { almacenFalso, relojFalso, semilla, type AlmacenFalso, type RelojFalso } from '../apoyo.ts'

const dejar = () => new Promise(r => setTimeout(r, 0))
let vivas: MesaCelular[] = []
afterEach(() => { vivas.forEach(m => m.cerrar()); vivas = [] })

/** Un servidor y celulares de verdad, unidos sin red. `corta` simula que un celular se queda sin señal. */
function montar(deposito = depositoEnMemoria(), reloj: RelojFalso = relojFalso()) {
  const linea = new Linea({ deposito, reloj, azar: semilla(7) })
  const celular = (sala: string, almacen: AlmacenFalso = almacenFalso()) => {
    let con: Conexion | null = null, sinSenal = false, caer = (): void => undefined
    const abrir: Abridor = (_u, ev) => {
      let abierto = true
      caer = () => { if (!abierto) return; abierto = false; con?.irse(); con = null; ev.cerrado() }
      queueMicrotask(() => { if (sinSenal) caer(); else if (abierto) ev.abierto() })
      return {
        enviar: t => {
          const m = JSON.parse(t) as { t: string; sala?: string }
          if (m.t === 'pulso') return ev.mensaje('{"t":"pulso"}')
          if (con) return con.mensaje(m)
          const c = linea.entrar(m.sala ?? '', x => { if (abierto) queueMicrotask(() => ev.mensaje(x)) })
          if (c === null || c === 'lleno') ev.mensaje(JSON.stringify({ t: c ?? 'salaNoExiste' }))
          else con = c
        },
        cerrar: () => caer(),
      }
    }
    const mesa = crearMesaCelular(sala, { abrir, almacen, reloj, url: 'x' })
    vivas.push(mesa)
    return { mesa, almacen, corta: () => { sinSenal = true; caer() }, vuelve: () => { sinSenal = false; mesa.reintentar() } }
  }
  const pasar = async (ms: number) => { for (let i = 0; i < ms; i += 500) { reloj.avanzar(500); await dejar() } }
  return { linea, reloj, celular, pasar, deposito }
}
type Celular = ReturnType<ReturnType<typeof montar>['celular']>
const COLOR = ['carmin', 'anil', 'maiz'], FICHA = ['alpaca', 'torito', 'cajon']
const sentar = async (c: Celular, i: number) => { await dejar(); const r = c.mesa.entrar({ nombre: ['Ana', 'Beto', 'Caro'][i]!, color: COLOR[i]!, ficha: FICHA[i]!, acabado: 'pintado' }); await dejar(); expect(await r).toEqual({ ok: true }) }
async function mesaDe(n: number) {
  const m = montar(), sala = m.linea.crear('ip')!
  const cs = Array.from({ length: n }, () => m.celular(sala))
  for (const [i, c] of cs.entries()) await sentar(c, i)
  return { ...m, sala, cs }
}
const quien = (c: Celular) => { const i = c.mesa.info.value!; return i.asientos.find(a => a.id === i.anfitrion)?.nombre }

test('el código es de seis números y una sala que no existe se dice', async () => {
  const { linea, celular } = montar()
  expect(linea.crear('ip')).toMatch(/^[1-9]\d{5}$/)
  const c = celular('999999')
  await dejar()
  expect(c.mesa.conexion.value).toBe('salaNoExiste')
})

test('manda quien creó la sala, y solo esa persona', async () => {
  const { cs: [ana, beto], pasar } = await mesaDe(2)
  expect(quien(beto!)).toBe('Ana')
  let no = ''
  beto!.mesa.alNegar(m => { no = m })
  beto!.mesa.mandar({ que: 'empezar' })
  await dejar()
  expect(no).toContain('Solo el anfitrión')
  ana!.mesa.mandar({ que: 'configurar', cambios: { inicial: 2000 } })
  ana!.mesa.mandar({ que: 'configurar', cambios: { inicial: 999_999 } }) // fuera de lo que ofrece la sala
  await dejar()
  expect(beto!.mesa.info.value!.config.inicial).toBe(2000)
  ana!.mesa.mandar({ que: 'empezar' })
  await pasar(1000)
  expect(beto!.mesa.vista.value?.jugadores).toHaveLength(2)
})

test('en la sala cada quien cambia de personaje hasta que empieza', async () => {
  const { cs: [ana, beto], pasar } = await mesaDe(2)
  const r = beto!.mesa.perfil({ ficha: 'gallito', color: 'morado', nombre: 'Beto', acabado: 'oro' })
  await dejar()
  expect(await r).toEqual({ ok: true })
  expect(ana!.mesa.info.value!.asientos[1]).toMatchObject({ ficha: 'gallito', color: 'morado' })
  ana!.mesa.mandar({ que: 'empezar' })
  await pasar(500)
  const tarde = beto!.mesa.perfil({ ficha: 'cajon' })
  await dejar()
  expect((await tarde).ok).toBe(false)
})

test('si el anfitrión se despide, el mando pasa enseguida; si se corta, espera y luego pasa', async () => {
  const a = await mesaDe(3)
  a.cs[0]!.mesa.salir()
  await dejar()
  expect(quien(a.cs[2]!)).toBe('Beto')
  a.cs[1]!.corta()
  await a.pasar(8_000)
  expect(quien(a.cs[2]!)).toBe('Beto')
  await a.pasar(10_000)
  expect(quien(a.cs[2]!)).toBe('Caro')
  a.cs[1]!.vuelve()
  await a.pasar(500)
  expect(quien(a.cs[1]!)).toBe('Caro') // al volver no lo recupera
  a.cs[2]!.mesa.mandar({ que: 'ceder', asiento: a.cs[1]!.mesa.yo.value! })
  await dejar()
  expect(quien(a.cs[2]!)).toBe('Beto')
})

test('quien se cae recupera su asiento y la partida no se queda esperándolo para siempre', async () => {
  const { cs, pasar } = await mesaDe(2)
  cs[0]!.mesa.mandar({ que: 'empezar' })
  await pasar(4000)
  const v = cs[0]!.mesa.vista.value!, toca = v.jugadores[v.turno]!.id
  const falta = cs.find(c => c.mesa.yo.value === toca)!, queda = cs.find(c => c !== falta)!
  falta.corta()
  await pasar(20_000)
  expect(queda.mesa.vista.value!.version).toBe(v.version)
  await pasar(60_000)
  expect(queda.mesa.vista.value!.version).toBeGreaterThan(v.version)
  falta.vuelve()
  await pasar(1000)
  expect(falta.mesa.yo.value).toBe(toca)
  expect(falta.mesa.vista.value!.version).toBe(queda.mesa.vista.value!.version)
})

test('una partida entera, y sobrevive a que el servidor se reinicie', async () => {
  const m = await mesaDe(3)
  m.cs[0]!.mesa.mandar({ que: 'empezar' })
  await m.pasar(4000)
  const jugar = async (cs: Celular[], pasar: typeof m.pasar, veces: number) => {
    for (let i = 0; i < veces; i++) {
      const v = cs[0]!.mesa.vista.value!, c = cs.find(x => esperandoA(v).includes(x.mesa.yo.value!))
      if (!c) return
      const a = accionPorDefecto(v, c.mesa.yo.value!)!
      const r = c.mesa.jugar(a)
      await pasar(500)
      expect(await r).toEqual({ ok: true })
      await pasar(3000)
    }
  }
  await jugar(m.cs, m.pasar, 25)
  await m.pasar(2000)
  const antes = m.cs[0]!.mesa.vista.value!
  m.linea.cerrar()
  vivas.forEach(x => x.cerrar())
  vivas = []
  const otra = montar(m.deposito, m.reloj)
  const cs = m.cs.map(c => otra.celular(m.sala, c.almacen))
  await otra.pasar(1000)
  expect(cs[1]!.mesa.vista.value).toEqual(antes)
  expect(quien(cs[1]!)).toBe('Ana')
  await jugar(cs, otra.pasar, 5)
  expect(cs[0]!.mesa.vista.value!.version).toBeGreaterThan(antes.version)
  // Terminar y jugar otra
  cs[0]!.mesa.mandar({ que: 'acabar' })
  await otra.pasar(1000)
  expect(cs[2]!.mesa.info.value!.etapa).toBe('fin')
  cs[0]!.mesa.mandar({ que: 'otra' })
  await otra.pasar(500)
  expect(cs[2]!.mesa.info.value!.etapa).toBe('sala')
})

test('quien abandona sale de la partida y los demás siguen', async () => {
  const { cs, pasar } = await mesaDe(3)
  cs[0]!.mesa.mandar({ que: 'empezar' })
  await pasar(4000)
  cs[0]!.mesa.mandar({ que: 'abandonar' })
  await pasar(1000)
  const v = cs[1]!.mesa.vista.value!
  expect(v.jugadores.find(j => j.nombre === 'Ana')!.activo).toBe(false)
  expect(quien(cs[1]!)).toBe('Beto')
})

test('una sala sin nadie se duerme y despierta igual', async () => {
  const { cs, pasar, sala, celular } = await mesaDe(2)
  cs[0]!.mesa.mandar({ que: 'empezar' })
  await pasar(3000)
  cs.forEach(c => c.corta())
  await pasar(70_000)
  const otra = celular(sala, cs[1]!.almacen)
  await pasar(1000)
  expect(otra.mesa.vista.value?.jugadores).toHaveLength(2)
})
