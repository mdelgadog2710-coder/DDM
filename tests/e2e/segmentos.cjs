/* eslint-disable @typescript-eslint/no-require-imports -- script de Node en CommonJS: usa el Playwright instalado en el sistema */
// Prueba de punta a punta del constructor de segmentos (criterio «Done when» de la fase 8):
// define, guarda, reabre y descarga el CSV; comprueba que filas del CSV = cifra en pantalla.
// OJO: guarda dos segmentos reales en la base cada vez que se ejecuta.
// Necesita Playwright y la web arrancada. Uso: node tests/e2e/segmentos.cjs https://ddm-six.vercel.app
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:3123';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const recuento = async () => { await p.waitForFunction(() => { const e = document.querySelector('[data-testid=recuento]'); return e && !e.className.includes('opacity-40') && e.textContent !== '…'; }); return Number(await p.textContent('[data-testid=recuento]')); };
  const csvFilas = async () => {
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('text=Descargar CSV')]);
    const txt = require('fs').readFileSync(await d.path(), 'utf8');
    const lineas = txt.replace(/^﻿/, '').trim().split(/\r\n/);
    return { filas: lineas.length - 1, cabecera: lineas[0], ejemplo: lineas[1], archivo: d.suggestedFilename() };
  };
  for (const plan of ['potenciales', 'reactivacion']) {
    await p.goto(`${BASE}/segmentos/nuevo?plan=${plan}`);
    const n0 = await recuento();
    const c0 = await csvFilas();
    console.log(`[${plan}] pantalla=${n0} csv=${c0.filas} ${n0 === c0.filas ? 'OK' : 'DISTINTO'} | ${c0.archivo} | ${c0.cabecera} | ${c0.ejemplo}`);
    await p.click('text=Guardar segmento');
    await p.waitForURL(/\/segmentos\/\d+$/);
    const url = p.url();
    const n1 = await recuento();
    console.log(`  guardado y reabierto en ${url.replace(BASE, '')}: pantalla=${n1} ${n1 === n0 ? 'OK' : 'DISTINTO'}`);
    const r = await p.request.get(url.replace(/\/segmentos\/(\d+)$/, '/segmentos/csv?id=$1'));
    const filasId = (await r.text()).trim().split(/\r\n/).length - 1;
    console.log(`  CSV por id: ${filasId} filas (cabecera X-Filas=${r.headers()['x-filas']}) ${filasId === n1 ? 'OK' : 'DISTINTO'}`);
  }
  // criterios cambian -> la cuenta cambia al momento
  await p.goto(`${BASE}/segmentos/nuevo?plan=potenciales`);
  const a = await recuento();
  await p.click('text=+ Añadir criterio');
  await p.locator('select[aria-label=Campo]').nth(1).selectOption('eventos_asistidos');
  const b2 = await recuento();
  console.log(`cambio de criterios: ${a} -> ${b2} (añadir "eventos asistidos >= 1")`);
  
  
  await p.goto(`${BASE}/calidad`);
  console.log('calidad:', (await p.innerText('main')).match(/\d+ de [\d.]+ [a-z ]+/g));
  // la base rechaza definiciones inválidas por la URL del CSV
  const mala = await p.request.get(`${BASE}/segmentos/csv?def=${encodeURIComponent(JSON.stringify({ reglas: [{ campo: 'email', op: '=', valor: 1 }] }))}`);
  console.log('CSV con campo no permitido ->', mala.status(), (await mala.text()).slice(0, 80));
  console.log('errores de página:', errs);
  await b.close();
})();
