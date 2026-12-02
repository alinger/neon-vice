import bpy
from mathutils import Vector

path = r"F:\ai-project\games\neon-vice\assets\models\hero-props.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
for o in bpy.data.objects:
    if o.type == 'MESH':
        print('MESH', o.name, 'parent', o.parent.name if o.parent else None, 'tris', len(o.data.loop_triangles) if hasattr(o.data, 'loop_triangles') else '?')
    elif o.type == 'EMPTY':
        print('EMPTY', o.name)
for root in [o for o in bpy.data.objects if o.parent is None]:
    pts = []
    for o in [root] + list(root.children_recursive):
        if o.type == 'MESH':
            pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    if pts:
        print('BOUNDS', root.name, [(round(min(p[i] for p in pts), 3), round(max(p[i] for p in pts), 3)) for i in range(3)])
