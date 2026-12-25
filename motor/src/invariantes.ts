import { activos, cima, esperandoA, HOTEL, nivelesDe, tieneGrupo } from './consultas.ts'
import { casillas, COMISARIA, economia, nombresGrupos, prediosDe, propiedades, tarjetas } from './datos.ts'
import type { Estado } from './tipos.ts'
import { accionPorDefecto, revisar } from './validar.ts'

/** Lanza un error si las cuentas no cuadran o la partida quedó trabada. */
export function comprobarInvariantes(e: Estado): void {
  const mal = (que: string): never => { throw new Error(`Estado inválido (versión ${e.version}): ${que}`) }

  const total = e.banco + e.pozo + e.jugadores.reduce((s, j) => s + j.efectivo, 0)
  if (total !== 0) mal(`sobran o faltan S/ ${total}`)
  if (e.pozo < 0) mal('pozo negativo')

  for (const j of e.jugadores) {
    if (!Number.isInteger(j.efectivo) || j.efectivo < 0) mal(`efectivo de ${j.id}: ${j.efectivo}`)
    if (!casillas[j.casilla]) mal(`${j.id} fuera del tablero`)
    if (j.comisaria !== null && j.casilla !== COMISARIA) mal(`${j.id} preso fuera de la Comisaría`)
    if (!j.activo && (j.efectivo || j.salvoconductos.length)) mal(`${j.id} salió y conserva algo`)
    if (j.activo === e.eliminados.includes(j.id)) mal(`${j.id} activo y eliminado a la vez`)
  }

  let casas = e.casasBanco
  let hoteles = e.hotelesBanco
  for (const p of propiedades) {
    const t = e.titulos[p.id]
    if (!t) { mal(`falta el título ${p.id}`); continue }
    if (t.dueno !== null && !activos(e).some(j => j.id === t.dueno)) mal(`${p.nombre} es de alguien que no juega`)
    if (t.dueno === null && (t.hipotecada || t.nivel)) mal(`${p.nombre} sin dueño pero con cargas`)
    if (t.nivel && p.tipo !== 'predio') mal(`construcción en ${p.nombre}`)
    if (t.nivel === HOTEL) hoteles++; else casas += t.nivel
  }
  if (casas !== economia.casasBanco || e.casasBanco < 0) mal(`casas: ${casas}`)
  if (hoteles !== economia.hotelesBanco || e.hotelesBanco < 0) mal(`hoteles: ${hoteles}`)
  for (const g of nombresGrupos) {
    const niveles = nivelesDe(e, g)
    const max = Math.max(...niveles)
    if (max === 0) continue
    if (max - Math.min(...niveles) > 1) mal(`${g} disparejo`)
    if (!activos(e).some(j => tieneGrupo(e, j.id, g))) mal(`${g} construido sin grupo completo`)
    if (prediosDe(g).some(p => e.titulos[p.id]?.hipotecada)) mal(`${g} construido e hipotecado`)
  }

  const cartas = [...e.mazos.chasqui, ...e.mazos.feria, ...e.jugadores.flatMap(j => j.salvoconductos)]
  if (cartas.length !== tarjetas.size || new Set(cartas).size !== tarjetas.size) mal('faltan o sobran tarjetas')

  const f = cima(e)
  if (f.tipo === 'avanzar' || f.tipo === 'remate' || f.tipo === 'pasarTurno') mal(`paso automático sin resolver: ${f.tipo}`)
  if (f.tipo === 'fin') return
  if (activos(e).length < 2) mal('sigue la partida con menos de dos jugadores')
  if (e.fases[0]?.tipo !== 'pasarTurno' && !e.jugadores[e.turno]?.activo) mal('el turno es de alguien que ya salió')
  const espera = esperandoA(e)
  if (espera.length === 0) mal(`nadie puede jugar en ${f.tipo}`)
  for (const id of espera) {
    const a = accionPorDefecto(e, id)
    if (!a || revisar(e, id, a) !== null) mal(`${id} está trabado en ${f.tipo}`)
  }
}
