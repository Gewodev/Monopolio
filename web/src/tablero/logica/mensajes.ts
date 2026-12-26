import { esquemaSolicitud } from '@soles/motor'
import { z } from 'zod'
import type { DelCelular } from '../../comun/contrato.ts'

const acabado = z.enum(['pintado', 'oro', 'plata'])

const gesto = z.strictObject({ fuerza: z.number().min(0).max(1), angulo: z.number().min(-40).max(40) })

/** Todo lo que puede llegar de un celular. Lo que no encaja se descarta sin tocar la partida. */
const esquemaDelCelular = z.discriminatedUnion('t', [
  z.strictObject({ t: z.literal('hola'), clave: z.string().max(128).optional() }),
  z.strictObject({
    t: z.literal('entrar'),
    nombre: z.string().max(80),
    ficha: z.string().max(40),
    color: z.string().max(40),
    acabado,
  }),
  z.strictObject({
    t: z.literal('perfil'),
    nombre: z.string().max(80).optional(),
    ficha: z.string().max(40).optional(),
    color: z.string().max(40).optional(),
    acabado: acabado.optional(),
  }),
  z.strictObject({ t: z.literal('retomar'), asiento: z.string().max(32), pin: z.string().max(8) }),
  z.strictObject({ t: z.literal('salir') }),
  z.strictObject({ t: z.literal('jugada'), s: esquemaSolicitud.omit({ jugador: true }), gesto: gesto.optional() }),
])

/** Devuelve el mensaje ya validado, o `null` si no es algo que el tablero entienda. */
export function leerDelCelular(crudo: unknown): Exclude<DelCelular, { t: 'mando' | 'saludo' }> | null {
  const leido = esquemaDelCelular.safeParse(crudo)
  return leido.success ? leido.data : null
}

const largo = (s: string): number => [...s].length

/** Clave para comparar nombres sin distinguir mayúsculas, espacios ni tildes. */
export function claveNombre(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export type RevisionNombre = { ok: true; nombre: string } | { ok: false; motivo: string }

/** Un nombre de 1 a 14 caracteres, limpio y único en la mesa. */
export function revisarNombre(crudo: string, otros: readonly string[]): RevisionNombre {
  const nombre = crudo.normalize('NFC').replace(/\s+/g, ' ').trim()
  if (nombre.length === 0) return { ok: false, motivo: 'Escribe tu nombre.' }
  if (largo(nombre) > 14) return { ok: false, motivo: 'El nombre puede tener hasta 14 letras.' }
  if (!/^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(nombre))
    return { ok: false, motivo: 'Usa solo letras, números, espacios, punto, apóstrofe o guion.' }
  const clave = claveNombre(nombre)
  if (otros.some(o => claveNombre(o) === clave)) return { ok: false, motivo: 'Ese nombre ya lo usa alguien en la mesa.' }
  return { ok: true, nombre }
}
