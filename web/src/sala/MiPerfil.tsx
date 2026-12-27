import { useState } from 'preact/hooks'
import { ajustes, cambiarAjustes, puedeVibrar } from '../comun/ajustes.ts'
import { ACABADOS, COLORES, colorDe, FICHAS } from '../comun/catalogo.ts'
import type { Perfil } from '../comun/contrato.ts'
import { Icono } from '../comun/Icono.tsx'
import { perfilRecordado, recordarPerfil } from '../comun/memoria.ts'
import { Retrato } from '../comun/Retrato.tsx'

/** Cómo juego yo en este aparato: se guarda aquí y ya viene puesto al entrar a cualquier mesa. */
export function perfilPropio(): Perfil {
  const p = perfilRecordado()
  return {
    nombre: p.nombre ?? '', ficha: FICHAS.find(f => f.id === p.ficha)?.id ?? FICHAS[0]!.id, color: COLORES.find(c => c.id === p.color)?.id ?? COLORES[0]!.id,
    acabado: ACABADOS.find(a => a.id === p.acabado)?.id ?? 'pintado',
  }
}

export function Configuracion({ perfil, alCambiar, alCerrar, alCreditos }: { perfil: Perfil; alCambiar: (p: Perfil) => void; alCerrar: () => void; alCreditos: () => void }) {
  const [nombre, setNombre] = useState(perfil.nombre), a = ajustes.value
  const poner = (c: Partial<Perfil>) => { const p = { ...perfil, nombre: nombre.trim(), ...c }; recordarPerfil(p); alCambiar(p) }
  const llaves = [
    ['Sonido', a.sonido, (v: boolean) => cambiarAjustes({ sonido: v })],
    ...(puedeVibrar ? [['Vibración', a.vibracion, (v: boolean) => cambiarAjustes({ vibracion: v })] as const] : []),
    ['Menos movimiento', a.movimiento, (v: boolean) => cambiarAjustes({ movimiento: v })],
    ['Letra más grande', a.textoGrande, (v: boolean) => cambiarAjustes({ textoGrande: v })],
  ] as const
  const c = colorDe(perfil.color)
  return (
    <div class="velo velo-config" onClick={e => e.target === e.currentTarget && alCerrar()}>
      <section class="config" role="dialog" aria-modal="true" aria-label="Configuración" style={{ '--c': c.hex, '--t': c.tinta }}>
        <header><h2>Configuración</h2><button type="button" class="volver-modo" aria-label="Cerrar" onClick={alCerrar}><Icono nombre="cerrar" tam={22} /></button></header>
        <div class="config-yo"><Retrato ficha={perfil.ficha} acabado={perfil.acabado} color={perfil.color} />
          <label><span>Tu nombre</span><input value={nombre} maxLength={14} autocomplete="given-name" autocapitalize="words" enterkeyhint="done" placeholder="Como te dicen en la mesa"
            onInput={e => { setNombre(e.currentTarget.value); poner({ nombre: e.currentTarget.value.trim() }) }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} /></label></div>
        <div class="config-fichas" role="radiogroup" aria-label="Tu ficha">{FICHAS.map(f => <button key={f.id} type="button" role="radio" aria-checked={perfil.ficha === f.id} aria-label={f.nombre} onClick={() => poner({ ficha: f.id })}><Retrato ficha={f.id} acabado="pintado" color={perfil.color} /></button>)}</div>
        <div class="config-colores" role="radiogroup" aria-label="Tu color">{COLORES.map(x => <button key={x.id} type="button" role="radio" aria-checked={perfil.color === x.id} aria-label={x.nombre} style={{ background: x.hex }} onClick={() => poner({ color: x.id })} />)}</div>
        <div class="config-acabados" role="radiogroup" aria-label="Acabado">{ACABADOS.map(x => <button key={x.id} type="button" role="radio" aria-checked={perfil.acabado === x.id} onClick={() => poner({ acabado: x.id })}>{x.nombre}</button>)}</div>
        <div class="config-llaves">{llaves.map(([t, si, cambiar]) => <label key={t}><span>{t}</span><input type="checkbox" role="switch" class="llave" checked={si} onChange={e => cambiar(e.currentTarget.checked)} /></label>)}</div>
        <p>Se guarda en este aparato. Si alguien ya tiene tu ficha o tu color en la mesa, te toca otro libre.</p>
        <button type="button" class="enlace" onClick={alCreditos}>Créditos</button>
      </section>
    </div>
  )
}
