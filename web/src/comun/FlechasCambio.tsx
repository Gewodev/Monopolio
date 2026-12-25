import './flechas.css'

/** Las dos flechas del intercambio, cada una con el color de quien entrega. Un brillo las recorre mientras se espera. */
export function FlechasCambio({ de, para, clase = '' }: { de: string; para: string; clase?: string }) {
  const ida = 'M13 25H116V15.500C116 10.500 121.500 7.500 125.700 10.500L176 41L125.700 71.500C121.500 74.500 116 71.500 116 66.500V57H13C9.500 57 7 54.500 7 51V31C7 27.500 9.500 25 13 25Z'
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
