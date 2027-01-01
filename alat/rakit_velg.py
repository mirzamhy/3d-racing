"""Mengumpulkan velg semua mobil menjadi assets/models/velg.glb (simpul <id>_F dan <id>_R, muka luar ke arah +X).
blender --factory-startup -b --python alat/rakit_velg.py -- <keluar.glb> <id>=<berkas.glb> ..."""
import sys, re, bpy, os
from mathutils import Matrix
A = sys.argv[sys.argv.index('--')+1:]; bpy.ops.wm.read_factory_settings(use_empty=True); AKHIR = []
for a in A[1:]:
    i, f = a.split('=', 1); lama = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); baru = [o for o in bpy.data.objects if o not in lama]
    for d in 'FR':
        v = next((o for o in baru if re.fullmatch(rf'Velg_{d}(\.\d+)?', o.name)), None)
        if not v: print('TANPA VELG', i, d); continue
        q = bpy.data.objects.new(f'{i}_{d}', v.data); bpy.context.scene.collection.objects.link(q); q.data.name = f'{i}_{d}'; AKHIR.append(q); print('VELG', i, d, sum(len(p.vertices)-2 for p in v.data.polygons), [m.name for m in v.data.materials])
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in AKHIR]; bpy.ops.export_scene.gltf(filepath=A[0], export_format='GLB', use_selection=True, export_yup=True); print('VELG MB', round(os.path.getsize(A[0])/1e6, 2))
