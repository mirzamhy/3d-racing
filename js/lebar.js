import * as THREE from 'three';

/**
 * Bodi lebar. Satu medan geser dipakai untuk semua panel: spatbor, pintu, bumper, lampu, dan skirt di sekitar roda bergeser dengan rumus yang sama,
 * jadi celah antarpanel tetap sama walau hanya satu part yang diganti. Segitiga besar di daerah lengkung dipecah dulu supaya bahunya halus.
 */
const halus = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * t * (t * (t * 6 - 15) + 10); };
/** Jarak geser ke samping (meter) untuk tiap pilihan. */
export const GESER = { lebar: 0.034, xlebar: 0.056 };
const bentuk = (v) => (v || '').replace(/_?karbon$/, '');

/** Medan untuk satu dandanan, atau null bila semua panel bawaan pabrik. lebarMobil = setengah lebar bodi. */
export function medanLebar(dandan, roda, jari, lebarMobil, panjang) {
  const pilih = ['spatbor', 'samping', 'bemper', 'buritan'].map((k) => (GESER[bentuk(dandan[k])] ? bentuk(dandan[k]) : '')); if (!pilih.some(Boolean)) return null;
  const G = [[roda[0].p, jari[0], pilih[0]], [roda[2].p, jari[1], pilih[1]]].filter((g) => g[2]).map(([p, r, v]) => ({ y: p.y, z: p.z, r0: r + 0.05, r1: r + (v === 'lebar' ? 0.42 : 0.19), a: GESER[v], kotak: v === 'xlebar' }));
  const B = [[pilih[2], roda[0].p.z - jari[0] - 0.02, -1], [pilih[3], roda[2].p.z + jari[1] + 0.02, 1]].filter((b) => b[0]), x0 = lebarMobil * 0.66, x1 = lebarMobil * 0.90;
  const geser = (x, y, z, o) => {
    const h = Math.abs(x), s = halus(x0, x1, h); let dx = 0, dz = 0;
    if (s > 0) for (const g of G) { const r = Math.hypot(y - g.y, z - g.z); if (r < g.r1) dx += g.a * s * (g.kotak ? 1 - halus(g.r0 + 0.055, g.r1, r) : 1 - halus(g.r0 - 0.02, g.r1, r)); }
    // bagian tengah bumper (pelat nomor, gril) tetap di tempat; yang maju dan melebar hanya sudutnya
    for (const [v, zr, arah] of B) { const u = (z - zr) * arah; if (u <= 0) continue; const k = halus(0, 0.22, u) * (1 - halus(0.20, 0.50, y)); dx += GESER[v] * k * halus(lebarMobil * 0.35, lebarMobil * 0.85, h); dz += arah * GESER[v] * k * halus(0, 0.5, u) * halus(0.27, lebarMobil * 0.8, h); }
    o.x = x + Math.sign(x) * dx; o.z = z + dz; return o;
  };
  const perlu = (x, y, z) => Math.abs(x) > lebarMobil * 0.55 && (G.some((g) => Math.hypot(y - g.y, z - g.z) < g.r1 + 0.05) || B.some(([, zr, arah]) => (z - zr) * arah > -0.05 && y < 0.55));
  const keluar = (v) => (v ? GESER[v] * 0.92 : 0);
  return { kunci: pilih.join('|'), geser, perlu, keluar: [keluar(pilih[0]), keluar(pilih[1])] };
}

/** Memecah sisi yang lebih panjang dari batas. Keputusan hanya bergantung pada kedua ujungnya, jadi panel yang bersebelahan tetap rapat. */
function pecah(g, perlu, batas, putaran = 3) {
  const nama = Object.keys(g.attributes), A = nama.map((k) => { const a = g.attributes[k], w = a.itemSize, n = a.count, v = new Array(n * w); for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) v[i * w + c] = a.getComponent(i, c); return { k, w, v }; }), P = A[nama.indexOf('position')].v; let I = Array.from(g.index.array);
  for (let p = 0; p < putaran; p++) {
    const peta = new Map(), O = []; let ada = false;
    const tengah = (a, b) => {
      const lo = a < b ? a : b, hi = a < b ? b : a, k = lo * 4194304 + hi; let m = peta.get(k); if (m !== undefined) return m; const i = a * 3, j = b * 3, l = Math.hypot(P[i] - P[j], P[i + 1] - P[j + 1], P[i + 2] - P[j + 2]); m = -1;
      if (l > batas && (perlu(P[i], P[i + 1], P[i + 2]) || perlu(P[j], P[j + 1], P[j + 2]))) { m = P.length / 3; for (const q of A) { const s = lo * q.w, t = hi * q.w; for (let c = 0; c < q.w; c++) q.v.push((q.v[s + c] + q.v[t + c]) / 2); } }
      peta.set(k, m); return m;
    };
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i], b = I[i + 1], c = I[i + 2], x = tengah(a, b), y = tengah(b, c), z = tengah(c, a), n = (x >= 0) + (y >= 0) + (z >= 0); if (n) ada = true;
      if (!n) O.push(a, b, c); else if (n === 3) O.push(a, x, z, x, b, y, z, y, c, x, y, z);
      else if (n === 1) { if (x >= 0) O.push(a, x, c, x, b, c); else if (y >= 0) O.push(a, b, y, a, y, c); else O.push(a, b, z, z, b, c); }
      else if (x < 0) O.push(z, y, c, a, b, y, a, y, z); else if (y < 0) O.push(a, x, z, x, b, c, x, c, z); else O.push(x, b, y, a, x, y, a, y, c);
    }
    I = O; if (!ada) break;
  }
  const h = new THREE.BufferGeometry(); for (const q of A) h.setAttribute(q.k, new THREE.Float32BufferAttribute(q.v, q.w)); h.setIndex(I); return h;
}

/** Salinan geometri yang sudah dilebarkan; geometri yang tidak tersentuh dikembalikan apa adanya. */
export function lebarkan(g, medan) {
  const p0 = g.attributes.position; let kena = false; const o = { x: 0, z: 0 }; for (let i = 0; i < p0.count && !kena; i++) { const x = p0.getX(i), z = p0.getZ(i); medan.geser(x, p0.getY(i), z, o); kena = Math.abs(o.x - x) + Math.abs(o.z - z) > 1e-5; } if (!kena) return g;
  const h = g.attributes.aSifat ? pecah(g, medan.perlu, 0.032) : g.clone(), P = h.attributes.position, N = h.attributes.normal, e = 2e-3, q = { x: 0, z: 0 };
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); medan.geser(x, y, z, o); const X = o.x, Z = o.z;
    if (Math.abs(X - x) + Math.abs(Z - z) > 1e-6) {
      // normal dikali balikan transpos Jacobian: geser hanya pada x dan z, jadi kofaktornya ditulis langsung
      medan.geser(x + e, y, z, q); const xx = (q.x - X) / e, zx = (q.z - Z) / e; medan.geser(x, y + e, z, q); const xy = (q.x - X) / e, zy = (q.z - Z) / e; medan.geser(x, y, z + e, q); const xz = (q.x - X) / e, zz = (q.z - Z) / e;
      const a = N.getX(i), b = N.getY(i), c = N.getZ(i), nx = a * zz - c * zx, ny = a * (xz * zy - xy * zz) + b * (xx * zz - xz * zx) + c * (xy * zx - xx * zy), nz = c * xx - a * xz, l = Math.hypot(nx, ny, nz) || 1; N.setXYZ(i, nx / l, ny / l, nz / l); P.setXYZ(i, X, y, Z);
    }
  }
  h.userData = { awet: true }; h.boundingBox = h.boundingSphere = null; return h;
}
