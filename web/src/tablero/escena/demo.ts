import '@fontsource-variable/archivo/wdth.css'
import {
  aplicar, cima, crearPartida, sortearTurnos, deTurno, esperandoA, jugador, minimoPuja, propiedad, sitiosPara,
  type Accion, type Estado, type Evento,
} from '@soles/motor'
import { COLORES, FICHAS } from '../../comun/catalogo.ts'
import type { Acabado, Asiento } from '../../comun/contrato.ts'
import { crearEscena, type Escena } from './index.ts'
import { casillas } from '@soles/motor'

/** Demo de desarrollo: escena real con el motor real. Solo se carga en `escena-demo.html`. */

/** Generador determinista para que cada partida de la demo se pueda repetir. */
function azarSemilla(semilla: number): () => number {
  let s = semilla >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const NOMBRES = ['Ana', 'Luis', 'Rosa', 'Mario', 'Carmen', 'Jorge', 'Lucía', 'Pedro']
const ACABADOS: Acabado[] = ['pintado', 'oro', 'plata', 'oro', 'plata', 'pintado', 'oro', 'plata']

export function nuevaPartida(semilla = 7): { estado: Estado; asientos: Asiento[]; eventos: Evento[] } {
  const asientos: Asiento[] = NOMBRES.map((nombre, i) => ({
    id: `j${i + 1}`,
    nombre,
    ficha: FICHAS[i]!.id,
    color: COLORES[i]!.id,
    acabado: ACABADOS[i]!,
    conectado: true,
  }))
  const azar = azarSemilla(semilla)
  const { estado, eventos } = sortearTurnos(crearPartida({ partida: 'demo', jugadores: asientos.map(a => ({ id: a.id, nombre: a.nombre, ficha: a.ficha })) }, azar).estado, azar)
  return { estado, asientos, eventos }
}

/** Acciones que el motor acepta en cada fase; la primera válida se usa. */
function candidatas(e: Estado): { id: string; accion: Accion }[] {
  const f = cima(e)
  const actores = esperandoA(e)
  const id = actores[0] ?? deTurno(e).id
  const out: { id: string; accion: Accion }[] = []
  const add = (accion: Accion, quien = id) => out.push({ id: quien, accion })
  switch (f.tipo) {
    case 'tirar':
      add({ tipo: 'tirar' })
      break
    case 'decidirCompra': {
      const precio = propiedad(f.casilla).precio
      if (jugador(e, id).efectivo >= precio) add({ tipo: 'comprar' })
      add({ tipo: 'rechazarCompra' })
      break
    }
    case 'subasta':
      for (const q of f.enPie) {
        add({ tipo: 'pujar', monto: minimoPuja(f) }, q)
        add({ tipo: 'retirarse' }, q)
      }
      break
    case 'deuda':
      add({ tipo: 'pagarDeuda' }, f.deudor)
      add({ tipo: 'declararBancarrota' }, f.deudor)
      break
    case 'trato':
      add({ tipo: 'rechazarTrato', trato: f.id }, f.para)
      add({ tipo: 'retirarTrato', trato: f.id }, f.de)
      break
    case 'colocar': {
      const sitio = sitiosPara(e, f.jugador, f.clase)[0]
      if (sitio !== undefined) add({ tipo: 'colocar', casilla: sitio }, f.jugador)
      break
    }
    default:
      break
  }
  add({ tipo: 'terminarTurno' }, deTurno(e).id)
  return out
}

/** Siguiente jugada legal del motor, sin azar en la elección: la primera que aplica. */
export function siguienteJugada(e: Estado): { estado: Estado; eventos: Evento[] } | null {
  for (const c of candidatas(e)) {
    const r = aplicar(e, c.id, c.accion, azarSemilla(e.version * 31 + e.numeroTurno))
    if (r.ok) return { estado: r.estado, eventos: r.eventos }
  }
  return null
}

const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/** Sintéticos: cada botón arma una escena concreta con el estado real como base. */
function escenarios(e: Estado): Record<string, { eventos: Evento[]; despues: Estado }> {
  const turno = deTurno(e)
  const otro = e.jugadores[(e.turno + 1) % e.jugadores.length]!
  const d = copia(e)
  const conTitulo = (casilla: number, cambios: Partial<Estado['titulos'][number]>): Estado => {
    const n = copia(d)
    n.titulos[casilla] = { dueno: turno.id, hipotecada: false, nivel: 0, ...n.titulos[casilla], ...cambios }
    return n
  }
  const propiedadLibre = 35
  const casa = 35
  return {
    orden: { eventos: [{ tipo: 'sorteo', jugadores: e.jugadores.map(j => j.id) }, { tipo: 'orden', orden: e.jugadores.map(j => j.id), rondas: [] }], despues: e },
    dados: { eventos: [{ tipo: 'turno', jugador: turno.id }, { tipo: 'dados', jugador: turno.id, dados: [4, 6], doble: false }], despues: e },
    mover: {
      eventos: [{ tipo: 'mover', jugador: turno.id, desde: turno.casilla, hasta: (turno.casilla + 6) % 36, pasos: 6 }],
      despues: (() => { const n = copia(e); n.jugadores[e.turno]!.casilla = (turno.casilla + 6) % 36; return n })(),
    },
    comisaria: {
      eventos: [{ tipo: 'entraComisaria', jugador: turno.id, desde: turno.casilla }],
      despues: (() => { const n = copia(e); n.jugadores[e.turno]!.casilla = 9; n.jugadores[e.turno]!.comisaria = 0; return n })(),
    },
    tarjeta: {
      eventos: [{ tipo: 'tarjeta', jugador: turno.id, mazo: 'chasqui', tarjeta: 'ch08' }, { tipo: 'dinero', de: 'banco', a: turno.id, monto: 150, motivo: 'tarjeta' }],
      despues: (() => { const n = copia(e); n.jugadores[e.turno]!.efectivo += 150; return n })(),
    },
    cobro: {
      eventos: [{ tipo: 'dinero', de: otro.id, a: turno.id, monto: 200, motivo: 'alquiler' }],
      despues: (() => { const n = copia(e); n.jugadores[e.turno]!.efectivo += 200; n.jugadores[(e.turno + 1) % e.jugadores.length]!.efectivo -= 200; return n })(),
    },
    compra: {
      eventos: [{ tipo: 'propiedad', casilla: propiedadLibre, de: null, a: turno.id }, { tipo: 'dinero', de: turno.id, a: 'banco', monto: 420, motivo: 'compra' }],
      despues: conTitulo(propiedadLibre, { dueno: turno.id }),
    },
    subasta: {
      eventos: [
        { tipo: 'subastaAbre', objeto: { clase: 'propiedad', casilla: 33 }, enPie: e.jugadores.map(j => j.id) },
        { tipo: 'puja', jugador: turno.id, monto: 120 },
        { tipo: 'puja', jugador: otro.id, monto: 130 },
        { tipo: 'seRetira', jugador: otro.id },
        { tipo: 'subastaCierra', objeto: { clase: 'propiedad', casilla: 33 }, ganador: turno.id, monto: 130 },
        { tipo: 'propiedad', casilla: 33, de: null, a: turno.id },
      ],
      despues: conTitulo(33, { dueno: turno.id }),
    },
    construir: {
      eventos: [{ tipo: 'construccion', casilla: casa, nivel: 3, antes: 0 }],
      despues: conTitulo(casa, { nivel: 3 }),
    },
    hotel: {
      eventos: [{ tipo: 'construccion', casilla: casa, nivel: 5, antes: 4 }],
      despues: conTitulo(casa, { nivel: 5 }),
    },
    hipotecar: {
      eventos: [{ tipo: 'hipoteca', casilla: 33, hipotecada: true }],
      despues: conTitulo(33, { hipotecada: true }),
    },
    levantar: {
      eventos: [{ tipo: 'hipoteca', casilla: 33, hipotecada: false }],
      despues: conTitulo(33, { hipotecada: false }),
    },
    trato: {
      eventos: [
        { tipo: 'tratoPropuesto', trato: { id: 1, de: turno.id, para: otro.id, doy: { dinero: 0, casillas: [casa], salvoconductos: 0 }, recibo: { dinero: 0, casillas: [1], salvoconductos: 0 } } },
        { tipo: 'tratoCerrado', trato: { id: 1, de: turno.id, para: otro.id, doy: { dinero: 0, casillas: [casa], salvoconductos: 0 }, recibo: { dinero: 0, casillas: [1], salvoconductos: 0 } }, como: 'aceptado' },
      ],
      despues: (() => { const n = copia(e); n.titulos[casa] = { dueno: otro.id, hipotecada: false, nivel: 0 }; n.titulos[1] = { dueno: turno.id, hipotecada: false, nivel: 0 }; return n })(),
    },
    deuda: {
      eventos: [{ tipo: 'deuda', deudor: turno.id, partes: [{ a: 'banco', monto: 300 }], motivo: 'pago' }, { tipo: 'deudaPagada', deudor: turno.id }],
      despues: e,
    },
    eliminar: {
      eventos: [{ tipo: 'eliminado', jugador: otro.id, acreedor: turno.id }],
      despues: (() => { const n = copia(e); n.jugadores.find(j => j.id === otro.id)!.activo = false; return n })(),
    },
    final: {
      eventos: [{ tipo: 'fin', ganadores: [turno.id], clasificacion: [turno.id, otro.id], motivo: 'tiempo' }],
      despues: e,
    },
  }
}

function boton(texto: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button')
  b.textContent = texto
  b.addEventListener('click', onClick)
  return b
}

/** Escena de medida: 8 fichas, 20 casas y 5 hoteles. */
function escenaDeMedida(e: Estado): Estado {
  const n = copia(e)
  const predios = casillas.filter(c => c.tipo === 'predio').map(c => c.id)
  predios.slice(0, 10).forEach((id, k) => {
    n.titulos[id] = { dueno: e.jugadores[k % e.jugadores.length]!.id, hipotecada: false, nivel: k < 5 ? 4 : 5 }
  })
  return n
}

function arrancar(): void {
  const escenaEl = document.getElementById('escena')
  if (!escenaEl) return
  let partida = nuevaPartida()
  let escena: Escena = crearEscena(escenaEl, { calidad: 'auto', velocidad: 1, sonido: { volumen: 0.5 } })
  const estadoEl = document.getElementById('estado')!
  let automatica = false
  let ocupado = false

  const pintarEstado = () => {
    const t = deTurno(partida.estado)
    estadoEl.textContent = `Ronda ${partida.estado.ronda} · Turno de ${partida.asientos.find(a => a.id === t.id)?.nombre ?? t.id} · Versión ${partida.estado.version}`
  }
  const reiniciar = (semilla?: number) => {
    partida = nuevaPartida(semilla)
    escena.poner(partida.estado, partida.asientos)
    pintarEstado()
  }
  reiniciar()

  const paso = async () => {
    if (ocupado) return
    ocupado = true
    try {
      const r = siguienteJugada(partida.estado)
      if (!r) {
        automatica = false
        return
      }
      partida.estado = r.estado
      await escena.animar(r.eventos, r.estado, partida.asientos)
      pintarEstado()
      if (r.estado.fases.some(f => f.tipo === 'fin')) automatica = false
    } finally {
      ocupado = false
    }
  }
  const bucleAuto = async () => {
    for (let i = 0; i < 1500 && automatica; i++) await paso()
    automatica = false
  }

  const barra = document.getElementById('controles')!
  barra.append(
    boton('Siguiente jugada', () => void paso()),
    boton('Partida automática', () => {
      automatica = !automatica
      if (automatica) void bucleAuto()
    }),
    boton('Medidas', async () => {
      escena.poner(escenaDeMedida(partida.estado), partida.asientos)
      await new Promise(r => setTimeout(r, 2500))
      const x = escena.medidas()
      estadoEl.textContent = 'Draw calls ' + x.drawCalls + ' · triángulos ' + x.triangulos + ' · ' + x.msCuadro.toFixed(1) + ' ms/cuadro · ' + x.cuadrosPorSegundo.toFixed(0) + ' cuadros/s'
    }),
    boton('Nueva partida', () => reiniciar(Math.floor(Math.random() * 1e6))),
    boton('Vista mesa', () => escena.vista('mesa')),
    boton('Vista inclinada', () => escena.vista('inclinada')),
    boton('Velocidad x1', () => escena.velocidad(1)),
    boton('Velocidad x4', () => escena.velocidad(4)),
    boton('Calidad auto', () => escena.calidad('auto')),
    boton('Silencio', () => escena.sonido({ silencio: true })),
    boton('Sonido', () => escena.sonido({ silencio: false })),
  )

  const eventosEl = document.getElementById('eventos')!
  const sintetico = escenarios(partida.estado)
  for (const nombre of Object.keys(sintetico)) {
    eventosEl.append(
      boton(nombre, () => {
        const s = sintetico[nombre]!
        void escena.animar(s.eventos, s.despues, partida.asientos)
      }),
    )
  }
  ;(window as unknown as { escena: Escena }).escena = escena
  window.addEventListener('beforeunload', () => escena.destruir())
}

arrancar()
