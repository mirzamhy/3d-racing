// Memotret kamera luar dengan speedometer pojok tiap mobil: node uji/luar.mjs <folder> <waktu> <mobil,...>
import { buka } from './peramban.mjs';
const [out, waktu, daftar] = process.argv.slice(2);
for (const id of daftar.split(',')) {
  const b = await buka(`http://127.0.0.1:8097/?uji&carId=${id}&trackId=tp_darmo_ayani&timeId=${waktu}&laps=1`, { w: 1280, h: 800 });
  try {
    await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
    await b.js(`__apex.setSkala(1); const c=__apex.s.config; c.kamera=0; c.carId='${id}'; __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(20); __apex.pindah(__apex.s.track.length*0.3, 58, 3.4); __apex.langkah(70);`);
    await b.tidur(150); await b.foto(`${out}/${id}_${waktu}.jpg`);
  } catch (e) { console.log('GALAT', id, e.message.slice(0, 600)); }
  console.log(id, b.galat.filter((x) => !x.includes('X3595')).slice(0, 4).join('\n').slice(0, 1200)); await b.tutup();
}
