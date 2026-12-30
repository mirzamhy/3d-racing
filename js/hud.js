/** Semua tulisan dan panel di layar. Tidak menyentuh keadaan permainan; hanya menerima data lalu menggambarnya. */
const $ = (id) => document.getElementById(id);
export function formatWaktu(t) { if (!Number.isFinite(t) || t < 0) return '-:--.---'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(3).padStart(6, '0')}`; }
const AKSEN = '#f5b51c';
const teks = (el, t) => { if (el && el._t !== t) { el._t = t; el.textContent = t; } };
const kelas = (el, k, v) => { if (el && el['_' + k] !== v) { el['_' + k] = v; el.classList.toggle(k, v); } };

export class Hud {
  constructor() {
    this.e = Object.fromEntries(['loading', 'menu', 'hud', 'pause', 'finish', 'loading-bar', 'loading-text', 'pos', 'lap', 'lap-label', 'loc-label', 'standings', 'race-time', 'lap-time', 'best-time', 'best-label', 'pesan', 'pesan-a', 'pesan-b', 'salah-arah', 'portal-pindah', 'portal-jarak', 'portal-nama', 'speed', 'gear', 'trans', 'ers-bar', 'gas-bar', 'rem-bar', 'tag-slip', 'tag-tc', 'tag-abs', 'lampu', 'cam-name', 'route-name', 'btn-mute', 'btn-sound', 'btn-end-free'].map((k) => [k, $(k)]));
    this.peta = $('peta').getContext('2d'); this.tacho = $('tacho').getContext('2d'); this.pesanSisa = 0; this.akhirTampil = false; this.tik = 0; this.rpmHalus = 0;
  }
  muat(k, t) { this.e['loading-bar'].style.transform = `scaleX(${k})`; teks(this.e['loading-text'], t); if (k >= 1 && !t) this.e.loading.classList.remove('tampil'); }
  layar(m) { this.e.menu.classList.toggle('tampil', m === 'menu'); this.e.hud.classList.toggle('tampil', m === 'balap'); this.e.pause.classList.remove('tampil'); this.e.finish.classList.remove('tampil'); this.akhirTampil = false; }
  jeda(j, bebas = false) { this.e.pause.classList.toggle('tampil', j); if (this.e['btn-end-free']) this.e['btn-end-free'].style.display = bebas ? '' : 'none'; }
  bisu(b) { teks(this.e['btn-mute'], b ? 'Suara mati' : 'Suara'); teks(this.e['btn-sound'], b ? 'Suara mati' : 'Suara nyala'); }
  kamera(n) { teks(this.e['cam-name'], n[0] + n.slice(1).toLowerCase()); }
  pesan(a, b = '', dur = 2) { teks(this.e['pesan-a'], a); teks(this.e['pesan-b'], b); this.e.pesan.classList.add('tampil'); this.pesanSisa = dur; }
  portal(kn, jarakM = 0) {
    const el = this.e['portal-pindah']; if (!el) return;
    if (!kn) { kelas(el, 'tampil', false); return; }
    const m = Math.round(jarakM);
    teks(this.e['portal-jarak'], m > 18 ? `SIMPANG TERSAMBUNG · ${m} M` : 'SIMPANG TERSAMBUNG · SIAP PINDAH');
    teks(this.e['portal-nama'], `↗ ${kn.nama}`);
    kelas(el, 'tampil', true);
  }
  lampu(n, hijau) { const L = this.e.lampu; L.classList.add('tampil'); [...L.children].forEach((x, i) => { x.className = hijau ? 'hijau' : i < n ? 'merah' : ''; }); if (hijau) setTimeout(() => L.classList.remove('tampil'), 1100); }

  bangunMenu({ mobil, rute, suasana, pilihMobil, ubah }) {
    this.mobil = mobil; this.rute = rute; const buat = (wadah, isi, klik) => { for (const [v, html] of isi) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.innerHTML = html; b.onclick = () => klik(v); wadah.append(b); } };
    buat($('daftar-mobil'), mobil.map((m) => [m.id, `<i style="background:${m.color}"></i><b>${m.name}</b><small>${m.number}</small>`]), pilihMobil);
    buat($('daftar-rute'), rute.map((r) => [r.id, `<b>${r.name}</b><small>${r.lengthLabel}</small>`]), (v) => ubah('trackId', v));
    buat($('opsi-timeId'), ['day', 'sunset', 'night', 'rain'].map((k) => [k, suasana[k].label]), (v) => ubah('timeId', v));
    buat($('opsi-laps'), [[1, '1 Lap'], [2, '2 Lap'], [3, '3 Lap'], [0, 'Bebas']], (v) => ubah('laps', v));
    buat($('opsi-difficulty'), [['rookie', 'Pemula'], ['pro', 'Mahir'], ['alien', 'Pro']], (v) => ubah('difficulty', v));
    buat($('opsi-manual'), [[false, 'Otomatis'], [true, 'Manual']], (v) => ubah('manual', v));
    buat($('opsi-bantuan'), [[false, 'Murni'], [true, 'Stabil']], (v) => ubah('bantuan', v));
    buat($('opsi-kualitas'), [['auto', 'Otomatis'], ['rendah', 'Rendah'], ['sedang', 'Sedang'], ['tinggi', 'Tinggi']], (v) => ubah('kualitas', v));
  }
  pilihan(c, rekor) {
    const m = this.mobil.find((x) => x.id === c.carId), p = m.physics; teks($('spec-name'), m.name); teks($('spec-brand'), m.brand); teks($('spec-desc'), m.desc);
    const kota = [['Tenaga', `${Math.round(p.peakPowerW / 745.7)} hp`], ['Bobot', `${p.mass.toLocaleString('id-ID')} kg`], ['Garis merah', `${p.redlineRpm.toLocaleString('id-ID')} rpm`]]; $('spec-angka').innerHTML = kota.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    const batas = { laju: [77, 81], tarik: [325, 362], tikung: [1.44, 1.62], rem: [14.6, 16.4] };
    const isi = { laju: p.topSpeed, tarik: p.peakPowerW / p.mass, tikung: p.gripG, rem: p.brakeDecel };
    for (const k in batas) $('stat-' + k).style.transform = `scaleX(${0.3 + 0.7 * (isi[k] - batas[k][0]) / (batas[k][1] - batas[k][0])})`;
    const tandai = (w, v) => [...w.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(v))); tandai($('daftar-mobil'), c.carId); tandai($('daftar-rute'), c.trackId); for (const k of ['timeId', 'laps', 'difficulty', 'manual', 'bantuan', 'kualitas']) tandai($('opsi-' + k), c[k]);
    const labelRekor = c.laps === 0 ? (Number.isFinite(rekor) && rekor > 0 ? `${Math.round(rekor).toLocaleString('id-ID')} pts` : 'Belum ada') : (Number.isFinite(rekor) ? formatWaktu(rekor) : 'Belum ada');
    teks($('rekor'), labelRekor); teks($('rute-ket'), this.rute.find((r) => r.id === c.trackId).subtitle);
  }

  gambarPeta(track) {
    const m = track.minimap, S = 2, w = 168 * S, pad = 14 * S, k = Math.min((w - 2 * pad) / Math.max(1, m.maxX - m.minX), (w - 2 * pad) / Math.max(1, m.maxZ - m.minZ)), ox = (w - (m.maxX - m.minX) * k) / 2 - m.minX * k, oz = (w - (m.maxZ - m.minZ) * k) / 2 - m.minZ * k;
    this.pk = (x, z) => [x * k + ox, z * k + oz];
    const c2 = (this.dasar = document.createElement('canvas')); c2.width = c2.height = w; $('peta').width = $('peta').height = w; const g = c2.getContext('2d'), P = new Path2D();
    m.pts.forEach((p, i) => { const [x, y] = this.pk(p.x, p.z); i ? P.lineTo(x, y) : P.moveTo(x, y); });
    if (m.tutup) P.closePath();
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,10,12,.75)'; g.lineWidth = 11 * S / 2; g.stroke(P); g.strokeStyle = 'rgba(255,255,255,.88)'; g.lineWidth = 5 * S / 2; g.stroke(P);
    // Sorot ruas jalan kota dengan warna emas lembut di minimap agar pembeda Tol vs Kota jelas
    if (m.pts.some((p) => p.k)) {
      const K = new Path2D(); let aktif = false;
      m.pts.forEach((p) => { const [x, y] = this.pk(p.x, p.z); if (p.k) { if (!aktif) { K.moveTo(x, y); aktif = true; } else K.lineTo(x, y); } else aktif = false; });
      g.strokeStyle = '#60d3ff'; g.lineWidth = 5 * S / 2; g.stroke(K);
    }
    const titik = m.tutup ? (Number.isFinite(track.finis) && track.finis < track.length * 0.95 ? [track.mulai, track.finis] : [track.mulai]) : (Number.isFinite(track.finis) ? [track.mulai, track.finis] : [track.mulai, track.akhir]);
    for (const s of titik) { const a = track.titik(s, 0), b = track.titik(track.wrapS(s + 8), 0), [x, y] = this.pk(a.x, a.z), t = Math.atan2(b.z - a.z, b.x - a.x); g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = AKSEN; g.fillRect(-2 * S / 2, -9 * S / 2, 4 * S / 2, 18 * S / 2); g.restore(); }
    // Penanda titik hub koneksi antar-map (berlian emas-biru di minimap)
    for (const kn of (track.peta.koneksi || [])) {
      const a = track.titik(kn.s, 0), [x, y] = this.pk(a.x, a.z);
      g.save(); g.translate(x, y); g.rotate(Math.PI / 4);
      g.fillStyle = '#0e2847'; g.fillRect(-5.5, -5.5, 11, 11);
      g.fillStyle = AKSEN; g.fillRect(-3.6, -3.6, 7.2, 7.2);
      g.restore();
    }
  }

  mulai(track, c, rekor, sesi = null) {
    const e = this.e;
    const namaRute = sesi?.mode === 'tur' ? `Etape ${sesi.etapeIdx + 1}/${sesi.etapeDaftar.length} · ${track.def.name}` : sesi?.mode === 'bebas' ? `Jelajah · ${track.def.name}` : track.def.name;
    teks(e['route-name'], namaRute);
    this.rekor = rekor;
    const bebas = sesi?.mode === 'bebas', tur = sesi?.mode === 'tur';
    teks(e['lap-label'], bebas ? 'Jarak' : (track.tutup && !tur ? 'Lap' : 'Sisa'));
    teks(e['loc-label'], track.peta.ruasNama?.length ? 'Lokasi' : 'Posisi tol');
    teks(e['best-label'], bebas ? 'Skor' : 'Terbaik');
    teks(e['best-time'], bebas ? '0' : formatWaktu(rekor));
    kelas(e['best-time'], 'kombo', false);
    teks(e.trans, c.manual ? 'Manual Q/E' : 'Otomatis');
    this.kamera(['KEJAR', 'DEKAT', 'KAP', 'KOKPIT'][c.kamera]);
    e.pesan.classList.remove('tampil');
    this.portal(null);
    this.lampu(0, false);
    $('touch').classList.toggle('tampil', matchMedia('(pointer: coarse)').matches);
    this.gambarPeta(track);
  }

  gantiEtape(track, sesi) {
    const namaRute = sesi.mode === 'tur' ? `Etape ${sesi.etapeIdx + 1}/${sesi.etapeDaftar.length} · ${track.def.name}` : `Jelajah · ${track.def.name}`;
    teks(this.e['route-name'], namaRute);
    const bebas = sesi?.mode === 'bebas';
    teks(this.e['lap-label'], bebas ? 'Jarak' : 'Sisa');
    teks(this.e['loc-label'], track.peta.ruasNama?.length ? 'Lokasi' : 'Posisi tol');
    teks(this.e['best-label'], bebas ? 'Skor' : 'Terbaik');
    this.portal(null);
    this.gambarPeta(track);
  }

  perbarui(dt, { racers, pemain, waktu, track, config, sesi }) {
    const e = this.e, s = pemain.state, urut = [...racers].sort((a, b) => b.state.totalProgress - a.state.totalProgress);
    teks(e.pos, String(urut.indexOf(pemain) + 1));
    const bebas = sesi?.mode === 'bebas', tur = sesi?.mode === 'tur';
    const jarakEtapeIni = track.tutup ? Math.max(0, s.totalProgress) : Math.max(0, s.trackS - track.mulai);
    if (bebas) {
      const totalKm = (sesi.jarakLalu + jarakEtapeIni) / 1000;
      teks(e.lap, `${totalKm.toFixed(1).replace('.', ',')} km`);
      const k = sesi.kombo > 1 ? ` ×${sesi.kombo}` : '';
      teks(e['best-time'], `${Math.floor(sesi.skor).toLocaleString('id-ID')}${k}`);
      kelas(e['best-time'], 'kombo', sesi.kombo > 1);
    } else if (tur) {
      const sisaTotal = Math.max(0, sesi.totalJarakTur - (sesi.jarakLalu + jarakEtapeIni));
      teks(e.lap, `${(sisaTotal / 1000).toFixed(1).replace('.', ',')} km`);
      teks(e['best-time'], formatWaktu(this.rekor));
    } else if (track.tutup) {
      const totLap = Math.max(1, config.laps);
      const sisaM = Math.max(0, track.finis - Math.max(0, s.totalProgress));
      teks(e.lap, `${Math.min(totLap, s.lap)}/${totLap} · ${(sisaM / 1000).toFixed(1).replace('.', ',')} km`);
      teks(e['best-time'], formatWaktu(this.rekor));
    } else {
      const sisaM = Math.max(0, track.finis - s.trackS);
      teks(e.lap, `${(sisaM / 1000).toFixed(1).replace('.', ',')} km`);
      teks(e['best-time'], formatWaktu(this.rekor));
    }
    teks(e['race-time'], formatWaktu(waktu));
    if (track.peta.ruasNama?.length) {
      const z = track.zonaDi(s.trackS);
      let nm = z.nama.replace(' · Jl. Ir. Soekarno', '').replace(/\s*->.*/, '');
      if (nm.length > 22) nm = nm.replace(/\s*\([^)]*\)/, '');
      teks(e['lap-time'], nm.slice(0, 24));
    } else {
      teks(e['lap-time'], `KM ${Math.max(0, Math.floor(track.peta.km[0] * s.trackS + track.peta.km[1]))}`);
    }
    teks(e.speed, String(Math.round(Math.abs(s.speed) * 3.6))); teks(e.gear, s.gear < 0 ? 'R' : String(s.gear));
    e['ers-bar'].style.transform = `scaleX(${s.ers.toFixed(3)})`; e['gas-bar'].style.transform = `scaleX(${s.throttle.toFixed(3)})`; e['rem-bar'].style.transform = `scaleX(${s.brake.toFixed(3)})`;
    kelas(e['tag-slip'], 'nyala', s.slipstream); kelas(e['tag-tc'], 'nyala', s.tc > 0.05 && s.speed > 1); kelas(e['tag-abs'], 'nyala', s.abs > 0.05); kelas(e['salah-arah'], 'tampil', s.wrongWay);
    if (this.pesanSisa > 0 && (this.pesanSisa -= dt) <= 0) e.pesan.classList.remove('tampil');
    this._tacho(s, dt);
    if ((this.tik += dt) > 0.2) {
      this.tik = 0; const depan = urut[0].state.totalProgress;
      e.standings.innerHTML = urut.map((r, i) => { const q = r.state, j = Math.max(0, depan - q.totalProgress) / Math.max(30, q.speed); return `<li class="${q.isPlayer ? 'saya' : ''}"><span>${i + 1}</span><i style="background:${q.spec.color}"></i><b>${q.spec.shortName}</b><em>${i ? (q.finished ? 'selesai' : '+' + j.toFixed(1)) : ''}</em></li>`; }).join('');
    }
    const g = this.peta, w = this.dasar.width; g.clearRect(0, 0, w, w); g.drawImage(this.dasar, 0, 0);
    for (const r of [...racers].sort((a, b) => a.state.isPlayer - b.state.isPlayer)) {
      const [x, y] = this.pk(r.state.pos.x, r.state.pos.z), q = r.state;
      g.save(); g.translate(x, y);
      if (q.isPlayer) { g.rotate(-q.yaw); g.fillStyle = AKSEN; g.strokeStyle = '#0b0d0f'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); }
      else { g.fillStyle = q.spec.color; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.stroke(); }
      g.restore();
    }
  }

  _tacho(s, dt) {
    // Takometer analog-digital melingkar transparan ala Oversteer & Soundergames!
    const g = this.tacho, W = 380, H = 380, cx = W / 2, cy = H / 2, R = 158;
    const red = s.spec.physics.redlineRpm;
    this.rpmHalus += (s.rpm - this.rpmHalus) * Math.min(1, dt * 30);
    const mak = Math.ceil(red / 1000) * 1000 + 500;
    const a0 = Math.PI * 0.80, a1 = Math.PI * 2.20, span = a1 - a0;
    const ang = (r) => a0 + span * Math.max(0, Math.min(1, r / mak));
    const dekat = this.rpmHalus > red * 0.94;
    const kedip = dekat && ((performance.now() / 55) | 0) % 2;

    g.clearRect(0, 0, W, H);
    // Lingkaran bayangan lembut agar angka putih selalu tajam di latar langit terang maupun malam
    const bg = g.createRadialGradient(cx, cy, R * 0.35, cx, cy, R * 1.12);
    bg.addColorStop(0, 'rgba(6, 9, 14, 0.34)');
    bg.addColorStop(0.78, 'rgba(6, 9, 14, 0.24)');
    bg.addColorStop(1, 'rgba(6, 9, 14, 0)');
    g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, R * 1.12, 0, Math.PI * 2); g.fill();

    // Busur latar tipis & zona redline merah-oranye menyala
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255, 255, 255, 0.16)'; g.lineWidth = 7;
    g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
    g.strokeStyle = 'rgba(255, 68, 38, 0.85)'; g.lineWidth = 7;
    g.beginPath(); g.arc(cx, cy, R, ang(red), a1); g.stroke();

    // Busur aktif RPM berpendar putih / oranye-merah saat dekat redline
    const aCur = ang(this.rpmHalus);
    g.save();
    g.strokeStyle = kedip ? '#ff4a2e' : dekat ? '#ff5e2b' : '#ffffff';
    g.shadowColor = dekat ? 'rgba(255, 76, 36, 0.9)' : 'rgba(255, 255, 255, 0.55)';
    g.shadowBlur = 14; g.lineWidth = 8.5;
    g.beginPath(); g.arc(cx, cy, R, a0, aCur); g.stroke();
    g.restore();

    // Garis skala tiap 500 & 1000 RPM + angka putih tajam
    g.font = '600 22px Bahnschrift, "Segoe UI", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let r = 0; r <= mak; r += 500) {
      const a = ang(r), ca = Math.cos(a), sa = Math.sin(a);
      const besar = r % 1000 === 0;
      const inRed = r >= red;
      const rIn = R - (besar ? 22 : 13), rOut = R - 4;
      g.strokeStyle = inRed ? '#ff5e42' : (besar ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.42)');
      g.lineWidth = besar ? 3.2 : 2;
      g.beginPath(); g.moveTo(cx + ca * rIn, cy + sa * rIn); g.lineTo(cx + ca * rOut, cy + sa * rOut); g.stroke();
      if (besar) {
        g.fillStyle = inRed ? '#ff7659' : 'rgba(255,255,255,0.90)';
        g.fillText(String(r / 1000), cx + ca * (R - 42), cy + sa * (R - 42));
      }
    }

    // Jarum merah-oranye menyala tajam ala Oversteer / Porsche 911
    const cn = Math.cos(aCur), sn = Math.sin(aCur);
    g.save();
    g.strokeStyle = '#ff5a26';
    g.shadowColor = 'rgba(255, 84, 30, 0.9)'; g.shadowBlur = 12;
    g.lineWidth = 4.5; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx + cn * (R - 58), cy + sn * (R - 58));
    g.lineTo(cx + cn * (R + 4), cy + sn * (R + 4));
    g.stroke();
    g.restore();

    // Label kecil model mobil rapi di atas angka kecepatan (tidak bertumpuk)
    g.font = '600 15px Bahnschrift, "Segoe UI", sans-serif';
    g.fillStyle = 'rgba(255, 255, 255, 0.70)';
    g.fillText(s.spec.shortName.toUpperCase(), cx, cy - 68);
  }

  akhir(urut, pemain, c, rekorBaru, sesi = null) {
    const n = urut.indexOf(pemain) + 1, s = pemain.state; this.akhirTampil = true;
    if (sesi?.mode === 'bebas') {
      const jarakM = sesi.tutup ? Math.max(0, s.totalProgress) : Math.max(0, s.trackS - sesi.mulaiSekarang);
      const km = ((sesi.jarakLalu + jarakM) / 1000).toFixed(1).replace('.', ',');
      teks($('finish-judul'), `Jelajah ${km} km`);
      teks($('res-lbl-1'), 'Skor total'); teks($('res-total'), `${Math.floor(sesi.skor).toLocaleString('id-ID')} pts`);
      teks($('res-lbl-2'), 'Salip tipis'); teks($('res-best'), `${sesi.salip}× (maks ×${sesi.komboMaks})`);
      teks($('res-lbl-3'), 'Laju puncak'); teks($('res-top'), `${Math.round(Math.max(sesi.puncakKmh, s.topSpeedKmh))} km/j`);
      $('finish-tabel').innerHTML = `<li><span>⏱</span><b>Durasi jelajah</b><em>${formatWaktu(sesi.durasi)}</em></li><li><span>🛣</span><b>Ruas tol dilalui</b><em>${sesi.ruasDilalui} koridor</em></li><li class="saya"><span>★</span><b>Rekor skor jelajah</b><em>${Math.floor(Math.max(sesi.skor, Number.isFinite(this.rekor) ? this.rekor : 0)).toLocaleString('id-ID')} pts${rekorBaru ? ' (BARU!)' : ''}</em></li>`;
    } else {
      teks($('finish-judul'), sesi?.mode === 'tur' ? (n === 1 ? 'Juara Tur 35 km!' : `Posisi ${n} · Tur 35 km`) : (n === 1 ? 'Juara' : `Posisi ${n}`));
      teks($('res-lbl-1'), 'Waktu'); teks($('res-total'), formatWaktu(s.finishTime));
      teks($('res-lbl-2'), 'Rekor'); teks($('res-best'), rekorBaru ? formatWaktu(s.finishTime) : formatWaktu(this.rekor));
      teks($('res-lbl-3'), 'Laju puncak'); teks($('res-top'), `${Math.round(Math.max(sesi?.puncakKmh || 0, s.topSpeedKmh))} km/j`);
      $('finish-tabel').innerHTML = urut.map((r, i) => `<li class="${r === pemain ? 'saya' : ''}"><span>${i + 1}</span><i style="background:${r.state.spec.color}"></i><b>${r.state.spec.shortName}</b><em>${r.state.finished ? formatWaktu(r.state.finishTime) : 'masih di jalan'}</em></li>`).join('');
    }
    this.e.finish.classList.add('tampil'); this.e.hud.classList.remove('tampil');
  }
}
