import { z } from 'zod'

const casilla = z.int().min(0).max(35)
const monto = z.int().min(0).max(1_000_000)
const idTrato = z.int().min(1)
const lote = z.strictObject({
  dinero: monto,
  casillas: z.array(casilla).max(26),
  salvoconductos: z.int().min(0).max(2),
})
const grupo = z.enum(['desierto', 'norte', 'selva', 'centro', 'altiplano', 'misti', 'imperial', 'capital'])

/** Todo lo que un celular puede pedir. Lo que no encaje aquí se descarta sin tocar la partida. */
export const esquemaAccion = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('tirar') }),
  z.strictObject({ tipo: z.literal('pagarFianza') }),
  z.strictObject({ tipo: z.literal('usarSalvoconducto') }),
  z.strictObject({ tipo: z.literal('comprar') }),
  z.strictObject({ tipo: z.literal('rechazarCompra') }),
  z.strictObject({ tipo: z.literal('pujar'), monto }),
  z.strictObject({ tipo: z.literal('retirarse') }),
  z.strictObject({ tipo: z.literal('construir'), casilla }),
  z.strictObject({ tipo: z.literal('colocar'), casilla }),
  z.strictObject({ tipo: z.literal('venderConstruccion'), casilla }),
  z.strictObject({ tipo: z.literal('venderGrupo'), grupo }),
  z.strictObject({ tipo: z.literal('bajarGrupo'), grupo }),
  z.strictObject({ tipo: z.literal('hipotecar'), casilla }),
  z.strictObject({ tipo: z.literal('levantarHipoteca'), casilla }),
  z.strictObject({ tipo: z.literal('permitirTratos') }),
  z.strictObject({ tipo: z.literal('proponerTrato'), para: z.string().max(64), doy: lote, recibo: lote }),
  z.strictObject({ tipo: z.literal('contraofertar'), trato: idTrato, doy: lote, recibo: lote }),
  z.strictObject({ tipo: z.literal('aceptarTrato'), trato: idTrato }),
  z.strictObject({ tipo: z.literal('rechazarTrato'), trato: idTrato }),
  z.strictObject({ tipo: z.literal('retirarTrato'), trato: idTrato }),
  z.strictObject({ tipo: z.literal('pagarDeuda') }),
  z.strictObject({ tipo: z.literal('declararBancarrota') }),
  z.strictObject({ tipo: z.literal('terminarTurno') }),
])
export type Accion = z.infer<typeof esquemaAccion>

export const esquemaSolicitud = z.strictObject({
  partida: z.string().max(64),
  /** Lo crea el celular. Un reenvío repite el mismo. */
  id: z.string().min(1).max(64),
  jugador: z.string().max(64),
  /** Versión del estado que el celular tenía a la vista. */
  version: z.int().min(0),
  accion: esquemaAccion,
})
export type Solicitud = z.infer<typeof esquemaSolicitud>
