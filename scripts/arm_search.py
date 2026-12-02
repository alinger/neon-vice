import bpy
from mathutils import Vector, Matrix, Quaternion
from math import radians

path = r"F:\ai-project\games\neon-vice\assets\models\cyborg-rigged.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
for o in list(bpy.data.objects):
    if o.name == 'Icosphere':
        bpy.data.objects.remove(o, do_unlink=True)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
arm.animation_data_clear()
for pb in arm.pose.bones:
    pb.matrix_basis = Matrix.Identity(4)

def set_global_rot(name, q_global):
    pb = arm.pose.bones[name]
    rest_q = pb.bone.matrix_local.to_quaternion()
    pb.rotation_mode = 'QUATERNION'
    pb.rotation_quaternion = rest_q.inverted() @ q_global @ rest_q

def reset():
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)

# brute force right arm and forearm, find hand near target
target = Vector((-0.25, -0.65, 1.15))
best = None
for ax in range(-120, 121, 20):
    for az in range(-120, 121, 20):
        reset()
        q = Quaternion((0,0,1), radians(az)) @ Quaternion((1,0,0), radians(ax))
        set_global_rot('RightArm', q)
        # forearm relative bend around X
        set_global_rot('RightForeArm', Quaternion((1,0,0), 0))
        bpy.context.view_layer.update()
        hand = arm.pose.bones['RightHand'].tail.copy()
        d = (hand - target).length
        if best is None or d < best[0]:
            best = (d, ax, az, tuple(round(v,3) for v in hand))
print('BEST_ARM', best)

# search with forearm bend too
best2 = None
for ax in range(-100, 101, 20):
    for az in range(-100, 101, 20):
        for fx in [-60,-30,0,30,60]:
            reset()
            q = Quaternion((0,0,1), radians(az)) @ Quaternion((1,0,0), radians(ax))
            set_global_rot('RightArm', q)
            set_global_rot('RightForeArm', Quaternion((1,0,0), radians(fx)))
            bpy.context.view_layer.update()
            hand = arm.pose.bones['RightHand'].tail.copy()
            d = (hand - target).length
            if best2 is None or d < best2[0]:
                best2 = (d, ax, az, fx, tuple(round(v,3) for v in hand))
print('BEST2', best2)
