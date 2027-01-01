// Mencari sumber cacat tepi: mematikan efek satu per satu pada pandangan yang sama. node uji/tepi.mjs <folder>
import { buka } from './peramban.mjs';
const out = process.argv[2]; const b = await buka(`http://127.0.0.1:8097/?uji&trackId=waru_dupak&timeId=sunset&laps=1`, { w: 1280, h: 740 });
try { await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js(`const A=__apex; A.setSkala(1); A.otomatis('pro'); await A.mulaiBalapan(); A.manual(true); A.lewati(); A.langkah(20,1/60,false); for(const e of document.body.children) if(e.id!=='game-canvas') e.style.visibility='hidden'; document.querySelectorAll('body > :not(#game-canvas) *').forEach(e=>e.style.visibility='hidden');
    const asli=A.pasca.render.bind(A.pasca); A.pasca.render=(sc,cam,dt)=>{ const p=cam.position.clone(),q=cam.quaternion.clone(),f=cam.fov,P=A.s.pemain.pos,y=A.s.pemain.yaw+0.49; cam.position.set(P.x+Math.sin(y)*3.6,P.y+1.6,P.z+Math.cos(y)*3.6); cam.lookAt(P.x,P.y+1,P.z); cam.fov=38; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); asli(sc,cam,dt); cam.position.copy(p); cam.quaternion.copy(q); cam.fov=f; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }; A.pindah(A.s.track.length*0.03,40,3.4); A.langkah(30);`);
  const K = JSON.stringify(await b.js('return __apex.pasca.kualitas')); console.log(K);
  for (const [n, o] of [['msaa0', {}], ['msaa2', { msaa: 2 }], ['msaa4', { msaa: 4 }]]) {
    await b.js(`const P=__apex.pasca; P.setKualitas({...${K}, ...${JSON.stringify(o)}}); __apex.langkah(3);`); await b.tidur(150); await b.foto(`${out}/tepi_${n}.jpg`); }
} catch (e) { console.log('GALAT', e.message.slice(0, 600)); } console.log(b.galat.filter((g) => !g.includes('X3595')).slice(0, 4).join('\n').slice(0, 900)); await b.tutup(); process.exit(0);
