// Memeriksa menu pada beberapa ukuran jendela: node uji/tata_letak.mjs <folder> ; tidak boleh ada tombol yang keluar dari panelnya
import fs from 'node:fs'; import { buka } from './peramban.mjs';
const out = process.argv[2] || '.'; fs.mkdirSync(out, { recursive: true }); const b = await buka('http://127.0.0.1:8096/?uji&kualitas=rendah');
try {
  await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  for (const [w, h] of [[1000, 620], [1080, 720], [1280, 720], [390, 800], [1920, 1080]]) {
    await b.cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: +(process.env.DPR || 1), mobile: false }); await b.tidur(900); await b.foto(`${out}/menu${w}.jpg`);
    console.log(w, h, JSON.stringify(await b.js("return [...document.querySelectorAll('.kolom button')].filter(e=>{const r=e.getBoundingClientRect(),k=e.closest('.kolom').getBoundingClientRect();return r.width&&(r.left<k.left-1||r.right>k.right+1||e.scrollWidth>e.clientWidth+1)}).map(e=>e.textContent.trim().slice(0,30))")));
  }
} catch (e) { console.log('GALAT', e.message.slice(0, 500)); } console.log('galat:', b.galat.filter((x) => !/X3595/.test(x)).join('\n').slice(0, 500) || 'tidak ada'); await b.tutup(); process.exit(0);
