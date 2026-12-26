import type { ReadonlySignal } from '@preact/signals'
import type { Accion, Config, Estado, Evento, NombreMazo, Opcion, Solicitud, Trato, Vista } from '@soles/motor'

/** Contrato entre el tablero (anfitrión), los celulares y la escena 3D. Cambiarlo afecta a todos. */

export type Acabado = 'pintado' | 'oro' | 'plata'

export interface Asiento {
  id: string
  nombre: string
  ficha: string
  /** Uno de `COLORES`. Único en la mesa: identifica al jugador en todas partes. */
  color: string
  acabado: Acabado
  conectado: boolean
  /** Solo en línea: lo juega el servidor. */
  auto?: true
}
export interface Perfil { nombre: string; ficha: string; color: string; acabado: Acabado }

export interface InfoSala {
  sala: string
  partida: string | null
  etapa: 'sala' | 'jugando' | 'fin'
  asientos: Asiento[]
  config: Config
  pausada: boolean
  /** Solo en línea: el asiento que manda en la sala. En una mesa de casa manda la pantalla grande. */
  anfitrion?: string | null
  /** Solo en línea: partidas ganadas en esta sala, por asiento. */
  victorias?: Record<string, number>
  /** Solo en línea: a quien se espera sin conexión y cuánto falta para que el juego decida por esa persona. */
  ausente?: { quien: string; quedan: number }
}

/** Lo que puede pedir el anfitrión de una sala en línea. `abandonar` es de cualquiera, y solo sobre sí mismo. */
export type Mando =
  | { que: 'configurar'; cambios: Partial<Config> }
  /** `sumar` sienta a un jugador automático en un lugar libre. */
  | { que: 'sumar' | 'empezar' | 'acabar' | 'otra' | 'abandonar' }
  | { que: 'pausar'; si: boolean }
  /** `jugarPor` hace la jugada prudente de un ausente; `retirar` lo saca de la partida; `sacar`, de la sala; `ceder` le pasa el mando. */
  | { que: 'jugarPor' | 'retirar' | 'sacar' | 'ceder'; asiento: string }

/** Cómo soltó los dados el celular. Solo cambia la trayectoria en el tablero, nunca el resultado. */
export interface Gesto {
  /** De 0 a 1. */
  fuerza: number
  /** Grados de -40 a 40; positivo es hacia la derecha. */
  angulo: number
}

/** Lo que manda un celular. El tablero nunca confía en ello: sabe quién es por la conexión. */
export type DelCelular =
  | { t: 'hola'; clave?: string }
  | ({ t: 'entrar' } & Perfil)
  | ({ t: 'perfil' } & Partial<Perfil>)
  | { t: 'retomar'; asiento: string; pin: string }
  | { t: 'salir' }
  | { t: 'jugada'; s: Omit<Solicitud, 'jugador'>; gesto?: Gesto }
  /** Solo en una sala en línea; un tablero de casa lo ignora. */
  | { t: 'mando'; m: Mando }
  /** Una frase de `comun/saludos.ts`, por su número. Solo en línea. */
  | { t: 'saludo'; i: number }

/** Lo que recibe un celular. Los de la última línea los manda el relevo, no el tablero. */
export type AlCelular =
  | { t: 'sala'; info: InfoSala }
  /** Durante la partida: cambió quién está conectado, la pausa o un perfil. No toca la jugada en curso. */
  | { t: 'mesa'; info: InfoSala }
  /** El reloj de la decisión arrancó con `quedan` milisegundos, o se detuvo (`null`). */
  | { t: 'reloj'; quedan: number | null }
  /** La clave guardada en el celular ya no vale en esta mesa: hay que entrar de nuevo. */
  | { t: 'sinAsiento'; motivo?: string }
  /** Ya tiene asiento. La clave se guarda en el celular para volver a entrar. */
  | { t: 'bienvenido'; asiento: string; clave: string; pin: string }
  | { t: 'noEntra'; motivo: string; campo?: 'nombre' | 'ficha' | 'color' | 'pin' }
  | {
      t: 'estado'
      vista: Vista
      opciones: Opcion[]
      /** A quiénes se espera. */
      esperando: string[]
      /** Milisegundos que quedan para decidir; `null` si no hay límite. */
      quedan: number | null
      /** Lo ocurrido desde el estado anterior, para avisos y movimientos de dinero. */
      eventos: Evento[]
    }
  /** El tablero está animando una jugada; el nuevo estado llega cuando termina. */
  | { t: 'animando'; jugador: string; /** Es la escena del final: se acabó, pero todavía no se dice quién ganó. */ fin?: true; /** Antes del turno siguiente, el tablero cuenta un cambio: «¡Alto!». */ alto?: true }
  /** La carta que sacaste está saliendo del mazo en el tablero; el estado llega cuando se termina de leer. */
  | { t: 'carta'; mazo: NombreMazo; tarjeta: string }
  | { t: 'respuesta'; id: string; ok: boolean; error?: string }
  | { t: 'fuera'; motivo: string }
  /** Solo en línea: por qué no se cumplió lo que pidió el anfitrión. */
  | { t: 'mandoNo'; motivo: string }
  | { t: 'saludo'; de: string; i: number }
  | { t: 'conectado' | 'sinTablero' | 'salaNoExiste' | 'lleno' | 'pulso' }

export type AlSacar = (jugador: string, mazo: NombreMazo, tarjeta: string) => void

/** Lo que el anfitrión necesita de la escena 3D. */
export interface Animador {
  /** Cómo lanzó los dados un jugador; llega justo antes de animar esa tirada. */
  gesto?(jugador: string, gesto: Gesto): void
  /** Pone la escena en este estado sin animar (al cargar o tras un error). */
  poner(estado: Estado, asientos: Asiento[]): void
  /**
   * Anima lo ocurrido y termina cuando el tablero ya muestra `despues`. Nunca debe rechazar.
   * `alLlegar` se llama una vez, cuando ya se vio el resultado (terminó el último de dados, mover, tarjeta o entraComisaria):
   * los celulares siguen desde ahí sin esperar los billetes ni las cartas que faltan. Sin esa llamada, esperan al final.
   * `alSacar` avisa que una carta deja el mazo: su dueño la ve en el celular al mismo tiempo.
   */
  animar(eventos: Evento[], despues: Estado, asientos: Asiento[], alLlegar?: () => void, alSacar?: AlSacar): Promise<void>
}

export type EstadoConexion = 'conectando' | 'lista' | 'caida'

/** El tablero visto por su interfaz. Lo implementa `tablero/anfitrion.ts`; el azar, el reloj y el guardado viven ahí. */
export interface MesaTablero {
  readonly conexion: ReadonlySignal<EstadoConexion>
  readonly info: ReadonlySignal<InfoSala>
  readonly estado: ReadonlySignal<Estado | null>
  /** Direcciones completas para el QR, la mejor primero: `http://192.168.1.5:8080/jugar?s=ABCD`. */
  readonly enlaces: ReadonlySignal<string[]>
  /** PIN de cada asiento, para que el anfitrión se lo recuerde a quien lo olvidó. */
  readonly pines: ReadonlySignal<Record<string, string>>
  /** A quien se espera y no está conectado; la partida queda detenida hasta que vuelva o se decida. */
  readonly ausentes: ReadonlySignal<string[]>
  /** Hora (`Date.now()`) en que vence la decisión actual y en que vence la partida. */
  readonly limites: ReadonlySignal<{ decision: number | null; partida: number | null }>
  readonly animando: ReadonlySignal<boolean>
  /** El estado hasta donde llegó la animación: lo que ya puede contarse en pantalla sin adelantar el resultado. */
  readonly mostrado: ReadonlySignal<Estado | null>
  /** De quién es el turno según lo que ya ven los celulares: así las dos pantallas lo dicen a la vez. */
  readonly turno: ReadonlySignal<string | null>
  /** Tratos aceptados mientras jugaba otro. Llegan al terminar ese turno; el siguiente no empieza hasta que se cuentan. */
  readonly porContar: ReadonlySignal<Trato[]>
  /** Ese trato ya se contó. */
  contado(trato: number): void
  usarAnimador(a: Animador): void
  configurar(cambios: Partial<Config>): void
  /** Quita de la sala a alguien antes de empezar. */
  sacarDeSala(asiento: string): void
  /** Devuelve el motivo si no se puede. */
  empezar(): string | null
  pausar(si: boolean): void
  /** Juega la opción prudente por alguien ausente, solo esta vez. */
  jugarPor(asiento: string): void
  /** Lo saca de la partida; sus bienes siguen la regla de bancarrota. */
  retirar(asiento: string): void
  /** Desconecta el celular que usa ese asiento y le cambia el código: para cuando no lo tiene su dueño. */
  liberar(asiento: string): void
  /** Para aquí y cuenta: gana el mayor patrimonio de este momento. */
  acabar(): void
  /** Cierra la partida actual y vuelve a la sala con la misma gente. */
  otraPartida(): void
  cerrar(): void
}

/** El celular visto por su interfaz. Lo implementa `comun/red.ts`. */
export interface MesaCelular {
  /** Además de la conexión: la sala no existe, está llena, o me sacaron. */
  readonly conexion: ReadonlySignal<EstadoConexion | 'sinTablero' | 'salaNoExiste' | 'lleno' | 'fuera'>
  /**
   * Por qué no se puede jugar todavía: `codigo`, no hay mesa con ese código; `cerrado`, tengo asiento pero la pantalla
   * grande no está abierta; `continuar`, está abierta y falta tocar «Continuar»; `terminada`, cerrada y la partida ya había acabado.
   * En todos los casos sigue buscando y entra solo cuando aparece.
   */
  readonly espera: ReadonlySignal<'codigo' | 'cerrado' | 'continuar' | 'terminada' | null>
  /** Por qué quedé fuera o perdí mi asiento, en palabras para mostrar; `null` si me fui yo. */
  readonly motivoFuera: ReadonlySignal<string | null>
  readonly info: ReadonlySignal<InfoSala | null>
  /** Mi asiento, o `null` si todavía no entro. */
  readonly yo: ReadonlySignal<string | null>
  readonly pin: ReadonlySignal<string | null>
  readonly vista: ReadonlySignal<Vista | null>
  readonly opciones: ReadonlySignal<Opcion[]>
  readonly esperando: ReadonlySignal<string[]>
  /** Hora local en que vence la decisión. */
  readonly vence: ReadonlySignal<number | null>
  /** El tablero está mostrando la jugada de alguien. */
  readonly animando: ReadonlySignal<string | null>
  /** Cartas de mazo que ya vi salir en esta jugada, antes de que llegue su estado. */
  readonly sacadas: ReadonlySignal<readonly { mazo: NombreMazo; tarjeta: string }[]>
  /** La pantalla grande está contando el final y todavía no se sabe quién ganó. */
  readonly acabando: ReadonlySignal<boolean>
  /** La pantalla grande cuenta un cambio («¡Alto!»): el turno siguiente empieza al terminar. */
  readonly contando: ReadonlySignal<boolean>
  /** Hay una jugada mía viajando: los botones deben quedar en espera. */
  readonly enviando: ReadonlySignal<boolean>
  alPasar(cb: (eventos: Evento[], vista: Vista) => void): () => void
  entrar(p: Perfil): Promise<{ ok: true } | { ok: false; motivo: string; campo?: string }>
  perfil(p: Partial<Perfil>): Promise<{ ok: true } | { ok: false; motivo: string; campo?: string }>
  retomar(asiento: string, pin: string): Promise<{ ok: true } | { ok: false; motivo: string; campo?: string }>
  jugar(a: Accion, gesto?: Gesto): Promise<{ ok: boolean; error?: string }>
  /** Pide algo como anfitrión de una sala en línea. Lo que cambie llega por `info` o `vista`; si no se puede, por `alNegar`. */
  mandar(m: Mando): void
  alNegar(cb: (motivo: string) => void): () => void
  /** Dice una frase a toda la sala en línea. */
  saludar(i: number): void
  alSaludar(cb: (de: string, i: number) => void): () => void
  /** En la sala deja el asiento libre. En plena partida solo se desconecta: con `reintentar` se vuelve sin PIN. */
  salir(): void
  /** Vuelve a conectar ya mismo, sin recargar ni perder lo que se estaba armando. */
  reintentar(): void
  cerrar(): void
}

export type { Accion, Config, Estado, Evento, Opcion, Trato, Vista }
