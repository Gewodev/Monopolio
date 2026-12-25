import './flechas.css'

/** Las dos flechas del intercambio, cada una con el color de quien entrega. Un brillo las recorre mientras se espera. */
export function FlechasCambio({ de, para, clase = '' }: { de: string; para: string; clase?: string }) {
  const ida = 'M4 63C34 24 100 6 150 33L158 16L187 63L132 69L141 52C98 31 45 39 4 63Z'
  return (
    <svg class={`flechas ${clase}`} viewBox="0 0 192 152" aria-hidden="true">
      <defs><clipPath id="flecha-cambio"><path d={ida} /></clipPath></defs>
      {[de, para].map((color, i) => (
        <g key={i} transform={i ? 'rotate(180 96 76)' : undefined}>
          <g class="flecha-una">
            <path d={ida} fill={color} />
            <g clip-path="url(#flecha-cambio)"><path class="flecha-brillo" d="M-44 0H-22L-36 76H-58Z" /></g>
          </g>
        </g>
      ))}
    </svg>
  )
}
