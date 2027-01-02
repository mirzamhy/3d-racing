// Memasang semua part lewat tombol garasi dan memastikan bentuk serta fisiknya ikut berubah: node uji/part.mjs [mobil,...]
import { buka } from './peramban.mjs';
const SEMUA = 'bmw_m4,ferrari_296,lamborghini_huracan,mercedes_amg_gt,nissan_skyline_r34,toyota_gr86,bmw_m3_e30,honda_brio_rs', daftar = (process.argv[2] || SEMUA).split(',');
const b = await buka(`http://127.0.0.1:8097/?uji&kualitas=rendah&carId=${daftar[0]}&trackId=tp_darmo_ayani&timeId=day&laps=1`, { w: 1280, h: 720 }); let gagal = 0;
const SIAP = "['menu','garasi'].includes(window.__apex?.s.mode) && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')";
try {
  await b.siap(SIAP, 60000);
  // ringkasan mobil pemain: jumlah segitiga, jumlah bahan karbon, dan angka fisik yang dipengaruhi part
  await b.js(`window.ringkas=()=>{ const r=__apex.s.racers.find((q)=>q.state===__apex.s.pemain), f=r.state.spec.physics; let t=0, karbon=0; const B=new Set(); r.mobil.bongkar(0); r.mobil.root.traverseVisible((o)=>{ if(o.isMesh){ t+=(o.geometry.index||o.geometry.attributes.position).count; B.add(o.material.uuid); const S=o.geometry.attributes.aSifat; if(S) for(let i=0;i<S.count;i++) if(Math.round(S.getZ(i))===5) karbon++; const k=o.geometry.boundingBox||(o.geometry.computeBoundingBox(),o.geometry.boundingBox); if(!Number.isFinite(k.min.x+k.max.z)) throw new Error('bentuk rusak '+o.name); } }); return { t, karbon, bahan:B.size, kg:f.mass, tekan:+f.aeroDownforce.toFixed(5), id:r.state.spec.id }; };
    window.klik=(teks)=>{ const e=[...document.querySelectorAll('#garasi-isi button')].find((x)=>(x.querySelector('b,span')?.textContent||x.textContent).trim()===teks || x.textContent.trim()===teks); if(!e) throw new Error('tombol '+teks+' tidak ada: '+[...document.querySelectorAll('#garasi-isi button')].map((x)=>x.textContent).join('|')); e.click(); };
    window.tunggu=()=>new Promise((r)=>setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(r)),60));`);
  for (const id of daftar) {
    const H = await b.js(`const a=__apex, h=[]; a.garasi.simpanan={}; await a.pilihMobil('${id}'); if(a.s.mode!=='garasi') a.bukaGarasi(); a.garasi.buka('${id}','parts'); await new Promise((r)=>setTimeout(r,500)); const awal=ringkas();
      const kategori=[...document.querySelectorAll('#garasi-isi .ramping')].map((x)=>x.querySelector('b,span')?.textContent||x.firstChild.textContent);
      for (const k of kategori) { [...document.querySelectorAll('#garasi-isi .ramping')].find((x)=>x.textContent.startsWith(k)).click(); const n=document.querySelectorAll('#garasi-isi .daftar button').length;
        for (let i=1;i<n;i++) { document.querySelectorAll('#garasi-isi .daftar button')[i].click(); await tunggu(); h.push([k, document.querySelectorAll('#garasi-isi .daftar button')[i].querySelector('b').textContent, ringkas()]); }
        document.querySelectorAll('#garasi-isi .daftar button')[0].click(); await tunggu(); h.push([k,'(lepas)',ringkas()]); klik('All Parts'); }
      klik('Full Kit'); await tunggu(); h.push(['kit','penuh',ringkas()]); klik('Remove All'); await tunggu(); h.push(['kit','lepas',ringkas()]); document.querySelectorAll('#garasi-isi .ramping')[0].click(); document.querySelectorAll('#garasi-isi .daftar button')[1].click(); await tunggu(); const M=()=>__apex.s.racers.find((q)=>q.state===__apex.s.pemain).mobil.root, hitung=()=>{ let n=0; M().traverseVisible((o)=>{ if(o.isMesh) n++; }); return n; }, geser=hitung(); await new Promise((r)=>setTimeout(r,2500)); const diam=hitung(); klik('Standar'); await tunggu(); return { awal, h, geser, diam };`);
    const A = H.awal, sama = (r) => r.t === A.t && r.karbon === A.karbon && r.bahan === A.bahan && r.kg === A.kg && r.tekan === A.tekan, salah = [];
    for (const [k, n, r] of H.h) { const lepas = n === '(lepas)' || n === 'lepas'; if (r.id !== id || (lepas ? !sama(r) : (r.t === A.t && r.karbon === A.karbon && r.bahan === A.bahan) || (r.kg === A.kg && r.tekan === A.tekan))) salah.push(`${k}/${n} ${JSON.stringify(r)}`); }
    const kit = H.h.find(([k, n]) => k === 'kit' && n === 'penuh')[2]; if (!(H.geser > H.diam)) salah.push(`animasi pasang tidak selesai: ${H.geser} lalu ${H.diam} benda`); gagal += salah.length;
    console.log(id.padEnd(20), H.h.length, 'langkah; standar', JSON.stringify(A), 'kit penuh', JSON.stringify(kit), salah.length ? 'SALAH ' + salah.join(' ; ') : 'ok');
  }
  // simpanan pemain dari versi sebelumnya dan nilai yang tidak dikenal tidak boleh membuat galat
  for (const [id, d] of [['toyota_gr86', { lebar: 'gt3', skirt: 'tanpa', sayap: 'ducktail' }], ['bmw_m3_e30', { sayap: 'asli', bibir: 'standar' }], ['ferrari_296', { paket: 'gt3', sayap: 'gt3', warna: 2 }], ['bmw_m4', { paket: 'tidak_ada', sayap: 'xyz', kap: 'karbon', velg: 'hilang' }]])
    console.log('simpanan lama', id, JSON.stringify(d), JSON.stringify(await b.js(`const a=__apex, {pindahkanDandan}=await import('/js/katalog.js'); a.garasi.simpanan={'${id}':pindahkanDandan(${JSON.stringify(d)})}; await a.pilihMobil('${id}'); a.garasi.buka('${id}','parts'); await tunggu(); return ringkas();`)));
} catch (e) { gagal++; console.log('GALAT', e.message.slice(0, 900)); }
const G = b.galat.filter((x) => !/X3595/.test(x)); console.log('galat:', G.join('\n').slice(0, 900) || 'tidak ada'); await b.tutup(); process.exit(gagal || G.length ? 1 : 0);
