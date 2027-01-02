// Memotret part di garasi. node uji/bongkar.mjs <folder> <mobil,...> <langkah;...>   langkah = nama|part:nilai,part:nilai|sudut|bongkar   (nilai kit = Full Kit)
import { buka } from './peramban.mjs';
const [out, daftar, langkah] = process.argv.slice(2), b = await buka(`http://127.0.0.1:8097/?uji&carId=${daftar.split(',')[0]}&trackId=tp_darmo_ayani&timeId=day&laps=1`, { w: 1280, h: 720 });
const SIAP = "['menu','garasi'].includes(window.__apex?.s.mode) && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')";
try {
  await b.siap(SIAP, 60000); await b.js('__apex.setSkala(1);');
  for (const id of daftar.split(',')) for (const L of langkah.split(';')) {
    const [nama, isi, sudut = 'paket', buka = ''] = L.split('|'), d = Object.fromEntries((isi || '').split(',').filter((x) => x.includes(':')).map((x) => x.split(':')));
    console.log(id, nama, JSON.stringify(await b.js(`const a=__apex; a.manual(false); a.garasi.simpanan={}; await a.pilihMobil('${id}'); if(a.s.mode!=='garasi') a.bukaGarasi(); a.garasi.buka('${id}','parts'); const t=performance.now();
      ${isi === 'kit' ? `[...document.querySelectorAll('#garasi-isi button')].find((x)=>x.textContent.trim()==='Full Kit').click();` : `a.garasi._pasang(${JSON.stringify(d)}, '${sudut}');`} const ms=Math.round(performance.now()-t);
      ${buka ? `[...document.querySelectorAll('#garasi-isi button')].find((x)=>x.textContent.trim()==='Explode').click();` : `a.garasi._sudut('${sudut}');`} a.manual(true); a.langkah(150); const s=a.s; return { ms, draw:s.draw, tri:s.tri, dandan:a.garasi.dandan('${id}') };`)));
    await b.tidur(150); await b.foto(`${out}/${id}_${nama}.jpg`);
  }
} catch (e) { console.log('GALAT', e.message.slice(0, 1200)); await b.foto(`${out}/galat.jpg`).catch(() => {}); }
console.log(b.galat.filter((x) => !x.includes('X3595')).slice(0, 6).join('\n').slice(0, 2500) || 'galat: tidak ada'); await b.tutup();
