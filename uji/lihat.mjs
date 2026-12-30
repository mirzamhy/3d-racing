// Memotret menu dan beberapa titik rute: node uji/lihat.mjs <folder> <rute> <waktu> [daftar pecahan putaran]
import { buka } from './peramban.mjs';
const [out, rute = 'waru_dupak', waktu = 'sunset', titik = '0.03,0.2,0.46', kam = '0', alamat = 'http://127.0.0.1:8096/?uji'] = process.argv.slice(2);
const b = await buka(`${alamat}&trackId=${rute}&timeId=${waktu}&laps=3`, { w: 1280, h: 740 });
try {
  await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js(`__apex.setSkala(+(${process.env.SKALA || 0.8})); __apex.s.config.kamera=${kam}; __apex.s.config.laps=3; `);
  console.log('muat', JSON.stringify(await b.js('return window.__muat'))); await b.tidur(600); await b.foto(`${out}/${rute}_${waktu}_menu.jpg`);
  await b.js("__apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(20);");
  for (const f of titik.split(',')) { await b.js(`__apex.pindah(__apex.s.track.length*${f}, 58, 3.4); __apex.langkah(70);`); await b.tidur(120); await b.foto(`${out}/${rute}_${waktu}_${f}.jpg`); console.log(f, JSON.stringify(await b.js("const s=__apex.s; return {kmh:Math.round(s.pemain.speed*3.6),lat:+s.pemain.lateral.toFixed(1),draw:s.draw,tri:s.tri}"))); }
} catch (e) { console.log('GALAT', e.message); await b.foto(`${out}/galat.jpg`).catch(() => {}); }
console.log(b.galat.slice(0, 8).join('\n').slice(0, 3500)); await b.tutup();
