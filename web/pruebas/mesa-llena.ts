import { accionPorDefecto, esperandoA } from '@soles/motor'
import { decidir } from '../../motor/simulacion/bot.ts'
import { ACABADOS, COLORES, FICHAS } from '../src/comun/catalogo.ts'
import { crearMesaCelular } from '../src/comun/red.ts'

/**
 * Sienta jugadores automáticos en una mesa real, para probar el tablero sin juntar gente.
 * Uso, desde `web/`: node pruebas/mesa-llena.ts <código> [cuántos] [ms entre jugadas] [servidor]
 */
const [sala, cuantos = '3', ritmo = '900', servidor = 'ws://localhost:8080/ws'] = process.argv.slice(2)
if (!sala) throw new Error('Falta el código de la mesa')
const NOMBRES = ['Rosa', 'Luis', 'Marisol', 'Beto', 'Carmen', 'Julio', 'Yola']

NOMBRES.slice(0, Number(cuantos)).forEach((nombre, i) => {
  let guardado: string | null = null
  const m = crearMesaCelular(sala, { url: servidor, almacen: { leer: () => guardado, escribir: t => { guardado = t }, borrar: () => { guardado = null } } })
  let entrando = false
  let ocupado = false
  setInterval(() => {
    const info = m.info.value
    if (info && !m.yo.value && !entrando) {
      entrando = true
      const libre = <T extends { id: string }>(xs: readonly T[], usados: string[]) => xs.filter(x => !usados.includes(x.id))[i % Math.max(1, xs.length - usados.length)] ?? xs[0]!
      void m.entrar({
        nombre,
        ficha: libre(FICHAS.slice(1), info.asientos.map(a => a.ficha)).id,
        color: libre(COLORES.slice(1), info.asientos.map(a => a.color)).id,
        acabado: ACABADOS[(i + 1) % 3]!.id,
      }).then(r => { console.log(nombre, r.ok ? 'entró' : r.motivo); entrando = false })
      return
    }
    const v = m.vista.value
    const yo = m.yo.value
    if (!v || !yo || ocupado || m.enviando.value || m.animando.value || !esperandoA(v).includes(yo)) return
    const accion = decidir(v, yo) ?? accionPorDefecto(v, yo)
    if (!accion) return
    ocupado = true
    void m.jugar(accion).then(async r => {
      const otra = r.ok ? null : accionPorDefecto(v, yo)
      if (otra) await m.jugar(otra)
    }).finally(() => { ocupado = false })
  }, Number(ritmo) + i * 37)
})
