# Apex GT3 · Tol Surabaya (versi Claude)

Cabang terpisah dari `apex-gt3-racing` (versi Gemini). Folder itu tidak disentuh. Catatan pengerjaan 12 langkah ada di `CATATAN_12_LANGKAH.md`.

Jalankan `play.bat` (butuh Python). Game terbuka di http://127.0.0.1:8097/. Versi sebelum perombakan 28 Desember 2026 ada di `_cadangan_awal/`; versi dengan tiga sirkuit karangan (sebelum peta asli) ada di `_cadangan_28des/`.

## Peta

Delapan pilihan di `js/track.js` (`TRACK_CATALOG`): `waru_dupak` 28,7 km, `waru_juanda` 18,1 km, `warugunung_krian` 23,0 km, `keliling_surabaya` 39,6 km, `tp_darmo_ayani` 25,0 km, `surabaya_barat` 27,1 km, `suramadu_kenjeran` 29,1 km, dan `tur_surabaya` (tiga etape).

Dari OpenStreetMap (© kontributor OpenStreetMap, lisensi ODbL): garis jalan, tapak bangunan sampai sekitar 450 m, jalan lain, rel, sungai, tambak, jembatan, pintu keluar, gerbang. Ketinggian tanah dari ubin terrarium AWS. Yang diperkirakan: tinggi bangunan yang tidak tercatat, bentuk atap, warna, letak pohon, dan jalur arah berlawanan (dibuat sejajar, tiga lajur). Posisi KM dihitung dari nomor pintu keluar.

Menyusun ulang: `cd alat`, lalu `python ambil_koridor.py` (mengunduh yang belum ada ke `alat/mentah/`) dan `python bangun_peta.py waru_dupak`. Rute ditentukan di `alat/rute.py`.

## Mobil dan garasi

Delapan mobil jalan raya dalam tiga kelas (`js/katalog.js`): M4 Competition, 296 GTB, Huracán EVO, AMG GT R (Super); Skyline R34, GR86, M3 E30 (Sport); Brio RS (Harian). Gaya GT3 menjadi paket bodi yang dipasang di garasi untuk empat mobil kelas Super. Lawan selalu sekelas.

Garasi (`js/garasi.js`, ruangannya `js/ruang_garasi.js`): warna dan jenis cat, velg mobil lain, warna velg, kaca film, tinggi bodi, paket bodi, sayap dan bagian aero, serta peningkatan mesin, ban, rem, dan bobot. Pilihan disimpan di peramban.

Model rinci ada di `3d-studio-lab/models` (bodi kelas Super di `gt_jalan`, kabin semua mobil di `kabin_jalan`). Untuk game dirakit ulang dengan:

- `sh alat/rakit.sh <folder> <id...>`: menyederhanakan, menambal, dan menyatukan bodi, kabin, dan roda menjadi satu GLB per mobil
- `blender --factory-startup -b --python alat/rakit_velg.py -- assets/models/velg.glb <id>=<berkas.glb> ...`: mengumpulkan velg semua mobil

## Bahan hasil pindai

Langit, aspal, trotoar, muka gedung, isi toko, pohon, dan perabot jalan memakai foto atau pindaian CC0 dari [Poly Haven](https://polyhaven.com) dan [ambientCG](https://ambientcg.com), diolah supaya ringan di peramban. Skripnya di `alat/pindai/`:

| Skrip | Hasil |
|---|---|
| `ph.py`, `phtex.py` | Mengunduh model dan tekstur Poly Haven |
| `langit.py` | `assets/langit/*.webp`: HDRI separuh bola, matahari dihapus, warna disandi akar(x/(1+x)) |
| `tek_jalan.py` | `assets/tekstur/aspal_*`, `paving_*` |
| `dalam.py`, `gedung.py` | `assets/gedung`: 24 lapis muka gedung, dinding, dan isi toko |
| `pohon.py`, `semak.py`, `atlas.py` | `assets/pohon`: pohon jutaan segitiga menjadi batang ringan dan kartu ranting |
| `perabot.py` | `assets/perabot`: kursi, meja, tong, boks listrik, dan lain-lain dalam satu atlas |
| `lod.py` | `assets/traffic/lod`: kendaraan versi sedang dan jauh; bagian dalam yang tak terlihat dibuang |

Tangan pengemudi dipahat dari Human Base Meshes (Blender Studio, CC0).

Tombol: `C` kamera, `M` peta besar, `N` bisu, `T` cuaca dan waktu, `E`/`Q` naik/turun gigi, `R` kembali ke jalan, `F` pindah map di simpang, `P` jeda.

## Berkas

| Berkas | Isi |
|---|---|
| `js/cahaya.js` | Satu model langit untuk semuanya: warna langit, kabut, pantulan, matahari, lampu jalan. Setelan siang, senja, malam ada di `TIME_PRESETS`. |
| `js/pasca.js` | AO, motion blur per piksel, bloom, kurva warna ala Gran Turismo (garasi tetap AgX), koreksi warna |
| `js/bahan_gedung.js` | Muka gedung foto, dinding, kaca berpantulan, toko dengan ruang dalam semu (parallax) |
| `js/pohon.js`, `halaman.js` | Pohon dan semak hasil pindai; mobil dan motor parkir, kafe, warung, perabot trotoar |
| `js/track.js`, `jalan.js` | Lintasan dari `assets/peta/*.json`, jalan tol, papan arah, gerbang, jembatan |
| `js/dunia.js`, `kota.js`, `aset.js` | Tanah, air, pohon; bangunan dan Masjid Al-Akbar; pemuat model |
| `js/physics.js` | Fisika mobil 240 Hz, ABS, TC, kontrol stabilitas, bantuan setir papan ketik (`setirBantu`) |
| `js/ai.js`, `traffic.js` | Lawan dan kendaraan tol |
| `js/engine-worklet.js`, `audio.js` | Sintesis mesin per ledakan silinder, campuran suara |
| `js/fasad.js`, `cat.js` | Muka bangunan rinci (jendela, rolling door, papan toko); cat mobil berlapis dengan serpih logam |
| `js/vfx.js`, `cars.js`, `hud.js`, `main.js` | Asap dan jejak ban, mobil, tampilan, alur permainan |
| `js/katalog.js`, `garasi.js`, `ruang_garasi.js` | Daftar mobil dan lawan, pilihan garasi, ruang pamer |
| `js/kabin.js` | Dasbor, layar tengah, dan spion mobil jalan raya; spion memuat mobil sendiri dari gambar yang dibuat sekali |
| `js/tangan.js` | Tangan dan lengan pengemudi |
| `js/peta.js` | Minimap dan peta besar |
| `js/setir.js` | Setir bulat versi jalan raya tiap merek (bentuk 3D dan gambar tombolnya) dan rumah speedometer, hanya untuk mobil pemain |
| `js/spido.js` | Speedometer tiap merek; dipakai di dasbor kokpit dan di pojok layar. Kanvas dasbor wajib `willReadFrequently`, tanpa itu kokpit turun dari 58 ke 32 fps |

`server.py` menggantikan `python -m http.server`, yang menolak sebagian permintaan saat berkas dimuat serentak.

## Uji (Node dan Chrome, server harus menyala)

Untuk mengukur kelancaran, pasang `DPR=1.5`: layar 1920×1200 dengan skala 150% punya 2,25 kali piksel dibanding DPR 1. Jalankan satu per satu; dua peramban sekaligus terlalu berat untuk laptop.

| Perintah | Yang diperiksa |
|---|---|
| `node uji/balapan.mjs waru_dupak,waru_juanda,warugunung_krian pro` | Balapan AI penuh: waktu tempuh, tabrakan, macet |
| `node uji/papan_ketik.mjs waru_dupak` | Mobil dapat dikendalikan dengan tombol hidup-mati dan jeda reaksi |
| `node --import ./uji/three-node.mjs uji/fisika.mjs` | Akselerasi, rem, g samping, drift |
| `node uji/profil.mjs waru_dupak sunset auto` | fps nyata dan profil prosesor |
| `node uji/lancar.mjs` | fps terkunci 60 Hz di ketiga rute: menu, start, jalan |
| `node uji/macet.mjs waru_juanda:night` | Mencari macet: bingkai > 80 ms dan shader yang tersusun ulang saat balapan |
| `node uji/asap.mjs <folder>`, `sudut.mjs`, `banding.mjs` | Foto asap dan debu; foto sudut tetap; banding dengan `acuan/target_senja.png` |
| `node uji/gpu.mjs`, `node uji/hitung.mjs` | Waktu GPU tiap tahap; jumlah panggilan gambar |
| `node uji/rekam.mjs <folder> bmw_m4` | Rekaman wav dan porsi tiap sumber suara |
| `node uji/lihat.mjs <folder> waru_dupak sunset 0.03,0.2,0.46` | Foto menu dan titik rute |
| `node uji/jepret.mjs <folder> <awalan> <rute> <waktu> <pecahan,...> [mobil] [kamera]` | Foto balapan di titik tetap, untuk membandingkan rupa |
| `node uji/bebas.mjs <folder> <awalan> <rute> <waktu> <s:lat:tinggi:serong:dongak,...>` | Foto kamera bebas di tepi jalan |
| `node uji/mobil.mjs <folder> <mobil,...> [waktu] [garasi,kejar,kokpit]` | Foto tiap mobil di garasi, kamera kejar, dan kokpit |
| `node uji/velg.mjs <folder>` | Tukar velg lewat tombol garasi, termasuk garasi yang segera dibuka lagi |
| `node uji/tangan.mjs <folder> <mobil,...>` | Tangan di setir saat lurus dan berbelok |
| `node uji/hud_baru.mjs <folder>`, `hud_beban.mjs` | Foto HUD dan peta; beban HUD |
| `node uji/tata_letak.mjs <folder>` | Menu tidak meluber pada lima ukuran jendela |

Jangan menaruh `PointLight`/`SpotLight` di grup yang disembunyikan menurut jarak: jumlah lampu berubah, semua shader disusun ulang, dan game macet belasan detik.

Alamat dapat diberi setelan, misalnya `?trackId=waru_juanda&timeId=day&kualitas=tinggi`.

Kokpit: `node uji/kokpit.mjs <folder> day|sunset|night|rain [mobil,...] [left]` (foto), `node uji/halaman.mjs uji/setir.html foto.jpg 1800 1300` (setir saja), `DPR=1.5 node uji/beban_kokpit.mjs` (beban), `DPR=1.5 node uji/ganti.mjs` (ganti mobil dan kamera), `node uji/hud_ukuran.mjs <folder>` (ukuran jendela). Kode sebelum setir baru ada di `foto/kokpit/kode_lama/`.
