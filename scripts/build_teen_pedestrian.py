"""Build the ninth near-crowd character (Grab3D Teenager).

Source: C:/Users/aling/AppData/Local/Temp/gc-test/characters/teen-character-rigged.glb
Output: assets/models/pedestrians/teen-boy-hi.glb (40k tris, 2K atlas, walk only)

Run with Blender:
  blender --background --python scripts/build_teen_pedestrian.py
"""
import bpy
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSET_DIR = os.path.join(ROOT, 'assets', 'models', 'pedestrians')
SOURCE = r'C:\Users\aling\AppData\Local\Temp\gc-test\characters\teen-character-rigged.glb'
OUT = os.path.join(ASSET_DIR, 'teen-boy-hi.glb')
TARGET_TRIS = 40000

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SOURCE)
scene = bpy.context.scene

for obj in list(scene.objects):
    if obj.type == 'MESH' and not obj.vertex_groups:
        bpy.data.objects.remove(obj, do_unlink=True)

mesh_obj = next(o for o in scene.objects if o.type == 'MESH')
arm_obj = next(o for o in scene.objects if o.type == 'ARMATURE')

bpy.context.view_layer.objects.active = mesh_obj
mesh_obj.select_set(True)
# Weld the UV/normal splits before decimation so the jacket and face do not
# develop pinholes; this is the same pass used for the original eight.
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0002)
bpy.ops.object.mode_set(mode='OBJECT')

tris = sum(len(p.vertices) - 2 for p in mesh_obj.data.polygons)
ratio = min(1.0, TARGET_TRIS / max(1, tris))
mod = mesh_obj.modifiers.new('Crowd-teen', 'DECIMATE')
mod.decimate_type = 'COLLAPSE'
mod.ratio = ratio
mod.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=mod.name)

for act in list(bpy.data.actions):
    if 'walk' not in act.name.lower():
        bpy.data.actions.remove(act)

for obj in list(scene.objects):
    obj.select_set(obj in (mesh_obj, arm_obj))

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format='GLB', use_selection=True, export_apply=False,
    export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
    export_yup=True, export_image_format='JPEG', export_jpeg_quality=90,
    export_materials='EXPORT',
)
final_tris = sum(len(p.vertices) - 2 for p in mesh_obj.data.polygons)
print(f'teen-boy-hi: {tris} -> {final_tris} tris, {os.path.getsize(OUT) / 1048576:.2f} MB')
