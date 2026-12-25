import { casaSvg, hotelSvg } from '../arte/obras.ts'

const pieza = (svg: string) => ({ alto = 20 }: { alto?: number }) =>
  <span class="obra-pieza" style={{ '--alto': `${alto}px` }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
export const Casa = pieza(casaSvg)
export const Hotel = pieza(hotelSvg)
