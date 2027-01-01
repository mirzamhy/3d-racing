// Memotret balapan pada beberapa ukuran jendela, kamera luar dan kokpit: node uji/hud_ukuran.mjs <folder>
import { buka } from './peramban.mjs';
const [out] = process.argv.slice(2), b = await buka('http://127.0.0.1:8097/?uji&carId=ferrari_296&trackId=tp_darmo_ayani&timeId=rain&laps=1', { w: 1280, h: 800 });
try { await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js("__apex.setSkala(1); __apex.s.config.kamera=0; __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(20); __apex.pindah(__apex.s.track.length*0.3, 58, 3.4); __apex.langkah(60);");
  for (const [w, h] of [[1000, 620], [390, 800], [1920, 1080]]) for (const k of [0, 3]) { await b.cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await b.tidur(400); await b.js(`while(__apex.s.config.kamera!==${k}) document.getElementById('btn-cam').click(); __apex.langkah(6);`); await b.tidur(200); await b.foto(`${out}/hud${w}_${k}.jpg`); }
} catch (e) { console.log('GALAT', e.message.slice(0, 500)); } console.log(b.galat.filter((x) => !/X3595/.test(x)).join('\n').slice(0, 500) || 'galat: tidak ada'); await b.tutup(); process.exit(0);
