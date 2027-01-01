// BAGIAN=0/2 dan BAGIAN=1/2 membagi foto ke dua proses.
// Foto tetap untuk membandingkan tiap langkah: node uji/sudut.mjs <folder> <mobil|kota|game> [id mobil] [waktu]
import { buka } from './peramban.mjs';
const [out, isi = 'mobil', id = 'bmw_m4_gt3', waktu = 'sunset'] = process.argv.slice(2);
const [bag, dari] = (process.env.BAGIAN || '0/1').split('/').map(Number), ambil = (a) => a.filter((_, i) => i % dari === bag);
const b = await buka(`http://127.0.0.1:8097/?uji&trackId=waru_dupak&timeId=${waktu}&laps=1`, { w: 1280, h: 740 });
// Mobil: [nama, sudut putar dari belakang (derajat), jarak, tinggi, tinggi sasaran, fov]
const M = [['belakang', 0, 6.2, 1.7, 0.7, 40], ['sayap', 28, 3.6, 1.6, 1.0, 38], ['samping', -90, 6.2, 1.2, 0.6, 40], ['depan', -150, 5.6, 1.3, 0.6, 40]];
// Kota: [pecahan rute, lateral kamera, tinggi, arah pandang relatif jalan (derajat, + kanan), fov]
const K = [[0.456, 2, 1.6, -28, 55], [0.475, 2, 1.8, 0, 62], [0.53, 2, 1.8, -35, 55], [0.60, 2, 1.8, 30, 55], [0.70, 2, 1.8, -20, 55], [0.80, 2, 1.8, 22, 55], [0.10, 2, 1.8, -30, 55], [0.25, 2, 1.8, -25, 55]];
try {
  await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js(`const A=__apex; A.setSkala(1); if('${id}'!=='bmw_m4_gt3') await A.pilihMobil('${id}'); A.otomatis('pro'); await A.mulaiBalapan(); A.manual(true); A.lewati(); A.langkah(20,1/60,false);
    if (!${isi === 'game'}) { const st=document.createElement('style'); st.textContent='body>*:not(#game-canvas){visibility:hidden!important} body>*:not(#game-canvas) *{visibility:hidden!important}'; document.head.append(st);
    const asli=A.pasca.render.bind(A.pasca); window.sudut=null; A.pasca.render=(sc,cam,dt)=>{ if(!window.sudut) return asli(sc,cam,dt); const p=cam.position.clone(),q=cam.quaternion.clone(),f=cam.fov; window.sudut(cam); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); asli(sc,cam,dt); cam.position.copy(p); cam.quaternion.copy(q); cam.fov=f; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }; }`);
  if (isi === 'mobil') for (const [n, a, j, t, ts, fov] of ambil(M)) {
    await b.js(`const A=__apex; A.pindah(A.s.track.length*0.03,42,3.4); window.sudut=(c)=>{const P=A.s.pemain.pos,y=A.s.pemain.yaw+${a}*Math.PI/180; c.position.set(P.x+Math.sin(y)*${j},P.y+${t},P.z+Math.cos(y)*${j}); c.lookAt(P.x,P.y+${ts},P.z); c.fov=${fov};}; A.langkah(40);`);
    await b.tidur(120); await b.foto(`${out}/${id}_${n}.jpg`);
  }
  if (isi === 'kota') for (const [f, lat, t, a, fov] of ambil(K)) {
    await b.js(`const A=__apex,T=A.s.track,s=T.length*${f}; A.pindah(s,0,${lat}); window.sudut=(c)=>{ const p=c.position.clone(); T.titik(s+9,${lat},${t},p); c.position.copy(p); c.rotation.set(0.05,T.sampleTrack(s+9).yaw-(${a})*Math.PI/180,0,'YXZ'); c.fov=${fov};}; A.langkah(12);`);
    await b.tidur(150); await b.foto(`${out}/kota_${f}.jpg`); console.log(f, JSON.stringify(await b.js('const s=__apex.s; return {draw:s.draw,tri:s.tri}')));
  }
  if (isi === 'game') for (const f of ambil([0.03, 0.2, 0.46, 0.6, 0.8])) { await b.js(`__apex.pindah(__apex.s.track.length*${f},50,3.4); __apex.langkah(60);`); await b.tidur(120); await b.foto(`${out}/game_${f}.jpg`); }
} catch (e) { console.log('GALAT', e.message.slice(0, 700)); }
console.log(b.galat.filter((g) => !g.includes('X3595')).slice(0, 6).join('\n').slice(0, 2000)); await b.tutup(); process.exit(0);
