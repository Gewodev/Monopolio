import { accionPorDefecto, decidir, esperandoA } from '@soles/motor'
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

test('los automáticos completan la sala, ceden su ficha y juegan solos', async () => {
  const { cs: [ana], linea, sala, celular, pasar } = await mesaDe(1)
  for (let i = 0; i < 7; i++) { ana!.mesa.mandar({ que: 'sumar' }); await dejar() }
  expect(ana!.mesa.info.value!.asientos).toHaveLength(8)
  expect(linea).toBeTruthy()
  // Llega un amigo con la sala llena: uno le deja el lugar, y nadie repite ficha, color ni nombre
  const beto = celular(sala)
  await sentar(beto, 1)
  const { asientos } = ana!.mesa.info.value!
  expect(asientos).toHaveLength(8)
  expect(asientos.filter(a => a.auto)).toHaveLength(6)
  for (const campo of ['ficha', 'color', 'nombre'] as const) expect(new Set(asientos.map(a => a[campo])).size).toBe(8)
  ana!.mesa.mandar({ que: 'empezar' })
  let turnos = 0, tapon = 0
  for (let i = 0; i < 900 && ana!.mesa.info.value!.etapa !== 'fin' && turnos < 60; i++) {
    await pasar(1000)
    for (const c of [ana!, beto]) {
      const v = c.mesa.vista.value, yo = c.mesa.yo.value!
      if (!v || c.mesa.animando.value || !c.mesa.esperando.value.includes(yo)) continue
      const a = accionPorDefecto(v, yo)
      if (a) void c.mesa.jugar(a)
    }
    const n = ana!.mesa.vista.value?.numeroTurno ?? 0
    tapon = n === turnos ? tapon + 1 : 0
    turnos = n
    expect(tapon).toBeLessThan(150)
  }
  expect(turnos).toBeGreaterThan(40)
  expect(ana!.mesa.vista.value!.jugadores.some(j => ana!.mesa.info.value!.asientos.find(a => a.id === j.id)?.auto && Object.values(ana!.mesa.vista.value!.titulos).some(t => t.dueno === j.id))).toBe(true)
}, 30_000)

test('las frases llegan a todos, con freno; y se avisa cuánto se espera a quien se cayó', async () => {
  const { cs: [ana, beto], pasar } = await mesaDe(2)
  const oidas: [string, number][] = []
  beto!.mesa.alSaludar((de, i) => { oidas.push([de, i]) })
  ana!.mesa.saludar(1); ana!.mesa.saludar(2); ana!.mesa.saludar(99)
  await dejar()
  expect(oidas).toEqual([[ana!.mesa.yo.value, 1]])
  ana!.mesa.mandar({ que: 'empezar' })
  await pasar(4000)
  const v = ana!.mesa.vista.value!, turno = v.jugadores[v.turno]!.id
  const [lejos, queda] = turno === ana!.mesa.yo.value ? [ana!, beto!] : [beto!, ana!]
  lejos.corta()
  await pasar(3000)
  expect(queda.mesa.info.value!.ausente).toMatchObject({ quien: turno })
  lejos.vuelve()
  await pasar(3000)
  expect(queda.mesa.info.value!.ausente).toBeUndefined()
})

test('la sala lleva la cuenta de las partidas ganadas', async () => {
  const { cs: [ana, beto], pasar } = await mesaDe(2)
  ana!.mesa.mandar({ que: 'empezar' })
  await pasar(4000)
  beto!.mesa.mandar({ que: 'abandonar' })
  await pasar(6000)
  ana!.mesa.mandar({ que: 'otra' })
  await pasar(1000)
  expect(beto!.mesa.info.value!.victorias).toEqual({ [ana!.mesa.yo.value!]: 1 })
})

test('una sala en silencio sigue atendiendo: nada se pierde tras varios minutos sin mensajes', async () => {
  const { cs: [ana, beto], pasar } = await mesaDe(2)
  ana!.mesa.mandar({ que: 'configurar', cambios: { segundosPorDecision: null } })
  ana!.mesa.mandar({ que: 'empezar' })
  await pasar(4000)
  for (let i = 0; i < 12; i++) {
    await pasar(11_300) // cada vez en otro punto del reloj
    const c = [ana!, beto!].find(x => x.mesa.esperando.value.includes(x.mesa.yo.value!))!, antes = c.mesa.vista.value!.version
    let r: { ok: boolean } | null = null
    void c.mesa.jugar(accionPorDefecto(c.mesa.vista.value!, c.mesa.yo.value!)!).then(x => { r = x })
    for (let k = 0; k < 3; k++) await dejar()
    expect(r).toEqual({ ok: true }) // sin esperar ningún reenvío
    await pasar(6000)
    expect(beto!.mesa.vista.value!.version).toBeGreaterThan(antes)
  }
}, 20_000)

test('una partida entera aguanta cortes al azar y un reinicio del servidor, sin trabarse', async () => {
  const deposito = depositoEnMemoria(), reloj = relojFalso(), dado = semilla(Number(process.env.SEMILLA ?? 3))
  let m = montar(deposito, reloj)
  const sala = m.linea.crear('ip')!, a = [almacenFalso(), almacenFalso()]
  let cs = a.map(x => m.celular(sala, x))
  for (const [i, c] of cs.entries()) await sentar(c, i)
  for (let i = 0; i < 3; i++) cs[0]!.mesa.mandar({ que: 'sumar' })
  cs[0]!.mesa.mandar({ que: 'configurar', cambios: { inicial: 1000, limiteMinutos: 60 } })
  cs[0]!.mesa.mandar({ que: 'empezar' })
  const lejos = [false, false]
  let version = 0, quieto = 0, reinicio = false
  for (let s = 0; s < 9000; s++) {
    await m.pasar(1000)
    if (cs.some(c => c.mesa.info.value?.etapa === 'fin')) break
    for (const [i, c] of cs.entries()) {
      if (lejos[i] ? dado() < 0.1 : dado() < 0.01) { if (lejos[i]) c.vuelve(); else c.corta(); lejos[i] = !lejos[i] }
      const v = c.mesa.vista.value, yo = c.mesa.yo.value
      if (lejos[i] || !v || !yo || c.mesa.enviando.value || c.mesa.animando.value || !c.mesa.esperando.value.includes(yo)) continue
      const x = decidir(v, yo) ?? accionPorDefecto(v, yo)
      if (x) void c.mesa.jugar(x)
    }
    const ve = Math.max(...cs.map(c => c.mesa.vista.value?.version ?? 0))
    quieto = ve === version ? quieto + 1 : 0
    version = ve
    if (!lejos.every(Boolean)) expect(quieto).toBeLessThan(200)
    if (!reinicio && s === 400) {
      reinicio = true
      m.linea.cerrar()
      cs.forEach(c => { c.corta(); c.mesa.cerrar() })
      m = montar(deposito, reloj)
      cs = a.map(x => m.celular(sala, x))
      lejos.fill(false)
      await m.pasar(1000)
      expect(Math.max(...cs.map(c => c.mesa.vista.value!.version))).toBeGreaterThanOrEqual(version - 1)
    }
  }
  expect(cs.some(c => c.mesa.info.value?.etapa === 'fin')).toBe(true)
}, 60_000)
