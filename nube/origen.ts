/** Una casa con IPv6 tiene un bloque /64 entero: se cuenta como un solo origen, igual que una IPv4. */
export function origenDe(ip: string): string {
  if (!ip.includes(':')) return ip
  const [cabeza = '', cola] = ip.toLowerCase().split('::')
  const antes = cabeza ? cabeza.split(':') : []
  const despues = cola ? cola.split(':') : []
  const ceros = cola === undefined ? [] : Array<string>(Math.max(0, 8 - antes.length - despues.length)).fill('0')
  return [...antes, ...ceros, ...despues].slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':')
}
