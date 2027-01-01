// Menukar velg di garasi lewat tombolnya: node uji/velg.mjs <folder> <mobil=nama velg,...>
import { buka } from './peramban.mjs';
const [out, daftar = 'bmw_m4=Ferrari 296,toyota_gr86=AMG GT R,honda_brio_rs=Skyline R34,mercedes_amg_gt=M3 E30'] = process.argv.slice(2), b = await buka('http://127.0.0.1:8097/?uji&carId=bmw_m4&trackId=tp_darmo_ayani&timeId=day&laps=1', { w: 1280, h: 720 });
const SIAP = "['menu','garasi'].includes(window.__apex?.s.mode) && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')";
try {
  await b.siap(SIAP, 60000); await b.js('__apex.setSkala(1);');
  for (const p of daftar.split(',')) {
    const [id, nama] = p.split('=');
    await b.js(`await __apex.pilihMobil('${id}'); __apex.manual(true); __apex.langkah(10); __apex.bukaGarasi(); __apex.garasi.buka('${id}', 'paint');`); await b.siap(SIAP, 30000);
    console.log(id, JSON.stringify(await b.js(`const t=[...document.querySelectorAll('#garasi-isi button')].find((x)=>x.textContent==='${nama}'); t?.click(); return { ada: !!t, pilihan: [...document.querySelectorAll('#garasi-isi .seg-row.wrap button')].map((x)=>x.textContent) }`))); await b.tidur(900); await b.siap(SIAP, 30000);
    await b.js('__apex.langkah(90);'); await b.tidur(120); await b.foto(`${out}/velg_${id}.jpg`); console.log('  terpasang:', await b.js(`return __apex.garasi.dandan('${id}').velg`));
    await b.js('__apex.tutupGarasi(); __apex.manual(false);');
  }
} catch (e) { console.log('GALAT', e.message.slice(0, 1200)); await b.foto(`${out}/galat.jpg`).catch(() => {}); }
console.log(b.galat.filter((x) => !x.includes('X3595')).slice(0, 6).join('\n').slice(0, 2500) || 'galat: tidak ada'); await b.tutup(); process.exit(0);
