// Mencari penyebab berat di kamera kokpit: fps dengan bagian dimatikan satu per satu. DPR=1.5 node uji/beban_kokpit.mjs
import { buka } from './peramban.mjs';
const b = await buka('http://127.0.0.1:8097/?kualitas=auto&laps=3&kamera=3&trackId=waru_dupak&timeId=sunset', { h: 740 });
try { await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js("__apex.otomatis('pro'); await __apex.mulaiBalapan();"); await b.tidur(6000);
  await b.js("window.P=__apex.s.racers.find(r=>r.state.isPlayer).mobil; window.asli=P.gambarLayar; window.K=null; P.root.traverse(o=>{if(o.name==='Kokpit')K=o}); window.J=(d)=>new Promise(ok=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t<d?requestAnimationFrame(f):ok((1000*n/(performance.now()-t)).toFixed(1))};requestAnimationFrame(f)});");
  const uji = async (n, a, z) => { await b.js(a); await b.tidur(300); console.log(n.padEnd(26), await b.js('return await J(4000)'), 'fps'); await b.js(z); };
  for (let i = 0; i < 2; i++) {
    await uji('penuh', '', ''); await uji('layar tidak digambar', 'P.gambarLayar=()=>{}', 'P.gambarLayar=asli'); await uji('setir disembunyikan', 'P.gambarLayar=()=>{};K.visible=false', 'P.gambarLayar=asli;K.visible=true');
    await uji('badan disembunyikan', 'K.parent.visible=false', 'K.parent.visible=true'); await uji('kamera kejar', '__apex.s.config.kamera=0', '__apex.s.config.kamera=3');
  }
  console.log(await b.js("const t=performance.now(); for(let i=0;i<20;i++) await 0; return JSON.stringify({skala:__apex.s.skala,draw:__apex.s.draw,tri:__apex.s.tri})"));
} catch (e) { console.log('GALAT', e.message.slice(0, 600)); } await b.tutup(); process.exit(0);
