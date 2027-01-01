// Memotret tiap mobil: menu, garasi, kamera kejar, dan kokpit. node uji/mobil.mjs <folder> <mobil,...> [waktu] [menu,garasi,kejar,kokpit]
import { buka } from './peramban.mjs';
const [out, daftar, waktu = 'sunset', isi = 'menu,kejar,kokpit'] = process.argv.slice(2), b = await buka(`http://127.0.0.1:8097/?uji&carId=${daftar.split(',')[0]}&trackId=tp_darmo_ayani&timeId=${waktu}&laps=1`, { w: 1280, h: 720 });
const SIAP = "['menu','garasi'].includes(window.__apex?.s.mode) && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')";
try {
  await b.siap(SIAP, 60000); await b.js('__apex.setSkala(1);');
  for (const id of daftar.split(',')) {
    await b.js(`await __apex.pilihMobil('${id}'); __apex.manual(true); __apex.langkah(20);`); await b.siap(SIAP, 30000);
    if (isi.includes('menu')) { await b.tidur(120); await b.foto(`${out}/${id}_1menu.jpg`); }
    if (isi.includes('garasi')) { await b.js('__apex.bukaGarasi(); __apex.langkah(90);'); await b.tidur(120); await b.foto(`${out}/${id}_2garasi.jpg`); await b.js('__apex.garasi.lihat([-148,1.5,5.8]); __apex.langkah(90);'); await b.tidur(120); await b.foto(`${out}/${id}_2garasi_b.jpg`); await b.js('__apex.tutupGarasi();'); }
    for (const [nama, kam] of [['kejar', 0], ['kokpit', 3]]) if (isi.includes(nama)) {
      await b.js(`__apex.manual(false); __apex.s.config.kamera=${kam}; __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(20); __apex.pindah(__apex.s.track.length*0.3, 38, 3.4); __apex.langkah(60);`); await b.tidur(150); await b.foto(`${out}/${id}_${kam ? '4kokpit' : '3kejar'}.jpg`);
      console.log(id, nama, JSON.stringify(await b.js('const s=__apex.s; return {kmh:Math.round(s.pemain.speed*3.6),gigi:s.pemain.gear,draw:s.draw,tri:s.tri,lawan:s.racers.map(r=>r.state.spec.shortName)}'))); await b.js('__apex.manual(false); __apex.otomatis(null); await __apex.masukMenu();');
    }
  }
} catch (e) { console.log('GALAT', e.message.slice(0, 1200)); await b.foto(`${out}/galat.jpg`).catch(() => {}); }
console.log(b.galat.filter((x) => !x.includes('X3595')).slice(0, 6).join('\n').slice(0, 2500) || 'galat: tidak ada'); await b.tutup();
