// Memotret kamera kokpit keempat mobil: node uji/kokpit.mjs <folder> [waktu] [mobil,...] [belok: left|right]
import { buka } from './peramban.mjs';
const SEMUA = 'bmw_m4_gt3,ferrari_296_gt3,lamborghini_huracan_gt3,mercedes_amg_gt3';
const [out, waktu = 'day', daftar = SEMUA, belok = ''] = process.argv.slice(2);
for (const id of daftar.split(',')) {
  const b = await buka(`http://127.0.0.1:8097/?uji&carId=${id}&trackId=tp_darmo&timeId=${waktu}&laps=1`, { w: 1280, h: 740 });
  try {
    await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
    await b.js(`__apex.setSkala(1); const c=__apex.s.config; c.kamera=3; c.carId='${id}'; __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(20); __apex.pindah(__apex.s.track.length*0.3, 58, 3.4); __apex.langkah(70);`);
    if (belok) await b.js(`__apex.otomatis(null); __apex.pindah(__apex.s.track.length*0.3, 14, 3.4); __apex.tombol['${belok}']=true; __apex.langkah(22); __apex.tombol['${belok}']=false;`);
    await b.tidur(150); await b.foto(`${out}/${id}_${waktu}${belok && '_belok'}.jpg`);
    console.log(id, JSON.stringify(await b.js("const s=__apex.s; return {mobil:s.config.carId,kmh:Math.round(s.pemain.speed*3.6),draw:s.draw,tri:s.tri}")));
  } catch (e) { console.log('GALAT', id, e.message.slice(0, 800)); await b.foto(`${out}/galat_${id}.jpg`).catch(() => {}); }
  if (b.galat.length) console.log(b.galat.slice(0, 5).join('\n').slice(0, 2000)); await b.tutup();
}
