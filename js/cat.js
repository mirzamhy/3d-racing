/**
 * Cat mobil berlapis: warna dasar, lapisan serpih logam, lalu pernis bening yang licin.
 * Serpihnya butiran kecil yang menempel di bodi; ukurannya mengikuti jarak supaya tidak berkerlip di kejauhan.
 * Pantulan langit senja sangat jenuh, jadi cahaya baur dan pantulannya diredam jenuhnya agar warna cat tetap terbaca.
 */
const LUM = 'vec3(0.2126, 0.7152, 0.0722)';
export const BERCAT = /^(Cat|Cat_\w+|T_(?!layar)\w+)$/;

/** Memasang lapisan cat ke shader. syarat = ungkapan GLSL (0..1) bagian mana yang bercat. */
export function pasangCat(sh, syarat = '1.0') {
  sh.vertexShader = 'varying vec3 vPosMobil;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPosMobil = position;');
  sh.fragmentShader = `varying vec3 vPosMobil; float gCat, gSerpih;
    vec3 acakS(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }\n` + sh.fragmentShader
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      gCat = ${syarat}; gSerpih = 0.0;
      { vec3 dx = dFdx(vPosMobil), dy = dFdy(vPosMobil); float px = max(length(dx), length(dy));
        float tk = max(0.0, ceil(log2(max(px * 1.3, 1e-6) / 0.0008))), sel = 0.0008 * exp2(tk), redup = gCat * smoothstep(5.0, 1.0, tk);
        if (redup > 0.0) { vec3 r = acakS(floor(vPosMobil / sel) + 500.0); normal = normalize(normal + (r - 0.5) * 0.15 * redup); gSerpih = redup * smoothstep(0.86, 1.0, r.x) ; }
      }`)
    .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      { float mt = gCat * 0.30; vec3 wr = diffuseColor.rgb; material.diffuseColor *= 1.0 - mt * 0.55; material.specularColor = mix(material.specularColor, wr * 0.9 + 0.04, mt); material.roughness = mix(material.roughness, 0.40, gCat); material.specularColor += gSerpih * (wr * 0.34 + 0.05); }`)
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #if defined(RE_IndirectDiffuse)
        iblIrradiance = mix(vec3(dot(iblIrradiance, ${LUM})) * vec3(1.05, 1.0, 0.95), iblIrradiance, 0.22);
      #endif
      #if defined(RE_IndirectSpecular)
        radiance = mix(vec3(dot(radiance, ${LUM})) * vec3(1.05, 1.0, 0.96), radiance, 0.24);
        #ifdef USE_CLEARCOAT
          clearcoatRadiance = mix(vec3(dot(clearcoatRadiance, ${LUM})) * vec3(1.04, 1.0, 0.95), clearcoatRadiance, 0.26) * 0.86;
        #endif
      #endif`);
}
/** Memasang cat pada bahan bertekstur dari berkas mobil (dan salinannya, karena clone tidak membawa onBeforeCompile). */
export function catkan(m) {
  if (!m.isMeshPhysicalMaterial && !m.isMeshStandardMaterial) return m; const cat = BERCAT.test(m.name);
  m.onBeforeCompile = (sh) => pasangCat(sh, cat ? '1.0' : '0.0'); m.customProgramCacheKey = () => 'catMobil' + cat; if (cat && m.isMeshPhysicalMaterial) { m.clearcoat = 1; m.clearcoatRoughness = 0.03; } return m;
}
