import * as THREE from 'three';
import { TIME_PRESETS, muatLangit, panggangLangit, setKabutSkala, LAMPU, N_LAMPU } from './cahaya.js';
import { muatTambahanPeta } from './aset.js';
import { bangunJalan } from './jalan.js';
import { bangunDunia } from './dunia.js';

export { TIME_PRESETS };

export const ETAPE_TUR = ['warugunung_krian', 'waru_dupak', 'waru_juanda'];
export const URUT_WAKTU = ['day', 'sunset', 'night', 'rain'];

/** Daftar SEMUA 7 sirkuit tertutup Tol + Jalan Kota Surabaya berbasis OpenStreetMap + DEM asli. */
export const TRACK_CATALOG = [
  {
    id: 'waru_dupak',
    name: 'Tol Waru–Dupak · Pusat Kota',
    subtitle: 'Putar 28,7 km · Al-Akbar · Tugu Pahlawan · Hotel Majapahit · TP · Bambu Runcing · Flyover Wonokromo',
    lengthLabel: '28,7 km',
    defaultTime: 'sunset',
    tutup: true,
    gerbang: 'GERBANG TOL WARU',
    menuju: 'DUPAK · TUGU PAHLAWAN · TP',
    halfWidth: 7.4,
    wallLeft: -7.78,
    wallRight: 7.52,
    benih: 11,
    wetRoad: false,
  },
  {
    id: 'waru_juanda',
    name: 'Tol Layang Juanda · MERR',
    subtitle: 'Putar 18,1 km · Tol Layang Juanda · Tambak Sumur · MERR Selatan · Jemursari · Ahmad Yani',
    lengthLabel: '18,1 km',
    defaultTime: 'day',
    tutup: true,
    gerbang: 'GERBANG TOL MENANGGAL',
    menuju: 'TOL JUANDA · MERR · JEMURSARI',
    halfWidth: 7.4,
    wallLeft: -7.78,
    wallRight: 7.52,
    benih: 23,
    wetRoad: false,
  },
  {
    id: 'warugunung_krian',
    name: 'Tol Warugunung · Pakuwon',
    subtitle: 'Putar 23,0 km · Tol Warugunung · Karangpilang · Wiyung · Pakuwon Mall · Ciputra World · Al-Akbar',
    lengthLabel: '23,0 km',
    defaultTime: 'sunset',
    tutup: true,
    gerbang: 'GERBANG TOL WARUGUNUNG',
    menuju: 'WIYUNG · PAKUWON · SATELIT',
    halfWidth: 7.4,
    wallLeft: -7.78,
    wallRight: 7.52,
    benih: 37,
    wetRoad: false,
  },
  {
    id: 'keliling_surabaya',
    name: 'Keliling Surabaya (Tol + Kota)',
    subtitle: 'Putar 39,6 km · Al-Akbar · Tugu Pahlawan · Majapahit · TP · Monkasel · MERR · Tol Juanda',
    lengthLabel: '39,6 km',
    defaultTime: 'sunset',
    tutup: true,
    gerbang: 'GERBANG TOL WARU',
    menuju: 'DUPAK · TUNJUNGAN · MERR',
    halfWidth: 7.4,
    wallLeft: -7.78,
    wallRight: 7.52,
    benih: 73,
    wetRoad: false,
  },
  {
    id: 'tp_darmo_ayani',
    name: 'TP · Bambu Runcing · Flyover',
    subtitle: 'Putar 25,0 km · Tunjungan Plaza · Bambu Runcing · Taman Bungkul · KBS · Flyover Wonokromo & Pasar Kembang',
    lengthLabel: '25,0 km',
    defaultTime: 'night',
    tutup: true,
    gerbang: 'TUNJUNGAN PLAZA (TP)',
    menuju: 'BAMBU RUNCING · DARMO · FLYOVER',
    halfWidth: 7.4,
    wallLeft: -7.78,
    wallRight: 7.52,
    benih: 89,
    wetRoad: false,
  },
  {
    id: 'surabaya_barat',
    name: 'Surabaya Barat · Pakuwon',
    subtitle: 'Putar 27,1 km · Tunjungan Plaza · Bambu Runcing · Ciputra World · HR Muhammad · Pakuwon Mall',
    lengthLabel: '27,1 km',
    defaultTime: 'sunset',
    tutup: true,
    gerbang: 'TUNJUNGAN PLAZA · BARAT',
    menuju: 'MAYJEN SUNGKONO · PAKUWON',
    halfWidth: 7.4,
    wallLeft: -7.78,
    wallRight: 7.52,
    benih: 101,
    wetRoad: false,
  },
  {
    id: 'suramadu_kenjeran',
    name: 'Suramadu · Tugu Suro Boyo',
    subtitle: 'Putar 29,1 km · TP · Monkasel · MERR · Jembatan Suroboyo · Tugu Suro Boyo Kenjeran · Suramadu · Tugu Pahlawan',
    lengthLabel: '29,1 km',
    defaultTime: 'sunset',
    tutup: true,
    gerbang: 'TUNJUNGAN · SURAMADU',
    menuju: 'MERR · KENJERAN · SURAMADU',
    halfWidth: 7.4,
    wallLeft: -7.78,
    wallRight: 7.52,
    benih: 113,
    wetRoad: false,
  },
  {
    id: 'tur_surabaya',
    name: 'Tur Grand Surabaya',
    subtitle: '3 Sirkuit Penuh Beruntun: Tol Warugunung–Pakuwon · Waru–Dupak–Kota · Tol Layang Juanda–MERR',
    lengthLabel: '69,7 km',
    defaultTime: 'day',
    isTour: true,
    etape: ETAPE_TUR,
    gerbang: 'GERBANG TOL WARUGUNUNG',
    menuju: 'SURABAYA RAYA',
    halfWidth: 7.4,
    wallLeft: -7.78,
    wallRight: 7.52,
    benih: 51,
    wetRoad: false,
  },
];

const BANK_MAKS = 0.055;
const petaCache = new Map();

async function muatPeta(id) {
  if (petaCache.has(id)) return petaCache.get(id);
  const res = await fetch(`./assets/peta/${id}.json`);
  if (!res.ok) throw new Error(`Gagal memuat peta ${id}: HTTP ${res.status}`);
  const data = await res.json();
  petaCache.set(id, data);
  return data;
}

/**
 * Garis tengah jalan dari titik OSM `peta.jalur`.
 * Mendukung rute terbuka (titik-ke-titik) maupun sirkuit tertutup penuh (`peta.tutup === true`).
 * Tiap segmen 6 m dibagi menjadi 3 sub-segmen 2 m dengan kurva Catmull-Rom agar tikungan halus
 * tanpa menggeser koordinat jarak `s` dari data peta.
 */
export function buatLintasan(def, peta) {
  const tutup = Boolean(peta.tutup);
  const raw = peta.jalur;
  const M = Math.floor(raw.length / 3);
  const stepIn = peta.langkah || 6;
  const sub = 3;
  const langkah = stepIn / sub;
  const N = tutup ? M * sub : (M - 1) * sub + 1;
  const length = (tutup ? N : N - 1) * langkah;

  const cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  const pt = (i, k) => {
    const idx = tutup ? ((i % M) + M) % M : Math.max(0, Math.min(M - 1, i));
    return raw[idx * 3 + k];
  };

  const pos = new Array(N);
  const segCount = tutup ? M : M - 1;
  for (let i = 0; i < segCount; i++) {
    for (let j = 0; j < sub; j++) {
      const t = j / sub;
      pos[i * sub + j] = new THREE.Vector3(
        cr(pt(i - 1, 0), pt(i, 0), pt(i + 1, 0), pt(i + 2, 0), t),
        cr(pt(i - 1, 1), pt(i, 1), pt(i + 1, 1), pt(i + 2, 1), t),
        cr(pt(i - 1, 2), pt(i, 2), pt(i + 1, 2), pt(i + 2, 2), t),
      );
    }
  }
  if (!tutup) pos[N - 1] = new THREE.Vector3(pt(M - 1, 0), pt(M - 1, 1), pt(M - 1, 2));

  const idxOf = (i) => (tutup ? ((i % N) + N) % N : Math.max(0, Math.min(N - 1, i)));
  const tan = new Array(N), right = new Array(N);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const a = pos[idxOf(i - 1)], b = pos[idxOf(i + 1)];
    const t = new THREE.Vector3().subVectors(b, a).normalize();
    tan[i] = t;
    right[i] = new THREE.Vector3().crossVectors(t, up).normalize();
  }

  const halus = (a, r) => {
    const b = new Float32Array(N);
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += a[idxOf(k)];
    for (let i = 0; i < N; i++) {
      b[i] = acc / (2 * r + 1);
      acc += a[idxOf(i + r + 1)] - a[idxOf(i - r)];
    }
    return b;
  };

  let curv = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const ia = idxOf(i - 4), ib = idxOf(i + 4);
    const a = tan[ia], b = tan[ib];
    let da = Math.atan2(b.x, -b.z) - Math.atan2(a.x, -a.z);
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    const span = tutup ? 8 * langkah : Math.max(langkah, (ib - ia) * langkah);
    curv[i] = da / span; // + = belok kanan
  }
  curv = halus(curv, 5);
  const kotaZones = peta.kota || [];
  const apakahKota = (s) => {
    if (!kotaZones.length) return false;
    const ws = wrapS(s);
    for (let k = 0; k < kotaZones.length; k++) if (ws >= kotaZones[k][0] && ws <= kotaZones[k][1]) return true;
    return false;
  };
  const satuArahZones = peta.satuArah || [];
  const apakahSatuArah = (s) => {
    if (!satuArahZones.length) return false;
    const ws = wrapS(s);
    for (let k = 0; k < satuArahZones.length; k++) if (ws >= satuArahZones[k][0] && ws <= satuArahZones[k][1]) return true;
    return false;
  };

  // Jalan kota memakai kemiringan melintang lebih datar daripada tikungan tol
  let bank = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const sHere = i * langkah;
    const isK = kotaZones.length ? kotaZones.some(([a, b]) => sHere >= a && sHere <= b) : false;
    const maxB = isK ? 0.022 : BANK_MAKS;
    bank[i] = Math.max(-maxB, Math.min(maxB, curv[i] * (isK ? 5.5 : 14)));
  }
  bank = halus(halus(bank, 18), 12);

  const wrapS = (s) => {
    if (tutup) {
      const r = s % length;
      return r < 0 ? r + length : r;
    }
    return s < 0 ? 0 : s > length - 1e-4 ? length - 1e-4 : s;
  };

  /** Selisih jarak bertanda a - b (mengikuti keliling terpendek pada sirkuit tertutup). */
  const deltaS = (a, b) => {
    let d = a - b;
    if (tutup) {
      const half = length * 0.5;
      if (d > half) d -= length;
      else if (d < -half) d += length;
    }
    return d;
  };

  const lerp = (a, b, f) => a + (b - a) * f;
  const pair = (s) => {
    const ws = wrapS(s), fi = ws / langkah;
    if (tutup) {
      const i0 = Math.floor(fi) % N;
      return [ws, i0, (i0 + 1) % N, fi - Math.floor(fi)];
    }
    const i0 = Math.min(N - 2, Math.floor(fi));
    return [ws, i0, i0 + 1, fi - i0];
  };

  function sampleTrack(s) {
    const [ws, i0, i1, f] = pair(s);
    const t = new THREE.Vector3().lerpVectors(tan[i0], tan[i1], f).normalize();
    return {
      s: ws,
      pos: new THREE.Vector3().lerpVectors(pos[i0], pos[i1], f),
      tangent: t,
      right: new THREE.Vector3().lerpVectors(right[i0], right[i1], f).normalize(),
      curv: lerp(curv[i0], curv[i1], f),
      bank: lerp(bank[i0], bank[i1], f),
      yaw: Math.atan2(-t.x, -t.z),
    };
  }

  const curvAt = (s) => {
    const [, i0, i1, f] = pair(s);
    return lerp(curv[i0], curv[i1], f);
  };

  function titik(s, lat, h = 0, out = new THREE.Vector3()) {
    const [, i0, i1, f] = pair(s);
    out.lerpVectors(pos[i0], pos[i1], f);
    out.x += lerp(right[i0].x, right[i1].x, f) * lat;
    out.z += lerp(right[i0].z, right[i1].z, f) * lat;
    out.y += h - lat * lerp(bank[i0], bank[i1], f);
    return out;
  }

  function proyeksi(x, z, petunjuk, o) {
    let bi = 0, bd = Infinity;
    const cek = (i) => {
      const p = pos[i], dx = x - p.x, dz = z - p.z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; bi = i; }
    };
    if (Number.isFinite(petunjuk)) {
      const c = idxOf(Math.round(wrapS(petunjuk) / langkah));
      for (let k = -24; k <= 24; k++) cek(idxOf(c + k));
    }
    if (bd > 1400) {
      bd = Infinity;
      for (let i = 0; i < N; i += 6) cek(i);
      if (!tutup) cek(N - 1);
      const c = bi;
      for (let k = -6; k <= 6; k++) cek(idxOf(c + k));
    }
    const p0 = pos[bi], t0 = tan[bi], h = Math.hypot(t0.x, t0.z) || 1;
    const s = wrapS(bi * langkah + ((x - p0.x) * t0.x + (z - p0.z) * t0.z) / (h * h));
    const [, i0, i1, f] = pair(s);
    const rx = lerp(right[i0].x, right[i1].x, f), rz = lerp(right[i0].z, right[i1].z, f);
    const lat = (x - lerp(pos[i0].x, pos[i1].x, f)) * rx + (z - lerp(pos[i0].z, pos[i1].z, f)) * rz;
    o.s = s;
    o.lateral = lat;
    o.bank = lerp(bank[i0], bank[i1], f);
    o.y = lerp(pos[i0].y, pos[i1].y, f) - lat * o.bank;
    o.rx = rx;
    o.rz = rz;
    o.tx = rz;
    o.tz = -rx;
    o.tanjak = lerp(tan[i0].y, tan[i1].y, f);
    o.curv = lerp(curv[i0], curv[i1], f);
    return o;
  }

  const ruasNama = peta.ruasNama || [];
  function zonaDi(s) {
    if (!ruasNama.length) return { kota: false, nama: def.name };
    const ws = wrapS(s);
    let cur = ruasNama[0];
    for (let i = 0; i < ruasNama.length; i++) {
      if (ruasNama[i][0] <= ws) cur = ruasNama[i];
      else break;
    }
    return { kota: cur[1] === 1, nama: cur[2] };
  }

  const mulai = peta.awal ?? (tutup ? 0 : 260);
  const akhir = tutup ? length : Math.min(length - 20, peta.akhir ?? length - 600);
  return {
    def, peta, tutup, length, N, langkah, pos, tan, right, curv, bank,
    mulai, akhir, finis: akhir,
    wrapS, deltaS, apakahKota, apakahSatuArah, zonaDi,
    sampleTrack, titik, proyeksi, curvAt,
    halfWidth: def.halfWidth, wallLeft: def.wallLeft, wallRight: def.wallRight,
  };
}

export async function buildTrack(renderer, scene, trackId, timeId, aset, opts = {}) {
  const idNyata = trackId === 'tur_surabaya' ? ETAPE_TUR[0] : trackId;
  const def = TRACK_CATALOG.find((t) => t.id === idNyata) || TRACK_CATALOG[0];
  const time = TIME_PRESETS[timeId] || TIME_PRESETS[def.defaultTime];
  const basah = opts.basah !== undefined && opts.basah !== null ? opts.basah : (def.wetRoad ? Math.max(0.85, time.basah) : time.basah);
  const hujan = opts.hujan !== undefined && opts.hujan !== null ? opts.hujan : (time.hujan || 0);
  const season = opts.season || 'normal';
  const peta = await muatPeta(def.id);
  await muatTambahanPeta(aset, peta);
  const group = new THREE.Group();
  scene.add(group);

  await muatLangit(time);
  const langit = panggangLangit(renderer, time);
  setKabutSkala(time.kabut + hujan * 0.00034);
  group.add(langit.kubah);
  scene.environment = langit.env;
  scene.environmentIntensity = time.envInt;
  scene.fog = new THREE.FogExp2(0xffffff, 0.001);

  // Dual-Cascade Sun Shadows:
  // Cascade 1 (Far 96m): bayangan gedung, flyover, jembatan, pepohonan jauh.
  // Cascade 2 (Near 22m, 2.1 cm/texel): bayangan super tajam di sekitar mobil GT3, sayap, roda & guardrail.
  const pakaiNear = !time.isNight;
  const sun = new THREE.DirectionalLight(time.sunColor, time.sunIntensity * (pakaiNear ? 0.58 : 1.0));
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = time.cahayaDir ? 0.16 : 0.055; // cahaya rendah hampir sejajar dinding: perlu jarak lebih agar tidak berbintik
  const SC = 96;
  Object.assign(sun.shadow.camera, { left: -SC, right: SC, top: SC, bottom: -SC, near: 1, far: 480 });
  sun.shadow.radius = 2.4;
  group.add(sun, sun.target);

  let sunNear = null;
  const SC_NEAR = 22;
  if (pakaiNear) {
    sunNear = new THREE.DirectionalLight(time.sunColor, time.sunIntensity * 0.42);
    sunNear.castShadow = true;
    sunNear.shadow.mapSize.set(2048, 2048);
    sunNear.shadow.bias = -0.00022;
    sunNear.shadow.normalBias = time.cahayaDir ? 0.05 : 0.025;
    Object.assign(sunNear.shadow.camera, { left: -SC_NEAR, right: SC_NEAR, top: SC_NEAR, bottom: -SC_NEAR, near: 1, far: 260 });
    sunNear.shadow.radius = 1.6;
    group.add(sunNear, sunNear.target);
  }

  const L = buatLintasan(def, peta);
  const jalan = bangunJalan(L, time, basah, aset, hujan);
  group.add(jalan.group);
  const dunia = bangunDunia(L, time, aset, jalan, season);
  group.add(dunia.group);

  const pakai = new Map();
  group.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const m = o.material;
    const k = `${o.isInstancedMesh}|${!!o.instanceColor}|${o.receiveShadow}|${!!o.geometry.attributes.color}`;
    let q = pakai.get(m);
    if (!q) pakai.set(m, (q = new Map()));
    if (!q.has(k)) {
      if (!q.size) q.set(k, m);
      else {
        const c = m.clone();
        c.onBeforeCompile = m.onBeforeCompile;
        c.customProgramCacheKey = m.customProgramCacheKey;
        q.set(k, c);
      }
    }
    o.material = q.get(k);
  });

  for (const g of [jalan.group, dunia.group]) {
    g.updateMatrixWorld(true);
    g.updateMatrixWorld = () => {};
  }
  jalan.update(L.mulai);

  const sz = (time.cahayaDir || time.sunDir).clone(), sx = new THREE.Vector3(0, 1, 0).cross(sz).normalize(), sy = sz.clone().cross(sx);
  const texel = (2 * SC) / 2048, texelNear = (2 * SC_NEAR) / 2048, _p = new THREE.Vector3();

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const pts = [];
  const stepMap = Math.max(12, Math.round(L.N / 420));
  for (let i = 0; i < L.N; i += stepMap) {
    const p = L.pos[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    pts.push({ x: p.x, z: p.z, k: L.apakahKota(i * L.langkah) ? 1 : 0 });
  }
  if (!L.tutup) {
    const last = L.pos[L.N - 1];
    pts.push({ x: last.x, z: last.z, k: 0 });
    minX = Math.min(minX, last.x); maxX = Math.max(maxX, last.x);
    minZ = Math.min(minZ, last.z); maxZ = Math.max(maxZ, last.z);
  }

  const hasil = {
    ...L,
    time,
    basah,
    hujan,
    season,
    group,
    sun,
    sunNear,
    jalan,
    dunia,
    minimap: { pts, minX, maxX, minZ, maxZ, tutup: L.tutup },
    setGantryLights: jalan.setLampuStart,
    setBasah(b) {
      hasil.basah = b;
      jalan.setBasah?.(b);
    },
    setHujan(h) {
      hasil.hujan = h;
      jalan.setHujan?.(h);
      setKabutSkala(time.kabut + h * 0.00034);
    },
    setModeBalap(on) {
      jalan.setModeBalap?.(on);
    },
    aturFinis(laps) {
      if (laps === 0) {
        hasil.finis = L.finis = Infinity;
        jalan.taruhFinis(Infinity);
        return;
      }
      if (L.tutup) {
        hasil.finis = L.finis = laps * L.length;
        jalan.taruhFinis(Infinity); // garis start/finis sirkuit menyatu di gerbang start (s = 0)
        return;
      }
      const jarak = laps === 1 ? 4000 : laps === 2 ? 8000 : Infinity;
      const f = Math.min(L.akhir, L.mulai + jarak);
      hasil.finis = L.finis = f;
      jalan.taruhFinis(f);
    },
    update(dt, fokus, arahX, arahZ, kamera, s) {
      _p.copy(fokus);
      _p.x += arahX * 48;
      _p.z += arahZ * 48;
      const a = Math.round(_p.dot(sx) / texel) * texel, b = Math.round(_p.dot(sy) / texel) * texel, c = _p.dot(sz);
      sun.target.position.set(0, 0, 0).addScaledVector(sx, a).addScaledVector(sy, b).addScaledVector(sz, c);
      sun.position.copy(sun.target.position).addScaledVector(sz, 260);
      sun.target.updateMatrixWorld();
      if (sunNear) {
        _p.copy(fokus);
        _p.x += arahX * 6;
        _p.z += arahZ * 6;
        const na = Math.round(_p.dot(sx) / texelNear) * texelNear, nb = Math.round(_p.dot(sy) / texelNear) * texelNear, nc = _p.dot(sz);
        sunNear.target.position.set(0, 0, 0).addScaledVector(sx, na).addScaledVector(sy, nb).addScaledVector(sz, nc);
        sunNear.position.copy(sunNear.target.position).addScaledVector(sz, 120);
        sunNear.target.updateMatrixWorld();
      }
      if (time.isNight) {
        const k0 = Math.round((s + 12 - jalan.LAMPU_AWAL) / jalan.LAMPU_JARAK);
        for (let i = 0; i < N_LAMPU; i++) {
          const k = k0 + (i >> 1) - 1;
          const sl = L.wrapS(jalan.LAMPU_AWAL + k * jalan.LAMPU_JARAK);
          const ow = L.apakahSatuArah(sl);
          L.titik(sl, ow ? (i % 2 ? 5.6 : -5.6) : (i % 2 ? 10.65 : 5.55), ow ? 9.5 : 11, _p);
          const ds = Math.abs(L.deltaS(sl, s + 12));
          const redup = Math.max(0, Math.min(1, (74 - ds) / 22));
          LAMPU[i * 4] = _p.x;
          LAMPU[i * 4 + 1] = _p.y;
          LAMPU[i * 4 + 2] = _p.z;
          LAMPU[i * 4 + 3] = Math.max(1e-4, jalan.KUAT_LAMPU * redup);
        }
      }
      jalan.update(s, dt);
      dunia.update(dt, kamera);
    },
    dispose() {
      scene.remove(group);
      langit.dispose();
      sun.shadow.map?.dispose();
      sunNear?.shadow?.map?.dispose();
      const sudah = new Set();
      group.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry && !o.geometry.userData.awet) o.geometry.dispose();
        for (const m of [o.material].flat()) {
          if (m && !m.userData.awet && !sudah.has(m)) {
            sudah.add(m);
            for (const k of ['map', 'emissiveMap']) if (m[k] && !m[k].userData.awet) m[k].dispose();
            m.dispose();
          }
        }
      });
    },
  };
  return hasil;
}
