export type NombreGrupo = 'desierto' | 'norte' | 'selva' | 'centro' | 'altiplano' | 'misti' | 'imperial' | 'capital'
export type NombreMazo = 'chasqui' | 'feria'

interface Comun { id: number; nombre: string }
export interface Predio extends Comun { tipo: 'predio'; grupo: NombreGrupo; precio: number; hipoteca: number; alquiler: number[] }
export interface Terminal extends Comun { tipo: 'terminal'; precio: number; hipoteca: number }
export interface Servicio extends Comun { tipo: 'servicio'; precio: number; hipoteca: number }
/** Casilla que se puede comprar. */
export type Propiedad = Predio | Terminal | Servicio
export type Casilla =
  | Propiedad
  | (Comun & { tipo: 'salida' | 'comisaria' | 'descanso' | 'control' })
  | (Comun & { tipo: 'tarjeta'; mazo: NombreMazo })
  | (Comun & { tipo: 'pago'; monto: number })

export type Efecto =
  | { tipo: 'irA'; casilla: number }
  | { tipo: 'irAlMasCercano'; clase: 'terminal' | 'servicio'; factor: number }
  | { tipo: 'mover'; pasos: number }
  | { tipo: 'irAComisaria' }
  | { tipo: 'salvoconducto' }
  | { tipo: 'cobrar' | 'pagar' | 'pagarACadaUno' | 'cobrarDeCadaUno'; monto: number }
  | { tipo: 'reparar'; casa: number; hotel: number }
/** `titulo`, `cuento` y `orden` son lo que se imprime en la carta; `texto` es la misma idea en una frase, para avisos y lectores de pantalla. */
export interface Tarjeta { id: string; titulo: string; cuento: string; orden: string; texto: string; efecto: Efecto }

/** De dónde sale o a dónde va el dinero: un jugador (por su id), el banco o el pozo del Mirador. */
export type Cuenta = string
export const BANCO: Cuenta = 'banco'
export const POZO: Cuenta = 'pozo'

export type Motivo =
  | 'inicio' | 'vuelta' | 'compra' | 'subasta' | 'alquiler' | 'pago' | 'tarjeta' | 'fianza' | 'pozo'
  | 'construccion' | 'ventaConstruccion' | 'hipoteca' | 'levantarHipoteca' | 'interesHipoteca' | 'trato' | 'bancarrota'

export interface Config {
  inicial: number
  vuelta: number
  /** Si está apagado, la propiedad rechazada queda libre. */
  subastas: boolean
  /** Las multas e impuestos se juntan y se los lleva quien cae en el Mirador. */
  pozoMirador: boolean
  /** Lo mide el tablero; al cumplirse llama a `avisarTiempo`. */
  limiteMinutos: number | null
  /** Lo mide el tablero; al cumplirse juega `accionPorDefecto`. */
  segundosPorDecision: number | null
  /** Reloj del remate: al vencer se retiran quienes no van ganando. Lo mide el tablero; `null` es sin reloj. */
  segundosSubasta: number | null
}

export interface Jugador {
  id: string
  nombre: string
  ficha: string
  efectivo: number
  casilla: number
  /** Intentos fallidos de salir de la Comisaría; `null` si está libre. */
  comisaria: number | null
  /** Ids de las tarjetas guardadas. */
  salvoconductos: string[]
  activo: boolean
  tratosEnTurno: number
  /** Versión del estado que dejó su última acción aplicada. */
  ultimaVersion: number
  /** Últimas solicitudes aplicadas, para reconocer reenvíos. */
  solicitudes: string[]
}

export interface Titulo {
  dueno: string | null
  hipotecada: boolean
  /** 0 a 4 casas; 5 es hotel. */
  nivel: number
  /** Llegó hipotecada y ya se pagó su 10 %: levantarla antes de que termine el turno de su dueño no lo cobra otra vez. */
  interesPagado?: true
  /** Lo que entregó su dueño para tenerla. `null`: la recibió en un cambio con más cosas y no tiene un precio propio. Sin dato en partidas antiguas. */
  costo?: number | null
}

export interface Lote { dinero: number; casillas: number[]; salvoconductos: number }
export interface Trato {
  id: number; de: string; para: string; doy: Lote; recibo: Lote
  /** Las ofertas anteriores de la misma negociación, de la primera a la última. */
  previas?: Trato[]
}
export interface Parte { a: Cuenta; monto: number }

export type Construccion = 'casa' | 'hotel'
export type ObjetoSubasta =
  | { clase: 'propiedad'; casilla: number }
  /** Última casa u hotel del banco: la pidió `solicitante` para `casilla`. */
  | { clase: Construccion; casilla: number; solicitante: string }

/**
 * Antes de empezar, cada quien lanza para saber el orden. `grupos` va del primer lugar al último: quienes siguen juntos
 * están empatados (al comienzo, todos) y el primer grupo de varios es el que lanza. `ronda` son sus tiradas de ahora;
 * `ultima`, lo último que sacó cada uno; `rondas`, las ya cerradas.
 */
export type FaseSorteo = { tipo: 'sorteo'; grupos: string[][]; ronda: Tiro[]; ultima: Record<string, [number, number]>; rondas: Tiro[][] }
export interface Tiro { jugador: string; dados: [number, number] }
export type FaseSubasta = { tipo: 'subasta'; objeto: ObjetoSubasta; enPie: string[]; lider: string | null; puja: number }
export type FaseDeuda = { tipo: 'deuda'; deudor: string; partes: Parte[]; motivo: Motivo }
/** `acuerdo`: la mesa decidió parar y contar. */
export type MotivoFin = 'bancarrota' | 'tiempo' | 'acuerdo'
export type FaseFin = { tipo: 'fin'; motivo: MotivoFin; ganadores: string[]; clasificacion: string[] }
/** Fases que esperan a alguien. */
export type FaseDeEspera =
  | FaseSorteo
  | { tipo: 'tirar' }
  | { tipo: 'administrar' }
  | { tipo: 'decidirCompra'; casilla: number }
  | FaseSubasta
  | FaseDeuda
  | ({ tipo: 'trato' } & Trato)
  | { tipo: 'colocar'; jugador: string; clase: Construccion }
  | FaseFin
/** Pasos pendientes que el motor resuelve solo, sin esperar a nadie. */
export type FaseAutomatica =
  | { tipo: 'avanzar'; pasos: number }
  | { tipo: 'remate'; casillas: number[] }
  | { tipo: 'pasarTurno' }
export type Fase = FaseDeEspera | FaseAutomatica

export interface Estado {
  partida: string
  version: number
  config: Config
  /** En orden de turno. */
  jugadores: Jugador[]
  /** Posición en `jugadores` de quien tiene el turno. */
  turno: number
  numeroTurno: number
  ronda: number
  dobles: number
  dados: [number, number] | null
  titulos: Record<number, Titulo>
  mazos: Record<NombreMazo, string[]>
  casasBanco: number
  hotelesBanco: number
  /** Saldo neto del banco. Banco, pozo y jugadores siempre suman cero. */
  banco: number
  pozo: number
  /** Pila: manda la última. La primera es la del turno. */
  fases: Fase[]
  siguienteTrato: number
  /** Tratos que esperan a que pase una subasta o una deuda: vuelven solos a la mesa. */
  tratosEnEspera?: Trato[]
  tiempoAgotado: boolean
  /** Quiénes salieron, en orden. */
  eliminados: string[]
}

/** Lo que el tablero anima, en orden. */
export type Evento =
  /** Empieza el sorteo de turnos. */
  | { tipo: 'sorteo'; jugadores: string[] }
  /** Los que sacaron lo mismo en el sorteo y vuelven a lanzar. */
  | { tipo: 'empate'; jugadores: string[] }
  /** Terminó el sorteo: así quedan los turnos. */
  | { tipo: 'orden'; rondas: Tiro[][]; orden: string[] }
  | { tipo: 'turno'; jugador: string }
  | { tipo: 'dados'; jugador: string; dados: [number, number]; doble: boolean; /** Es para el orden de los turnos: no mueve la ficha. */ sorteo?: true }
  | { tipo: 'mover'; jugador: string; desde: number; hasta: number; pasos: number }
  | { tipo: 'entraComisaria'; jugador: string; desde: number }
  | { tipo: 'saleComisaria'; jugador: string; como: 'dobles' | 'fianza' | 'salvoconducto' }
  | { tipo: 'tarjeta'; jugador: string; mazo: NombreMazo; tarjeta: string }
  | { tipo: 'dinero'; de: Cuenta; a: Cuenta; monto: number; motivo: Motivo }
  | { tipo: 'propiedad'; casilla: number; de: string | null; a: string | null }
  | { tipo: 'hipoteca'; casilla: number; hipotecada: boolean }
  | { tipo: 'construccion'; casilla: number; nivel: number; antes: number }
  | { tipo: 'subastaAbre'; objeto: ObjetoSubasta; enPie: string[] }
  | { tipo: 'puja'; jugador: string; monto: number }
  | { tipo: 'seRetira'; jugador: string }
  | { tipo: 'subastaCierra'; objeto: ObjetoSubasta; ganador: string | null; monto: number }
  | { tipo: 'tratoPropuesto'; trato: Trato }
  | { tipo: 'tratoCerrado'; trato: Trato; como: 'aceptado' | 'rechazado' | 'retirado' | 'anulado' }
  | { tipo: 'deuda'; deudor: string; partes: Parte[]; motivo: Motivo }
  | { tipo: 'deudaPagada'; deudor: string }
  | { tipo: 'eliminado'; jugador: string; acreedor: string | null }
  | { tipo: 'ultimaRonda' }
  | { tipo: 'fin'; ganadores: string[]; clasificacion: string[]; motivo: MotivoFin }

/** Devuelve un número en [0, 1), como `Math.random`. Siempre se inyecta. */
export type Azar = () => number

/** Lo que se puede mandar a los celulares: todo menos el orden de los mazos. */
export type Vista = Omit<Estado, 'mazos'>
