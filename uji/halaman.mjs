// Memotret satu halaman uji: node uji/halaman.mjs <alamat> <berkas> [lebar] [tinggi]
import { buka } from './peramban.mjs';
const [alamat, berkas, w = 1640, h = 640] = process.argv.slice(2); const b = await buka(`http://127.0.0.1:8097/${alamat}`, { w: +w, h: +h });
try { await b.siap('window.selesai', 40000); await b.tidur(200); await b.foto(berkas); } catch (e) { console.log(e.message); } console.log(b.galat.join('\n').slice(0, 1500)); await b.tutup();
