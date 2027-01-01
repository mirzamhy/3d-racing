# perabot jalan: sederhanakan model pindai lalu panggang warna x AO ke satu atlas.  blender -b -P perabot.py -- <folder ph> <out>
import bpy,sys,math,numpy as np
from mathutils import Vector
ph,out=sys.argv[sys.argv.index('--')+1:]
D=[('kursi','plastic_monobloc_chair_01',900),('kafe','outdoor_table_chair_set_01',2400),('meja','painted_wooden_table',600),('bangku','painted_wooden_bench',630),('pot1','planter_box_01',500),('pot2','planter_box_02',500),('tong','metal_trash_can',1200),('boks1','utility_box_01',700),('boks2','utility_box_02',700),('kardus','cardboard_box_01',400),('selimut','covered_car',2600),('kantong','trashbag',500),('krat','plastic_crate_02',900),('pembatas','concrete_road_barrier_02',500),('ban','old_tyre',500),('dingklik','painted_wooden_stool',400)]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=8; S.render.bake.margin=6; S.view_settings.view_transform='Standard'
im=bpy.data.images.new('atlas',2048,2048); im.colorspace_settings.name='sRGB'; im.generated_color=(.3,.3,.3,1)
K=[]
for i,(n,pid,tri) in enumerate(D):
    bpy.ops.object.select_all(action='DESELECT'); sb=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{ph}/{pid}/{pid}.gltf'); br=[o for o in bpy.data.objects if o not in sb]; M=[o for o in br if o.type=='MESH']
    for o in M:
        mw=o.matrix_world.copy(); o.parent=None; o.matrix_world=mw
    if n=='tong': # dua varian berdampingan: ambil satu set saja
        M.sort(key=lambda o:(o.matrix_world@Vector(o.bound_box[0])).x)
    print('BAGIAN',n,[(o.name,[round(v,2) for v in o.dimensions],[round(v,2) for v in o.location]) for o in M][:8])
    bpy.ops.object.select_all(action='DESELECT')
    for o in M: o.select_set(True)
    a=M[0]; bpy.context.view_layer.objects.active=a
    if len(M)>1: bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); a.name=n; a.data.name=n
    for o in br:
        try:
            if o.type!='MESH': bpy.data.objects.remove(o)
        except ReferenceError: pass
    t=sum(len(p.vertices)-2 for p in a.data.polygons)
    if t>tri: m=a.modifiers.new('d','DECIMATE'); m.ratio=tri/t; bpy.ops.object.modifier_apply(modifier='d')
    B=np.array([v.co[:] for v in a.data.vertices]); lo,hi=B.min(0),B.max(0); g=Vector((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2]))
    for v in a.data.vertices: v.co+=g
    asal=a.data.uv_layers.active.name; uv=a.data.uv_layers.new(name='atlas'); a.data.uv_layers.active=uv
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=.012); bpy.ops.object.mode_set(mode='OBJECT')
    uv=a.data.uv_layers['atlas']; kx,ky=i%4,i//4; U=np.zeros(len(uv.data)*2); uv.data.foreach_get('uv',U); U=U.reshape(-1,2); U=(U*.97+.015+np.array([kx,ky]))/4; uv.data.foreach_set('uv',U.ravel())
    for m in {m for m in a.data.materials if m}:
        N=m.node_tree; p=next(x for x in N.nodes if x.type=='BSDF_PRINCIPLED'); ks=[l.from_socket for l in N.links if l.to_node==p and l.to_socket.name=='Base Color']; uvn=N.nodes.new('ShaderNodeUVMap'); uvn.uv_map=asal
        for x in N.nodes:
            if x.type=='TEX_IMAGE' and not x.inputs['Vector'].is_linked: N.links.new(uvn.outputs[0],x.inputs['Vector'])
        ao=N.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.35; ao.samples=8; mr=N.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=0; mr.inputs[2].default_value=.8; mr.inputs[3].default_value=.35; mr.inputs[4].default_value=1; N.links.new(ao.outputs['AO'],mr.inputs[0])
        em=N.nodes.new('ShaderNodeEmission'); N.links.new(mr.outputs[0],em.inputs['Strength'])
        if ks: N.links.new(ks[0],em.inputs['Color'])
        else: em.inputs['Color'].default_value=p.inputs['Base Color'].default_value
        N.links.new(em.outputs[0],next(x for x in N.nodes if x.type=='OUTPUT_MATERIAL').inputs['Surface']); tx=N.nodes.new('ShaderNodeTexImage'); tx.image=im; N.nodes.active=tx
        for x in N.nodes: x.select=x==tx
    S.render.bake.use_clear=(i==0); bpy.ops.object.select_all(action='DESELECT'); a.select_set(True); bpy.ops.object.bake(type='EMIT',use_clear=(i==0)); a.data.uv_layers.remove(a.data.uv_layers[asal]); a.hide_render=True; K.append(a)
    print('JADI',n,sum(len(p.vertices)-2 for p in a.data.polygons),[round(v,2) for v in a.dimensions])
im.filepath_raw=f'{out}/perabot.png'; im.file_format='PNG'; im.save()
pol=bpy.data.materials.new('perabot')
for a in K: a.data.materials.clear(); a.data.materials.append(pol); a.hide_render=False
bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=f'{out}/perabot.glb',export_format='GLB',use_selection=True,export_materials='NONE',export_yup=True,export_normals=True,export_texcoords=True)
