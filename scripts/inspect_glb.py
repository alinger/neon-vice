import bpy
from mathutils import Vector

path = r"F:\ai-project\games\neon-vice\assets\models\cyborg-neon.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)

print("OBJECTS")
for obj in bpy.data.objects:
    print(obj.name, obj.type, "parent=", obj.parent.name if obj.parent else None, "dims=", tuple(round(x, 3) for x in obj.dimensions))
    if obj.type == 'MESH':
        bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        print("  world_bbox", [(round(v.x,3), round(v.y,3), round(v.z,3)) for v in bb])

print("ACTIONS")
for action in bpy.data.actions:
    print(action.name, "range", tuple(round(x, 3) for x in action.frame_range), "slots", len(action.slots), "layers", len(action.layers))
    print("  action_slot", [getattr(s, 'identifier', None) for s in action.slots])

print("ARMATURES")
for arm in bpy.data.armatures:
    print("ARM", arm.name, "bones", len(arm.bones))
    for b in arm.bones:
        print(" BONE", b.name, "parent=", b.parent.name if b.parent else None, "head", tuple(round(x,3) for x in b.head_local), "tail", tuple(round(x,3) for x in b.tail_local))

print("MATERIALS")
for mat in bpy.data.materials:
    print("MAT", mat.name, "use_nodes", mat.use_nodes)
    if mat.use_nodes:
        for node in mat.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                print("  base", tuple(round(x,3) for x in node.inputs["Base Color"].default_value[:]), "rough", round(node.inputs["Roughness"].default_value,3), "metal", round(node.inputs["Metallic"].default_value,3))

print("MESHES")
for obj in bpy.data.objects:
    if obj.type == 'MESH':
        me = obj.data
        print(obj.name, "verts", len(me.vertices), "polys", len(me.polygons), "materials", [m.name if m else None for m in me.materials])
