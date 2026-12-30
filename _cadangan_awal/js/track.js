import * as THREE from 'three';

/**
 * Authentic Tol Trans Jawa (Surabaya - Semarang) 3D Highway Builder
 * Features:
 *  - True PBR Textures (Albedo + NormalMap + RoughnessMap) for asphalt & precast concrete
 *  - 3-Lane Indonesian LHD Tollway + Concrete New Jersey Median + 3-Lane Opposing Highway
 *  - Iconic Landmarks: Gerbang Tol Warugunung, Green Jasa Marga Overhead Gantry Signs,
 *    Jembatan Kali Kuto Red Twin-Arch Bridge, Rest Area KM 575, Javanese Volcanoes & Sawah!
 *  - Dynamic Sky-Generated HDR Environment Map (PMREM) for authentic Forza-grade car reflections
 */

export const TRACK_CATALOG = [
  {
    id: 'transjawa',
    name: 'Tol Surabaya – Semarang',
    subtitle: 'Trans Jawa · Gerbang Tol · Jembatan Kali Kuto',
    lengthLabel: '4.3 km',
    defaultTime: 'sunset',
    halfWidth: 7.4,        // 3 wide highway lanes + shoulders (left -7.4 .. right +7.4)
    wallLeft: -7.9,        // Outer W-beam steel guardrail on left shoulder
    wallRight: 7.6,        // Concrete New Jersey median barrier on right
    theme: 'transjawa',
    wetRoad: false,
    points: [
      [0, 0, 260],         // Gerbang Tol Warugunung (Start / Finish straight)
      [0, 0, -260],        // Long high-speed Surabaya straight
      [40, 1.5, -560],     // Sweeping right curve toward Mojokerto
      [185, 4.0, -760],
      [420, 7.5, -835],    // Elevated viaduct over sawah
      [680, 9.0, -780],    // High-speed Kertosono – Ngawi stretch
      [895, 11.5, -610],   // Jembatan Kali Kuto iconic red arch crossing!
      [985, 8.5, -340],
      [920, 6.0, -40],     // Flowing S-bend near Salatiga
      [1015, 9.5, 250],
      [930, 7.0, 540],     // Sweeping Ungaran descent
      [690, 3.5, 695],     // Rest Area KM 575 straight
      [390, 1.5, 680],
      [140, 0.5, 575],     // Final sweeper back to Warugunung
      [12, 0, 425],
    ],
  },
  {
    id: 'salatiga',
    name: 'Tol Bawen – Salatiga',
    subtitle: 'Panorama Gunung Merbabu · Elevasi Tinggi',
    lengthLabel: '3.6 km',
    defaultTime: 'day',
    halfWidth: 7.4,
    wallLeft: -7.9,
    wallRight: 7.6,
    theme: 'mountain',
    wetRoad: false,
    points: [
      [0, 0, 220],
      [0, 2.5, -240],
      [55, 10.0, -520],
      [230, 18.5, -685],
      [480, 24.0, -690],
      [715, 21.0, -545],
      [840, 14.5, -295],
      [790, 9.0, -15],
      [855, 13.0, 255],
      [710, 11.0, 495],
      [460, 5.5, 580],
      [200, 2.0, 520],
      [24, 0.2, 385],
    ],
  },
  {
    id: 'surabaya_night',
    name: 'Tol Waru – Juanda (Basah)',
    subtitle: 'Tol Malam Basah · Refleksi PJU & Skyline',
    lengthLabel: '3.1 km',
    defaultTime: 'night',
    halfWidth: 7.4,
    wallLeft: -7.9,
    wallRight: 7.6,
    theme: 'urban_wet',
    wetRoad: true,
    points: [
      [0, 0, 210],
      [0, 0, -230],
      [45, 0.8, -460],
      [215, 1.5, -580],
      [455, 1.5, -565],
      [655, 1.0, -425],
      [725, 0.5, -180],
      [645, 0.5, 85],
      [705, 1.2, 325],
      [545, 1.0, 490],
      [295, 0.5, 515],
      [95, 0.2, 425],
      [10, 0, 320],
    ],
  },
];

export const TIME_PRESETS = {
  sunset: {
    id: 'sunset',
    label: 'Senja',
    isNight: false,
    headlights: true,
    skyTop: new THREE.Color(0x132854),
    skyMid: new THREE.Color(0xc85d3c),
    skyHor: new THREE.Color(0xffb562),
    sunDiscColor: new THREE.Color(3.6, 2.4, 1.4),
    fogColor: 0x5c3e45,
    fogDensity: 0.00062,
    sunColor: 0xffb36b,
    sunIntensity: 3.1,
    sunDir: new THREE.Vector3(-0.75, 0.22, -0.62).normalize(),
    hemiSky: 0xffaa7a,
    hemiGround: 0x262936,
    hemiIntensity: 0.92,
    exposure: 1.0,
    pjuOn: true,
    bloomStrength: 0.42,
  },
  day: {
    id: 'day',
    label: 'Siang',
    isNight: false,
    headlights: false,
    skyTop: new THREE.Color(0x1c59b5),
    skyMid: new THREE.Color(0x6eb3ec),
    skyHor: new THREE.Color(0xdaf0ff),
    sunDiscColor: new THREE.Color(3.2, 3.1, 2.8),
    fogColor: 0xbcd8ef,
    fogDensity: 0.00042,
    sunColor: 0xfff8eb,
    sunIntensity: 3.4,
    sunDir: new THREE.Vector3(0.45, 0.78, 0.42).normalize(),
    hemiSky: 0xb6dcff,
    hemiGround: 0x424d3b,
    hemiIntensity: 1.15,
    exposure: 0.96,
    pjuOn: false,
    bloomStrength: 0.22,
  },
  night: {
    id: 'night',
    label: 'Malam',
    isNight: true,
    headlights: true,
    skyTop: new THREE.Color(0x030712),
    skyMid: new THREE.Color(0x0c1934),
    skyHor: new THREE.Color(0x212036),
    sunDiscColor: new THREE.Color(1.4, 1.7, 2.4),
    fogColor: 0x0b1222,
    fogDensity: 0.00095,
    sunColor: 0x8bb6ff,
    sunIntensity: 1.1,
    sunDir: new THREE.Vector3(-0.4, 0.72, -0.55).normalize(),
    hemiSky: 0x4563a0,
    hemiGround: 0x10141f,
    hemiIntensity: 0.72,
    exposure: 1.08,
    pjuOn: true,
    bloomStrength: 0.56,
  },
};

function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 1 | s);
    s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasTex(w, h, draw, { repeat = true, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.anisotropy = 16;
  return t;
}

/**
 * Generates Sobel normal map directly from a grayscale height canvas.
 */
function heightCanvasToNormalTex(heightCanvas, strength = 2.6) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const octx = outCanvas.getContext('2d');
  const dst = octx.createImageData(w, h);
  const d = dst.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1), tc = sample(x, y - 1), tr = sample(x + 1, y - 1);
      const ml = sample(x - 1, y),                             mr = sample(x + 1, y);
      const bl = sample(x - 1, y + 1), bc = sample(x, y + 1), br = sample(x + 1, y + 1);

      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
      const nz = 1.0;
      const inv = 1.0 / Math.hypot(dx, dy, nz);

      const idx = (y * w + x) * 4;
      d[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  octx.putImageData(dst, 0, 0);
  const t = new THREE.CanvasTexture(outCanvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  return t;
}

/**
 * True PBR Highway Asphalt Texture Set (Albedo + Normal + Roughness)
 * Indonesian 3-lane Toll Road markings:
 *   Left edge  : Solid White shoulder line (Bahu Jalan)
 *   2 dividers : Crisp White dashed lane lines (3 lanes!)
 *   Right edge : Solid YELLOW median line (Marka kuning khas Tol Trans Jawa!)
 */
function createHighwayPBR(wetRoad) {
  const R = seededRng(wetRoad ? 9944 : 7400);
  const W = 1024;
  const H = 1024;

  // Height canvas for normal generation
  const hCanvas = document.createElement('canvas');
  hCanvas.width = 512;
  hCanvas.height = 512;
  const hctx = hCanvas.getContext('2d');
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 42000; i++) {
    const v = 90 + ((R() * 76) | 0);
    hctx.fillStyle = `rgb(${v},${v},${v})`;
    hctx.fillRect(R() * 512, R() * 512, 1 + R() * 2, 1 + R() * 2.5);
  }
  // Concrete/asphalt expansion joint groove across road
  hctx.fillStyle = '#282828';
  hctx.fillRect(0, 250, 512, 5);
  const normalMap = heightCanvasToNormalTex(hCanvas, wetRoad ? 1.8 : 2.6);

  // Albedo canvas
  const map = makeCanvasTex(W, H, (ctx, w, h) => {
    ctx.fillStyle = wetRoad ? '#1e232c' : '#2f343d';
    ctx.fillRect(0, 0, w, h);

    // Rich aggregate grain
    for (let i = 0; i < 85000; i++) {
      const g = (wetRoad ? 22 : 34) + ((R() * 42) | 0);
      ctx.fillStyle = `rgba(${g},${g + 2},${g + 5},0.46)`;
      ctx.fillRect(R() * w, R() * h, 1 + R() * 2.2, 1 + R() * 2.8);
    }

    // Subtle longitudinal tire polish tracks in all 3 lanes
    const laneCenters = [0.24, 0.50, 0.76];
    for (const lc of laneCenters) {
      for (const off of [-0.055, 0.055]) {
        const cx = (lc + off) * w;
        const grad = ctx.createLinearGradient(cx - 42, 0, cx + 42, 0);
        grad.addColorStop(0, 'rgba(10,12,16,0)');
        grad.addColorStop(0.5, wetRoad ? 'rgba(8,10,15,0.44)' : 'rgba(12,14,18,0.28)');
        grad.addColorStop(1, 'rgba(10,12,16,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - 42, 0, 84, h);
      }
    }

    // Transverse expansion joint tar strip
    ctx.fillStyle = 'rgba(12,14,18,0.68)';
    ctx.fillRect(0, h * 0.495, w, 9);

    // Left outer emergency shoulder line — SOLID WHITE
    ctx.fillStyle = '#edf1f5';
    ctx.fillRect(w * 0.11, 0, w * 0.014, h);

    // Two interior dashed lane dividers — WHITE DASHED
    ctx.fillStyle = '#eceff3';
    for (const lx of [0.37, 0.63]) {
      for (let y = 0; y < h; y += 256) {
        ctx.fillRect(w * lx - 6, y + 26, 12, 124);
      }
    }

    // Right inner median edge line — SOLID INDONESIAN TOLL YELLOW!
    ctx.fillStyle = '#f2b718';
    ctx.fillRect(w * 0.895, 0, w * 0.015, h);
  });

  // Roughness map (darker = glossier specular reflection!)
  const roughnessMap = makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = wetRoad ? '#585858' : '#b8b8b8';
      ctx.fillRect(0, 0, w, h);

      // Glossy damp / rubber-polished wheel tracks
      for (const lc of [0.24, 0.50, 0.76]) {
        const cx = lc * w;
        const g = ctx.createLinearGradient(cx - 46, 0, cx + 46, 0);
        g.addColorStop(0, 'rgba(30,30,30,0)');
        g.addColorStop(0.5, wetRoad ? 'rgba(20,20,20,0.78)' : 'rgba(72,72,72,0.55)');
        g.addColorStop(1, 'rgba(30,30,30,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - 46, 0, 92, h);
      }

      // Wet puddles / subtle oil patches
      const patchCount = wetRoad ? 45 : 18;
      for (let i = 0; i < patchCount; i++) {
        const px = R() * w;
        const py = R() * h;
        const rx = 18 + R() * 54;
        const ry = 40 + R() * 110;
        const v = wetRoad ? 24 + ((R() * 28) | 0) : 115 + ((R() * 45) | 0);
        ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { repeat: true, srgb: false }
  );

  return { map, normalMap, roughnessMap };
}

/**
 * Precast Concrete New Jersey Barrier PBR set (adapted from gr86-tol-malam craft!)
 */
function createConcretePBR() {
  const R = seededRng(86011);
  const W = 512;
  const H = 512;

  const map = makeCanvasTex(W, H, (ctx, w, h) => {
    ctx.fillStyle = '#5a6069';
    ctx.fillRect(0, 0, w, h);

    // Base road-spray grime
    const grime = ctx.createLinearGradient(0, h, 0, h * 0.58);
    grime.addColorStop(0, 'rgba(18,20,24,0.75)');
    grime.addColorStop(1, 'rgba(18,20,24,0)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, h * 0.58, w, h * 0.42);

    // Concrete aggregate & weathering
    for (let i = 0; i < 3200; i++) {
      const s = 56 + ((R() * 58) | 0);
      ctx.fillStyle = `rgba(${s},${s + 1},${s + 3},0.16)`;
      ctx.fillRect(R() * w, R() * h, 2 + R() * 8, 2 + R() * 8);
    }

    // Rain streaks
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(22,25,30,${0.12 + R() * 0.16})`;
      ctx.fillRect(R() * w, 0, 1 + R() * 3, 80 + R() * 280);
    }

    // Precast panel seams every 25% horizontally
    for (let x = 0; x < w; x += 128) {
      ctx.fillStyle = 'rgba(16,18,22,0.58)';
      ctx.fillRect(x, 0, 4, h);
    }

    // High-visibility Indonesian yellow-black reflector accent stripe along upper shoulder
    ctx.fillStyle = '#f2b718';
    ctx.fillRect(0, h * 0.16, w, 16);
    ctx.fillStyle = '#14171d';
    for (let x = 0; x < w; x += 64) {
      ctx.fillRect(x, h * 0.16, 28, 16);
    }
  });

  const roughnessMap = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const v = 135 + ((R() * 90) | 0);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(R() * w, R() * h, 3 + R() * 8, 3 + R() * 14);
      }
    },
    { repeat: true, srgb: false }
  );

  return { map, roughnessMap };
}

/**
 * Generates an Indonesian Jasa Marga Green Overhead Highway Sign Texture.
 */
function createTollSignTex(line1, line2, accent = '#f5b800') {
  return makeCanvasTex(
    1024,
    256,
    (ctx, w, h) => {
      // Classic Jasa Marga deep reflective highway green
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0a6c3c');
      g.addColorStop(1, '#064e2a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Crisp white reflective highway border
      ctx.strokeStyle = '#f2f5f8';
      ctx.lineWidth = 10;
      ctx.strokeRect(12, 12, w - 24, h - 24);

      // Top highway route badge bar
      ctx.fillStyle = accent;
      ctx.fillRect(28, 26, 170, 42);
      ctx.fillStyle = '#0e1218';
      ctx.font = '900 26px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TRANS JAWA', 113, 48);

      // Main destination text
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 62px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(line1, w * 0.54, h * 0.45);

      ctx.fillStyle = '#d9f2e4';
      ctx.font = '700 38px "Segoe UI", sans-serif';
      ctx.fillText(line2, w * 0.5, h * 0.78);
    },
    { repeat: false, srgb: true }
  );
}

/**
 * Generates a realistic HDR IBL environment texture directly from the chosen sky preset
 * so all GT3 car paintwork reflects the real Javanese sunset / sky / streetlights!
 */
export function buildSkyEnvironment(renderer, timeId) {
  const time = TIME_PRESETS[timeId] || TIME_PRESETS.sunset;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const skyGeo = new THREE.SphereGeometry(60, 32, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      cTop: { value: time.skyTop },
      cMid: { value: time.skyMid },
      cHor: { value: time.skyHor },
      uSunDir: { value: time.sunDir },
      uSunCol: { value: time.sunDiscColor },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 cTop;
      uniform vec3 cMid;
      uniform vec3 cHor;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 col;
        if (h >= 0.0) {
          col = mix(cHor, cMid, smoothstep(0.0, 0.22, h));
          col = mix(col, cTop, smoothstep(0.18, 0.72, h));
        } else {
          col = mix(cHor * 0.42, vec3(0.04, 0.05, 0.07), smoothstep(0.0, -0.45, h));
        }
        float sunAmt = max(dot(vDir, normalize(uSunDir)), 0.0);
        col += uSunCol * pow(sunAmt, 96.0) * 1.4;
        col += uSunCol * pow(sunAmt, 8.0) * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Add subtle overhead warm highway reflection strips for night/sunset paint gleam
  if (time.pjuOn) {
    const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, 1.1) });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.6, 1.2), stripMat);
      strip.position.set(Math.cos(ang) * 28, 12, Math.sin(ang) * 28);
      strip.lookAt(0, 0, 0);
      envScene.add(strip);
    }
  }

  const rt = pmrem.fromScene(envScene, 0.025);
  pmrem.dispose();
  skyGeo.dispose();
  skyMat.dispose();
  return rt.texture;
}

export function buildTrack(scene, trackId, timeId) {
  const def = TRACK_CATALOG.find((t) => t.id === trackId) || TRACK_CATALOG[0];
  const time = TIME_PRESETS[timeId] || TIME_PRESETS[def.defaultTime];

  const group = new THREE.Group();
  scene.add(group);

  // Smooth closed highway spline (~1.2m resolution)
  const ctrl = def.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal', 0.5);
  const rawLength = curve.getLength();
  const N = Math.max(800, Math.round(rawLength / 1.5));
  const stepLen = rawLength / N;

  const pos = new Array(N);
  const tan = new Array(N);
  const right = new Array(N);
  const curv = new Float32Array(N);
  const upVec = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < N; i++) {
    const u = i / N;
    pos[i] = curve.getPointAt(u);
    tan[i] = curve.getTangentAt(u).normalize();
    right[i] = new THREE.Vector3().crossVectors(tan[i], upVec).normalize();
  }

  for (let i = 0; i < N; i++) {
    const t0 = tan[(i - 4 + N) % N];
    const t1 = tan[(i + 4) % N];
    let da = Math.atan2(t1.x, -t1.z) - Math.atan2(t0.x, -t0.z);
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    curv[i] = da / (8 * stepLen);
  }
  const smoothCurv = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let acc = 0;
    for (let k = -5; k <= 5; k++) acc += curv[(i + k + N) % N];
    smoothCurv[i] = acc / 11;
  }

  const halfWidth = def.halfWidth;
  const wallLeft = def.wallLeft;
  const wallRight = def.wallRight;

  function wrapS(s) {
    let r = s % rawLength;
    if (r < 0) r += rawLength;
    return r;
  }

  function sampleTrack(s) {
    const ws = wrapS(s);
    const fi = ws / stepLen;
    const i0 = Math.floor(fi) % N;
    const i1 = (i0 + 1) % N;
    const f = fi - Math.floor(fi);

    const p = new THREE.Vector3().lerpVectors(pos[i0], pos[i1], f);
    const t = new THREE.Vector3().lerpVectors(tan[i0], tan[i1], f).normalize();
    const r = new THREE.Vector3().lerpVectors(right[i0], right[i1], f).normalize();
    const c = smoothCurv[i0] + (smoothCurv[i1] - smoothCurv[i0]) * f;
    const yaw = Math.atan2(-t.x, -t.z);

    return { s: ws, pos: p, tangent: t, right: r, curv: c, yaw, halfWidth, wallLeft, wallRight };
  }

  function projectToTrack(x, z, hintS = null) {
    let bestIdx = 0;
    let bestD2 = Infinity;

    if (hintS !== null && Number.isFinite(hintS)) {
      const center = Math.floor(wrapS(hintS) / stepLen) % N;
      const window = 60;
      for (let off = -window; off <= window; off++) {
        const idx = (center + off + N) % N;
        const dx = x - pos[idx].x;
        const dz = z - pos[idx].z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
    }

    if (bestD2 > 2200) {
      bestD2 = Infinity;
      for (let idx = 0; idx < N; idx += 3) {
        const dx = x - pos[idx].x;
        const dz = z - pos[idx].z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
      const c = bestIdx;
      for (let off = -4; off <= 4; off++) {
        const idx = (c + off + N) % N;
        const dx = x - pos[idx].x;
        const dz = z - pos[idx].z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
    }

    const p0 = pos[bestIdx];
    const t0 = tan[bestIdx];
    const along = (x - p0.x) * t0.x + (z - p0.z) * t0.z;
    const s = wrapS(bestIdx * stepLen + along);
    const samp = sampleTrack(s);
    const lateral = (x - samp.pos.x) * samp.right.x + (z - samp.pos.z) * samp.right.z;

    let surface = 'TOL ASPAL';
    if (lateral < -5.85 || lateral > 5.95) {
      surface = 'BAHU JALAN';
    }

    return { s, lateral, y: samp.pos.y, surface, sample: samp };
  }

  // ---------- Atmospheric Sky Dome with Sun Disc ----------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(2800, 36, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        cTop: { value: time.skyTop },
        cMid: { value: time.skyMid },
        cHor: { value: time.skyHor },
        uSunDir: { value: time.sunDir },
        uSunCol: { value: time.sunDiscColor },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 cTop;
        uniform vec3 cMid;
        uniform vec3 cHor;
        uniform vec3 uSunDir;
        uniform vec3 uSunCol;
        varying vec3 vDir;
        void main() {
          float h = max(vDir.y, 0.0);
          vec3 col = mix(cHor, cMid, smoothstep(0.0, 0.17, h));
          col = mix(col, cTop, smoothstep(0.14, 0.68, h));
          float sd = max(dot(vDir, normalize(uSunDir)), 0.0);
          col += uSunCol * smoothstep(0.9975, 0.9996, sd) * 2.2;
          col += uSunCol * pow(sd, 22.0) * 0.28;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  group.add(sky);

  // ---------- Scene Lighting ----------
  scene.fog = new THREE.FogExp2(time.fogColor, time.fogDensity);
  const hemi = new THREE.HemisphereLight(time.hemiSky, time.hemiGround, time.hemiIntensity);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(time.sunColor, time.sunIntensity);
  sun.position.copy(time.sunDir).multiplyScalar(180);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.03;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 420;
  const sc = 56;
  sun.shadow.camera.left = -sc;
  sun.shadow.camera.right = sc;
  sun.shadow.camera.top = sc;
  sun.shadow.camera.bottom = -sc;
  group.add(sun);
  group.add(sun.target);

  // ---------- PBR Highway Deck, Opposing Carriageway, Concrete Median & Guardrails ----------
  const roadPBR = createHighwayPBR(def.wetRoad || time.isNight);
  const concretePBR = createConcretePBR();
  const R = seededRng(57501);

  function buildRibbon(latA, latB, yA, yB, mat, vRepeatLen, stride = 2, uFlip = false) {
    const count = Math.ceil(N / stride);
    const verts = [];
    const uvs = [];
    const indices = [];
    for (let k = 0; k <= count; k++) {
      const rawI = Math.min(N, k * stride);
      const idx = rawI % N;
      const p = pos[idx];
      const r = right[idx];
      const sDist = rawI * stepLen;

      verts.push(
        p.x + r.x * latA, p.y + yA, p.z + r.z * latA,
        p.x + r.x * latB, p.y + yB, p.z + r.z * latB
      );
      uvs.push(uFlip ? 1 : 0, sDist / vRepeatLen, uFlip ? 0 : 1, sDist / vRepeatLen);
      if (k < count) {
        const b = k * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: roadPBR.map,
    normalMap: roadPBR.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: roadPBR.roughnessMap,
    roughness: def.wetRoad || time.isNight ? 0.42 : 0.78,
    metalness: def.wetRoad || time.isNight ? 0.14 : 0.04,
    envMapIntensity: def.wetRoad || time.isNight ? 1.45 : 0.75,
    side: THREE.DoubleSide,
  });

  // Main 3-lane Surabaya -> Semarang carriageway
  buildRibbon(-halfWidth, halfWidth, 0.0, 0.0, asphaltMat, 22, 2, false);
  // Opposing 3-lane Semarang -> Surabaya carriageway across the concrete median!
  buildRibbon(8.8, 23.6, 0.0, 0.0, asphaltMat, 22, 2, true);

  // Elevated concrete deck fascia / embankment skirts on both outer edges
  const concreteMat = new THREE.MeshStandardMaterial({
    map: concretePBR.map,
    roughnessMap: concretePBR.roughnessMap,
    roughness: 0.85,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  // Central New Jersey Concrete Median Barrier (trapezoid 3D profile at lat 7.55..8.65!)
  buildRibbon(7.55, 7.82, 0.0, 1.08, concreteMat, 12, 2);
  buildRibbon(7.82, 8.38, 1.08, 1.08, concreteMat, 12, 2);
  buildRibbon(8.38, 8.65, 1.08, 0.0, concreteMat, 12, 2);

  // Outer left & far-right concrete deck edges + grass embankments
  buildRibbon(-halfWidth - 1.4, -halfWidth, -0.08, 0.0, concreteMat, 12, 2);
  buildRibbon(-halfWidth - 8.5, -halfWidth - 1.4, -3.5, -0.08, new THREE.MeshStandardMaterial({ color: 0x3b5330, roughness: 0.96, side: THREE.DoubleSide }), 24, 3);
  buildRibbon(23.6, 25.0, 0.0, -0.08, concreteMat, 12, 2);
  buildRibbon(25.0, 32.5, -0.08, -3.5, new THREE.MeshStandardMaterial({ color: 0x3b5330, roughness: 0.96, side: THREE.DoubleSide }), 24, 3);

  // Metallic W-beam Steel Guardrail on Left Shoulder (-7.95m) & Far Right (+24.1m)
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2ce,
    metalness: 0.78,
    roughness: 0.34,
    side: THREE.DoubleSide,
  });
  buildRibbon(-7.95, -7.95, 0.42, 0.86, railMat, 10, 2);
  buildRibbon(24.15, 24.15, 0.42, 0.86, railMat, 10, 2);

  // Helper for InstancedMesh
  const dummy = new THREE.Object3D();
  function addInstanced(geo, mat, items, setupFn) {
    if (!items.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach((item, idx) => {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      setupFn(item, idx, im, dummy);
      dummy.updateMatrix();
      im.setMatrixAt(idx, dummy.matrix);
    });
    im.frustumCulled = false;
    group.add(im);
    return im;
  }

  // Guardrail posts & reflective cat's-eye road studs (mata kucing jalan tol!)
  const posts = [];
  const studsYellow = [];
  const studsRed = [];
  for (let s = 0; s < rawLength; s += 8) {
    const samp = sampleTrack(s);
    posts.push(samp);
    if (s % 16 === 0) {
      studsYellow.push(samp.pos.clone().addScaledVector(samp.right, 6.2).add(new THREE.Vector3(0, 0.05, 0)));
      studsRed.push(samp.pos.clone().addScaledVector(samp.right, -6.1).add(new THREE.Vector3(0, 0.05, 0)));
    }
  }
  addInstanced(
    new THREE.BoxGeometry(0.12, 0.85, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x6f7885, metalness: 0.6, roughness: 0.45 }),
    posts,
    (samp, _i, _im, d) => {
      d.position.copy(samp.pos).addScaledVector(samp.right, -8.05);
      d.position.y += 0.42;
      d.rotation.y = samp.yaw;
    }
  );
  addInstanced(
    new THREE.BoxGeometry(0.16, 0.06, 0.24),
    new THREE.MeshBasicMaterial({ color: time.pjuOn ? new THREE.Color(3.2, 2.2, 0.35) : new THREE.Color(0xf0b820) }),
    studsYellow,
    (p, _i, _im, d) => d.position.copy(p)
  );
  addInstanced(
    new THREE.BoxGeometry(0.16, 0.06, 0.24),
    new THREE.MeshBasicMaterial({ color: time.pjuOn ? new THREE.Color(3.0, 0.3, 0.25) : new THREE.Color(0xd92525) }),
    studsRed,
    (p, _i, _im, d) => d.position.copy(p)
  );

  // Double-Arm Median PJU Highway Streetlights (lampu PJU ganda khas Tol Trans Jawa!)
  const pjuList = [];
  const pjuGlowTex = makeCanvasTex(
    128,
    128,
    (ctx, w) => {
      const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, 'rgba(255,235,190,1)');
      g.addColorStop(0.22, 'rgba(255,196,120,0.45)');
      g.addColorStop(1, 'rgba(255,160,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, w);
    },
    { repeat: false, srgb: true }
  );

  for (let s = 34; s < rawLength - 30; s += 44) {
    const samp = sampleTrack(s);
    const base = samp.pos.clone().addScaledVector(samp.right, 8.1);
    pjuList.push({ base, yaw: samp.yaw, right: samp.right });
  }
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x7b8594, metalness: 0.72, roughness: 0.32 });
  addInstanced(new THREE.CylinderGeometry(0.11, 0.20, 11.4, 7), poleMat, pjuList, (q, _i, _im, d) => {
    d.position.set(q.base.x, q.base.y + 5.7, q.base.z);
  });
  addInstanced(new THREE.BoxGeometry(5.6, 0.14, 0.14), poleMat, pjuList, (q, _i, _im, d) => {
    d.position.set(q.base.x, q.base.y + 11.3, q.base.z);
    d.rotation.y = q.yaw;
  });

  const lampColor = time.pjuOn ? new THREE.Color(3.4, 2.5, 1.45) : new THREE.Color(0x9ca4b0);
  const lampGeo = new THREE.BoxGeometry(1.1, 0.18, 0.42);
  const lampMat = new THREE.MeshBasicMaterial({ color: lampColor });
  addInstanced(lampGeo, lampMat, pjuList, (q, _i, _im, d) => {
    d.position.copy(q.base).addScaledVector(q.right, -2.55);
    d.position.y += 11.15;
    d.rotation.y = q.yaw;
  });
  addInstanced(lampGeo, lampMat, pjuList, (q, _i, _im, d) => {
    d.position.copy(q.base).addScaledVector(q.right, 2.55);
    d.position.y += 11.15;
    d.rotation.y = q.yaw;
  });

  if (time.pjuOn) {
    for (let i = 0; i < pjuList.length; i += 2) {
      const q = pjuList[i];
      for (const sideOff of [-2.55, 2.55]) {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: pjuGlowTex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false,
            opacity: time.isNight ? 0.72 : 0.45,
            fog: false,
          })
        );
        sp.position.copy(q.base).addScaledVector(q.right, sideOff);
        sp.position.y += 11.0;
        sp.scale.setScalar(8.5);
        group.add(sp);
      }
    }
  }

  // ---------- LANDMARK 1: GERBANG TOL WARUGUNUNG (Start / Finish Plaza + 5 Start Lights) ----------
  const finSamp = sampleTrack(0);
  const plaza = new THREE.Group();
  plaza.position.copy(finSamp.pos);
  plaza.rotation.y = finSamp.yaw;

  const plazaWhite = new THREE.MeshStandardMaterial({ color: 0xe6ebf2, roughness: 0.35, metalness: 0.15 });
  const plazaBlue = new THREE.MeshStandardMaterial({ color: 0x0b4c9c, roughness: 0.4, metalness: 0.25 });
  const plazaDark = new THREE.MeshStandardMaterial({ color: 0x1b202b, roughness: 0.5, metalness: 0.65 });

  // Huge architectural Toll Plaza Canopy spanning across the highway
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(34, 2.4, 9.5), plazaWhite);
  canopyRoof.position.set(8, 8.8, 0);
  canopyRoof.castShadow = true;
  const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(34.2, 0.75, 9.7), plazaBlue);
  canopyTrim.position.set(8, 9.8, 0);
  plaza.add(canopyRoof, canopyTrim);

  // Support pillars outside lanes so player never hits a booth in the middle of the road!
  for (const px of [-8.4, 8.1, 24.4]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(1.3, 8.2, 4.2), plazaWhite);
    pil.position.set(px, 4.1, 0);
    pil.castShadow = true;
    plaza.add(pil);
  }

  // Illuminated "GERBANG TOL WARUGUNUNG · SURABAYA - SEMARANG" fascia sign
  const gtSignTex = makeCanvasTex(
    1024,
    160,
    (ctx, w, h) => {
      ctx.fillStyle = '#083c78';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f5b800';
      ctx.fillRect(0, 0, w, 14);
      ctx.fillRect(0, h - 14, w, 14);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 60px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        def.id === 'salatiga'
          ? 'GERBANG TOL SALATIGA · TRANS JAWA'
          : def.id === 'surabaya_night'
          ? 'GERBANG TOL WARU · SURABAYA'
          : 'GERBANG TOL WARUGUNUNG · SURABAYA – SEMARANG',
        w / 2,
        h / 2 + 2
      );
    },
    { repeat: false, srgb: true }
  );
  const gtSignMat = new THREE.MeshBasicMaterial({
    map: gtSignTex,
    color: time.pjuOn ? new THREE.Color(1.4, 1.4, 1.4) : new THREE.Color(1, 1, 1),
  });
  for (const zSide of [4.82, -4.82]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(31, 2.0), gtSignMat);
    panel.position.set(8, 8.65, zSide);
    panel.rotation.y = zSide > 0 ? 0 : Math.PI;
    plaza.add(panel);
  }

  // 5 3D Start Signal Lights mounted over player carriageway
  const gantryLights = [];
  for (let k = 0; k < 5; k++) {
    const lx = (k - 2) * 1.45;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.55), plazaDark);
    housing.position.set(lx, 6.75, 4.75);
    const bMat = new THREE.MeshBasicMaterial({ color: 0x222630 });
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.32, 16), bMat);
    bulb.position.set(lx, 6.75, 5.04);
    plaza.add(housing, bulb);
    gantryLights.push(bMat);
  }
  group.add(plaza);

  // Checkered start/finish line + starting grid lines
  const checkerTex = makeCanvasTex(512, 128, (ctx, w, h) => {
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#f3f5f8' : '#101318';
        ctx.fillRect((x * w) / 16, (y * h) / 4, w / 16, h / 4);
      }
    }
  });
  const finLine = new THREE.Mesh(
    new THREE.PlaneGeometry(halfWidth * 1.8, 2.6),
    new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  finLine.rotation.x = -Math.PI / 2;
  const finWrap = new THREE.Group();
  finWrap.position.copy(finSamp.pos).add(new THREE.Vector3(0, 0.03, 0));
  finWrap.rotation.y = finSamp.yaw;
  finWrap.add(finLine);
  group.add(finWrap);

  // ---------- LANDMARK 2: GREEN JASA MARGA OVERHEAD HIGHWAY GANTRIES ----------
  const signs = [
    { frac: 0.08, l1: '⬆ SEMARANG 265 KM · SOLO 175 KM', l2: 'LAJUR KANAN KHUSUS MENDAHULUI' },
    { frac: 0.24, l1: '⬅ EXIT MOJOKERTO · JOMBANG', l2: '⬆ KERTOSONO · NGAWI · SEMARANG' },
    { frac: 0.44, l1: '⬆ JEMBATAN KALI KUTO · 500 M', l2: 'KURANGI KECEPATAN — TIKUNGAN CEPAT' },
    { frac: 0.64, l1: '⬅ REST AREA KM 575 A · ⛽ 🍽️ 🕌', l2: '⬆ SALATIGA · UNGARAN · SEMARANG' },
    { frac: 0.84, l1: '⬆ GERBANG TOL WARUGUNUNG · 600 M', l2: 'SIAPKAN E-TOLL · FINISH LINE' },
  ];
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 0.75, roughness: 0.35 });

  for (const sg of signs) {
    const samp = sampleTrack(rawLength * sg.frac);
    const gObj = new THREE.Group();
    gObj.position.copy(samp.pos);
    gObj.rotation.y = samp.yaw;

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 8.2, 8), trussMat);
    legL.position.set(-8.6, 4.1, 0);
    const legR = legL.clone();
    legR.position.set(8.1, 4.1, 0);
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.55, 0.55), trussMat);
    crossbar.position.set(-0.25, 7.6, 0);

    const signTex = createTollSignTex(sg.l1, sg.l2);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 2.75, 0.25),
      new THREE.MeshStandardMaterial({
        map: signTex,
        roughness: 0.35,
        emissive: 0xffffff,
        emissiveMap: signTex,
        emissiveIntensity: time.pjuOn ? 0.55 : 0.08,
      })
    );
    signBoard.position.set(-0.2, 7.8, 0.28);
    gObj.add(legL, legR, crossbar, signBoard);
    group.add(gObj);
  }

  // ---------- LANDMARK 3: JEMBATAN KALI KUTO (Iconic Red Twin-Arch Bridge!) ----------
  {
    const bridgeStart = rawLength * 0.46;
    const bridgeLen = 96;
    const redSteel = new THREE.MeshStandardMaterial({
      color: 0xd91f26,
      metalness: 0.45,
      roughness: 0.35,
    });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, metalness: 0.6, roughness: 0.3 });

    const bSamp = sampleTrack(bridgeStart + bridgeLen * 0.5);
    const bridge = new THREE.Group();
    bridge.position.copy(bSamp.pos);
    bridge.rotation.y = bSamp.yaw;

    // Twin red arches flanking the main & opposing carriageways
    for (const ax of [-8.4, 8.1, 24.5]) {
      const archPts = [];
      for (let k = 0; k <= 24; k++) {
        const u = k / 24;
        const z = (u - 0.5) * bridgeLen;
        const y = Math.sin(u * Math.PI) * 21.5;
        archPts.push(new THREE.Vector3(ax, y, z));
      }
      const archCurve = new THREE.CatmullRomCurve3(archPts);
      const archGeo = new THREE.TubeGeometry(archCurve, 32, 0.72, 10, false);
      const archMesh = new THREE.Mesh(archGeo, redSteel);
      archMesh.castShadow = true;
      bridge.add(archMesh);

      // Vertical white suspension hanger cables
      for (let k = 3; k <= 21; k += 2) {
        const u = k / 24;
        const z = (u - 0.5) * bridgeLen;
        const h = Math.sin(u * Math.PI) * 21.5;
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, h, 6), cableMat);
        cable.position.set(ax, h * 0.5, z);
        bridge.add(cable);
      }
    }
    // Red overhead wind bracing struts between arches
    for (let k = 6; k <= 18; k += 3) {
      const u = k / 24;
      const z = (u - 0.5) * bridgeLen;
      const h = Math.sin(u * Math.PI) * 21.5;
      const strut = new THREE.Mesh(new THREE.BoxGeometry(33.2, 0.65, 0.65), redSteel);
      strut.position.set(8.05, h, z);
      bridge.add(strut);
    }
    group.add(bridge);
  }

  // ---------- LANDMARK 4: REST AREA KM 575 (Left Side Canopy & Fuel Plaza) ----------
  {
    const raSamp = sampleTrack(rawLength * 0.68);
    const ra = new THREE.Group();
    ra.position.copy(raSamp.pos).addScaledVector(raSamp.right, -28);
    ra.rotation.y = raSamp.yaw;

    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.4, 56),
      new THREE.MeshStandardMaterial({ color: 0x383e48, roughness: 0.85 })
    );
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(10, 6.5, 34),
      new THREE.MeshStandardMaterial({ color: 0xdde3eb, roughness: 0.5 })
    );
    bldg.position.set(-5, 3.25, 0);
    const fuelCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(11, 1.0, 16),
      new THREE.MeshStandardMaterial({
        color: 0xd9232e,
        emissive: 0xd9232e,
        emissiveIntensity: time.pjuOn ? 0.45 : 0.05,
        roughness: 0.4,
      })
    );
    fuelCanopy.position.set(4, 6.0, -14);
    ra.add(pad, bldg, fuelCanopy);
    group.add(ra);
  }

  // ---------- JAVANESE TERRAIN (SAWAH PADDY FIELDS) & VOLCANO SILHOUETTES ----------
  const sawahTex = makeCanvasTex(1024, 1024, (ctx, w, h) => {
    const baseCol = def.theme === 'urban_wet' ? '#172026' : '#2d4b26';
    ctx.fillStyle = baseCol;
    ctx.fillRect(0, 0, w, h);

    if (def.theme !== 'urban_wet') {
      // Patchwork Javanese green/gold rice paddy fields (sawah)
      const greens = ['#35592b', '#446d30', '#2b4a24', '#5c7834', '#7a8238', '#3c612d'];
      for (let y = 0; y < h; y += 64) {
        for (let x = 0; x < w; x += 64) {
          ctx.fillStyle = greens[(R() * greens.length) | 0];
          ctx.fillRect(x + 2, y + 2, 60, 60);
        }
      }
    }
    for (let i = 0; i < 20000; i++) {
      ctx.fillStyle = `rgba(0,0,0,${R() * 0.12})`;
      ctx.fillRect(R() * w, R() * h, 3, 3);
    }
  });
  sawahTex.repeat.set(36, 36);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(6000, 6000),
    new THREE.MeshStandardMaterial({ map: sawahTex, roughness: 0.96 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2.6;
  ground.receiveShadow = true;
  group.add(ground);

  // Iconic Javanese Volcano Mountains (Gunung Merbabu / Ungaran / Arjuno on horizon!)
  const mtMat = new THREE.MeshStandardMaterial({
    color: time.isNight ? 0x101828 : def.theme === 'mountain' ? 0x2c4238 : 0x354742,
    roughness: 0.95,
  });
  const mountains = [
    [1750, -900, 420, 620],
    [1350, -1450, 310, 480],
    [-950, -1250, 340, 520],
    [1500, 1200, 290, 460],
    [-1100, 1150, 260, 420],
  ];
  for (const [mx, mz, mh, mr] of mountains) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 14), mtMat);
    cone.position.set(mx, mh * 0.45 - 8, mz);
    group.add(cone);
  }

  // Trackside Tropical Trees / Teak Forest (or Illuminated Surabaya City Towers on urban_wet!)
  const props = [];
  for (let i = 0; i < 280; i++) {
    const s = R() * rawLength;
    const side = R() < 0.55 ? -1 : 1;
    const samp = sampleTrack(s);
    const dist = side < 0 ? 18 + R() * 110 : 34 + R() * 110;
    const cand = samp.pos.clone().addScaledVector(samp.right, side * dist);
    const proj = projectToTrack(cand.x, cand.z, null);
    if (proj.lateral > -14 && proj.lateral < 31) continue;
    cand.y = Math.min(-0.8, proj.y - 1.2);
    props.push({ p: cand, scale: 0.8 + R() * 1.15, rot: R() * Math.PI * 2 });
  }

  if (def.theme === 'urban_wet') {
    const winTex = makeCanvasTex(256, 512, (ctx, w, h) => {
      ctx.fillStyle = '#090e18';
      ctx.fillRect(0, 0, w, h);
      for (let y = 8; y < h; y += 16) {
        for (let x = 8; x < w; x += 18) {
          if (R() < 0.5) {
            ctx.fillStyle = R() < 0.72 ? 'rgba(255,205,130,0.88)' : 'rgba(130,210,255,0.85)';
            ctx.fillRect(x, y, 10, 8);
          }
        }
      }
    });
    const bMat = new THREE.MeshStandardMaterial({
      map: winTex,
      emissive: 0xffffff,
      emissiveMap: winTex,
      emissiveIntensity: time.pjuOn ? 0.95 : 0.15,
      roughness: 0.65,
    });
    addInstanced(new THREE.BoxGeometry(1, 1, 1), bMat, props.slice(0, 140), (q, _i, _im, d) => {
      const bh = 22 + q.scale * 55;
      const bw = 12 + q.scale * 14;
      d.position.set(q.p.x, q.p.y + bh / 2, q.p.z);
      d.scale.set(bw, bh, bw);
      d.rotation.y = q.rot;
    });
  } else {
    addInstanced(
      new THREE.CylinderGeometry(0.25, 0.45, 5.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x4b3827, roughness: 0.96 }),
      props,
      (q, _i, _im, d) => {
        d.position.set(q.p.x, q.p.y + 2.6 * q.scale, q.p.z);
        d.scale.setScalar(q.scale);
      }
    );
    addInstanced(
      new THREE.DodecahedronGeometry(3.2, 0),
      new THREE.MeshStandardMaterial({ color: 0x26582c, roughness: 0.88 }),
      props,
      (q, _i, _im, d) => {
        d.position.set(q.p.x, q.p.y + 6.4 * q.scale, q.p.z);
        d.scale.set(q.scale * 1.05, q.scale * 0.92, q.scale * 1.05);
        d.rotation.y = q.rot;
      }
    );
  }

  // Minimap bounds
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const minimapPts = [];
  for (let i = 0; i < N; i += 6) {
    const p = pos[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    minimapPts.push({ x: p.x, z: p.z });
  }

  return {
    def,
    time,
    group,
    sun,
    length: rawLength,
    halfWidth,
    wallLeft,
    wallRight,
    sampleTrack,
    projectToTrack,
    wrapS,
    minimap: { pts: minimapPts, minX, maxX, minZ, maxZ },
    setGantryLights(redCount, isGreen) {
      for (let i = 0; i < gantryLights.length; i++) {
        if (isGreen) gantryLights[i].color.setHex(0x22f078);
        else if (i < redCount) gantryLights[i].color.setHex(0xff2233);
        else gantryLights[i].color.setHex(0x222630);
      }
    },
    updateSunFollow(targetPos) {
      sun.target.position.copy(targetPos);
      sun.position.copy(targetPos).addScaledVector(time.sunDir, 140);
      sun.target.updateMatrixWorld();
    },
    dispose() {
      scene.remove(group);
      group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of ms) {
            if (m.map) m.map.dispose();
            if (m.normalMap) m.normalMap.dispose();
            if (m.roughnessMap) m.roughnessMap.dispose();
            m.dispose();
          }
        }
      });
    },
  };
}
