// Foto tetap untuk menilai rupa: node uji/jepret.mjs <folder> <awalan> <rute> <waktu> <pecahan,...> [mobil] [kamera]
import { buka } from './peramban.mjs';
const [out, awalan, rute = 'tp_darmo_ayani', waktu = 'day', titik = '0.04,0.15,0.3', mobil = 'mercedes_amg_gt', kamera = '0'] = process.argv.slice(2);
const b = await buka(`http://127.0.0.1:8097/?uji&laps=1&kamera=${kamera}&trackId=${rute}&timeId=${waktu}&carId=${mobil}`, { w: 1600, h: 900 });
try { await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 40000);
  await b.js(`__apex.setSkala(1); __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(20);`);
  for (const f of titik.split(',')) { await b.js(`__apex.pindah(__apex.s.track.length*${f},46,3.4); __apex.langkah(60);`); await b.tidur(120); await b.foto(`${out}/${awalan}_${f}.jpg`); console.log(f, JSON.stringify(await b.js('const s=__apex.s; return {draw:s.draw,tri:s.tri,kmh:Math.round(s.pemain.speed*3.6)}'))); }
} catch (e) { console.log('GALAT', e.message.slice(0, 900)); } console.log(b.galat.filter((x) => !/X3595/.test(x)).slice(0, 5).join('\n').slice(0, 1500)); await b.tutup(); process.exit(0);
