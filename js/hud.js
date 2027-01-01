import { DialLayar } from './spido.js';
import { Peta } from './peta.js';
import { cariMobil, hitungRating } from './katalog.js';

/** Semua tulisan, sidebar menu bergaya A_VUepzxwGA, preview peta balap, panel live Weather & Graphics, dan HUD. */
const $ = (id) => document.getElementById(id);
export function formatWaktu(t) { if (!Number.isFinite(t) || t < 0) return '-:--.---'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(3).padStart(6, '0')}`; }
const formatGap = (sec) => { const d = Math.max(0, sec); return d < 60 ? `+${d.toFixed(1)}` : `+${Math.floor(d / 60)}m${String(Math.floor(d % 60)).padStart(2, '0')}`; };
const teks = (el, t) => { if (el && el._t !== t) { el._t = t; el.textContent = t; } };
const kelas = (el, k, v) => { if (el && el['_' + k] !== v) { el['_' + k] = v; el.classList.toggle(k, v); } };

const LIGHT_OPTS = [['day', 'Day'], ['sunset', 'Sunset'], ['overcast', 'Overcast'], ['dark_overcast', 'Dark'], ['night', 'Night']];
const ROAD_OPTS = [['dry', 'Dry'], ['damp', 'Damp'], ['wet', 'Wet']];
const WEATHER_OPTS = [['clear', 'Clear'], ['cloudy', 'Cloudy'], ['light', 'Light Rain'], ['heavy', 'Storm']];
const TRAFFIC_OPTS = [['none', 'None'], ['light', 'Light'], ['medium', 'Medium'], ['dense', 'Dense']];
const SEASON_OPTS = [['normal', 'Normal'], ['tabebuya', 'Tabebuya'], ['dry', 'Kemarau']];
const LABEL_LIGHT = { day: 'Siang', sunset: 'Senja', overcast: 'Mendung', dark_overcast: 'Mendung Gelap', night: 'Malam', rain: 'Hujan' };
const LABEL_ROAD = { dry: 'Kering', damp: 'Lembap', wet: 'Basah' };
const LABEL_TRAF = { none: 'Sepi', light: 'Ringan', medium: 'Sedang', dense: 'Padat' };

const MENU_DESC = {
  hub: 'Jelajahi jalanan Surabaya secara bebas, ikuti balapan sirkuit, atau buka showroom garasi 3D.',
  races: 'Pilih sirkuit tol & kota Surabaya. Preview lintasan di kanan menampilkan jalur dan rekor terbaik.',
  weather: 'Atur waktu, kondisi aspal, hujan, kepadatan lalu lintas, dan musim Surabaya secara terpisah & langsung.',
  graphics: 'Sesuaikan resolusi, pantulan basah SSR, ambient occlusion, motion blur, FOV, dan pencahayaan.',
  controls: 'Dukungan keyboard dan gamepad standar. Tekan T saat berkendara untuk ubah cuaca & lalu lintas.',
};

export class Hud {
  constructor() {
    this.e = Object.fromEntries([
      'loading', 'menu', 'hud', 'pause', 'finish', 'loading-bar', 'loading-text',
      'pos', 'lap', 'lap-label', 'lap-rem', 'standings', 'race-block', 'free-block', 'free-km', 'free-env',
      'race-time', 'jalan-kini', 'jalan-lanjut', 'best-time', 'best-label', 'fps-badge',
      'belok-warn', 'prox-warn', 'pesan', 'pesan-a', 'pesan-b', 'salah-arah',
      'portal-pindah', 'portal-jarak', 'portal-nama', 'speed', 'gear', 'tag-slip', 'tag-tc', 'tag-abs',
      'lampu', 'lampu-teks', 'cam-name', 'route-name', 'btn-mute', 'btn-end-free', 'panel-live', 'live-judul', 'live-isi', 'live-desc',
    ].map((k) => [k, $(k)]));
    this.peta = new Peta($('peta'), $('peta-besar'));
    this.dial = new DialLayar($('tacho'));
    this.pesanSisa = 0;
    this.akhirTampil = false;
    this.tik = 0;
    this.fpsTik = 0;
    this.fpsEma = 60;
    this.menuView = 'hub';
    this.liveView = null;
    this.petaCache = new Map();
    this.prevTrackId = '';
  }

  muat(k, t) {
    this.e['loading-bar'].style.transform = `scaleX(${k})`;
    teks(this.e['loading-text'], t);
    if (k >= 1 && !t) this.e.loading.classList.remove('tampil');
  }

  layar(m) {
    $('garasi').classList.toggle('tampil', m === 'garasi');
    this.e.menu.classList.toggle('tampil', m === 'menu');
    this.e.hud.classList.toggle('tampil', m === 'balap');
    this.e.pause.classList.remove('tampil');
    this.e.finish.classList.remove('tampil');
    this.e['panel-live'].classList.remove('tampil');
    this.liveView = null;
    this.akhirTampil = false;
    if (m === 'menu') this._gambarMenu();
  }

  jeda(j, bebas = false) {
    this.e.pause.classList.toggle('tampil', j);
    if (this.e['btn-end-free']) this.e['btn-end-free'].style.display = bebas ? '' : 'none';
  }

  bisu(b) {
    teks(this.e['btn-mute'], b ? 'Suara: Mati' : 'Suara: Nyala');
    this.audioMuted = b;
    if (this.e.menu.classList.contains('tampil')) this._gambarMenu();
  }

  kamera(n) { teks(this.e['cam-name'], n[0] + n.slice(1).toLowerCase()); }
  pesan(a, b = '', dur = 2) { teks(this.e['pesan-a'], a); teks(this.e['pesan-b'], b); this.e.pesan.classList.add('tampil'); this.pesanSisa = dur; }

  portal(kn, jarakM = 0) {
    const el = this.e['portal-pindah']; if (!el) return;
    if (!kn) { kelas(el, 'tampil', false); return; }
    const m = Math.round(jarakM);
    teks(this.e['portal-jarak'], m > 18 ? `Simpang tersambung, ${m} m lagi` : 'Simpang tersambung, siap pindah');
    teks(this.e['portal-nama'], kn.nama);
    kelas(el, 'tampil', true);
  }

  lampu(n, hijau) {
    const L = this.e.lampu, pods = L.querySelectorAll('.lampu-pod'), T = this.e['lampu-teks'];
    clearTimeout(this._lampuTimer);
    if (!n && !hijau) { L.classList.remove('tampil', 'go-mode'); teks(T, ''); pods.forEach((x) => x.classList.remove('merah')); return; }
    L.classList.add('tampil');
    L.classList.toggle('go-mode', Boolean(hijau));
    this.e.pesan.classList.remove('tampil');
    pods.forEach((x, i) => x.classList.toggle('merah', !hijau && i < n));
    if (hijau) {
      teks(T, 'GO!');
      this._lampuTimer = setTimeout(() => { L.classList.remove('tampil', 'go-mode'); teks(T, ''); }, 750);
    } else {
      teks(T, n >= 5 ? 'HOLD' : n >= 4 ? '1' : n >= 3 ? '2' : n >= 2 ? '3' : 'READY');
    }
  }

  _el(tag, cls = '', text = '') {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  _btn(text, cls, onclick, pressed = null) {
    const b = this._el('button', cls, text);
    b.type = 'button';
    if (pressed !== null) b.setAttribute('aria-pressed', String(Boolean(pressed)));
    if (onclick) b.onclick = onclick;
    return b;
  }

  _navBtn(label, sub, onclick, cls = '') {
    const b = this._el('button', `nav-item ${cls}`.trim());
    b.type = 'button';
    b.append(this._el('span', '', label));
    if (sub) b.append(this._el('small', '', sub));
    b.onclick = onclick;
    return b;
  }

  _grup(judul, child) {
    const g = this._el('div', 'opsi-grp');
    g.append(this._el('span', '', judul), child);
    return g;
  }

  bangunMenu({ mobil, rute, ubah, aturLingkungan, aturGrafis, mulaiBalapan, mulaiJelajah, bukaGarasi, bukaPeta, toggleBisu }) {
    this.mobil = mobil;
    this.rute = rute;
    this.cb = { ubah, aturLingkungan, aturGrafis, mulaiBalapan, mulaiJelajah, bukaGarasi, bukaPeta, toggleBisu };
    this.menuView = 'hub';
    this.audioMuted = false;
  }

  setMenuView(view) {
    this.menuView = view;
    this._gambarMenu();
  }

  _isiCuaca(wadah, c) {
    const out = [];
    const mkRow = (judul, opts, cur, key, cls = 'seg-row wrap') => {
      const row = this._el('div', cls);
      for (const [val, lbl] of opts) {
        row.append(this._btn(lbl, '', () => this.cb.aturLingkungan(key, val), cur === val));
      }
      return this._grup(judul, row);
    };
    const lCur = c.timeId === 'rain' ? 'night' : c.timeId;
    out.push(mkRow('Light', LIGHT_OPTS, lCur, 'timeId', 'seg-row wrap'));
    out.push(mkRow('Road Surface', ROAD_OPTS, c.roadWet || 'wet', 'roadWet', 'seg-row'));
    out.push(mkRow('Weather', WEATHER_OPTS, c.weatherId || 'cloudy', 'weatherId', 'seg-row wrap2'));
    out.push(mkRow('Traffic', TRAFFIC_OPTS, c.trafficId || 'medium', 'trafficId', 'seg-row wrap2'));
    out.push(mkRow('Season (Surabaya)', SEASON_OPTS, c.seasonId || 'normal', 'seasonId', 'seg-row'));
    wadah.replaceChildren(...out);
  }

  _isiGrafis(wadah, c) {
    const out = [];
    const mkRow = (judul, opts, cur, key, cls = 'seg-row wrap2') => {
      const row = this._el('div', cls);
      for (const [val, lbl] of opts) {
        row.append(this._btn(lbl, '', () => this.cb.aturGrafis(key, val), String(cur) === String(val)));
      }
      return this._grup(judul, row);
    };
    out.push(mkRow('Preset', [['auto', 'Auto'], ['rendah', 'Low'], ['sedang', 'Medium'], ['tinggi', 'High']], c.kualitas, 'kualitas', 'seg-row'));
    out.push(mkRow('Render Scale', [[0, 'Auto'], [0.7, '70%'], [0.85, '85%'], [1.0, '100%']], c.renderScale || 0, 'renderScale', 'seg-row'));
    out.push(mkRow('Reflections (SSR)', [[true, 'On'], [false, 'Off']], c.ssr !== false, 'ssr', 'seg-row'));
    out.push(mkRow('Ambient Occlusion', [[true, 'On'], [false, 'Off']], c.ao !== false, 'ao', 'seg-row'));
    out.push(mkRow('Motion Blur', [[0, 'Off'], [0.5, 'Low'], [1, 'High']], c.motionBlur ?? 1, 'motionBlur', 'seg-row'));
    out.push(mkRow('Field of View', [[-6, '−6°'], [0, '0°'], [6, '+6°'], [12, '+12°']], c.fovOffset || 0, 'fovOffset', 'seg-row'));
    out.push(mkRow('Exposure', [[0.85, '0.85'], [1.0, '1.00'], [1.15, '1.15'], [1.3, '1.30']], c.expOffset || 1.0, 'expOffset', 'seg-row'));
    out.push(mkRow('Speedometer', [['balap', 'Race'], ['merek', 'Brand']], c.dial, 'dial', 'seg-row'));
    out.push(mkRow('FPS Counter', [[false, 'Off'], [true, 'On']], Boolean(c.showFps), 'showFps', 'seg-row'));
    wadah.replaceChildren(...out);
  }

  _gambarMenu() {
    const c = this.configKini;
    if (!c) return;
    const isi = $('menu-view-isi');
    const prev = $('race-preview');
    prev.hidden = this.menuView !== 'races';
    const subMap = { hub: 'SURABAYA', races: 'RACES & CIRCUITS', weather: 'WEATHER & TRAFFIC', graphics: 'GRAPHICS', controls: 'CONTROLS' };
    teks($('menu-sub'), subMap[this.menuView] || 'SURABAYA');
    teks($('menu-desc'), MENU_DESC[this.menuView] || '');

    const frag = [];
    if (this.menuView === 'hub') {
      frag.push(this._btn('Free Roam', 'utama', () => this.cb.mulaiJelajah()));
      frag.push(this._navBtn('Races', `${this.rute.length} Sirkuit`, () => this.setMenuView('races')));
      frag.push(this._navBtn('My Garage', 'Showroom 3D', () => this.cb.bukaGarasi('menu')));
      frag.push(this._navBtn('Weather & Traffic', `${LABEL_LIGHT[c.timeId] || c.timeId} · ${LABEL_ROAD[c.roadWet] || 'Basah'}`, () => this.setMenuView('weather')));
      frag.push(this._navBtn('Graphics', String(c.kualitas).toUpperCase(), () => this.setMenuView('graphics')));
      frag.push(this._navBtn('Full Map', 'OSM Surabaya', () => this.cb.bukaPeta()));
      frag.push(this._navBtn('Controls', 'Key & Pad', () => this.setMenuView('controls')));
      frag.push(this._el('div', 'nav-row-sep'));
      frag.push(this._navBtn('Audio', this.audioMuted ? 'Off' : 'On', () => this.cb.toggleBisu()));
    } else if (this.menuView === 'races') {
      const list = this._el('div', 'daftar');
      for (const r of this.rute) {
        const b = this._el('button', '', '');
        b.type = 'button';
        b.setAttribute('aria-pressed', String(c.trackId === r.id));
        b.append(this._el('b', '', r.name), this._el('small', '', r.lengthLabel));
        b.onclick = () => this.cb.ubah('trackId', r.id);
        list.append(b);
      }
      frag.push(list);
      frag.push(this._el('div', 'nav-row-sep'));

      const fRow = this._el('div', 'seg-row');
      for (const [v, l] of [[1, '1 Lap'], [2, '2 Lap'], [3, '3 Lap'], [0, 'Bebas']]) {
        fRow.append(this._btn(l, '', () => this.cb.ubah('laps', v), c.laps === v));
      }
      frag.push(this._grup('Format', fRow));

      const dRow = this._el('div', 'seg-row');
      for (const [v, l] of [['rookie', 'Rookie'], ['pro', 'Pro'], ['alien', 'Alien']]) {
        dRow.append(this._btn(l, '', () => this.cb.ubah('difficulty', v), c.difficulty === v));
      }
      frag.push(this._grup('Difficulty', dRow));

      const tRow = this._el('div', 'seg-row');
      tRow.append(
        this._btn('Auto', '', () => this.cb.ubah('manual', false), !c.manual),
        this._btn('Manual', '', () => this.cb.ubah('manual', true), Boolean(c.manual)),
        this._btn(c.bantuan ? 'Assist' : 'Pure', '', () => this.cb.ubah('bantuan', !c.bantuan), Boolean(c.bantuan)),
      );
      frag.push(this._grup('Driving', tRow));

      frag.push(this._btn(c.laps === 0 ? 'Start Free Roam' : 'Start Race', 'utama', () => this.cb.mulaiBalapan()));
      frag.push(this._navBtn('Back', '', () => this.setMenuView('hub'), 'kembali'));
      this._renderRacePreview(c, this.rekorKini);
    } else if (this.menuView === 'weather') {
      const box = this._el('div', 'sidebar-body');
      this._isiCuaca(box, c);
      frag.push(box);
      frag.push(this._navBtn('Back', '', () => this.setMenuView('hub'), 'kembali'));
    } else if (this.menuView === 'graphics') {
      const box = this._el('div', 'sidebar-body');
      this._isiGrafis(box, c);
      frag.push(box);
      frag.push(this._navBtn('Back', '', () => this.setMenuView('hub'), 'kembali'));
    } else if (this.menuView === 'controls') {
      const kList = [
        ['W / A / S / D', 'Gas · Rem · Kemudi'],
        ['Shift', 'Dorongan ERS'],
        ['Space', 'Rem Tangan / Drift'],
        ['Q / E', 'Gigi Turun / Naik (Manual)'],
        ['C', 'Ganti Kamera'],
        ['T', 'Weather & Traffic Live'],
        ['F', 'Pindah Map di Simpang'],
        ['M', 'Peta Besar Surabaya'],
        ['R', 'Reset ke Jalan'],
        ['Esc / P', 'Jeda'],
      ];
      const box = this._el('div', 'daftar');
      for (const [k, v] of kList) {
        const row = this._el('button', 'nav-item', '');
        row.type = 'button';
        row.style.cursor = 'default';
        row.append(this._el('span', '', v), this._el('small', '', k));
        box.append(row);
      }
      frag.push(box);
      frag.push(this._navBtn('Back', '', () => this.setMenuView('hub'), 'kembali'));
    }
    isi.replaceChildren(...frag);
  }

  bukaLive(jenis, c) {
    this.liveView = jenis;
    this.configKini = c;
    this.e.pause.classList.remove('tampil');
    this.e['panel-live'].classList.add('tampil');
    teks(this.e['live-judul'], jenis === 'graphics' ? 'GRAPHICS' : 'WEATHER & TRAFFIC');
    teks(this.e['live-desc'], jenis === 'graphics' ? MENU_DESC.graphics : 'Perubahan kondisi aspal, hujan, dan lalu lintas diterapkan seketika di jalan.');
    if (jenis === 'graphics') this._isiGrafis(this.e['live-isi'], c);
    else this._isiCuaca(this.e['live-isi'], c);
  }

  perbaruiLive(c) {
    this.configKini = c;
    if (!this.liveView || !this.e['panel-live'].classList.contains('tampil')) return;
    if (this.liveView === 'graphics') this._isiGrafis(this.e['live-isi'], c);
    else this._isiCuaca(this.e['live-isi'], c);
  }

  tutupLive() {
    this.liveView = null;
    this.e['panel-live'].classList.remove('tampil');
  }

  async _renderRacePreview(c, rekor) {
    const def = this.rute.find((r) => r.id === c.trackId) || this.rute[0];
    teks($('prev-title'), def.name);
    teks($('prev-sub'), def.subtitle);
    teks($('prev-format'), c.laps === 0 ? 'FREE ROAM · UNLIMITED' : def.isTour ? 'GRAND TOUR · 3 CIRCUITS' : `CIRCUIT · ${c.laps} LAP${c.laps > 1 ? 'S' : ''}`);
    teks($('prev-dist'), def.lengthLabel);
    teks($('prev-diff'), c.difficulty.toUpperCase());
    const lblRekor = c.laps === 0 ? (Number.isFinite(rekor) && rekor > 0 ? `${Math.round(rekor).toLocaleString('id-ID')} pts` : '—') : (Number.isFinite(rekor) ? formatWaktu(rekor) : '—');
    teks($('prev-best'), lblRekor);

    const idPeta = def.isTour ? def.etape[0] : def.id;
    const cv = $('race-map-preview');
    if (!cv) return;
    const g = cv.getContext('2d');
    if (!this.petaCache.has(idPeta)) {
      g.clearRect(0, 0, cv.width, cv.height);
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.font = '600 13px Bahnschrift, sans-serif';
      g.textAlign = 'center';
      g.fillText('MEMUAT RUTE…', cv.width / 2, cv.height / 2);
      try {
        const res = await fetch(`./assets/peta/${idPeta}.json`);
        if (res.ok) {
          const d = await res.json();
          const raw = d.jalur, kota = d.kota || [], pts = [];
          let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
          const step = Math.max(12, Math.floor((raw.length / 3) / 360));
          for (let i = 0; i < raw.length / 3; i += step) {
            const x = raw[i * 3], z = raw[i * 3 + 2], s = i * (d.langkah || 6);
            minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
            pts.push([x, z, kota.some(([a, b]) => s >= a && s <= b) ? 1 : 0]);
          }
          this.petaCache.set(idPeta, { pts, minX, maxX, minZ, maxZ, tutup: Boolean(d.tutup) });
        }
      } catch { /* abaikan */ }
    }
    const mm = this.petaCache.get(idPeta);
    if (!mm || this.configKini?.trackId !== def.id) return;
    const W = cv.width, H = cv.height, pad = 26;
    const dx = Math.max(1, mm.maxX - mm.minX), dz = Math.max(1, mm.maxZ - mm.minZ);
    const k = Math.min((W - pad * 2) / dx, (H - pad * 2) / dz);
    const ox = (W - dx * k) / 2, oz = (H - dz * k) / 2;
    const tx = (x) => ox + (x - mm.minX) * k, tz = (z) => oz + (z - mm.minZ) * k;

    g.clearRect(0, 0, W, H);
    // Subtle grid backdrop
    g.strokeStyle = 'rgba(255,255,255,0.045)'; g.lineWidth = 1;
    for (let x = 28; x < W; x += 36) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 28; y < H; y += 36) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

    // Outer glow gold line
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    mm.pts.forEach(([x, z], i) => (i ? g.lineTo(tx(x), tz(z)) : g.moveTo(tx(x), tz(z))));
    if (mm.tutup) g.closePath();
    g.strokeStyle = 'rgba(245, 140, 27, 0.25)'; g.lineWidth = 10; g.stroke();
    g.strokeStyle = '#f58c1b'; g.lineWidth = 3.2; g.stroke();

    // City arterial overlay in cyan-white
    g.beginPath();
    let inSeg = false;
    mm.pts.forEach(([x, z, isK]) => {
      if (isK) { if (!inSeg) { g.moveTo(tx(x), tz(z)); inSeg = true; } else g.lineTo(tx(x), tz(z)); }
      else inSeg = false;
    });
    g.strokeStyle = '#55c8f5'; g.lineWidth = 2.6; g.stroke();

    // Start marker dot
    if (mm.pts.length) {
      const [sx, sz] = mm.pts[0];
      g.fillStyle = '#fff'; g.beginPath(); g.arc(tx(sx), tz(sz), 5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#f58c1b'; g.lineWidth = 2.5; g.stroke();
    }
  }

  pilihan(c, rekor, dandan = {}) {
    this.configKini = c;
    this.rekorKini = rekor;
    const m = this.mobil.find((x) => x.id === c.carId) || this.mobil[0];
    const rt = hitungRating(m, dandan[m.id] || {});
    const trk = this.rute.find((r) => r.id === c.trackId) || this.rute[0];
    teks($('pill-rating'), String(rt.score));
    teks($('pill-car'), `${m.brand} ${m.name}`);
    teks($('pill-meta'), `${trk.name.split('·')[0].trim()} · ${LABEL_LIGHT[c.timeId] || c.timeId} · ${LABEL_ROAD[c.roadWet] || 'Basah'}`);
    if (this.e.menu.classList.contains('tampil')) this._gambarMenu();
    if (this.liveView) this.perbaruiLive(c);
  }

  mulai(track, c, rekor, sesi = null) {
    const e = this.e;
    this.configKini = c;
    const namaRute = sesi?.mode === 'tur' ? `Etape ${sesi.etapeIdx + 1}/${sesi.etapeDaftar.length} · ${track.def.name}` : sesi?.mode === 'bebas' ? `Jelajah · ${track.def.name}` : track.def.name;
    teks(e['route-name'], namaRute);
    this.rekor = rekor;
    const bebas = sesi?.mode === 'bebas', tur = sesi?.mode === 'tur';
    e['race-block'].hidden = bebas;
    e['free-block'].hidden = !bebas;
    teks(e['lap-label'], bebas ? 'Jarak' : (track.tutup && !tur ? 'Lap' : 'Sisa'));
    teks(e['best-label'], bebas ? 'Skor' : 'Terbaik');
    teks(e['best-time'], bebas ? '0' : formatWaktu(rekor));
    kelas(e['best-time'], 'skor', bebas);
    kelas(e['best-time'], 'kombo', false);
    this.manualKini = c.manual;
    this.gayaDial = c.dial;
    this.kamera(['KEJAR', 'DEKAT', 'KAP', 'KOKPIT'][c.kamera]);
    e.pesan.classList.remove('tampil');
    e['belok-warn'].hidden = true;
    e['prox-warn'].hidden = true;
    this.portal(null);
    this.lampu(0, false);
    this.tik = 1;
    $('touch').classList.toggle('tampil', matchMedia('(pointer: coarse)').matches);
    e['fps-badge'].hidden = !c.showFps;
    this.peta.ganti(track);
  }

  gantiEtape(track, sesi) {
    const namaRute = sesi.mode === 'tur' ? `Etape ${sesi.etapeIdx + 1}/${sesi.etapeDaftar.length} · ${track.def.name}` : `Jelajah · ${track.def.name}`;
    teks(this.e['route-name'], namaRute);
    const bebas = sesi?.mode === 'bebas';
    this.e['race-block'].hidden = bebas;
    this.e['free-block'].hidden = !bebas;
    teks(this.e['lap-label'], bebas ? 'Jarak' : 'Sisa');
    teks(this.e['best-label'], bebas ? 'Skor' : 'Terbaik');
    kelas(this.e['best-time'], 'skor', bebas);
    this.portal(null);
    this.peta.ganti(track);
  }

  perbarui(dt, { racers, pemain, waktu, track, config, lalin, sesi }) {
    const e = this.e, s = pemain.state, urut = [...racers].sort((a, b) => b.state.totalProgress - a.state.totalProgress);
    const bebas = sesi?.mode === 'bebas', tur = sesi?.mode === 'tur';
    e['race-block'].hidden = bebas;
    e['free-block'].hidden = !bebas;
    e['fps-badge'].hidden = !config.showFps;

    const jarakEtapeIni = track.tutup ? Math.max(0, s.totalProgress) : Math.max(0, s.trackS - track.mulai);
    if (bebas) {
      const totalKm = (sesi.jarakLalu + jarakEtapeIni) / 1000;
      teks(e['free-km'], `${totalKm.toFixed(1).replace('.', ',')} km`);
      teks(e['free-env'], `${LABEL_LIGHT[config.timeId] || config.timeId} · ${LABEL_ROAD[config.roadWet] || 'Basah'} · ${LABEL_TRAF[config.trafficId] || 'Sedang'}`);
      const k = sesi.kombo > 1 ? ` ×${sesi.kombo}` : '';
      teks(e['best-time'], `${Math.floor(sesi.skor).toLocaleString('id-ID')}${k}`);
      kelas(e['best-time'], 'kombo', sesi.kombo > 1);
    } else {
      teks(e.pos, String(urut.indexOf(pemain) + 1));
      if (tur) {
        const sisaTotal = Math.max(0, sesi.totalJarakTur - (sesi.jarakLalu + jarakEtapeIni));
        teks(e['lap-label'], 'STAGE');
        teks(e.lap, `${sesi.etapeIdx + 1}/${sesi.etapeDaftar.length}`);
        teks(e['lap-rem'], `${(sisaTotal / 1000).toFixed(1).replace('.', ',')} KM`);
      } else if (track.tutup) {
        const totLap = Math.max(1, config.laps);
        const sisaM = Math.max(0, track.finis - Math.max(0, s.totalProgress));
        teks(e['lap-label'], 'LAP');
        teks(e.lap, `${Math.min(totLap, s.lap)}/${totLap}`);
        teks(e['lap-rem'], `${(sisaM / 1000).toFixed(1).replace('.', ',')} KM`);
      } else {
        const sisaM = Math.max(0, track.finis - s.trackS);
        teks(e['lap-label'], 'DIST');
        teks(e.lap, `${(sisaM / 1000).toFixed(1).replace('.', ',')} km`);
        teks(e['lap-rem'], '');
      }
      teks(e['best-time'], formatWaktu(this.rekor));
    }

    teks(e['race-time'], formatWaktu(waktu));
    this.peta.ganti(track);
    if ((this.tikJalan = (this.tikJalan || 0) - dt) <= 0) {
      this.tikJalan = 0.15;
      const j = this.peta.petunjuk(s.trackS);
      teks(e['jalan-kini'], j.kini);
      teks(e['jalan-lanjut'], j.lanjut);
      kelas(e['jalan-lanjut'], 'tuju', !!j.tuju);
      if (j.sampai) this.pesan('Tujuan tercapai', j.sampai, 2.6);
    }
    teks(e.speed, String(Math.round(Math.abs(s.speed) * 3.6)));
    teks(e.gear, s.gear < 0 ? 'R' : String(s.gear));
    kelas(e['tag-slip'], 'nyala', s.slipstream);
    kelas(e['tag-tc'], 'nyala', s.tc > 0.05 && s.speed > 1);
    kelas(e['tag-abs'], 'nyala', s.abs > 0.05);
    kelas(e['salah-arah'], 'tampil', s.wrongWay);
    if (this.pesanSisa > 0 && (this.pesanSisa -= dt) <= 0) e.pesan.classList.remove('tampil');

    // Dynamic Turn Warning & Proximity Alert
    const kmh = Math.abs(s.speed) * 3.6;
    if (kmh > 85 && !s.wrongWay) {
      let maxC = 0;
      for (const d of [42, 68, 96]) {
        const cv = track.curvAt(track.wrapS(s.trackS + d));
        if (Math.abs(cv) > Math.abs(maxC)) maxC = cv;
      }
      if (Math.abs(maxC) > 0.0042) {
        e['belok-warn'].hidden = false;
        teks(e['belok-warn'], maxC > 0 ? 'SHARP RIGHT ►' : '◄ SHARP LEFT');
        kelas(e['belok-warn'], 'tajam', Math.abs(maxC) > 0.0068);
      } else {
        e['belok-warn'].hidden = true;
      }
    } else {
      e['belok-warn'].hidden = true;
    }

    let sisiDekat = 0;
    if (kmh > 35) {
      const cek = (ox, oz, oLat) => {
        const ds = Math.abs((track.deltaS ? track.deltaS(ox, s.trackS) : ox - s.trackS));
        if (ds < 3.8) {
          const dl = oLat - s.lateral;
          if (Math.abs(dl) > 1.5 && Math.abs(dl) < 4.7) sisiDekat = dl < 0 ? -1 : 1;
        }
      };
      for (const r of racers) if (r !== pemain) cek(r.state.trackS, 0, r.state.lateral);
      if (!sisiDekat && lalin?.vehicles?.length) {
        for (const v of lalin.vehicles) if (v.arah > 0) cek(v.s, 0, v.lat);
      }
    }
    if (sisiDekat) {
      e['prox-warn'].hidden = false;
      teks(e['prox-warn'], sisiDekat < 0 ? '◄ CAR LEFT' : 'CAR RIGHT ►');
    } else {
      e['prox-warn'].hidden = true;
    }

    if (config.showFps && dt > 0.0005) {
      this.fpsEma += (Math.min(240, 1 / dt) - this.fpsEma) * 0.14;
      if ((this.fpsTik += dt) > 0.35) {
        this.fpsTik = 0;
        teks(e['fps-badge'], `${Math.round(this.fpsEma)} FPS`);
      }
    }

    this._tacho(s, dt);
    if (!bebas && (this.tik += dt) > 0.2) {
      this.tik = 0; const depan = urut[0].state.totalProgress;
      e.standings.innerHTML = urut.map((r, i) => {
        const q = r.state, j = Math.max(0, depan - q.totalProgress) / Math.max(30, q.speed);
        const gap = i === 0 ? 'LEADER' : q.finished ? 'FIN' : formatGap(j);
        return `<li class="${q.isPlayer ? 'saya' : ''}"><span>${i + 1}</span><i style="background:${q.spec.color}"></i><b>${q.spec.shortName}</b><em>${gap}</em></li>`;
      }).join('');
    }
    this.peta.gambarMini(racers, pemain, dt);
  }

  _tacho(s) { this.dial.gambar(s, { manual: this.manualKini, gaya: this.gayaDial }); }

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
      teks($('finish-judul'), sesi?.mode === 'tur' ? (n === 1 ? 'Juara Tur!' : `Posisi ${n} · Tur`) : (n === 1 ? 'Juara' : `Posisi ${n}`));
      teks($('res-lbl-1'), 'Waktu'); teks($('res-total'), formatWaktu(s.finishTime));
      teks($('res-lbl-2'), 'Rekor'); teks($('res-best'), rekorBaru ? formatWaktu(s.finishTime) : formatWaktu(this.rekor));
      teks($('res-lbl-3'), 'Laju puncak'); teks($('res-top'), `${Math.round(Math.max(sesi?.puncakKmh || 0, s.topSpeedKmh))} km/j`);
      $('finish-tabel').innerHTML = urut.map((r, i) => `<li class="${r === pemain ? 'saya' : ''}"><span>${i + 1}</span><i style="background:${r.state.spec.color}"></i><b>${r.state.spec.shortName}</b><em>${r.state.finished ? formatWaktu(r.state.finishTime) : 'masih di jalan'}</em></li>`).join('');
    }
    this.e.finish.classList.add('tampil'); this.e.hud.classList.remove('tampil');
  }
}
