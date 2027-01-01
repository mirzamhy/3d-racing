// Jumlah panggilan gambar menurut bagian: node uji/hitung.mjs <rute> <waktu> <pecahan>
import { buka } from './peramban.mjs';
const [rute = 'waru_dupak', waktu = 'sunset', f = '0.2'] = process.argv.slice(2), b = await buka(`http://127.0.0.1:8097/?trackId=${rute}&timeId=${waktu}&kualitas=sedang&kamera=0`, { h: 740 });
try { await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 60000);
  console.log(JSON.stringify(await b.js(`__apex.manual(true); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.langkah(5); __apex.pindah(__apex.s.track.length*${f},55,3.4); __apex.langkah(5);
    const S=__apex.s, T=S.track, ukur=()=>{__apex.langkah(1); return [__apex.s.draw,__apex.s.tri]}, H={}, semua=ukur(); const tanpa=(n,g)=>{ const p=g.parent; p.remove(g); const u=ukur(); p.add(g); H[n]=[semua[0]-u[0],semua[1]-u[1]]; };
    tanpa('jalan',T.jalan.group); tanpa('dunia',T.dunia.group); tanpa('lalin',S.lalin.group); S.racers.forEach((r,i)=>tanpa('mobil'+i+(r.state.isPlayer?' pemain':''),r.mobil.root)); T.sun.castShadow=false; const u=ukur(); T.sun.castShadow=true; H.bayangan=[semua[0]-u[0],semua[1]-u[1]];
    const D={}; T.dunia.group.traverse(o=>{ if(o.isMesh&&o.visible){ const k=(o.isInstancedMesh?'inst ':'mesh ')+(o.material.name||o.material.type)+' '+(o.material.alphaTest>0?'daun':'')+(o.geometry.attributes.aDd?'bangunan':o.geometry.attributes.aMedan?'tanah':o.geometry.attributes.aJl?'jalan':''); D[k]=(D[k]||0)+1; } });
    let nd=0,nj=0; T.dunia.group.traverse(()=>nd++); T.jalan.group.traverse(()=>nj++); return {semua,H,D,simpul:[nd,nj]}`), null, 1));
} catch (e) { console.log('GALAT', e.message.slice(0, 600)); } await b.tutup(); process.exit(0);
