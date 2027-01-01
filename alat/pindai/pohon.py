# blender -b -P pohon.py -- <id polyhaven> <nama> <skala> <jumlah gugus> <segitiga batang> <keluar>
import bpy,sys,math,json,numpy as np
pid,nama,sk,K,NB,out=sys.argv[sys.argv.index('--')+1:]; sk=float(sk); K=int(K); NB=int(NB); R=np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{out}/../cc0/ph/{pid}/{pid}.gltf'); o=[x for x in bpy.data.objects if x.type=='MESH'][0]
bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
me=o.data; nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); ct=(co[co[:,2]<co[:,2].max()*.06]).mean(0); co=(co-[ct[0],ct[1],0])*sk; me.vertices.foreach_set('co',co.ravel()); me.update()
nl=len(me.loops); np_=len(me.polygons); lv=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',lv); ls=np.empty(np_,np.int32); me.polygons.foreach_get('loop_start',ls); lt=np.empty(np_,np.int32); me.polygons.foreach_get('loop_total',lt); mi=np.empty(np_,np.int32); me.polygons.foreach_get('material_index',mi); uv=np.empty(nl*2,np.float32); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
nm=[m.name for m in me.materials]; iD=[i for i,n in enumerate(nm) if 'leaves' in n][0]; iR=[i for i,n in enumerate(nm) if 'branch' in n][0]; iB=[i for i,n in enumerate(nm) if i not in(iD,iR)][0]
UVS=[]
for ul in me.uv_layers:
    z=np.empty(nl*2,np.float32); ul.data.foreach_get('uv',z); UVS.append((ul.name,z.reshape(-1,3,2)))
print('uv',[x[0] for x in UVS])
assert (lt==3).all(); T=lv.reshape(-1,3); UV=uv.reshape(-1,3,2); cen=co[T].mean(1)
def buat(nama,idx):
    t=T[idx]; u,inv=np.unique(t,return_inverse=True); m=bpy.data.meshes.new(nama); m.vertices.add(len(u)); m.vertices.foreach_set('co',co[u].ravel()); n=len(t); m.loops.add(n*3); m.loops.foreach_set('vertex_index',inv.ravel().astype(np.int32)); m.polygons.add(n); m.polygons.foreach_set('loop_start',np.arange(0,n*3,3,dtype=np.int32)); [m.uv_layers.new(name=nn).data.foreach_set('uv',uu[idx].ravel()) for nn,uu in UVS]
    for q in me.materials: m.materials.append(q)
    m.polygons.foreach_set('material_index',mi[idx]); m.update(); m.validate(); b=bpy.data.objects.new(nama,m); bpy.context.scene.collection.objects.link(b); return b
# gugus daun: k-rata
D=cen[mi==iD]; X=D[R.choice(len(D),30000)]; C=X[R.choice(len(X),K,replace=False)]
for _ in range(25):
    d=((X[:,None]-C[None])**2).sum(-1); a=d.argmin(1); C=np.array([X[a==k].mean(0) if (a==k).any() else X[R.integers(len(X))] for k in range(K)])
d=((X[:,None]-C[None])**2).sum(-1); a=d.argmin(1); rad=np.array([np.sqrt(np.percentile(d[a==k,k],88)) if (a==k).sum()>3 else .3 for k in range(K)]); isi=np.array([(a==k).sum() for k in range(K)])
print('gugus',K,'jari rata',rad.mean().round(2),'bola',co.min(0).round(1),co.max(0).round(1))
# bahan: warna tekstur + teduh langit merata (atas terang, bawah gelap)
S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=20; S.cycles.use_denoising=True; S.render.film_transparent=True; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.cycles.max_bounces=3; S.cycles.transparent_max_bounces=48; S.render.threads_mode='FIXED'; S.render.threads=6
for m in me.materials:
    N=m.node_tree; p=next(n for n in N.nodes if n.type=='BSDF_PRINCIPLED'); ks=[l.from_socket for l in N.links if l.to_node==p and l.to_socket.name=='Base Color'][0];
    def cari(k):
        if k.node.type=='TEX_IMAGE': return k
        for l in N.links:
            if l.to_node==k.node:
                r=cari(l.from_socket)
                if r: return r
    print('warna dari',ks.node.type); ks=cari(ks) or ks
    al=[l.from_socket for l in N.links if l.to_node==p and l.to_socket.name=='Alpha']
    if al and ks.node.type=='TEX_IMAGE': al=[ks.node.outputs['Alpha']]
    ao=N.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=1.3; ao.samples=6; mr=N.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.05; mr.inputs[2].default_value=.75; mr.inputs[3].default_value=.30; mr.inputs[4].default_value=1.0; N.links.new(ao.outputs['AO'],mr.inputs[0])
    em=N.nodes.new('ShaderNodeEmission'); N.links.new(ks,em.inputs['Color']); N.links.new(mr.outputs[0],em.inputs['Strength']); ot=next(n for n in N.nodes if n.type=='OUTPUT_MATERIAL'); akhir=em.outputs[0]
    if al: tr=N.nodes.new('ShaderNodeBsdfTransparent'); mx=N.nodes.new('ShaderNodeMixShader'); N.links.new(al[0],mx.inputs[0]); N.links.new(tr.outputs[0],mx.inputs[1]); N.links.new(em.outputs[0],mx.inputs[2]); akhir=mx.outputs[0]; print('alfa',m.name)
    N.links.new(akhir,ot.inputs['Surface'])
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; kc=bpy.data.objects.new('c',cam); S.collection.objects.link(kc); S.camera=kc
from mathutils import Vector
def potret(f,pusat,arah,lebar,w,h):
    kc.location=Vector(pusat)+Vector(arah).normalized()*60; kc.rotation_euler=(-Vector(arah)).to_track_quat('-Z','Y').to_euler(); cam.ortho_scale=lebar; cam.clip_end=200; S.render.resolution_x=w; S.render.resolution_y=h; S.render.filepath=f; bpy.ops.render.render(write_still=True)
pd=mi==iD; pr=mi==iR
# siluet jauh dua arah
xy=np.abs(co[:,:2]).max(0).max(); H=co[:,2].max(); L=max(2*xy,H)*1.02
import os
for j,ar in enumerate([(0,-1,0.02),(1,0,0.02)]): os.path.exists(f'{out}/{nama}_jauh{j}.png') or potret(f'{out}/{nama}_jauh{j}.png',(0,0,L/2-.02*L),ar,L,768,768)
o.hide_render=True
# contoh ranting: gugus terisi, jari-jari mendekati tengah
U=np.argsort(-isi/rad**2)[:max(8,K//4)]; pil=R.choice(U,4,replace=False); rt=np.median(rad)*1.12
for j,k in enumerate(pil):
    c=C[k]; q=((cen-c)**2).sum(1); idx=np.where((pd|pr)&(q<rt*rt))[0]; b=buat(f'r{j}',idx); out_=np.array([c[0],c[1],0.]); ar=out_/(np.linalg.norm(out_)+1e-6); ar=(ar[0],ar[1],1.1 if nama=='trembesi' else .25); potret(f'{out}/{nama}_r{j}.png',tuple(c),ar,rt*2,512,512); b.hide_render=True
# batang
b=buat('batang',np.where(mi==iB)[0]); bpy.context.view_layer.objects.active=b; w=b.modifiers.new('w','WELD'); w.merge_threshold=.002; bpy.ops.object.modifier_apply(modifier='w'); dm=b.modifiers.new('d','DECIMATE'); dm.ratio=min(1,NB/len(b.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
m=b.data; m.calc_loop_triangles(); tv=np.array([t.vertices[:] for t in m.loop_triangles]); tl=np.array([t.loops[:] for t in m.loop_triangles]); cb=np.array([v.co[:] for v in m.vertices]); nb=np.array([v.normal[:] for v in m.vertices]); ub=np.array([d.uv[:] for d in m.uv_layers[0].data])
json.dump(dict(C=C.round(3).tolist(),rad=rad.round(3).tolist(),rt=float(rt),isi=isi.tolist(),L=float(L),H=float(H),bp=cb[tv].reshape(-1,3).round(3).tolist(),bn=nb[tv].reshape(-1,3).round(3).tolist(),bu=ub[tl].reshape(-1,2).round(4).tolist()),open(f'{out}/{nama}.json','w')); print('batang',len(tv))
