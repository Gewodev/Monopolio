import qrcode from 'qrcode-generator'
import type { JSX } from 'preact'

const TINTA = '#14213a'
/** Sombrero del Chuto en un lienzo de 100 × 100, para el centro del código. */
const SOMBRERO = `<path d="M24 58C20 26 32 14 50 14S80 26 76 58z" fill="#2a2940"/><path d="M23 54C40 62 60 62 77 54L76 46C60 53 40 53 24 46z" fill="#e5323f"/><path d="M24 47C40 54 60 54 76 47V41C60 48 40 48 24 41z" fill="#ffc42e"/><path d="M24 42C40 49 60 49 76 42V37C60 43 40 43 24 37z" fill="#18b5b0"/><path d="M4 60C4 52 14 51 24 53C40 59 60 59 76 53C86 51 96 52 96 60C96 70 74 74 50 74S4 70 4 60z" fill="#2a2940"/>`

/**
 * Código QR limpio: módulos de punta redonda, ojos de esquina suaves y el sombrero al centro.
 * Usa corrección alta (30 %), margen claro completo y contraste máximo para que cualquier cámara lo lea al vuelo.
 */
export function Qr({ texto, titulo }: { texto: string; titulo: string }) {
  const qr = qrcode(0, 'H')
  qr.addData(texto)
  qr.make()
  const n = qr.getModuleCount()
  const m = n / 2
  const hueco = Math.max(3.4, n * 0.112)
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
      <rect x={m - lado / 2} y={m - lado / 2} width={lado} height={lado} rx={lado * 0.26} fill="#ffc42e" />
      <g transform={`translate(${m - lado * 0.44} ${m - lado * 0.4}) scale(${(lado * 0.88) / 100})`} dangerouslySetInnerHTML={{ __html: SOMBRERO }} />
    </svg>
  )
}
