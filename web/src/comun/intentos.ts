/**
 * Prueba las rutas en orden y devuelve la primera que carga. La primera se intenta dos veces, por si fue un tropiezo del Wi-Fi.
 * `null` si ninguna cargó: quien llama pone su reemplazo.
 */
export async function primeraQueCargue<T>(rutas: readonly string[], cargar: (ruta: string) => Promise<T>, pausa = 700): Promise<T | null> {
  for (const [i, ruta] of [rutas[0]!, ...rutas].entries()) {
    if (i === 1) await new Promise(r => setTimeout(r, pausa))
    try {
      return await cargar(ruta)
    } catch {
      /* sigue con la siguiente */
    }
  }
  return null
}
