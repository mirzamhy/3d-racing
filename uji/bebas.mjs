// Foto kamera bebas di tepi jalan: node uji/bebas.mjs <folder> <awalan> <rute> <waktu> <s:lat:tinggi:serong:dongak,...>  (s = pecahan putaran, serong/dongak derajat)
import { buka } from './peramban.mjs';
const [out, awalan, rute = 'tp_darmo_ayani', waktu = 'day', titik = '0.15:0:1.6:40:5'] = process.argv.slice(2);
const b = await buka(`http://127.0.0.1:8097/?uji&laps=1&kamera=0&trackId=${rute}&timeId=${waktu}`, { w: 1600, h: 900 });
try { await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 45000);
  await b.js(`__apex.setSkala(1); __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(10); document.querySelectorAll('#hud,.hud').forEach((e)=>e.style.visibility='hidden');`);
  for (const [i, t] of titik.split(',').entries()) { const [f, lat, h, sr, dg] = t.split(':').map(Number);
    await b.js(`const a=__apex, T=a.s.track, s=T.length*${f}; a.pindah(s-9,0,3.4); a.langkah(12); const c=a.camera, y=T.sampleTrack(s).yaw-(${sr})*Math.PI/180, e=(${dg})*Math.PI/180; T.titik(s,(${lat}),(${h}),c.position); c.fov=58; c.updateProjectionMatrix(); c.rotation.set(0,0,0); c.lookAt(c.position.x-Math.sin(y)*Math.cos(e),c.position.y+Math.sin(e),c.position.z-Math.cos(y)*Math.cos(e)); c.updateMatrixWorld(true); a.pasca.potongKamera(); for(let k=0;k<6;k++) a.pasca.render(a.scene,c,1/60);`);
    await b.tidur(60); await b.foto(`${out}/${awalan}_${i}.jpg`); }
} catch (e) { console.log('GALAT', e.message.slice(0, 900)); } console.log(b.galat.filter((x) => !/X3595/.test(x)).slice(0, 5).join('\n').slice(0, 1500)); await b.tutup(); process.exit(0);
