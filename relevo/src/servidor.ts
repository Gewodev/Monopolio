import { fileURLToPath } from 'node:url'
import { crearRelevo, direcciones } from './relevo.ts'

const puerto = Number(process.env.PUERTO ?? 8080)
const web = fileURLToPath(new URL('../../web/dist', import.meta.url))
try {
  const r = await crearRelevo({ puerto, web })
  console.log(`\n  Soles y Solares está listo.\n\n  En esta laptop:            http://localhost:${r.puerto}`)
  for (const ip of direcciones()) console.log(`  En la tablet o el celular: http://${ip}:${r.puerto}`)
  console.log('\n  Todos deben estar en el mismo Wi-Fi o hotspot. Deja esta ventana abierta mientras juegan.\n')
} catch (x) {
  if ((x as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw x
  console.error(`\n  El puerto ${puerto} ya está ocupado: quizá el juego ya está abierto en otra ventana.\n`)
  process.exitCode = 1
}
