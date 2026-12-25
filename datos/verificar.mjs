// Comprueba que el tablero y las tarjetas sean coherentes. Uso: node datos/verificar.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const leer = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'))
const { casillas, grupos, economia, moneda } = leer('./tablero.json')
const mazos = leer('./tarjetas.json')
const cuenta = t => casillas.filter(c => c.tipo === t).length

assert.equal(casillas.length, 36)
casillas.forEach((c, i) => assert.equal(c.id, i))
assert.deepEqual([0, 9, 18, 27].map(i => casillas[i].tipo), ['salida', 'comisaria', 'descanso', 'control'])
assert.deepEqual(['predio', 'terminal', 'servicio', 'tarjeta', 'pago'].map(cuenta), [20, 4, 2, 4, 2])
assert.equal(new Set(casillas.filter(c => c.precio).map(c => c.nombre)).size, 26, 'nombres repetidos')
for (const g of Object.keys(grupos)) {
  const n = casillas.filter(c => c.grupo === g).length
  assert.ok(n === 2 || n === 3, `grupo ${g} tiene ${n} predios`)
}
let anterior = 0
for (const p of casillas.filter(c => c.tipo === 'predio')) {
  assert.ok(grupos[p.grupo], p.nombre)
  assert.equal(p.alquiler.length, 6, p.nombre)
  assert.ok(p.alquiler.every((v, i, a) => Number.isInteger(v) && (i === 0 || v > a[i - 1])), `alquiler no creciente: ${p.nombre}`)
  assert.ok(p.precio >= anterior, `precio fuera de orden: ${p.nombre}`)
  anterior = p.precio
}
for (const c of casillas.filter(c => c.precio)) assert.equal(c.hipoteca * 2, c.precio, c.nombre)
const tipos = new Set(['irA', 'irAlMasCercano', 'mover', 'irAComisaria', 'salvoconducto', 'cobrar', 'pagar', 'reparar', 'pagarACadaUno', 'cobrarDeCadaUno'])
const ids = Object.values(mazos).flat().map(t => (assert.ok(tipos.has(t.efecto.tipo), t.id), t.id))
assert.equal(new Set(ids).size, 24)
for (const t of Object.values(mazos).flat()) if (t.efecto.tipo === 'irA') assert.ok(casillas[t.efecto.casilla], t.id)
// Lo impreso en la carta debe decir los mismos montos que el efecto
for (const t of Object.values(mazos).flat()) {
  assert.ok(t.titulo && t.cuento && t.orden, `falta texto impreso: ${t.id}`)
  const montos = [t.efecto.monto, t.efecto.casa, t.efecto.hotel].filter(Boolean)
  assert.deepEqual((t.orden.match(/S\/ (\d+)/g) ?? []).map(x => +x.slice(3)), montos, `montos distintos: ${t.id}`)
}
let resto = economia.inicial
for (const v of [...moneda.billetes, ...moneda.monedas]) resto %= v
assert.equal(resto, 0)
console.log(`Datos correctos: ${casillas.length} casillas, ${Object.keys(grupos).length} grupos, ${ids.length} tarjetas.`)
