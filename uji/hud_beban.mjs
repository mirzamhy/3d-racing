// Beban HUD per bagian, tanpa kunci 60 Hz, di tempat yang sama: DPR=1.5 node uji/hud_beban.mjs
import { buka } from './peramban.mjs';
const b = await buka('http://127.0.0.1:8097/?uji&carId=bmw_m4&trackId=waru_dupak&timeId=sunset&laps=3', { h: 740, bebas: true });
try { await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js("__apex.setSkala(.8); __apex.s.config.kamera=0; __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.lewati();"); await b.tidur(5000);
  await b.js(`const H=__apex.hud,P=H.peta; window.asli={t:H._tacho.bind(H),m:P.gambarMini.bind(P)}; window.ukur=(d)=>new Promise(ok=>{let n=0;const t0=performance.now();const f=()=>{n++;const t=performance.now()-t0;t<d?requestAnimationFrame(f):ok(t/n)};requestAnimationFrame(f)});
    window.pasang=(k)=>{H._tacho=k.includes('t')?asli.t:()=>{};P.gambarMini=k.includes('m')?asli.m:()=>{};document.getElementById('hud').style.visibility=k?'':'hidden'};`);
  const R = {}; for (let u = 0; u < 4; u++) for (const k of ['tm', 't', 'm', '-', '']) { await b.js(`pasang('${k}')`); await b.tidur(150); (R[k] ||= []).push(await b.js('return await ukur(1500)')); }
  for (const [k, v] of Object.entries(R)) console.log({ tm: 'dial + peta', t: 'dial saja', m: 'peta saja', '-': 'tulisan saja', '': 'HUD disembunyikan' }[k].padEnd(20), v.map((x) => x.toFixed(2)).join('  '), ' rata', (v.reduce((a, x) => a + x) / v.length).toFixed(2), 'ms');
} catch (e) { console.log('GALAT', e.message.slice(0, 500)); } console.log(b.galat.filter((x) => !/X3595/.test(x)).join('\n').slice(0, 400)); await b.tutup(); process.exit(0);
