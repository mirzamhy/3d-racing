// Memotret tangan di setir saat lurus dan berbelok. node uji/tangan.mjs <folder> <mobil,...> [waktu] [belok,...]
import { buka } from './peramban.mjs';
const [out, daftar, waktu = 'day', belok = '0,0.22,-0.22'] = process.argv.slice(2), b = await buka(`http://127.0.0.1:8097/?uji&carId=${daftar.split(',')[0]}&trackId=tp_darmo_ayani&timeId=${waktu}&laps=1&kamera=3`, { w: 1600, h: 900 });
const SIAP = "['menu','garasi'].includes(window.__apex?.s.mode) && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')";
try {
  await b.siap(SIAP, 60000); await b.js('__apex.setSkala(1);');
  for (const id of daftar.split(',')) {
    await b.js(`await __apex.pilihMobil('${id}'); __apex.manual(false); __apex.s.config.kamera=3; __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(20); __apex.pindah(__apex.s.track.length*0.3, 20, 3.4); __apex.langkah(40);`);
    for (const w of belok.split(',').map(Number)) { await b.js(`const s=__apex.s.pemain; Object.defineProperty(s,'wheelSteerRad',{configurable:true,get:()=>${w},set(){}}); __apex.langkah(2); delete s.wheelSteerRad; s.wheelSteerRad=0;`); await b.tidur(120); await b.foto(`${out}/${id}_${w}.jpg`); }
    await b.js('__apex.manual(false); __apex.otomatis(null); await __apex.masukMenu();');
  }
} catch (e) { console.log('GALAT', e.message.slice(0, 1200)); await b.foto(`${out}/galat.jpg`).catch(() => {}); }
console.log(b.galat.filter((x) => !x.includes('X3595')).slice(0, 6).join('\n').slice(0, 2000) || 'galat: tidak ada'); await b.tutup();
