/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS Node script: uses the system-wide Playwright */
// End-to-end test of the segment builder (the phase 8 "Done when" criterion):
// define, save, reopen and download the CSV; checks that CSV rows = figure on screen.
// NOTE: it saves two real segments in the database every time it runs.
// Needs Playwright and the site running. Usage: node tests/e2e/segments.cjs https://ddm-six.vercel.app
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:3123';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const count = async () => { await p.waitForFunction(() => { const e = document.querySelector('[data-testid=recuento]'); return e && !e.className.includes('opacity-40') && e.textContent !== '…'; }); return Number(await p.textContent('[data-testid=recuento]')); };
  const csvRows = async () => {
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('text=Download CSV')]);
    const txt = require('fs').readFileSync(await d.path(), 'utf8');
    const lines = txt.replace(/^﻿/, '').trim().split(/\r\n/);
    return { rows: lines.length - 1, header: lines[0], example: lines[1], file: d.suggestedFilename() };
  };
  for (const plan of ['potenciales', 'reactivacion']) {
    await p.goto(`${BASE}/segments/new?plan=${plan}`);
    const n0 = await count();
    const c0 = await csvRows();
    console.log(`[${plan}] screen=${n0} csv=${c0.rows} ${n0 === c0.rows ? 'OK' : 'DIFFERENT'} | ${c0.file} | ${c0.header} | ${c0.example}`);
    await p.click('text=Save segment');
    await p.waitForURL(/\/segments\/\d+$/);
    const url = p.url();
    const n1 = await count();
    console.log(`  saved and reopened at ${url.replace(BASE, '')}: screen=${n1} ${n1 === n0 ? 'OK' : 'DIFFERENT'}`);
    const r = await p.request.get(url.replace(/\/segments\/(\d+)$/, '/segments/csv?id=$1'));
    const rowsById = (await r.text()).trim().split(/\r\n/).length - 1;
    console.log(`  CSV by id: ${rowsById} rows (header X-Rows=${r.headers()['x-rows']}) ${rowsById === n1 ? 'OK' : 'DIFFERENT'}`);
  }
  // criteria change -> the count changes immediately
  await p.goto(`${BASE}/segments/new?plan=potenciales`);
  const a = await count();
  await p.click('text=+ Add criterion');
  await p.locator('select[aria-label=Field]').nth(1).selectOption('eventos_asistidos');
  const b2 = await count();
  console.log(`criteria change: ${a} -> ${b2} (adding "events attended >= 1")`);

  await p.goto(`${BASE}/quality`);
  await p.waitForSelector('[data-testid=calidad-1]');
  console.log('quality:', (await p.innerText('main')).match(/[\d,]+ of [\d,]+ [a-z ]+/g));
  // the database rejects invalid definitions sent through the CSV URL
  const bad = await p.request.get(`${BASE}/segments/csv?def=${encodeURIComponent(JSON.stringify({ reglas: [{ campo: 'email', op: '=', valor: 1 }] }))}`);
  console.log('CSV with a field that is not allowed ->', bad.status(), (await bad.text()).slice(0, 80));
  console.log('page errors:', errs);
  await b.close();
})();
