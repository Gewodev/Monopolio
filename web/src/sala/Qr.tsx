import qrcode from 'qrcode-generator'
import type { JSX } from 'preact'

const TINTA = '#161320'

/**
 * Código QR limpio: módulos de punta redonda, ojos de esquina suaves y el rombo del logo al centro.
 * `sencillo` es para tamaños chicos: sin rombo y con módulos más grandes.
 * Usa corrección alta (30 %), margen claro completo y contraste máximo para que cualquier cámara lo lea al vuelo.
 */
export function Qr({ texto, titulo, sencillo = false }: { texto: string; titulo: string; sencillo?: boolean }) {
  const qr = qrcode(0, sencillo ? 'L' : 'H')
  qr.addData(texto)
  qr.make()
  const n = qr.getModuleCount()
  const m = n / 2
  const hueco = sencillo ? 0 : Math.max(3.4, n * 0.112)
  const enOjo = (f: number, c: number) => (f < 7 && c < 7) || (f < 7 && c >= n - 7) || (f >= n - 7 && c < 7)
  const lleno = (f: number, c: number) => f >= 0 && c >= 0 && f < n && c < n && !enOjo(f, c) && Math.max(Math.abs(f + 0.5 - m), Math.abs(c + 0.5 - m)) > hueco && qr.isDark(f, c)
  let d = ''
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) {
    if (!lleno(f, c)) continue
    const [a, b, l, r] = [lleno(f - 1, c), lleno(f + 1, c), lleno(f, c - 1), lleno(f, c + 1)]
    const q = (x: boolean) => (x ? 0 : 0.38)
    const [tl, tr, br, bl] = [q(a || l), q(a || r), q(b || r), q(b || l)]
    d += `M${c + tl} ${f}H${c + 1 - tr}Q${c + 1} ${f} ${c + 1} ${f + tr}V${f + 1 - br}Q${c + 1} ${f + 1} ${c + 1 - br} ${f + 1}H${c + bl}Q${c} ${f + 1} ${c} ${f + 1 - bl}V${f + tl}Q${c} ${f} ${c + tl} ${f}Z`
  }
  const ojo = (x: number, y: number): JSX.Element => (
    <g transform={`translate(${x} ${y})`}>
      <path fill={TINTA} fill-rule="evenodd" d="M2 0H5Q7 0 7 2V5Q7 7 5 7H2Q0 7 0 5V2Q0 0 2 0ZM2.1 1Q1 1 1 2.1V4.9Q1 6 2.1 6H4.9Q6 6 6 4.9V2.1Q6 1 4.9 1Z" />
      <rect x="2" y="2" width="3" height="3" rx=".8" fill={TINTA} />
    </g>
  )
  const lado = hueco * 2 - 0.5
  return (
    <svg class="qr" viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label={titulo}>
      <rect x="-4" y="-4" width={n + 8} height={n + 8} rx="3" fill="#fff" />
      <path d={d} fill={TINTA} />
      {ojo(0, 0)}{ojo(n - 7, 0)}{ojo(0, n - 7)}
      {!sencillo && <g transform={`translate(${m - lado / 2} ${m - lado / 2}) scale(${lado / 100})`}><path d="M50 0L100 50 50 100 0 50z" fill="#ffd21f" /><path d="M50 24L76 50 50 76 24 50z" fill={TINTA} /><path d="M50 38L62 50 50 62 38 50z" fill="#d81464" /></g>}
    </svg>
  )
}
