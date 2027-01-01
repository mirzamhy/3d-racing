// Biaya tiap bagian gambar (ms per frame, tanpa vsync): node uji/laju.mjs <rute> <waktu>
import { buka } from './peramban.mjs';
const [rute = 'waru_dupak', waktu = 'sunset'] = process.argv.slice(2), b = await buka('http://127.0.0.1:8097/', { bebas: true, h: 740 });
try {
  await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  await b.js(`__apex.setSkala(1); __apex.s.config.kamera=0; await __apex.ubah('trackId','${rute}'); await __apex.ubah('timeId','${waktu}'); __apex.otomatis('pro'); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(5); __apex.pindah(__apex.s.track.length*0.2,55,3.4); __apex.langkah(30);
  window.ukur = async (n=40) => { const gl=__apex.renderer.getContext(), px=new Uint8Array(4); const selesai=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); for(let i=0;i<6;i++){__apex.langkah(1);selesai();} const t0=performance.now(); for(let i=0;i<n;i++){ __apex.langkah(1); selesai(); } return +((performance.now()-t0)/n).toFixed(1); };`);
  const u = async (nama, pasang = '', balik = '') => { await b.js(pasang + '; __apex.pindah(__apex.s.track.length*0.2,55,3.4); __apex.langkah(3)'); const ms = await b.js('return await ukur(30)'); const s = await b.js('return [__apex.s.draw,__apex.s.tri]'); await b.js(balik); console.log(nama.padEnd(22), ms, 'ms', s.join(' ')); };
  const G = "const D=__apex.s.track.dunia.group, J=__apex.s.track.jalan.group;";
  await u('semua'); await u('skala 0.85', '__apex.setSkala(.85)', '__apex.setSkala(1)'); await u('skala 0.3', '__apex.setSkala(.3)', '__apex.setSkala(1)');
  await u('tanpa bayangan', '__apex.s.track.sun.castShadow=false', '__apex.s.track.sun.castShadow=true');
  await u('tanpa AO', '__apex.pasca.setKualitas({ao:false,blur:1,msaa:2})', '__apex.pasca.setKualitas({ao:true,blur:1,msaa:2})');
  await u('tanpa blur', '__apex.pasca.setKualitas({ao:true,blur:0,msaa:2})', '__apex.pasca.setKualitas({ao:true,blur:1,msaa:2})');
  await u('tanpa daun', G + 'D.traverse(o=>{if(o.isInstancedMesh&&o.material.alphaTest>0)o.layers.set(5)})', G + 'D.traverse(o=>{if(o.isInstancedMesh)o.layers.set(0)})');
  await u('rendah', "__apex.setKualitas('rendah')", "__apex.setKualitas('sedang'); __apex.setSkala(1)");
  console.log('CPU: gambar', await b.js('const t=performance.now(); for(let i=0;i<40;i++){__apex.langkah(1); if(i%8===7){const g=__apex.renderer.getContext(); g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));}} let c=0; for(let i=0;i<20;i++){const a=performance.now(); __apex.langkah(1); c+=performance.now()-a; await new Promise(r=>setTimeout(r,60));} return +(c/20).toFixed(1)'), 'ms; langkah fisika', await b.js('const t=performance.now(); __apex.simulasi(200); return +((performance.now()-t)/200).toFixed(2)'), 'ms');
} catch (e) { console.log('GALAT', e.message); } console.log(b.galat.join('\n').slice(0, 900)); await b.tutup();
