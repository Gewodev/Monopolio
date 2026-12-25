# PERUPOLY

Juego de mesa digital, original, de compra y alquiler de propiedades en el Perú. Una pantalla grande es el tablero 3D y el celular de cada jugador es su billetera. Se entra con un QR o un código. De 2 a 8 jugadores.

```
sh herramientas/preparar-nube.sh   # o: pnpm install --frozen-lockfile
pnpm test
pnpm typecheck
pnpm build
pnpm start                         # http://localhost:8080
```

Node 22 o superior y pnpm 12. En Windows basta con doble clic en `JUGAR.cmd`.

| Carpeta | Qué hay |
|---|---|
| `datos/` | Casillas, precios y tarjetas |
| `motor/` | Reglas en TypeScript puro |
| `web/` | Tablero 3D y celular (Vite, Preact, Three.js) |
| `relevo/` | Servidor local que conecta los aparatos |
| `nube/` | El mismo servidor para Cloudflare |
| `arte/` | Modelos de Blender, imprenta, fotos y mapa |
| `docs/` | Diseño, reglas y especificación visual |

Cómo jugar: [COMO-JUGAR.md](COMO-JUGAR.md). Las fotos son de Wikimedia Commons con licencia libre; autor y licencia de cada una están en [creditos.json](web/public/impreso/creditos.json). Proyecto independiente, sin relación con Hasbro ni con Monopoly.
