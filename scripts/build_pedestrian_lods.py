"""Build distant pedestrian LOD1 (8k) and LOD2 (2k) meshes.

Run with Blender:
  blender --background --python scripts/build_pedestrian_lods.py

Both levels keep the original armature, skin weights, walk clip and UVs; the
mesh is decimated and exported without texture images. The runtime reuses the
nearby high-detail material, so the distant meshes never pay for extra base /
normal / metal-roughness maps. LOD2 is built on top of LOD1 so the two distant
levels keep the same silhouette and skeleton.
"""
import bpy
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSET_DIR = os.path.join(ROOT, 'assets', 'models', 'pedestrians')
TARGET_TRIS = {'lod1': 8000, 'lod2': 2000}

MODELS = [
    'casual-man', 'businessman', 'hoodie-teen', 'construction-worker',
    'casual-woman', 'female-athlete', 'elderly-woman', 'nurse', 'teen-boy',
]
SOURCE_OVERRIDES = {key: f'{key}-hi.glb' for key in MODELS}


def build_lod(key, suffix, source_name):
    src = os.path.join(ASSET_DIR, source_name)
    out = os.path.join(ASSET_DIR, f'{key}-{suffix}.glb')
    if not os.path.exists(src):
        raise FileNotFoundError(src)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)

    scene = bpy.context.scene
    for obj in list(scene.objects):
        if obj.type == 'MESH' and not obj.vertex_groups:
            bpy.data.objects.remove(obj, do_unlink=True)

    mesh_obj = next(o for o in scene.objects if o.type == 'MESH')
    arm_obj = next(o for o in scene.objects if o.type == 'ARMATURE')

    bpy.context.view_layer.objects.active = mesh_obj
    mesh_obj.select_set(True)
    tris = sum(len(p.vertices) - 2 for p in mesh_obj.data.polygons)
    ratio = min(1.0, TARGET_TRIS[suffix] / max(1, tris))
    mod = mesh_obj.modifiers.new(f'Crowd-{suffix}', 'DECIMATE')
    mod.decimate_type = 'COLLAPSE'
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    final_tris = sum(len(p.vertices) - 2 for p in mesh_obj.data.polygons)

    for act in list(bpy.data.actions):
        if 'walk' not in act.name.lower():
            bpy.data.actions.remove(act)

    for obj in list(scene.objects):
        obj.select_set(obj in (mesh_obj, arm_obj))

    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', use_selection=True, export_apply=False,
        export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
        export_yup=True, export_image_format='NONE', export_materials='EXPORT',
    )
    print(f'{key}-{suffix}: {tris} -> {final_tris} tris, {os.path.getsize(out) / 1048576:.2f} MB')


ONLY = os.environ.get('NV_PED_ONLY', '').strip()
for key in ([ONLY] if ONLY else MODELS):
    high_name = SOURCE_OVERRIDES.get(key, key + '.glb')
    build_lod(key, 'lod1', high_name)
    build_lod(key, 'lod2', key + '-lod1.glb')
