# Catatan 12 langkah (31 Desember 2026 – 1 Januari 2027)

Foto sebelum/sesudah: `foto/akhir/sebelum_sesudah.jpg`. Banding dengan video acuan: `foto/akhir/a_banding.png`.

| Langkah | Yang dikerjakan | Berkas |
|---|---|---|
| 1 Bentuk rinci | Muka bangunan dekat jalan: jendela, rolling door, papan toko, pagar, AC, toren | `fasad.js`, `kota.js` |
| 2 Cat mobil | Serpih logam, lapisan bening, pantulan 128 px | `cat.js`, `cars.js` |
| 3–4 Bahan, basah/kering | Aspal, beton, rumput sudah ada; kilap jejak ban dan batas kekasaran disetel | `jalan.js`, `traffic.js` |
| 5 Cahaya senja | Matahari rendah searah jalan, bayangan ungu, kabut beda arah | `cahaya.js` |
| 6–8 Bayangan, AO, pantulan | Sudah ada; bintik bayangan di bus dan truk dihilangkan, pantulan malam diredam | `track.js`, `cahaya.js` |
| 9 Daun | Sudah ada (tembus cahaya); hanya diperiksa | - |
| 10 Asap, debu | Warna asap netral, debu bahu jalan | `vfx.js` |
| 11 Berkas cahaya, udara panas | Baru | `pasca.js` |
| 12 Kamera, warna | Guncangan dan sudut lebar sudah ada; kontras siang, malam, dan hujan disetel ulang | `cahaya.js` |

Tambahan: lalu lintas dipadatkan di sekitar pemain; macet 17 detik di balapan malam diperbaiki; sendatan awal balapan pertama dipindah ke balik layar gelap.

Belum dikerjakan: kemudi papan ketik. Kode fisika sengaja dibuat tanpa bantuan belok, dan penguji otomatis (tombol hidup-mati) menyentuh pembatas 136–236 kali dalam 150 detik.
