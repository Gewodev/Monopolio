// Hoja con todas las poses del Chuto: node arte/impresion/ver-chuto.mjs <salida.html>
import { writeFileSync } from 'node:fs'
import { POSES, chutoSvg } from '../../web/src/arte/chuto.ts'
const fondos = ['#2f7fb8', '#ffc42e', '#18b5b0', '#ee3a86', '#7a4bd0', '#3fb655', '#ff7a3d']
writeFileSync(process.argv[2], `<body style="margin:0;display:grid;grid-template-columns:repeat(5,300px);background:#fff;font:600 16px Arial">${Object.keys(POSES).map((p, i) => `<div style="background:${fondos[i % 7]};height:370px;position:relative"><div style="position:absolute;inset:10px 15px">${chutoSvg(p, { marco: true, sombra: true }).replace('<svg', '<svg width="270" height="338"')}</div><b style="position:absolute;left:8px;bottom:4px">${p}</b></div>`).join('')}</body>`)
