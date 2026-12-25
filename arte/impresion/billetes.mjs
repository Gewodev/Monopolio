// Los billetes del juego: 100 × 50 mm a 14 px por mm. Un color plano, una tinta oscura y el lugar y el retrato grabados a líneas.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { huancaSvg } from '../../web/src/arte/huancas.ts'
import { RAIZ, tablero } from './estilo.mjs'

export const ANCHO = 1400, ALTO = 700
const mm = n => n * 14
/** `campo` es el color del billete; `tinta`, lo impreso; `papel`, las luces; `hilo`, el segundo color de la faja. `foto`: casilla, centro en % y zoom. */
const BILLETES = {
  200: { campo: '#f2bb3a', tinta: '#4a2f05', papel: '#fff0c4', hilo: '#c8461c', foto: [24, 74, 50, 1], quien: 'ella', letra: 'Doscientos' },
  100: { campo: '#7fb0ee', tinta: '#0f2a60', papel: '#e2eefe', hilo: '#e8b32c', foto: [29, 62, 50, 1], quien: 'el', letra: 'Cien' },
  50: { campo: '#f39c5c', tinta: '#5f2304', papel: '#ffe7d3', hilo: '#1c8a80', foto: [14, 15, 80, 1.3], quien: 'ella', letra: 'Cincuenta' },
  20: { campo: '#7ccb95', tinta: '#0a4022', papel: '#e0f7e6', hilo: '#e8b32c', foto: [31, 62, 50, 1], quien: 'el', letra: 'Veinte' },
  10: { campo: '#f394b4', tinta: '#5e0a30', papel: '#ffe6ee', hilo: '#f0a32e', foto: [8, 0, 60, 1], quien: 'ella', letra: 'Diez' },
}
export const VALORES = Object.keys(BILLETES).map(Number)

const camino = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')
/** Roseta de seguridad: la misma onda cerrada, girada paso a paso. */
const roseta = (cx, cy, r, color) => [[1, 12, 0.07], [0.8, 16, 0.09], [0.58, 12, 0.13]].map(([k, picos, fondo]) => Array.from({ length: 9 }, (_, j) => `<path d="${camino(360, t => {
  const a = t * Math.PI * 2, q = r * k * (1 + fondo * Math.sin(a * picos + (j * Math.PI * 2) / 9))
  return [cx + q * 1.28 * Math.cos(a), cy + q * Math.sin(a)]
})}"/>`).join('')).join('').replace(/^/, `<g fill="none" stroke="${color}" stroke-width="1.7">`) + '</g>'
/** Líneas finas que cruzan el campo y se juntan sin tocarse. */
const ondas = color => `<g fill="none" stroke="${color}" stroke-width="1.5">${Array.from({ length: 34 }, (_, j) => `<path d="${camino(140, t => {
  const u = (j - 16.5) / 16.5
  return [t * ANCHO, ALTO / 2 + u * (250 + 110 * Math.cos(t * 9)) + 26 * Math.sin(t * 13 + u * 2.4)]
})}"/>`).join('')}</g>`
/** Faja tejida del canto: rombos enteros, de borde a borde. */
function faja(x, y, w, h, { tinta, papel, hilo }) {
  const n = 8, p = h / n, c = x + w / 2
  const rombo = (k, cy, color) => `<path d="M${c} ${cy - (p / 2) * k}L${c + (w / 2 - 10) * k} ${cy}L${c} ${cy + (p / 2) * k}L${c - (w / 2 - 10) * k} ${cy}z" fill="${color}"/>`
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${tinta}"/>${Array.from({ length: n }, (_, i) => { const cy = y + p * (i + 0.5); return rombo(0.94, cy, papel) + rombo(0.64, cy, tinta) + rombo(0.36, cy, hilo) }).join('')}`
}

const datos = (tipo, b) => `data:${tipo};base64,${Buffer.from(b).toString('base64')}`
const fotoDe = id => datos('image/jpeg', readFileSync(join(RAIZ, 'arte/fotos/elegidas', `${String(id).padStart(2, '0')}.jpg`)))
const lienzo = (x, y, w, h, op) => `<canvas class="a grabado ${op.retrato ? 'troquel' : ''}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;--papel:${op.papel}" width="${w * 2}" height="${h * 2}" data-op='${JSON.stringify(op)}'></canvas>`

/** Graba en la página cada `<canvas class="grabado">`: el tono de la imagen pasa a ser el grosor de una línea. Se graba al doble y se reduce. */
export const GRABAR = `<script>(()=>{
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
for(const c of document.querySelectorAll('.grabado')){const o=JSON.parse(c.dataset.op),im=new Image();im.onload=()=>{
  const W=c.width,H=c.height,g=c.getContext('2d',{willReadFrequently:true});
  if(o.retrato)g.drawImage(im,0,0,W,H);else{const e=Math.max(W/im.width,H/im.height)*o.zoom,w=W/e,h=H/e;
    g.drawImage(im,Math.min(Math.max(im.width*o.x/100-w/2,0),im.width-w),Math.min(Math.max(im.height*o.y/100-h/2,0),im.height-h),w,h,0,0,W,H)}
  const d=g.getImageData(0,0,W,H),p=d.data,N=W*H,L=new Float32Array(N);
  for(let i=0;i<N;i++)L[i]=(.3*p[4*i]+.59*p[4*i+1]+.11*p[4*i+2])/255;
  if(!o.retrato){ // reparte los tonos: la mitad por igualación, para que ninguna foto salga apagada
    const q=new Float32Array(256);for(const v of L)q[v*255|0]++;let s=0;for(let i=0;i<256;i++){s+=q[i];q[i]=s/N}
    for(let i=0;i<N;i++)L[i]=.55*q[L[i]*255|0]+.45*L[i]}
  const T=rgb(o.tinta),P=rgb(o.papel),per=o.periodo,liso=(a,b,v)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v)};
  const A=new Uint8Array(N);for(let i=0;i<N;i++)A[i]=p[4*i+3]>128?1:0;
  const canto=(x,y)=>[[8,0],[-8,0],[0,-8],[6,-6],[-6,-6],[6,6],[-6,6]].some(([j,k])=>{const X=x+j,Y=y+k;return X>=0&&X<W&&Y>=0&&Y<H&&!A[Y*W+X]});
  const rasgo=(x,y,t,s)=>[[5,0],[-5,0],[0,-5],[0,5]].some(([j,k])=>{const X=x+j,Y=y+k,i=Y*W+X;return X>=0&&X<W&&Y>=0&&Y<H&&A[i]&&(L[i]-t)*s>(s>0?.13:.08)});
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,t=L[i];
    const cubre=(u,k)=>{const f=Math.abs((((u/per)%1)+1)%1-.5)*2;return Math.min(1,Math.max(0,(k*1.18-f)*per/2+.5))*(k>.02?1:0)};
    let k=1-(o.retrato?t:.06+.94*t),v;const u=y+14*Math.sin(x/190)+x*.16;
    if(o.retrato)k=k>.57?1:.1+k*.5;
    v=cubre(u,k);if(k>.62)v=Math.max(v,cubre(x*.9-y*.55,(k-.62)*2));
    const a=p[4*i+3]/255;
    const m=o.entra?liso(0,o.entra,x):1;if(m<1)v=cubre(u,k*m);
    if(o.retrato&&a>.5){if(canto(x,y)||rasgo(x,y,t,1))v=1;else if(t>.27&&t<.43&&rasgo(x,y,t,-1))v=0}
    p[4*i]=P[0]+(T[0]-P[0])*v;p[4*i+1]=P[1]+(T[1]-P[1])*v;p[4*i+2]=P[2]+(T[2]-P[2])*v;p[4*i+3]=255*(m<1?Math.max(v,m*a):a)}
  g.putImageData(d,0,0)};im.src=document.getElementById(o.de).textContent}
})()</script>`

export function billete(v) {
  const b = BILLETES[v], { campo, tinta, papel } = b
  const F = mm(2.4), CX = mm(27.6), CY = mm(23.6)
  const [id, x, y, zoom] = b.foto
  const texto = (t, px, py, tam, op = '') => `<b class="a" style="left:${px}px;top:${py}px;font:800 ${tam}px/1 'Figtree Variable';color:${tinta};white-space:nowrap;${op}">${t}</b>`
  const numero = tam => `font:900 ${tam}px/.74 'Archivo Variable';letter-spacing:-.035em;color:${tinta};padding-top:.02em`
  const fx = mm(50), fw = ANCHO - F - fx, fh = ALTO - 2 * F
  const rw = mm(33), rx = mm(43.6), ry = mm(7.85)
  const retrato = huancaSvg('retrato', { quien: b.quien, vista: '90 44 420 506' }).replace('<svg ', '<svg width="1050" height="1265" ')
  return `<style>.troquel{filter:${[[5, 0], [-5, 0], [0, -5], [0, 5]].map(([i, j]) => `drop-shadow(${i}px ${j}px 0 var(--papel))`).join(' ')}}</style><i id="f${v}" hidden>${fotoDe(id)}</i><i id="r${v}" hidden>${datos('image/svg+xml', retrato)}</i>
    <div class="a" style="inset:0;background:${papel}"></div>
    <div class="a" style="inset:${F}px;background:${campo};overflow:hidden"><svg class="a" style="left:${-F}px;top:${-F}px" width="${ANCHO}" height="${ALTO}"><g opacity=".3">${ondas(tinta)}</g><ellipse cx="${CX}" cy="${CY}" rx="${mm(17)}" ry="${mm(13.2)}" fill="${campo}"/><g opacity=".42">${roseta(CX, CY, mm(12.6), tinta)}</g></svg></div>
    ${lienzo(fx, F, fw, fh, { de: `f${v}`, x, y, zoom, tinta, papel, periodo: 12, entra: mm(24) })}
    <svg class="a" style="left:0;top:0" width="${ANCHO}" height="${ALTO}">${faja(F, F, mm(6.4), fh, b)}</svg>
    ${lienzo(rx, ry, rw, ALTO - F - ry, { de: `r${v}`, retrato: 1, tinta, papel, periodo: 12 })}
    ${texto('Banco Perupoly', mm(11.6), mm(5), mm(3.5))}
    <b class="a" data-ajusta="${mm(29.5)}" style="left:${CX - mm(18)}px;width:${mm(36)}px;text-align:center;top:${CY - mm(7.7)}px;${numero(mm(20.5))};font-stretch:${v >= 100 ? 78 : 104}%;-webkit-text-stroke:${mm(0.9)}px ${campo};paint-order:stroke fill">${v}</b>
    ${texto(`${b.letra}<br><span style="font-weight:600">soles de juego</span>`, mm(11.6), mm(38), mm(3.5), 'line-height:1.12;')}
    <b class="a" style="right:${F}px;top:${F}px;display:grid;place-items:center;height:${mm(9)}px;padding:0 ${mm(2.2)}px;background:${papel};${numero(mm(7))};padding-top:0">${v}</b>
    <b class="a" style="right:${F}px;bottom:${F}px;padding:${mm(1.1)}px ${mm(1.8)}px;background:${tinta};color:${papel};font:700 ${mm(2.4)}px/1 'Figtree Variable'">${tablero.casillas[id].nombre}</b>`
}
