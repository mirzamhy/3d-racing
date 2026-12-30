# Apex GT3 · Tol Trans Jawa

Jalankan `play.bat` (butuh Python). Game terbuka di http://127.0.0.1:8096/. Versi sebelum perombakan 28 Desember 2026 ada di `_cadangan_awal/`.

## Berkas

| Berkas | Isi |
|---|---|
| `js/cahaya.js` | Satu model langit untuk semuanya: warna langit, kabut, pantulan, matahari, lampu jalan. Setelan siang, senja, malam ada di `TIME_PRESETS`. |
| `js/pasca.js` | AO, motion blur per piksel, bloom, AgX, koreksi warna |
| `js/track.js`, `jalan.js`, `dunia.js`, `aset.js` | Bentuk lintasan, jalan tol, alam dan bangunan, pemuat model |
| `js/physics.js` | Fisika mobil 240 Hz, ABS, TC, kontrol stabilitas, bantuan setir papan ketik (`setirBantu`) |
| `js/ai.js`, `traffic.js` | Lawan dan kendaraan tol |
| `js/engine-worklet.js`, `audio.js` | Sintesis mesin per ledakan silinder, campuran suara |
| `js/vfx.js`, `cars.js`, `hud.js`, `main.js` | Asap dan jejak ban, mobil, tampilan, alur permainan |

`server.py` menggantikan `python -m http.server`, yang menolak sebagian permintaan saat berkas dimuat serentak.

## Uji (Node dan Chrome, server harus menyala)

Jalankan satu per satu; dua peramban sekaligus terlalu berat untuk laptop.

| Perintah | Yang diperiksa |
|---|---|
| `node uji/balapan.mjs transjawa,salatiga,surabaya_night pro` | Balapan AI penuh: waktu putaran, tabrakan, macet |
| `node uji/papan_ketik.mjs transjawa` | Mobil dapat dikendalikan dengan tombol hidup-mati dan jeda reaksi |
| `node --import ./uji/three-node.mjs uji/fisika.mjs` | Akselerasi, rem, g samping, drift |
| `node uji/profil.mjs transjawa sunset auto` | fps nyata dan profil prosesor |
| `node uji/rekam.mjs <folder> bmw_m4_gt3` | Rekaman wav dan porsi tiap sumber suara |
| `node uji/lihat.mjs <folder> transjawa sunset 0.03,0.2,0.46` | Foto menu dan titik rute |
| `node uji/tata_letak.mjs <folder>` | Menu tidak meluber pada lima ukuran jendela |

Alamat dapat diberi setelan, misalnya `?trackId=salatiga&timeId=day&kualitas=tinggi`.
