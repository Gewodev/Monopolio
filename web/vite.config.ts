import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

// En desarrollo la página sale de Vite y los mensajes pasan al relevo (pnpm --filter @soles/relevo start).
export default defineConfig({
  plugins: [preact()],
  server: { port: 5173, proxy: { '/ws': { target: 'ws://localhost:8080', ws: true } } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    // El motor 3D va aparte: el celular solo lo baja cuando muestra una ficha o la maqueta.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'tres', test: /node_modules[\\/]three/ }, { name: 'reglas', test: /(node_modules[\\/]zod|motor[\\/]src|datos[\\/])/ }] } } },
  },
  test: { include: ['pruebas/**/*.test.ts'] },
} as Parameters<typeof defineConfig>[0])
