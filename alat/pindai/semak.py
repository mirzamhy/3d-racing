import bpy,sys,numpy as np,json
from mathutils import Vector
pid,nama,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{out}/../cc0/ph/{pid}/{pid}.gltf')
S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=24; S.cycles.use_denoising=True; S.render.film_transparent=True; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
O=[x for x in bpy.data.objects if x.type=='MESH']
for m in {m for o in O for m in o.data.materials}:
    N=m.node_tree; p=next(n for n in N.nodes if n.type=='BSDF_PRINCIPLED'); ks=[l.from_socket for l in N.links if l.to_node==p and l.to_socket.name=='Base Color'][0]; al=[l.from_socket for l in N.links if l.to_node==p and l.to_socket.name=='Alpha']
    ao=N.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.25; mr=N.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.05; mr.inputs[2].default_value=.75; mr.inputs[3].default_value=.25; mr.inputs[4].default_value=1.0; N.links.new(ao.outputs['AO'],mr.inputs[0])
    em=N.nodes.new('ShaderNodeEmission'); N.links.new(ks,em.inputs['Color']); N.links.new(mr.outputs[0],em.inputs['Strength']); ot=next(n for n in N.nodes if n.type=='OUTPUT_MATERIAL'); a=em.outputs[0]
    if al: tr=N.nodes.new('ShaderNodeBsdfTransparent'); mx=N.nodes.new('ShaderNodeMixShader'); N.links.new(al[0],mx.inputs[0]); N.links.new(tr.outputs[0],mx.inputs[1]); N.links.new(em.outputs[0],mx.inputs[2]); a=mx.outputs[0]
    N.links.new(a,ot.inputs['Surface'])
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; kc=bpy.data.objects.new('c',cam); S.collection.objects.link(kc); S.camera=kc
for i,o in enumerate(O): print('obj',i,o.name,[round(v,2) for v in o.dimensions],len(o.data.polygons))
for o in O: o.hide_render=True
O=sorted(O,key=lambda o:-len(o.data.polygons))[:2]
for i,o in enumerate(O):
    o.hide_render=False; bb=np.array([(o.matrix_world@Vector(c))[:] for c in o.bound_box]); lo,hi=bb.min(0),bb.max(0); c=(lo+hi)/2; L=max(hi[0]-lo[0],hi[2]-lo[2],hi[1]-lo[1])*1.02
    for j,ar in enumerate([(0,-1,.12),(1,0,.12)]):
        if len(O)>1 and j: break
        kc.location=Vector((c[0],c[1],lo[2]+L/2-.01*L))+Vector(ar).normalized()*30; kc.rotation_euler=(-Vector(ar)).to_track_quat('-Z','Y').to_euler(); cam.ortho_scale=L; cam.clip_end=100; S.render.resolution_x=S.render.resolution_y=512; S.render.filepath=f'{out}/{nama}_{i}{j}.png'; bpy.ops.render.render(write_still=True); print('ukur',nama,i,j,round(L,2))
    o.hide_render=True
