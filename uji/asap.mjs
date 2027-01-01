// Foto asap, debu, dan berkas cahaya: node uji/asap.mjs <folder>
import { buka } from './peramban.mjs';
const [out] = process.argv.slice(2), b = await buka('http://127.0.0.1:8097/?uji&trackId=waru_dupak&timeId=sunset&laps=1', { w: 1280, h: 740 });
try {
  await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js("__apex.setSkala(1); __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(55);"); await b.tidur(150); await b.foto(`${out}/start.jpg`);
  await b.js("const A=__apex; A.pindah(A.s.track.length*0.2,46,-6.7); for(let i=0;i<26;i++){ const P=A.s.pemain; P.lateral=-6.7; A.langkah(1);} "); console.log(await b.js('return __apex.s.pemain.surface+" "+__apex.s.pemain.lateral.toFixed(1)')); await b.tidur(150); await b.foto(`${out}/bahu.jpg`);
  await b.js("const A=__apex; A.pindah(A.s.track.length*0.31,38,2); const P=A.s.pemain; for(let i=0;i<34;i++){ P.slipR=2.4; P.wR=160; A.langkah(1); }"); await b.tidur(150); await b.foto(`${out}/selip.jpg`);
} catch (e) { console.log('GALAT', e.message.slice(0, 500)); }
console.log(b.galat.filter((g) => !g.includes('X3595')).slice(0, 4).join('\n').slice(0, 1500)); await b.tutup(); process.exit(0);
