import { WARNA, CAR_CATALOG, KELAS, UPGRADE_SPECS, PART, KIT, cariMobil, gayaTekan, paketBaku, pindahkanDandan, hitungRating, terapkanUpgradeFisik } from './katalog.js';
import { AERO, slotModel } from './cars.js';

/**
 * Garasi Showroom 3D bergaya A_VUepzxwGA:
 * Sidebar kiri transparan dengan hierarki:
 *   home (MY GARAGE) -> work (WORK ON THIS CAR) -> paint (PAINT & LOOK) / parts (PARTS & BODYKIT) / upgrades (UPGRADES)
 * Menampilkan rating performa (320-999 + tier), bar statistik ganda (standar vs hasil upgrade hijau),
 * palet warna 2 baris (14 warna) + cat Satin/Metalik/Gloss/Doff + warna velg + bodykit + upgrade performa.
 */
const $ = (id) => document.getElementById(id), KUNCI = 'apex_garasi_v1';
const VELG_WARNA = [['Asli', null], ['Hitam', '#0b0c0e'], ['Abu Tua', '#3b3f45'], ['Perak', '#b9bec4'], ['Putih', '#e8e9ea'], ['Emas', '#b8862b'], ['Perunggu', '#6a4424']];
const SUDUT = {
  home: [-36, 1.55, 6.2],
  work: [-42, 1.48, 5.9],
  paint: [-42, 1.55, 5.9],
  paket: [-38, 1.48, 6.4],
  cat: [-42, 1.55, 5.9],
  kap: [-16, 2.05, 5.0],
  atap: [-38, 2.55, 5.6],
  kanard: [-30, 0.95, 6.0],
  bibir: [-28, 0.85, 6.3],
  sayap: [-146, 1.65, 5.4],
  difuser: [-160, 0.90, 6.2],
  skirt: [-82, 0.95, 6.3],
  bemper: [-24, 0.95, 6.4],
  spatbor: [-52, 1.10, 5.0],
  pintu: [-88, 1.15, 5.4],
  spion: [-50, 1.35, 4.6],
  samping: [-122, 1.18, 5.2],
  bagasi: [-152, 1.75, 5.2],
  buritan: [-158, 1.00, 6.4],
  bongkar: [-40, 2.05, 8.4],
  velg: [-72, 0.78, 4.6],
  kaca: [-98, 1.28, 5.2],
  tinggi: [-86, 0.88, 6.0],
  orbit: [-36, 1.55, 6.2],
};
const KAMERA_LIHAT = [
  ['3/4 Front', [-36, 1.55, 6.2]],
  ['Side', [-88, 1.15, 5.9]],
  ['Rear 3/4', [-145, 1.48, 6.0]],
  ['Wheels', [-72, 0.78, 4.5]],
  ['Low Hero', [-28, 0.85, 5.4]],
];
const DESC = {
  home: 'Pilih mobil, putar kamera di showroom, atau langsung turun ke jalan Surabaya.',
  work: 'Sesuaikan cat, bodykit, velg, tinggi bodi, dan tingkatkan performa mesin, ban, rem, serta bobot.',
  paint: 'Pilih warna bodi 2 baris, hasil akhir Gloss / Metalik / Satin / Doff, warna velg, kaca film, dan tinggi bodi.',
  parts: 'Semua panel bisa dilepas dan diganti satu per satu. Explode membongkar mobil supaya tiap panel terlihat. Tiap part mengubah bobot, gaya tekan, dan laju puncak.',
  upgrades: 'Upgrade performa langsung mempengaruhi akselerasi, top speed, daya cengkeram, dan rating mobil.',
};

export class Garasi {
  constructor({ ubah, pilihMobil, lihat, selesai, jalan, rev, bongkar }) {
    this.ubah = ubah;
    this.bongkar = bongkar;
    this.terbongkar = false;
    this.pilihMobil = pilihMobil;
    this.lihat = lihat;
    this.selesai = selesai;
    this.jalan = jalan;
    this.rev = rev;
    this.halaman = 'home';
    this.camIdx = 0;
    this.slot = null;
    this.id = CAR_CATALOG[0].id;
    try { this.simpanan = JSON.parse(localStorage.getItem(KUNCI)) || {}; } catch { this.simpanan = {}; }
    for (const id in this.simpanan) this.simpanan[id] = pindahkanDandan(this.simpanan[id]);
  }

  dandan(id) { return this.simpanan[id] || {}; }

  buka(id, halaman = 'home') {
    this.id = id;
    this.halaman = halaman;
    this.slot = null;
    if (this.terbongkar) this.bongkar?.(false);
    this.terbongkar = false;
    this._gambar();
    this._sudut(halaman === 'paint' ? 'paint' : halaman === 'parts' ? 'paket' : 'home');
  }

  _sudut(k) { this.lihat?.(SUDUT[k] || SUDUT.home); }

  _pasang(d, sudutKey = null) {
    const bersih = Object.fromEntries(Object.entries(d).filter(([, v]) => v !== null && v !== undefined && v !== 0));
    this.simpanan[this.id] = bersih;
    if (!Object.keys(bersih).length) delete this.simpanan[this.id];
    try { localStorage.setItem(KUNCI, JSON.stringify(this.simpanan)); } catch { /* mode privat */ }
    this.ubah?.(bersih, sudutKey);
    this._gambar();
    if (sudutKey) this._sudut(sudutKey);
  }

  _statUpdate(s, d) {
    const pBase = s.physics;
    const pUp = terapkanUpgradeFisik(pBase, d);
    const { score, tier } = hitungRating(s, d);
    $('garasi-nama').textContent = `${s.brand} ${s.name}`;
    $('garasi-rating').textContent = String(score);
    $('garasi-tier').textContent = tier;
    $('garasi-ket').textContent = `· Kelas ${s.kelas}`;
    $('garasi-specs').innerHTML = [
      ['Tenaga', `${Math.round(pUp.peakPowerW / 735.5)} PS`],
      ['Bobot', `${pUp.mass.toLocaleString('id-ID')} kg`],
      ['Tekan 200', `${Math.round(gayaTekan(pUp) * 3086 / 9.81)} kg`],
    ].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');

    const batas = { laju: [45, 102], tarik: [65, 480], tikung: [1.05, 1.86], rem: [10.0, 15.8] };
    const tikung = (p) => p.gripG * (1 + gayaTekan(p) * 1975 / (p.mass * 9.81));     // cengkeram di 160 km/jam, jadi gaya tekan ikut terbaca
    const bIsi = { laju: pBase.topSpeed, tarik: pBase.peakPowerW / pBase.mass, tikung: tikung(pBase), rem: pBase.brakeDecel };
    const gIsi = { laju: pUp.topSpeed, tarik: pUp.peakPowerW / pUp.mass, tikung: tikung(pUp), rem: pUp.brakeDecel };
    const norm = (k, val) => Math.max(0.08, Math.min(1, 0.14 + 0.86 * (val - batas[k][0]) / (batas[k][1] - batas[k][0])));
    for (const k in batas) {
      $('gstat-' + k + '-b').style.transform = `scaleX(${norm(k, bIsi[k])})`;
      $('gstat-' + k + '-g').style.transform = `scaleX(${norm(k, gIsi[k])})`;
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
    const sp = this._el('span', '', label);
    b.append(sp);
    if (sub) b.append(this._el('small', '', sub));
    b.onclick = onclick;
    return b;
  }

  _grup(judul, child, cls = 'opsi-grp') {
    const g = this._el('div', cls);
    g.append(this._el('span', '', judul), child);
    return g;
  }

  /** Pilihan tiap slot pada model ini: [nilai, nama, keterangan]; nilai null = bawaan pabrik. */
  _pilihanPart(slot, ada) {
    const baku = ada.includes('asli') || ada.includes('standar');
    const efek = (p) => [p.bobot && `${p.bobot > 0 ? '+' : '−'}${Math.abs(p.bobot)} kg`, p.tekan && `tekan ${p.tekan > 0 ? '+' : '−'}${Math.round(Math.abs(p.tekan) * 700 * 3086 / 9.81)}`, p.cengkeram && `+${Math.round((p.cengkeram - 1) * 100)}% grip`].filter(Boolean).join(' · ');
    const isi = Object.entries(PART[slot].isi).filter(([v]) => (v === 'tanpa' ? baku && AERO.test(slot) : /^(karbon|x?lebar)/.test(v) ? baku : ada.includes(v.replace(/_karbon$/, ''))));
    return [[null, baku || !/^(kanard|sayap)$/.test(slot) ? 'Standar' : 'Tanpa', 'Pabrik'], ...isi.map(([v, p]) => [v, p.nama, efek(p)])];
  }

  _geserMobil(delta) {
    const i = CAR_CATALOG.findIndex((c) => c.id === this.id);
    const next = CAR_CATALOG[(i + delta + CAR_CATALOG.length) % CAR_CATALOG.length];
    this.id = next.id;
    this.pilihMobil?.(next.id);
    this._gambar();
  }

  _gambar() {
    const s = cariMobil(this.id);
    const d = this.dandan(this.id);
    const P = paketBaku(s);
    const m = slotModel(this.id, P) || { slot: {} };
    this._statUpdate(s, d);

    const subMap = { home: 'MY GARAGE', work: 'WORK ON THIS CAR', paint: 'PAINT AND LOOK', parts: 'PARTS & BODYKIT', upgrades: 'PERFORMANCE UPGRADES' };
    $('garasi-sub').textContent = subMap[this.halaman] || 'MY GARAGE';
    $('garasi-desc').textContent = DESC[this.halaman] || '';

    const isi = $('garasi-isi');
    const frag = [];
    const pilih = (k, v) => ({ ...d, [k]: v });

    if (this.halaman === 'home') {
      // Class quick filter row
      const rowK = this._el('div', 'seg-row');
      for (const k of KELAS) {
        rowK.append(this._btn(k, '', () => {
          const target = CAR_CATALOG.find((c) => c.kelas === k);
          if (target) { this.id = target.id; this.pilihMobil?.(target.id); this._gambar(); }
        }, s.kelas === k));
      }
      frag.push(this._grup('Kelas', rowK));

      // CAR < 1 OF N > stepper
      const idx = CAR_CATALOG.findIndex((c) => c.id === this.id) + 1;
      const st = this._el('div', 'stepper');
      st.append(
        this._btn('‹', '', () => this._geserMobil(-1)),
        this._el('div', 'stepper-label', `CAR ${idx} OF ${CAR_CATALOG.length}`),
        this._btn('›', '', () => this._geserMobil(1)),
      );
      frag.push(st);
      frag.push(this._el('div', 'nav-row-sep'));

      frag.push(this._btn('Drive This Car', 'utama', () => (this.jalan ? this.jalan() : this.selesai?.())));
      frag.push(this._navBtn('Work On This Car', 'Paint · Parts · Tune', () => { this.halaman = 'work'; this._gambar(); this._sudut('work'); }));

      const camLabel = KAMERA_LIHAT[this.camIdx % KAMERA_LIHAT.length][0];
      frag.push(this._navBtn('Look At', camLabel, () => {
        this.camIdx = (this.camIdx + 1) % KAMERA_LIHAT.length;
        this.lihat?.(KAMERA_LIHAT[this.camIdx][1]);
        this._gambar();
      }));

      const revBtn = this._navBtn('Rev Engine', 'Tahan', () => {});
      revBtn.onpointerdown = () => this.rev?.(true);
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) revBtn.addEventListener(ev, () => this.rev?.(false));
      frag.push(revBtn);

      frag.push(this._navBtn('Back', '', () => this.selesai?.(), 'kembali'));
    } else if (this.halaman === 'work') {
      frag.push(this._navBtn('Paint and Look', 'Warna · Velg · Kaca', () => { this.halaman = 'paint'; this._gambar(); this._sudut('paint'); }));
      frag.push(this._navBtn('Parts & Bodykit', 'Panel · Wide · Aero', () => { this.halaman = 'parts'; this._gambar(); this._sudut('paket'); }));
      frag.push(this._navBtn('Upgrades', 'Mesin · Ban · Rem', () => { this.halaman = 'upgrades'; this._gambar(); this._sudut('home'); }));
      frag.push(this._el('div', 'nav-row-sep'));
      frag.push(this._navBtn('Reset to Stock', 'Hapus modifikasi', () => this._pasang({}, 'home')));
      frag.push(this._navBtn('Back', '', () => { this.halaman = 'home'; this._gambar(); this._sudut('home'); }, 'kembali'));
    } else if (this.halaman === 'paint') {
      // Visual 2-row 7-col Paint Swatches (14 warna)
      const grid = this._el('div', 'swatch-grid');
      const curCat = d.cat || null;
      const bStock = this._btn('', 'swatch-btn', () => this._pasang(pilih('cat', null), 'cat'), !curCat);
      bStock.style.background = s.color;
      bStock.title = 'Warna Bawaan';
      const swList = WARNA.slice(0, 14);
      grid.append(...swList.map(([n, w]) => {
        const btn = this._btn('', 'swatch-btn', () => this._pasang(pilih('cat', w === s.color && !curCat ? null : w), 'cat'), curCat === w || (!curCat && w === s.color));
        btn.style.background = w;
        btn.title = n;
        return btn;
      }));
      frag.push(this._grup('Colour', grid));
      if (curCat) frag.push(this._btn('Reset Colour', '', () => this._pasang(pilih('cat', null), 'cat')));

      // Paint Finish (Gloss / Metallic / Satin / Matte)
      const fin = this._el('div', 'seg-row wrap2');
      const curJ = d.jenis || 'kilap';
      for (const [n, v] of [['Gloss', 'kilap'], ['Metallic', 'metalik'], ['Satin', 'satin'], ['Matte', 'doff']]) {
        fin.append(this._btn(n, '', () => this._pasang(pilih('jenis', v === 'kilap' ? null : v), 'cat'), curJ === v));
      }
      frag.push(this._grup('Finish', fin));

      // Rim Style (if swappable)
      if (m.velg) {
        const rRow = this._el('div', 'seg-row wrap');
        rRow.append(this._btn('Asli', '', () => this._pasang(pilih('velg', null), 'velg'), !d.velg));
        for (const c of CAR_CATALOG.filter((x) => x.id !== this.id)) {
          rRow.append(this._btn(c.shortName, '', () => this._pasang(pilih('velg', c.id), 'velg'), d.velg === c.id));
        }
        frag.push(this._grup('Rims', rRow));
      }

      // Rim Color Swatches
      const rCol = this._el('div', 'swatch-grid');
      for (const [n, w] of VELG_WARNA) {
        const btn = this._btn('', 'swatch-btn', () => this._pasang(pilih('velgWarna', w), 'velg'), (d.velgWarna || null) === w);
        btn.style.background = w || '#7c8288';
        btn.title = `Velg ${n}`;
        rCol.append(btn);
      }
      frag.push(this._grup('Rim Colour', rCol));

      // Window Tint
      const wRow = this._el('div', 'seg-row');
      for (const [n, v] of [['Clear', 0], ['60%', 1], ['90%', 2]]) {
        wRow.append(this._btn(n, '', () => this._pasang(pilih('kaca', v || null), 'kaca'), (d.kaca | 0) === v));
      }
      frag.push(this._grup('Window Tint', wRow));

      // Ride Height
      const hRow = this._el('div', 'seg-row');
      for (const [n, v] of [['Stock', 0], ['−2 cm', -0.02], ['−4 cm', -0.04]]) {
        hRow.append(this._btn(n, '', () => this._pasang(pilih('tinggi', v || null), 'tinggi'), (d.tinggi || 0) === v));
      }
      frag.push(this._grup('Ride Height', hRow));

      frag.push(this._navBtn('Back', '', () => { this.halaman = 'work'; this._gambar(); this._sudut('work'); }, 'kembali'));
    } else if (this.halaman === 'parts') {
      // Daftar kategori part; yang dipilih dibuka jadi daftar pilihannya
      const ada = Object.keys(PART).filter((k) => m.slot[k] && this._pilihanPart(k, m.slot[k]).length > 1);
      const nilai = (k) => (this._pilihanPart(k, m.slot[k]).some(([v]) => v === d[k]) ? d[k] : null);
      if (this.slot && !ada.includes(this.slot)) this.slot = null;
      if (this.slot) {
        frag.length = 0;
        const list = this._el('div', 'daftar');
        for (const [v, nama, ket] of this._pilihanPart(this.slot, m.slot[this.slot])) {
          const b = this._btn('', '', () => this._pasang(pilih(this.slot, v), this.slot), nilai(this.slot) === v);
          b.append(this._el('b', '', nama), this._el('small', '', ket));
          list.append(b);
        }
        frag.push(this._grup(PART[this.slot].nama, list));
        frag.push(this._navBtn('All Parts', '', () => { this.slot = null; this._gambar(); this._sudut('paket'); }, 'kembali'));
      } else {
        if (ada.length) {
          const kit = Object.fromEntries(ada.filter((k) => this._pilihanPart(k, m.slot[k]).some(([v]) => v === KIT[k])).map((k) => [k, KIT[k]]));
          const kosong = Object.fromEntries(Object.keys(PART).map((k) => [k, null])), row = this._el('div', 'seg-row wrap2');
          row.append(
            this._btn('Full Kit', '', () => this._pasang({ ...d, ...kosong, ...kit }, 'paket'), Object.keys(kit).every((k) => d[k] === kit[k])),
            this._btn('Remove All', '', () => this._pasang({ ...d, ...kosong }, 'paket'), ada.every((k) => nilai(k) === null)),
          );
          row.append(this._btn(this.terbongkar ? 'Assemble' : 'Explode', 'lebar-penuh', () => { this.terbongkar = !this.terbongkar; this.bongkar?.(this.terbongkar); this._gambar(); this._sudut(this.terbongkar ? 'bongkar' : 'paket'); }, this.terbongkar));
          frag.push(row);
        }
        for (const k of ada) {
          const kini = this._pilihanPart(k, m.slot[k]).find(([v]) => v === nilai(k));
          frag.push(this._navBtn(PART[k].nama, kini[1], () => { this.slot = k; this._gambar(); this._sudut(k); }, 'ramping'));
        }
        frag.push(this._navBtn('Back', '', () => { this.halaman = 'work'; if (this.terbongkar) { this.terbongkar = false; this.bongkar?.(false); } this._gambar(); this._sudut('work'); }, 'kembali'));
      }
    } else if (this.halaman === 'upgrades') {
      const specs = [
        ['Engine & ECU', 'upMesin', UPGRADE_SPECS.mesin],
        ['Tires & Grip', 'upBan', UPGRADE_SPECS.ban],
        ['Brakes', 'upRem', UPGRADE_SPECS.rem],
        ['Weight', 'upBobot', UPGRADE_SPECS.bobot],
      ];
      for (const [label, key, arr] of specs) {
        const row = this._el('div', 'seg-row wrap2');
        const cur = d[key] | 0;
        for (const u of arr) {
          row.append(this._btn(u.nama, '', () => this._pasang(pilih(key, u.id || null), 'home'), cur === u.id));
        }
        frag.push(this._grup(label, row));
      }
      frag.push(this._navBtn('Back', '', () => { this.halaman = 'work'; this._gambar(); this._sudut('work'); }, 'kembali'));
    }

    isi.replaceChildren(...frag);
  }
}
