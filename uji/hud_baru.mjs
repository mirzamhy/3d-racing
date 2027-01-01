// Memotret HUD dan peta besar pada beberapa keadaan: node uji/hud_baru.mjs <folder>
import { buka } from './peramban.mjs';
const [out] = process.argv.slice(2), b = await buka('http://127.0.0.1:8097/?uji&carId=bmw_m4&trackId=waru_dupak&timeId=sunset&laps=2', { w: 1366, h: 768 });
const ukuran = async (w, h) => { await b.cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await b.tidur(300); };
try {
  await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.foto(`${out}/menu.jpg`); await b.js("__apex.bukaPeta()"); await b.tidur(200); await b.foto(`${out}/peta_menu.jpg`); await b.js("__apex.tutupPeta()");
  await b.js("__apex.setSkala(1); __apex.s.config.kamera=0; __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(20); __apex.pindah(__apex.s.track.length*0.3, 58, 3.4); __apex.langkah(90);");
  await b.tidur(200); await b.foto(`${out}/hud.jpg`);
  console.log('ms peta mini', await b.js("const t=performance.now(); for(let i=0;i<60;i++) __apex.hud.peta.gambarMini(__apex.s.racers, __apex.s.racers.find(r=>r.state.isPlayer), 1/60); const a=(performance.now()-t)/60; const q=performance.now(); __apex.hud.peta.pusat=null; __apex.hud.peta.gambarMini(__apex.s.racers, __apex.s.racers.find(r=>r.state.isPlayer), 1/60); __apex.hud.peta.gm.getImageData(0,0,1,1); return [a, performance.now()-q].map(x=>x.toFixed(2)).join(' / ulang ubin ')"));
  await b.js("__apex.bukaPeta(); __apex.hud.peta.keMobil(); const p=__apex.hud.peta; p.pilih=p.D.titik.find(t=>t.jenis==='landmark'); p.lukisBesar();"); await b.tidur(150); await b.foto(`${out}/peta_balap.jpg`);
  console.log(await b.js("document.querySelector('.titik button').click(); __apex.tutupPeta(); __apex.langkah(30); return document.getElementById('jalan-lanjut').textContent + ' | jeda ' + document.getElementById('pause').classList.contains('tampil')"));
  await b.js("__apex.s.config.dial='merek'; __apex.hud.gayaDial='merek'; __apex.langkah(12)"); await b.foto(`${out}/hud_merek.jpg`);
  for (const [w, h] of [[1000, 620], [390, 800], [1920, 1080]]) { await ukuran(w, h); await b.js("__apex.hud.gayaDial='balap'; __apex.langkah(4)"); await b.tidur(150); await b.foto(`${out}/hud${w}.jpg`); if (w === 390) { await b.js('__apex.bukaPeta()'); await b.foto(`${out}/peta390.jpg`); await b.js('__apex.tutupPeta()'); } }
  await ukuran(1366, 768); await b.js("while(__apex.s.config.kamera!==3) document.getElementById('btn-cam').click(); __apex.langkah(10);"); await b.foto(`${out}/kokpit.jpg`);
  await b.js("dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); await b.tidur(150); await b.foto(`${out}/jeda.jpg`);
} catch (e) { console.log('GALAT', e.message.slice(0, 600)); } console.log(b.galat.filter((x) => !/X3595/.test(x)).join('\n').slice(0, 800) || 'galat: tidak ada'); await b.tutup(); process.exit(0);
