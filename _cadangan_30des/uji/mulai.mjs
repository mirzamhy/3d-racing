// Memotret hitungan start, kokpit, dan kap: node uji/mulai.mjs <folder> <rute> <waktu>
import { buka } from './peramban.mjs';
const [out, rute = 'waru_dupak', waktu = 'sunset'] = process.argv.slice(2), b = await buka(`http://127.0.0.1:8096/?uji&trackId=${rute}&timeId=${waktu}&laps=3&kamera=0`, { h: 740 });
try { await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js("__apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.langkah(150);"); await b.tidur(100); await b.foto(`${out}/start.jpg`);
  await b.js("__apex.lewati(); __apex.langkah(240);"); await b.foto(`${out}/lepas.jpg`);
  await b.js("__apex.s.config.kamera=3; __apex.pindah(__apex.s.track.length*0.31,60,0); __apex.langkah(200);"); await b.foto(`${out}/kokpit.jpg`);
  await b.js("__apex.s.config.kamera=2; __apex.pindah(__apex.s.track.length*0.27,60,0); __apex.langkah(60);"); await b.foto(`${out}/kap.jpg`);
} catch (e) { console.log('GALAT', e.message.slice(0, 900)); } console.log(b.galat.filter((x) => !/X3595/.test(x)).join('\n').slice(0, 900)); await b.tutup(); process.exit(0);
