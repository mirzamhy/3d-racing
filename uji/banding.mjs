// Foto pembanding tetap: node uji/banding.mjs <folder> <nama>  -> <nama>.jpg, <nama>_banding.png, <nama>.json
// Jangan mengubah posisi, ukuran, atau daerah ukur saat menyetel grafis: hasil antar putaran harus sebanding.
import { buka } from './peramban.mjs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [out, nama = 'game'] = process.argv.slice(2);
if (!out) { console.log('pakai: node uji/banding.mjs <folder> <nama>'); process.exit(2); }
const b = await buka('http://127.0.0.1:8096/?uji&trackId=waru_dupak&timeId=sunset&laps=3', { w: 720, h: 1280 });
let gagal = false;
try {
  await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js("__apex.setSkala(1); __apex.s.config.kamera=0; __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(20);");
  // Kamera khusus foto: ukuran mobil dan tinggi cakrawala disamakan dengan acuan. Kamera permainan tidak berubah.
  await b.js(`const A = __apex, asli = A.pasca.render.bind(A.pasca);
    A.pasca.render = (sc, cam, dt) => {
      const p = cam.position.clone(), q = cam.quaternion.clone(), f = cam.fov, yaw = A.kam.yaw, P = A.s.pemain.pos;
      cam.position.set(P.x + Math.sin(yaw) * 7.6, P.y + 2.1, P.z + Math.cos(yaw) * 7.6);
      cam.rotation.set(-0.16, yaw, 0, 'YXZ'); cam.fov = 69; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      asli(sc, cam, dt);
      cam.position.copy(p); cam.quaternion.copy(q); cam.fov = f; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    };`);
  await b.js("__apex.pindah(__apex.s.track.length*0.03, 58, 3.4); __apex.langkah(70); for (const e of document.body.children) if (e.id !== 'game-canvas') e.style.visibility='hidden'; document.querySelectorAll('body > :not(#game-canvas) *').forEach((e) => { e.style.visibility='hidden'; }); __apex.langkah(1);");
  await b.tidur(150); await b.foto(path.join(out, nama + '.jpg'));
} catch (e) { gagal = true; console.log('GALAT', e.message); }
console.log(b.galat.filter((g) => !g.includes('X3595')).slice(0, 6).join('\n')); await b.tutup();
if (gagal) process.exit(1);
console.log(execFileSync('python', [path.join(path.dirname(fileURLToPath(import.meta.url)), 'banding.py'), path.join(out, nama)], { encoding: 'utf8' }));
