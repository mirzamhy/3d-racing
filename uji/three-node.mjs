// node --import ./uji/three-node.mjs <skrip>  : memetakan 'three' ke vendor/
import { registerHooks } from 'node:module';
const V = new URL('../vendor/three/', import.meta.url);
registerHooks({ resolve(s, c, n) {
  if (s === 'three') return { url: new URL('build/three.module.js', V).href, format: 'module', shortCircuit: true };
  if (s.startsWith('three/addons/')) return { url: new URL('examples/jsm/' + s.slice(13), V).href, format: 'module', shortCircuit: true };
  const r = n(s, c); return r.url.startsWith('file:') && r.url.includes('/apex-gt3-racing/js/') || r.url.includes('/vendor/three/') ? { ...r, format: 'module' } : r;
} });
