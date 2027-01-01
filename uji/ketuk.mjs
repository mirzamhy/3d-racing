// Pemain papan ketik yang wajar: melihat arah 0,5 s ke depan, mengetuk tombol (hanya hidup/mati), reaksi 0,2 s, mode Murni.
// node uji/ketuk.mjs <rute> [stabil] ; APEX=http://127.0.0.1:8097 untuk alamat lain
import { buka } from './peramban.mjs';
const [rute = 'waru_dupak', stabil = ''] = process.argv.slice(2), b = await buka(`${process.env.APEX || 'http://127.0.0.1:8097'}/?kualitas=rendah&trackId=${rute}&manual=`);
try {
  await b.siap("window.__apex?.s.mode==='menu' && !window.__apex.s.sibuk && !document.querySelector('#loading.tampil')", 100000);
  for (const m of (process.env.MOBIL || 'bmw_m4_gt3,mercedes_amg_gt3').split(',')) {
    const r = await b.js(`__apex.manual(false); if(__apex.s.mode!=='menu') await __apex.masukMenu(); await __apex.pilihMobil('${m}'); Object.assign(__apex.s.config,{laps:1,difficulty:'rookie',manual:false,bantuan:${!!stabil}}); __apex.otomatis(null); await __apex.mulaiBalapan(); __apex.manual(true); __apex.lewati(); __apex.s.lalin.vehicles.length=0;
      const R=__apex.s.racers; for(const r of R.filter(r=>!r.state.isPlayer)){ r.mobil.root.visible=false; R.splice(R.indexOf(r),1); }
      const catat=[]; let v0=0, antri=0, kini=null; const T=__apex.s.track, s=__apex.s.pemain, k=__apex.tombol, antre=[]; let dinding=0,pw=0,spin=0,selip=0,maks=0,ganti=0,pd=0,jarak=0,n=0,tepi=0;
      for(;n<60*(+'${process.env.DETIK || 90}')&&!s.finished;n++){
        if(n%15===0){ // tiap 0,25 s menaksir berapa derajat harus berbelok, lalu mengetuk selama itu; tombolnya baru bergerak 0,2 s kemudian
          const v=Math.max(10,s.speed), arah=Math.atan2(-s.vel.x,-s.vel.z), beda=(a)=>Math.atan2(Math.sin(a),Math.cos(a)), hd=T.sampleTrack(s.trackS+v*0.5).yaw;
          const perlu=beda(hd-arah)-s.yawRate*0.2-antri+Math.max(-0.05,Math.min(0.05,s.lateral/(v*2.2))), lama=Math.min(15,Math.round(Math.abs(perlu)/(Math.min(0.5,16/v))*60));
          let vm=90; for(let q=0;q<230;q+=10){ const c=Math.abs(T.curvAt(s.trackS+q)); vm=Math.min(vm,Math.sqrt(9/Math.max(c,1e-4)+2*8*q)); }
          antri=0; const d=lama>=2?Math.sign(perlu):0; antre.push({t:n+12,d,lama,g:v<vm,r:v>vm+2}); if(d)antri=Math.sign(perlu)*lama/60*Math.min(0.5,16/v)*0.8; }
        if(antre.length&&n>=antre[0].t){ kini=antre.shift(); if(kini.d)ganti++; } if(kini){ const h=kini.d&&n<kini.t+kini.lama?kini.d:0; pd=h; k.a=h>0;k.d=h<0;k.w=kini.g;k.s=kini.r; }
        __apex.simulasi(1); if(s.wallHitIntensity>.15&&pw<=.15){dinding++; if(catat.length<40)catat.push([Math.round(s.trackS),Math.round(v0*3.6)+'km/j',(1/T.curvAt(s.trackS)).toFixed(0)+'m',s.lateral.toFixed(1),pd].join(' '));} v0=s.speed; pw=s.wallHitIntensity; const sl=s.speed>8?Math.abs(Math.atan2(s.lateralSpeed,s.speed)):0; selip=Math.max(selip,sl); if(sl>.5)spin++; if(Math.abs(s.lateral)>5)tepi++; maks=Math.max(maks,s.speed*3.6); jarak+=s.speed/60; }
      for(const q in k)k[q]=false; return {km:+(jarak/1000).toFixed(2),dinding,'selip maks°':Math.round(selip*57.3),'melintir s':+(spin/60).toFixed(1),'di tepi s':+(tepi/60).toFixed(1),'ketuk/s':+(ganti/(n/60)).toFixed(1),maks:Math.round(maks),catat:${!!process.env.CATAT}?catat:undefined};`);
    console.log(rute, m, stabil ? 'stabil' : 'murni', JSON.stringify(r));
  }
} catch (e) { console.log('GALAT', e.message.slice(0, 900)); } const g = b.galat.filter((x) => !/X3595/.test(x)); if (g.length) console.log(g.join('\n').slice(0, 1200)); await b.tutup(); process.exit(0);
