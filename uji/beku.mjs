// Berapa lama layar membeku saat ganti waktu / rute / mulai balapan (tanpa ?uji, profil Chrome baru)
import { buka } from './peramban.mjs';
const t00 = Date.now(), b = await buka('http://127.0.0.1:8097/?trackId=waru_dupak&timeId=day', { w: 1280, h: 720 });
await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 90000);
console.log('buka sampai menu', ((Date.now() - t00) / 1000).toFixed(1), 's', JSON.stringify(await b.js('return window.__muat')));
await b.js("window.__maks=0; window.__l=performance.now(); (function f(){ const n=performance.now(); window.__maks=Math.max(window.__maks,n-window.__l); window.__l=n; requestAnimationFrame(f); })();");
await b.tidur(1500);
const ukur = async (n, e) => { const t = Date.now(); await b.js(`window.__maks=0; ${e}`); const a = Date.now(); await b.js("await new Promise(r=>{let k=0;(function f(){ if(++k>20) r(); else requestAnimationFrame(f);})();})"); console.log(n.padEnd(22), 'perintah', ((a - t) / 1000).toFixed(1), 's; sampai lancar', ((Date.now() - t) / 1000).toFixed(1), 's; beku terlama', ((await b.js('return window.__maks')) / 1000).toFixed(1), 's'); };
for (const p of [1, 2]) { console.log('putaran', p); for (const w of ['sunset', 'night', 'rain', 'day']) await ukur('waktu ' + w, `await __apex.ubah('timeId','${w}')`); }
await ukur('rute tp_darmo_ayani', "await __apex.ubah('trackId','tp_darmo_ayani'); "); await ukur('mulai balapan', "__apex.mulaiBalapan(); "); 
await b.tutup(); process.exit(0);
