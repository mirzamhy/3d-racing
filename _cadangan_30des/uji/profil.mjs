// fps nyata (tanpa vsync) pada beberapa rute dan profil CPU: node uji/profil.mjs <rute> <waktu>
import { buka } from './peramban.mjs';
const [rute = 'waru_dupak', waktu = 'sunset', kualitas = 'sedang'] = process.argv.slice(2), b = await buka(`http://127.0.0.1:8096/?trackId=${rute}&timeId=${waktu}&kualitas=${kualitas}&kamera=0`, { bebas: !process.env.VSYNC, h: 740 });
try {
  await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js("__apex.otomatis('pro'); __apex.s.config.laps=5; await __apex.mulaiBalapan(); __apex.lewati(); await __apex.audio.init().catch(()=>{});"); await b.tidur(4000);
  await b.js(`window.fps=(d)=>new Promise(ok=>{const T=[];let l=performance.now(),t0=l;const f=(t)=>{const n=performance.now();T.push(n-l);l=n;n-t0<d?requestAnimationFrame(f):ok((T.shift(),T.sort((a,b)=>a-b),{fps:+(1000*T.length/(l-t0)).toFixed(1),median:+T[T.length>>1].toFixed(1),p95:+T[Math.floor(T.length*.95)].toFixed(1),p99:+T[Math.floor(T.length*.99)].toFixed(1),skala:+__apex.s.skala.toFixed(2)}))};requestAnimationFrame(f)});`);
  console.log(rute, waktu, kualitas, JSON.stringify(await b.js('return await fps(9000)')));
  if (!process.env.TANPA) { await b.cdp('Profiler.enable'); await b.cdp('Profiler.start'); await b.tidur(4000); const { profile: p } = await b.cdp('Profiler.stop'); const diri = new Map(); const dt = p.timeDeltas, id = new Map(p.nodes.map((n) => [n.id, n])); let tot = 0;
    p.samples.forEach((s, i) => { const n = id.get(s).callFrame, k = `${n.functionName || '(anonim)'} ${n.url.split('/').pop()}:${n.lineNumber + 1}`; diri.set(k, (diri.get(k) || 0) + dt[i]); tot += dt[i]; });
    console.log([...diri].sort((a, c) => c[1] - a[1]).slice(0, 26).map(([k, v]) => (v / tot * 100).toFixed(1).padStart(5) + '% ' + k).join('\n')); }
} catch (e) { console.log('GALAT', e.message.slice(0, 600)); } const g = b.galat.filter((x) => !/X3595/.test(x)); if (g.length) console.log(g.join('\n').slice(0, 900)); await b.tutup(); process.exit(0);
