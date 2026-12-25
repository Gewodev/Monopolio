import type { Perfil } from './contrato.ts'

/** Lo que este celular recuerda para entrar más rápido: la última mesa con asiento y cómo le gusta jugar a su dueño. */
const MESA = 'perupoly.mesa', PERFIL = 'perupoly.perfil'
/** Una partida puede quedar para el día siguiente; después, ofrecerla solo confunde. */
const VALE = 24 * 60 * 60_000

function leer(clave: string): Record<string, unknown> | null {
  try {
    const d: unknown = JSON.parse(localStorage.getItem(clave) ?? 'null')
    return typeof d === 'object' && d !== null ? d as Record<string, unknown> : null
  } catch { return null }
}
function escribir(clave: string, valor: unknown): void {
  try { localStorage.setItem(clave, JSON.stringify(valor)) } catch { /* modo privado: no se recuerda */ }
}

export function recordarMesa(sala: string): void { escribir(MESA, { sala, cuando: Date.now() }) }
export function olvidarMesa(sala: string): void {
  try { if (leer(MESA)?.sala === sala) localStorage.removeItem(MESA) } catch { /* nada que borrar */ }
}
/** Código de la mesa en la que este celular tiene asiento, si es reciente. */
export function ultimaMesa(): string | null {
  const d = leer(MESA)
  return d && typeof d.sala === 'string' && /^[A-Z0-9]{4}$/.test(d.sala) && typeof d.cuando === 'number' && Date.now() - d.cuando < VALE ? d.sala : null
}

export function recordarPerfil(p: Perfil): void { escribir(PERFIL, p) }
export function perfilRecordado(): Partial<Record<keyof Perfil, string>> {
  const d = leer(PERFIL) ?? {}
  const texto = (x: unknown): string | undefined => (typeof x === 'string' ? x : undefined)
  return { nombre: texto(d.nombre)?.slice(0, 14), ficha: texto(d.ficha), color: texto(d.color), acabado: texto(d.acabado) }
}
