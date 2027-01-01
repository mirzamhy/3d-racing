import * as THREE from 'three';
import { LANGIT } from './cahaya.js';

/**
 * Ruang Showroom / Garasi Indoor 3D beton gelap (gaya A_VUepzxwGA):
 * - Nol PointLight / SpotLight tambahan -> 0 rekompilasi shader saat masuk/keluar garasi!
 * - Lantai epoksi gelap reflektif (memantulkan mobil & strip LED lewat CubeCamera + pasca.mSSR uGarasi).
 * - Turntable bundar berbingkai cincin LED oranye-amber.
 * - 6 lampu softbox LED gantung, banner dinding motorsport, lemari perkakas, & tumpukan ban slick.
 * - PMREM studio sendiri yang di-cache sekali (`userData.awet = true`).
 */
const buatKanvas = (w, h, gambar, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  gambar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4; t.userData.awet = true;
  return t;
};

export class RuangGarasi {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.latarGroup = new THREE.Group();
    this.group.add(this.latarGroup);
    this.aktif = false;
    this.saved = null;
    this._bangun();
    this.env = this._panggangEnv(renderer);
    scene.add(this.group);
  }

  _bangun() {
    const W = 34, D = 26, H = 8.6;
    const mAwet = (m) => { m.userData.awet = true; return m; };
    const gAwet = (g) => { g.userData.awet = true; return g; };

    // Tekstur lantai beton epoksi gelap halus dengan sambungan slab tipis
    const tLantai = buatKanvas(512, 512, (c, w, h) => {
      c.fillStyle = '#14171c'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 4200; i++) {
        const x = Math.random() * w, y = Math.random() * h, s = 1 + Math.random() * 4;
        const v = 16 + Math.floor(Math.random() * 18);
        c.fillStyle = `rgba(${v},${v + 2},${v + 6},0.26)`;
        c.fillRect(x, y, s, s * 0.7);
      }
      c.strokeStyle = 'rgba(255,255,255,0.035)'; c.lineWidth = 3;
      c.strokeRect(1.5, 1.5, w - 3, h - 3);
      c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
    });
    tLantai.wrapS = tLantai.wrapT = THREE.RepeatWrapping; tLantai.repeat.set(6, 5);
    const mLantai = mAwet(new THREE.MeshStandardMaterial({ map: tLantai, color: 0x4c525c, roughness: 0.20, metalness: 0.14 }));
    const lantai = new THREE.Mesh(gAwet(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2)), mLantai);
    lantai.receiveShadow = true;
    this.group.add(lantai);

    // Dinding beton industrial berpanel vertikal
    const tDinding = buatKanvas(512, 256, (c, w, h) => {
      c.fillStyle = '#191d23'; c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) {
        c.fillStyle = 'rgba(255,255,255,0.03)'; c.fillRect(x, 0, 2, h);
        c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x + 2, 0, 3, h);
      }
      c.fillStyle = '#101318'; c.fillRect(0, h - 38, w, 38);
      c.fillStyle = '#f58c1b'; c.fillRect(0, h - 42, w, 4);
    });
    tDinding.wrapS = tDinding.wrapT = THREE.RepeatWrapping; tDinding.repeat.set(4, 1);
    const mDinding = mAwet(new THREE.MeshStandardMaterial({ map: tDinding, color: 0x626872, roughness: 0.78, metalness: 0.08 }));
    const mPlafon = mAwet(new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.85, metalness: 0.15 }));
    const mBaja = mAwet(new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.48, metalness: 0.65 }));

    const dindingBelakang = new THREE.Mesh(gAwet(new THREE.PlaneGeometry(W, H)), mDinding);
    dindingBelakang.position.set(0, H / 2, -D / 2); dindingBelakang.receiveShadow = true;
    const dindingDepan = new THREE.Mesh(gAwet(new THREE.PlaneGeometry(W, H)), mDinding);
    dindingDepan.position.set(0, H / 2, D / 2); dindingDepan.rotation.y = Math.PI;
    const dindingKiri = new THREE.Mesh(gAwet(new THREE.PlaneGeometry(D, H)), mDinding);
    dindingKiri.position.set(-W / 2, H / 2, 0); dindingKiri.rotation.y = Math.PI / 2;
    const dindingKanan = new THREE.Mesh(gAwet(new THREE.PlaneGeometry(D, H)), mDinding);
    dindingKanan.position.set(W / 2, H / 2, 0); dindingKanan.rotation.y = -Math.PI / 2;
    const plafon = new THREE.Mesh(gAwet(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2)), mPlafon);
    plafon.position.y = H;
    this.group.add(dindingBelakang, dindingDepan, dindingKiri, dindingKanan, plafon);

    // Kolom baja struktural & balok atap
    const gKolom = gAwet(new THREE.BoxGeometry(0.65, H, 0.65));
    for (const sx of [-12, -4, 4, 12]) {
      for (const sz of [-D / 2 + 0.35, D / 2 - 0.35]) {
        const k = new THREE.Mesh(gKolom, mBaja); k.position.set(sx, H / 2, sz); this.group.add(k);
      }
      const balok = new THREE.Mesh(gAwet(new THREE.BoxGeometry(0.45, 0.55, D)), mBaja);
      balok.position.set(sx, H - 0.3, 0); this.group.add(balok);
    }
    for (const sz of [-7.5, 0, 7.5]) {
      const lintang = new THREE.Mesh(gAwet(new THREE.BoxGeometry(W, 0.38, 0.35)), mBaja);
      lintang.position.set(0, H - 0.55, sz); this.group.add(lintang);
    }

    // Turntable bundar slate gelap + cincin LED oranye-amber
    const mPad = mAwet(new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 0.28, metalness: 0.22 }));
    const pad = new THREE.Mesh(gAwet(new THREE.CylinderGeometry(3.9, 4.08, 0.04, 64)), mPad);
    pad.position.y = 0.02; pad.receiveShadow = true;
    const mRing = mAwet(new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.1, 0.32) }));
    const ring = new THREE.Mesh(gAwet(new THREE.TorusGeometry(4.01, 0.032, 8, 72).rotateX(Math.PI / 2)), mRing);
    ring.position.y = 0.038;
    const mRingLuar = mAwet(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.65, 0.80) }));
    const ringLuar = new THREE.Mesh(gAwet(new THREE.TorusGeometry(4.65, 0.015, 6, 72).rotateX(Math.PI / 2)), mRingLuar);
    ringLuar.position.y = 0.008;
    this.group.add(pad, ring, ringLuar);

    // 6 strip lampu softbox LED linear di plafon (terpantul tajam di bodi cat & lantai epoksi!)
    const mLed = mAwet(new THREE.MeshBasicMaterial({ color: new THREE.Color(6.8, 7.2, 8.0) }));
    const mFrame = mAwet(new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.5, metalness: 0.7 }));
    const gFrame = gAwet(new THREE.BoxGeometry(0.68, 0.14, 9.2));
    const gStrip = gAwet(new THREE.BoxGeometry(0.46, 0.04, 8.9));
    for (const x of [-6.8, -2.6, 2.6, 6.8]) {
      const f = new THREE.Mesh(gFrame, mFrame); f.position.set(x, H - 1.3, -0.4);
      const s = new THREE.Mesh(gStrip, mLed); s.position.set(x, H - 1.38, -0.4);
      this.group.add(f, s);
    }
    for (const z of [-6.2, 5.4]) {
      const f = new THREE.Mesh(gAwet(new THREE.BoxGeometry(10.8, 0.14, 0.56)), mFrame); f.position.set(0, H - 1.3, z);
      const s = new THREE.Mesh(gAwet(new THREE.BoxGeometry(10.5, 0.04, 0.36)), mLed); s.position.set(0, H - 1.38, z);
      this.group.add(f, s);
    }

    // Banner dinding motorsport & garis aksen LED samping
    const buatBanner = (utama, sub, aksen) => {
      const t = buatKanvas(1024, 280, (c, w, h) => {
        c.fillStyle = '#0e1117'; c.fillRect(0, 0, w, h);
        c.fillStyle = aksen; c.fillRect(0, 0, 18, h); c.fillRect(0, h - 10, w, 10);
        c.fillStyle = '#f2f5f8'; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.font = '700 84px Bahnschrift, "Segoe UI", sans-serif'; c.fillText(utama, 52, h * 0.42);
        c.fillStyle = aksen; c.font = '600 40px Bahnschrift, "Segoe UI", sans-serif'; c.fillText(sub, 54, h * 0.74);
      });
      return mAwet(new THREE.MeshBasicMaterial({ map: t }));
    };
    const bTengah = new THREE.Mesh(gAwet(new THREE.PlaneGeometry(11.6, 3.15)), buatBanner('APEX GT3 GARAGE', 'SURABAYA STREET MOTORSPORT', '#f58c1b'));
    bTengah.position.set(0, 4.4, -D / 2 + 0.08);
    const bKanan = new THREE.Mesh(gAwet(new THREE.PlaneGeometry(9.2, 2.5)), buatBanner('PERFORMANCE', 'ECU · TIRES · BRAKES · AERO', '#f58c1b'));
    bKanan.position.set(W / 2 - 0.08, 4.2, -1.8); bKanan.rotation.y = -Math.PI / 2;
    const bKiri = new THREE.Mesh(gAwet(new THREE.PlaneGeometry(9.2, 2.5)), buatBanner('BESPOKE STUDIO', 'PAINT · FINISH · RIMS · BODYKIT', '#38b6ff'));
    bKiri.position.set(-W / 2 + 0.08, 4.2, -1.8); bKiri.rotation.y = Math.PI / 2;
    this.group.add(bTengah, bKanan, bKiri);

    // Strip LED aksen rendah di dinding belakang
    const mAksenLed = mAwet(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.5, 0.22) }));
    const stripB = new THREE.Mesh(gAwet(new THREE.BoxGeometry(28, 0.05, 0.05)), mAksenLed);
    stripB.position.set(0, 1.35, -D / 2 + 0.08);
    this.group.add(stripB);

    // Props bengkel: lemari perkakas merah & hitam + tumpukan ban slick di sudut belakang
    const mMerah = mAwet(new THREE.MeshStandardMaterial({ color: 0x9b1f1c, roughness: 0.36, metalness: 0.45 }));
    const mGelap = mAwet(new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.85, metalness: 0.12 }));
    const mKrom = mAwet(new THREE.MeshStandardMaterial({ color: 0xc2c8ce, roughness: 0.22, metalness: 0.85 }));
    for (const sx of [-11.5, 11.5]) {
      const kab = new THREE.Mesh(gAwet(new THREE.BoxGeometry(2.6, 1.15, 0.8)), mMerah);
      kab.position.set(sx, 0.58, -D / 2 + 0.9); this.group.add(kab);
      const top = new THREE.Mesh(gAwet(new THREE.BoxGeometry(2.64, 0.08, 0.84)), mKrom);
      top.position.set(sx, 1.18, -D / 2 + 0.9); this.group.add(top);
    }
    const gBan = gAwet(new THREE.TorusGeometry(0.30, 0.14, 10, 20).rotateX(Math.PI / 2));
    for (const [bx, bz, tinggi] of [[-13.8, -10.8, 4], [-13.1, -10.1, 3], [13.8, -10.8, 4], [13.1, -10.0, 2]]) {
      for (let i = 0; i < tinggi; i++) {
        const ban = new THREE.Mesh(gBan, mGelap); ban.position.set(bx, 0.15 + i * 0.28, bz); this.group.add(ban);
      }
    }
  }

  _panggangEnv(renderer) {
    const sc = new THREE.Scene();
    const room = new THREE.Mesh(
      new THREE.BoxGeometry(30, 10, 24),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.07, 0.09), side: THREE.BackSide })
    );
    room.position.y = 4.5; sc.add(room);
    const mAtas = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 5.9, 6.6) });
    for (const x of [-5.8, -2.2, 2.2, 5.8]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 10), mAtas);
      strip.position.set(x, 8.6, 0); sc.add(strip);
    }
    const mWarm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.35, 0.55) });
    const pWarm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 12), mWarm);
    pWarm.position.set(-14, 3.0, 0); sc.add(pWarm);
    const mCool = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 1.35, 2.15) });
    const pCool = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 12), mCool);
    pCool.position.set(14, 3.0, 0); sc.add(pCool);
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromScene(sc, 0.02, 0.1, 60);
    pm.dispose();
    room.geometry.dispose(); room.material.dispose();
    rt.texture.userData.awet = true;
    return rt.texture;
  }

  setLatarMobil(mobilArr = []) {
    while (this.latarGroup.children.length) this.latarGroup.remove(this.latarGroup.children[0]);
    const slot = [[-7.2, 0.0, -7.2, 0.42], [7.2, 0.0, -7.0, -0.45]];
    mobilArr.slice(0, 2).forEach((m, i) => {
      if (!m?.root) return;
      const [x, y, z, yaw] = slot[i];
      m.root.position.set(x, y, z);
      m.root.rotation.set(0, yaw, 0);
      m.root.visible = true;
      this.latarGroup.add(m.root);
    });
  }

  masuk({ track, lalin, vfx, pemain, pasca }) {
    if (this.aktif) return;
    this.aktif = true;
    const sun = track?.sun, sunNear = track?.sunNear;
    this.saved = {
      trackVis: track ? track.group.visible : true,
      lalinVis: lalin ? lalin.group.visible : true,
      vfxVis: vfx ? vfx.group.visible : true,
      env: this.scene.environment,
      envInt: this.scene.environmentIntensity,
      langit: new Float32Array(LANGIT),
      sunPos: sun ? sun.position.clone() : null,
      sunTgt: sun ? sun.target.position.clone() : null,
      sunCol: sun ? sun.color.clone() : null,
      sunInt: sun ? sun.intensity : 0,
      nearPos: sunNear ? sunNear.position.clone() : null,
      nearTgt: sunNear ? sunNear.target.position.clone() : null,
      nearCol: sunNear ? sunNear.color.clone() : null,
      nearInt: sunNear ? sunNear.intensity : 0,
      basah: pasca.basah,
      hujan: pasca.hujan,
      garasiMode: pasca.garasiMode,
      pemainPos: pemain ? pemain.state.pos.clone() : null,
      pemainYaw: pemain ? pemain.state.yaw : 0,
      pemainLereng: pemain ? pemain.state.lereng : 0,
      pemainMiring: pemain ? pemain.state.miring : 0,
      pemainSpeed: pemain ? pemain.state.speed : 0,
    };
    if (track) track.group.visible = false;
    if (lalin) lalin.group.visible = false;
    if (vfx) vfx.group.visible = false;
    this.group.visible = true;

    this.scene.environment = this.env;
    this.scene.environmentIntensity = 1.25;
    // Set LANGIT ke abu-slate gelap netral agar shader fog & GI bounce cocok dengan interior beton
    const studioLangit = [
      [0.05, 0.06, 0.08], [0.06, 0.07, 0.09], [0.07, 0.075, 0.09], [0.09, 0.085, 0.09],
      [0.2, 0.9, 0.4], [0.22, 0.23, 0.26], [0.035, 0.038, 0.044], [0.011, 1.0, 1.0],
    ];
    studioLangit.forEach(([x, y, z], i) => { LANGIT[i * 3] = x; LANGIT[i * 3 + 1] = y; LANGIT[i * 3 + 2] = z; });

    if (sun) {
      sun.color.setRGB(0.96, 0.98, 1.0);
      sun.intensity = sunNear ? 4.8 : 7.6;
      sun.position.set(5, 16, 7);
      sun.target.position.set(0, 0, 0);
      sun.target.updateMatrixWorld();
    }
    if (sunNear) {
      sunNear.color.setRGB(0.98, 0.96, 0.94);
      sunNear.intensity = 3.6;
      sunNear.position.set(-4, 14, 6);
      sunNear.target.position.set(0, 0, 0);
      sunNear.target.updateMatrixWorld();
    }
    pasca.garasiMode = 1.0;
    pasca.basah = 0.78;
    pasca.hujan = 0;
    if (pemain) {
      pemain.state.pos.set(0, 0.04, 0);
      pemain.state.yaw = 0.36;
      pemain.state.lereng = 0;
      pemain.state.miring = 0;
      pemain.state.speed = 0;
      pemain.pos.set(0, 0.04, 0);
      pemain.mobil.setEnvMap(this.env, 1.38);
      pemain.mobil.setHeadlights(3.2);
    }
    pasca.potongKamera();
  }

  keluar({ track, lalin, vfx, pemain, pasca }) {
    if (!this.aktif || !this.saved) return;
    const S = this.saved;
    this.aktif = false;
    this.group.visible = false;
    while (this.latarGroup.children.length) {
      const ch = this.latarGroup.children[0];
      this.latarGroup.remove(ch);
      this.scene.add(ch);
    }
    if (track) track.group.visible = S.trackVis;
    if (lalin) lalin.group.visible = S.lalinVis;
    if (vfx) vfx.group.visible = S.vfxVis;
    this.scene.environment = S.env;
    this.scene.environmentIntensity = S.envInt;
    LANGIT.set(S.langit);
    if (track?.sun && S.sunPos) {
      track.sun.position.copy(S.sunPos);
      track.sun.target.position.copy(S.sunTgt);
      track.sun.color.copy(S.sunCol);
      track.sun.intensity = S.sunInt;
      track.sun.target.updateMatrixWorld();
    }
    if (track?.sunNear && S.nearPos) {
      track.sunNear.position.copy(S.nearPos);
      track.sunNear.target.position.copy(S.nearTgt);
      track.sunNear.color.copy(S.nearCol);
      track.sunNear.intensity = S.nearInt;
      track.sunNear.target.updateMatrixWorld();
    }
    pasca.garasiMode = S.garasiMode || 0;
    pasca.basah = S.basah;
    pasca.hujan = S.hujan;
    if (pemain && S.pemainPos) {
      pemain.state.pos.copy(S.pemainPos);
      pemain.state.yaw = S.pemainYaw;
      pemain.state.lereng = S.pemainLereng;
      pemain.state.miring = S.pemainMiring;
      pemain.state.speed = S.pemainSpeed;
      pemain.pos.copy(S.pemainPos);
    }
    this.saved = null;
    pasca.potongKamera();
  }
}
