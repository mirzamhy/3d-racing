/** Semua tulisan dan panel di layar. Tidak menyentuh keadaan permainan; hanya menerima data lalu menggambarnya. */
const $ = (id) => document.getElementById(id);
export function formatWaktu(t) { if (!Number.isFinite(t) || t < 0) return '-:--.---'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(3).padStart(6, '0')}`; }
const AKSEN = '#f5b51c';
const teks = (el, t) => { if (el._t !== t) { el._t = t; el.textContent = t; } };
const kelas = (el, k, v) => { if (el['_' + k] !== v) { el['_' + k] = v; el.classList.toggle(k, v); } };

export class Hud {
  constructor() {
    this.e = Object.fromEntries(['loading', 'menu', 'hud', 'pause', 'finish', 'loading-bar', 'loading-text', 'pos', 'lap', 'lap-total', 'standings', 'race-time', 'lap-time', 'best-time', 'pesan', 'pesan-a', 'pesan-b', 'salah-arah', 'speed', 'gear', 'trans', 'ers-bar', 'gas-bar', 'rem-bar', 'tag-slip', 'tag-tc', 'tag-abs', 'lampu', 'cam-name', 'route-name', 'btn-mute', 'btn-sound'].map((k) => [k, $(k)]));
    this.peta = $('peta').getContext('2d'); this.tacho = $('tacho').getContext('2d'); this.pesanSisa = 0; this.akhirTampil = false; this.tik = 0; this.rpmHalus = 0;
  }
  muat(k, t) { this.e['loading-bar'].style.transform = `scaleX(${k})`; teks(this.e['loading-text'], t); if (k >= 1 && !t) this.e.loading.classList.remove('tampil'); }
  layar(m) { this.e.menu.classList.toggle('tampil', m === 'menu'); this.e.hud.classList.toggle('tampil', m === 'balap'); this.e.pause.classList.remove('tampil'); this.e.finish.classList.remove('tampil'); this.akhirTampil = false; }
  jeda(j) { this.e.pause.classList.toggle('tampil', j); }
  bisu(b) { teks(this.e['btn-mute'], b ? 'Suara mati' : 'Suara'); teks(this.e['btn-sound'], b ? 'Suara mati' : 'Suara nyala'); }
  kamera(n) { teks(this.e['cam-name'], n[0] + n.slice(1).toLowerCase()); }
  pesan(a, b = '', dur = 2) { teks(this.e['pesan-a'], a); teks(this.e['pesan-b'], b); this.e.pesan.classList.add('tampil'); this.pesanSisa = dur; }
  lampu(n, hijau) { const L = this.e.lampu; L.classList.add('tampil'); [...L.children].forEach((x, i) => { x.className = hijau ? 'hijau' : i < n ? 'merah' : ''; }); if (hijau) setTimeout(() => L.classList.remove('tampil'), 1100); }

  bangunMenu({ mobil, rute, suasana, pilihMobil, ubah }) {
    this.mobil = mobil; this.rute = rute; const buat = (wadah, isi, klik) => { for (const [v, html] of isi) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.innerHTML = html; b.onclick = () => klik(v); wadah.append(b); } };
    buat($('daftar-mobil'), mobil.map((m) => [m.id, `<i style="background:${m.color}"></i><b>${m.name}</b><small>${m.number}</small>`]), pilihMobil);
    buat($('daftar-rute'), rute.map((r) => [r.id, `<b>${r.name}</b><small>${r.lengthLabel}</small>`]), (v) => ubah('trackId', v));
    buat($('opsi-timeId'), ['day', 'sunset', 'night'].map((k) => [k, suasana[k].label]), (v) => ubah('timeId', v));
    buat($('opsi-laps'), [1, 2, 3, 5].map((n) => [n, String(n)]), (v) => ubah('laps', v));
    buat($('opsi-difficulty'), [['rookie', 'Pemula'], ['pro', 'Mahir'], ['alien', 'Pro']], (v) => ubah('difficulty', v));
    buat($('opsi-manual'), [[false, 'Otomatis'], [true, 'Manual']], (v) => ubah('manual', v));
    buat($('opsi-bantuan'), [[true, 'Penuh'], [false, 'Ringan']], (v) => ubah('bantuan', v));
    buat($('opsi-kualitas'), [['auto', 'Otomatis'], ['rendah', 'Rendah'], ['sedang', 'Sedang'], ['tinggi', 'Tinggi']], (v) => ubah('kualitas', v));
  }
  pilihan(c, rekor) {
    const m = this.mobil.find((x) => x.id === c.carId), p = m.physics; teks($('spec-name'), m.name); teks($('spec-brand'), m.brand); teks($('spec-desc'), m.desc);
    const kota = [['Tenaga', `${Math.round(p.peakPowerW / 745.7)} hp`], ['Bobot', `${p.mass.toLocaleString('id-ID')} kg`], ['Garis merah', `${p.redlineRpm.toLocaleString('id-ID')} rpm`]]; $('spec-angka').innerHTML = kota.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    const batas = { laju: [77, 81], tarik: [325, 362], tikung: [1.44, 1.62], rem: [14.6, 16.4] }, isi = { laju: p.topSpeed, tarik: p.peakPowerW / p.mass, tikung: p.gripG, rem: p.brakeDecel }; for (const k in batas) $('stat-' + k).style.transform = `scaleX(${0.3 + 0.7 * (isi[k] - batas[k][0]) / (batas[k][1] - batas[k][0])})`;
    const tandai = (w, v) => [...w.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(v))); tandai($('daftar-mobil'), c.carId); tandai($('daftar-rute'), c.trackId); for (const k of ['timeId', 'laps', 'difficulty', 'manual', 'bantuan', 'kualitas']) tandai($('opsi-' + k), c[k]);
    teks($('rekor'), Number.isFinite(rekor) ? formatWaktu(rekor) : 'Belum ada'); teks($('rute-ket'), this.rute.find((r) => r.id === c.trackId).subtitle);
  }

  mulai(track, c, rekor) {
    const e = this.e; teks(e['lap-total'], `/${c.laps}`); teks(e['route-name'], track.def.name); this.rekor = rekor; teks(e['best-time'], formatWaktu(rekor)); teks(e.trans, c.manual ? 'Manual Q/E' : 'Otomatis'); this.kamera(['KEJAR', 'DEKAT', 'KAP', 'KOKPIT'][c.kamera]); e.pesan.classList.remove('tampil'); this.lampu(0, false);
    $('touch').classList.toggle('tampil', matchMedia('(pointer: coarse)').matches);
    const m = track.minimap, S = 2, w = 168 * S, pad = 14 * S, k = Math.min((w - 2 * pad) / (m.maxX - m.minX), (w - 2 * pad) / (m.maxZ - m.minZ)), ox = (w - (m.maxX - m.minX) * k) / 2 - m.minX * k, oz = (w - (m.maxZ - m.minZ) * k) / 2 - m.minZ * k; this.pk = (x, z) => [x * k + ox, z * k + oz];
    const c2 = (this.dasar = document.createElement('canvas')); c2.width = c2.height = w; $('peta').width = $('peta').height = w; const g = c2.getContext('2d'), P = new Path2D(); m.pts.forEach((p, i) => { const [x, y] = this.pk(p.x, p.z); i ? P.lineTo(x, y) : P.moveTo(x, y); }); P.closePath(); g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,10,12,.75)'; g.lineWidth = 11 * S / 2; g.stroke(P); g.strokeStyle = 'rgba(255,255,255,.88)'; g.lineWidth = 5 * S / 2; g.stroke(P);
    const a = m.pts[0], b = m.pts[1], [x, y] = this.pk(a.x, a.z), t = Math.atan2(b.z - a.z, b.x - a.x); g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = AKSEN; g.fillRect(-2 * S / 2, -9 * S / 2, 4 * S / 2, 18 * S / 2); g.restore();
  }

  perbarui(dt, { racers, pemain, waktu, config: c }) {
    const e = this.e, s = pemain.state, urut = [...racers].sort((a, b) => b.state.totalProgress - a.state.totalProgress); teks(e.pos, String(urut.indexOf(pemain) + 1)); teks(e.lap, String(Math.min(c.laps, s.lap))); teks(e['race-time'], formatWaktu(waktu)); teks(e['lap-time'], formatWaktu(Math.max(0, waktu - s.lapStartTime))); teks(e['best-time'], formatWaktu(Math.min(this.rekor, s.bestLapTime)));
    teks(e.speed, String(Math.round(Math.abs(s.speed) * 3.6))); teks(e.gear, s.gear < 0 ? 'R' : String(s.gear)); e['ers-bar'].style.transform = `scaleX(${s.ers.toFixed(3)})`; e['gas-bar'].style.transform = `scaleX(${s.throttle.toFixed(3)})`; e['rem-bar'].style.transform = `scaleX(${s.brake.toFixed(3)})`;
    kelas(e['tag-slip'], 'nyala', s.slipstream); kelas(e['tag-tc'], 'nyala', s.tc > 0.05 && s.speed > 1); kelas(e['tag-abs'], 'nyala', s.abs > 0.05); kelas(e['salah-arah'], 'tampil', s.wrongWay); if (this.pesanSisa > 0 && (this.pesanSisa -= dt) <= 0) e.pesan.classList.remove('tampil');
    this._tacho(s, dt); if ((this.tik += dt) > 0.2) { this.tik = 0; const depan = urut[0].state.totalProgress; e.standings.innerHTML = urut.map((r, i) => { const q = r.state, j = Math.max(0, depan - q.totalProgress) / Math.max(30, q.speed); return `<li class="${q.isPlayer ? 'saya' : ''}"><span>${i + 1}</span><i style="background:${q.spec.color}"></i><b>${q.spec.shortName}</b><em>${i ? (q.finished ? 'selesai' : '+' + j.toFixed(1)) : ''}</em></li>`; }).join(''); }
    const g = this.peta, w = this.dasar.width; g.clearRect(0, 0, w, w); g.drawImage(this.dasar, 0, 0); for (const r of [...racers].sort((a, b) => a.state.isPlayer - b.state.isPlayer)) { const [x, y] = this.pk(r.state.pos.x, r.state.pos.z), q = r.state; g.save(); g.translate(x, y); if (q.isPlayer) { g.rotate(-q.yaw); g.fillStyle = AKSEN; g.strokeStyle = '#0b0d0f'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); } else { g.fillStyle = q.spec.color; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.stroke(); } g.restore(); }
  }

  _tacho(s, dt) {
    const g = this.tacho, W = 560, H = 56, red = s.spec.physics.redlineRpm; this.rpmHalus += (s.rpm - this.rpmHalus) * Math.min(1, dt * 30); const mak = Math.ceil(red / 1000) * 1000 + 500, x = (r) => 4 + (W - 8) * r / mak, dekat = this.rpmHalus > red * 0.955, kedip = dekat && (performance.now() / 55 | 0) % 2; g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(4, 26, W - 8, 16); g.fillStyle = 'rgba(224,60,44,.75)'; g.fillRect(x(red), 26, W - 4 - x(red), 16); g.fillStyle = kedip ? '#ff5a45' : dekat ? '#e03c2c' : '#fff'; g.fillRect(4, 26, Math.max(0, x(Math.min(mak, this.rpmHalus)) - 4), 16);
    g.font = '600 17px Bahnschrift, "Segoe UI", sans-serif'; g.textAlign = 'center'; for (let r = 0; r <= mak; r += 1000) { g.fillStyle = r >= red ? '#ff8a7a' : 'rgba(255,255,255,.82)'; g.fillRect(x(r) - 1, 20, 2, 5); if (r) g.fillText(String(r / 1000), x(r), 15); }
  }

  akhir(urut, pemain, c, rekorBaru) {
    const n = urut.indexOf(pemain) + 1, s = pemain.state; this.akhirTampil = true; teks($('finish-judul'), n === 1 ? 'Juara' : `Posisi ${n}`); teks($('res-total'), formatWaktu(s.finishTime)); teks($('res-best'), formatWaktu(s.bestLapTime) + (rekorBaru ? ' (rekor)' : '')); teks($('res-top'), `${Math.round(s.topSpeedKmh)} km/j`);
    $('finish-tabel').innerHTML = urut.map((r, i) => `<li class="${r === pemain ? 'saya' : ''}"><span>${i + 1}</span><i style="background:${r.state.spec.color}"></i><b>${r.state.spec.shortName}</b><em>${r.state.finished ? formatWaktu(r.state.finishTime) : `putaran ${r.state.lap}/${c.laps}`}</em></li>`).join(''); this.e.finish.classList.add('tampil'); this.e.hud.classList.remove('tampil');
  }
}
