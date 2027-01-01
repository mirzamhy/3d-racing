// node uji/coba.mjs <folder> "<query url>" nama1 "js1" nama2 "js2" ... : menjalankan js lalu memotret; js boleh mengembalikan nilai
import { buka } from './peramban.mjs';
const t0 = Date.now(), [out, q, ...a] = process.argv.slice(2), b = await buka('http://127.0.0.1:8097/?uji&kualitas=sedang&' + q);
try {
  await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 45000); console.log("siap", ((Date.now() - t0) / 1000).toFixed(1), "s", JSON.stringify(await b.js("return window.__muat"))); await b.js('__apex.setSkala(1); __apex.manual(true); __apex.langkah(12); window.balap=async()=>{__apex.otomatis("pro"); __apex.manual(false); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(4);}; window.ke=(f,v=58,l=3.4,n=60)=>{__apex.pindah(__apex.s.track.length*f,v,l); __apex.langkah(n);}');
  for (let i = 0; i < a.length; i += 2) { const r = await b.js(a[i + 1]); if (r !== undefined && r !== null) console.log(a[i], JSON.stringify(r)); if (a[i] !== '-') await b.foto(`${out}/${a[i]}.jpg`); }
} catch (e) { console.log("GALAT", e.message.slice(0, 1500), await b.js("return document.querySelector(\"#loading-text\")?.textContent + \" | \" + JSON.stringify([window.__apex?.s.mode, window.__apex?.s.sibuk])").catch((x) => x.message)); await b.foto(`${out}/galat.jpg`).catch(() => {}); }
const g = [...new Set(b.galat)].filter((x) => !/X3595/.test(x)); if (g.length) console.log(g.join('\n').slice(0, 2500)); await b.tutup(); process.exit(0);
