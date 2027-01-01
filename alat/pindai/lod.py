# LOD kendaraan lalu lintas: buang bagian dalam yang tak terlihat, lalu sederhanakan per bahan supaya batas kaca/cat tetap rapi
# blender -b -P lod.py -- <folder traffic> <out> id:segitiga1:segitiga2 ...
import bpy,bmesh,sys,math,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
src,out,*ids=sys.argv[sys.argv.index('--')+1:]
ga=math.pi*(3-5**.5); AR=[Vector((math.cos(i*ga)*math.sqrt(1-z*z),math.sin(i*ga)*math.sqrt(1-z*z),z)) for i in range(64) for z in [1-1.15*(i+.5)/64]]
for spek in ids:
    id,*T=spek.split(':'); T=[int(t) for t in T]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{src}/{id}_semi.glb'); O=[o for o in bpy.data.objects if o.type=='MESH']; bm=bmesh.new(); mats=[]
    for o in O:
        me=o.data.copy(); me.transform(o.matrix_world); 
        if o.matrix_world.determinant()<0: me.flip_normals()
        peta=[]
        for m in me.materials:
            if m.name not in mats: mats.append(m.name)
            peta.append(mats.index(m.name))
        b2=bmesh.new(); b2.from_mesh(me)
        for f in b2.faces: f.material_index=peta[f.material_index] if peta else 0
        t=bpy.data.meshes.new('t'); b2.to_mesh(t); b2.free(); bm.from_mesh(t)
    bmesh.ops.triangulate(bm,faces=bm.faces[:]); n0=len(bm.faces); bv=BVHTree.FromBMesh(bm); mati=[]
    for f in bm.faces:
        c=f.calc_center_median(); n=f.normal; lihat=False
        for a in AR:
            if a.dot(n)<=.05: continue
            if bv.ray_cast(c+n*.004,a)[0] is None: lihat=True; break
        if not lihat: mati.append(f)
    bmesh.ops.delete(bm,geom=mati,context='FACES'); n1=len(bm.faces); me=bpy.data.meshes.new('u'); bm.to_mesh(me); bm.free()
    for k,t in enumerate(T,1):
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        J=[]
        for mi,mn in enumerate(mats):
            b=bmesh.new(); b.from_mesh(me); bmesh.ops.delete(b,geom=[f for f in b.faces if f.material_index!=mi],context='FACES')
            if not b.faces: b.free(); continue
            bmesh.ops.remove_doubles(b,verts=b.verts[:],dist=.0015 if k==1 else .006); x=bpy.data.meshes.new(mn); b.to_mesh(x); b.free(); o=bpy.data.objects.new(mn,x); bpy.context.scene.collection.objects.link(o); mt=bpy.data.materials.get(mn); x.materials.clear(); x.materials.append(mt)
            for p in x.polygons: p.material_index=0
            J.append(o)
        tot=sum(len(o.data.polygons) for o in J); r=t/tot
        for o in J:
            n=len(o.data.polygons); bpy.context.view_layer.objects.active=o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
            if r<1 and n>12: m=o.modifiers.new('d','DECIMATE'); m.ratio=max(r,min(1,10/n)); bpy.ops.object.modifier_apply(modifier='d')
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
        jd=sum(len(o.data.polygons) for o in J); bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=f'{out}/{id}_{k}.glb',export_format='GLB',use_selection=True,export_yup=True,export_texcoords=False,export_apply=True); print('LOD',id,k,n0,n1,tot,jd)
