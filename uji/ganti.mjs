// Bingkai terlama saat ganti mobil di menu dan ganti kamera saat balapan, plus kebocoran memori: DPR=1.5 node uji/ganti.mjs
import { buka } from './peramban.mjs';
const b = await buka('http://127.0.0.1:8097/?kualitas=auto&laps=3&kamera=0&trackId=waru_dupak&timeId=day', { h: 740 });
try { await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js("window.maks=0; let l=performance.now(); (function f(){const n=performance.now(); maks=Math.max(maks,n-l); l=n; requestAnimationFrame(f);})();"); await b.tidur(1500);
  const mem = () => b.js("const i=__apex.renderer.info; return `geo ${i.memory.geometries} tekstur ${i.memory.textures} program ${i.programs.length}`");
  for (let p = 0; p < 2; p++) for (const id of ['ferrari_296_gt3', 'lamborghini_huracan_gt3', 'mercedes_amg_gt3', 'bmw_m4_gt3']) { await b.js(`maks=0; await __apex.pilihMobil('${id}');`); await b.tidur(1100); console.log('mobil', id.padEnd(24), Math.round(await b.js('return maks')), 'ms', await mem()); }
  await b.js("__apex.otomatis('pro'); await __apex.mulaiBalapan();"); await b.tidur(6500);
  for (let i = 0; i < 6; i++) { await b.js("maks=0; document.getElementById('btn-cam').click();"); await b.tidur(900); console.log('kamera', await b.js("return document.getElementById('cam-name').textContent"), Math.round(await b.js('return maks')), 'ms', await mem()); }
} catch (e) { console.log('GALAT', e.message.slice(0, 600)); } console.log(b.galat.filter((x) => !/X3595/.test(x)).join('\n').slice(0, 600) || 'galat: tidak ada'); await b.tutup(); process.exit(0);
