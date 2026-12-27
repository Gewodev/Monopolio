import { cima, type Estado, type FaseFin } from '@soles/motor'
import { Color, type MeshBasicMaterial } from 'three'
import { colorDe } from '../../comun/catalogo.ts'
import type { Asiento } from '../../comun/contrato.ts'
import { escalaRemate, postores, puestoRemate, TARIMA, tomaDeFase } from './camara.ts'
import { escalones } from './podio.ts'
import { MEDIO_DADO, orientacionDado } from './dados.ts'
import { enCasilla, Y_MAPA, Y_SUPERFICIE, type Mundo } from './mundo.ts'

/** Tinte de una casilla hipotecada. */
export const APAGADA = 0.34

/** Pone la escena exactamente en `e`. Lo usa al cargar, tras errores y al terminar cada animación; la cámara llega con suavidad. */
export function ponerEstado(m: Mundo, e: Estado, asientos: Asiento[]): void {
  m.tiempo.vaciar()
  m.faro.apagar()
  const f = cima(e)
  const color = (id: string) => colorDe(asientos.find(a => a.id === id)?.color ?? 'carmin').hex
  const ids = new Set(e.jugadores.map(j => j.id))
  for (const id of [...m.fichas.mapa.keys()]) if (!ids.has(id)) m.fichas.quitar(id)

  const enRemate = f.tipo === 'subasta' ? postores(e, f) : []
  const porCasilla = new Map<number, string[]>()
  for (const j of e.jugadores) {
    const a = asientos.find(x => x.id === j.id)
    const ficha = m.fichas.asegurar(j.id, j.ficha, color(j.id), a?.acabado ?? 'pintado')
    ficha.casilla = j.casilla
    ficha.visible = j.activo
    ficha.pivote.visible = j.activo
    ficha.pivote.rotation.set(0, 0, 0)
    ficha.cuerpo.rotation.set(0, 0, 0)
    ficha.cuerpo.position.set(0, 0, 0)
    if (j.activo && !enRemate.includes(j.id)) porCasilla.set(j.casilla, [...(porCasilla.get(j.casilla) ?? []), j.id])
  }
  for (const [casilla, lista] of porCasilla)
    for (const [id, obj] of m.fichas.repartir(casilla, lista)) {
      const ficha = m.fichas.mapa.get(id)!
      ficha.pivote.position.copy(obj.p)
      ficha.pivote.rotation.y = obj.giro
      ficha.cuerpo.scale.setScalar(obj.escala)
    }
  if (f.tipo === 'subasta') enRemate.forEach((id, i) => {
    const ficha = m.fichas.mapa.get(id)!
    const p = id === f.lider ? TARIMA.clone().setY(TARIMA.y + 0.16) : puestoRemate(i, enRemate.length)
    ficha.pivote.position.copy(p)
    ficha.pivote.rotation.y = id === f.lider ? 0 : Math.atan2(TARIMA.x - p.x, TARIMA.z - p.z) * 0.35
    ficha.cuerpo.scale.setScalar(escalaRemate(enRemate.length))
  })
  m.tarima.visible = f.tipo === 'subasta'
  m.lider = f.tipo === 'subasta' ? f.lider : null

  // Comisaría: la reja está donde hay alguien detenido
  m.rejas.visible = e.jugadores.some(j => j.activo && j.comisaria !== null)
  m.rejas.position.copy(enCasilla(9, 0, 0))

  // Dueños, hipotecas y construcciones
  m.duenos.vestir(asientos)
  m.marcasEstado.clear()
  m.construcciones = []
  const apagadas = new Set<number>()
  for (const [k, t] of Object.entries(e.titulos)) {
    const casilla = Number(k)
    if (t.hipotecada) apagadas.add(casilla)
    if (t.dueno) m.marcasEstado.set(casilla, { id: t.dueno, color: new Color(color(t.dueno)), esc: 1, hipotecada: t.hipotecada })
    if (t.nivel >= 5) m.construcciones.push({ casilla, kind: 'hotel', idx: 0, esc: 1, dy: 0 })
    else for (let idx = 0; idx < t.nivel; idx++) m.construcciones.push({ casilla, kind: 'casa', idx, esc: 1, dy: 0 })
  }
  for (let c = 0; c < 36; c++) m.tinte(c, apagadas.has(c) ? APAGADA : 1)
  m.escribirMarcas()
  m.escribirConstrucciones()

  // Los dados quedan donde cayeron; al cargar la mesa, uno junto al otro
  e.dados?.forEach((v, i) => {
    const d = m.dados[i]!
    if (d.position.lengthSq() < 0.001) {
      d.position.set(i ? 2.85 : 2.05, Y_MAPA + MEDIO_DADO, 1.2 + i * 0.35)
      d.quaternion.copy(orientacionDado(v, 0.4 - i))
    }
  })
  const enUso = f.tipo !== 'subasta' && f.tipo !== 'fin'
  m.dados.forEach((d, i) => {
    if (d.position.lengthSq() < 0.001) {
      d.position.set(i ? 2.85 : 2.05, Y_MAPA + MEDIO_DADO, 1.2 + i * 0.35)
      d.quaternion.copy(orientacionDado(i ? 5 : 6, 0.4 - i))
    }
    d.visible = enUso
  })

  // Anillo de turno
  const turno = e.jugadores[e.turno]
  const ft = turno && turno.activo && f.tipo !== 'fin' && f.tipo !== 'subasta' ? m.fichas.mapa.get(turno.id) : undefined
  m.anillo.visible = !!ft
  if (ft && turno) {
    ;(m.anillo.material as MeshBasicMaterial).color.set(color(turno.id))
    m.anillo.position.set(ft.pivote.position.x, Y_SUPERFICIE + 0.012, ft.pivote.position.z)
  }

  if (turno) m.filete.color.set(color(turno.id))
  m.sirena = 0
  m.martillo.visible = m.sobre.visible = false
  if (f.tipo !== 'fin') {
    m.podio.soltar()
    for (const g of Object.values(m.mazos)) g.visible = true
    m.confeti.limpiar()
  } else subirAlPodio(m, f, asientos)
  tomaDeFase(m, e)
  m.polvo.limpiar()
}

/** Mesa limpia para la sala: se guarda el podio y se va lo que dejó la partida anterior. */
export function despejar(m: Mundo): void {
  m.podio.soltar()
  m.confeti.limpiar()
  for (const g of Object.values(m.mazos)) g.visible = true
  for (let c = 0; c < 36; c++) m.tinte(c, 1)
  m.dados.forEach(d => { d.visible = true })
  m.rejas.visible = m.tarima.visible = m.anillo.visible = false
  m.construcciones = []
  m.marcasEstado.clear()
  m.escribirMarcas()
  m.escribirConstrucciones()
}

/** Los tres primeros sobre el podio, en el centro del mapa. Con `arriba` en falso los bloques esperan bajo el piso. */
export function subirAlPodio(m: Mundo, f: Pick<FaseFin, 'ganadores' | 'clasificacion'>, asientos: Asiento[], arriba = true): void {
  const lista = escalones(f)
  m.podio.armar(lista, id => asientos.find(a => a.id === id)?.nombre ?? '', arriba)
  // Lo que está sobre el mapa se aparta: el podio va solo
  for (const g of Object.values(m.mazos)) g.visible = false
  for (let c = 0; c < 36; c++) m.tinte(c, 0.22)
  for (const x of m.fichas.mapa.values()) x.pivote.visible = false
  lista.forEach((e, n) => {
    const ficha = m.fichas.mapa.get(e.id)
    if (!ficha) return
    ficha.pivote.visible = true
    ficha.pivote.rotation.set(0, 0, 0)
    ficha.pivote.position.set(e.x, m.podio.subir(n, e, arriba ? 1 : 0), e.z)
    ficha.cuerpo.scale.setScalar(e.escala)
  })
}
