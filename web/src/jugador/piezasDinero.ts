/** Las piezas de un pago, de mayor a menor. Suman el monto exacto; si no caben, van las mayores y el número dice el total. */
export function piezas(monto: number, tope = 6): number[] {
  const out: number[] = []
  let resto = Math.abs(monto)
  for (const v of [200, 100, 50, 20, 10, 5, 2, 1]) while (resto >= v && out.length < tope) { out.push(v); resto -= v }
  return out
}
