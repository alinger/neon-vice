import bpy
import math
from mathutils import Vector, Matrix, Quaternion
from math import radians

SRC = r"F:\ai-project\games\neon-vice\assets\models\cyborg-rigged.glb"
DST = r"F:\ai-project\games\neon-vice\assets\models\cyborg-neon.glb"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)

# remove helper icosphere used as a bone shape
for o in list(bpy.data.objects):
    if o.name == 'Icosphere':
        bpy.data.objects.remove(o, do_unlink=True)

arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
mesh = next(o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm)
print("MESH", mesh.name, len(mesh.data.vertices), len(mesh.data.polygons))

# reset pose to measure rest
arm.animation_data_clear()
for pb in arm.pose.bones:
    pb.matrix_basis = Matrix.Identity(4)
bpy.context.view_layer.update()
coords = [mesh.matrix_world @ Vector(c) for c in mesh.bound_box]
print("REST_BBOX", [(round(v.x,3), round(v.y,3), round(v.z,3)) for v in coords])

# decimate the dense source mesh for a web budget
bpy.context.view_layer.objects.active = mesh
mesh.select_set(True)
dec = mesh.modifiers.new('WebDecimate', 'DECIMATE')
dec.ratio = 0.14
dec.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=dec.name)
print("DECIMATED", len(mesh.data.vertices), len(mesh.data.polygons))

# make sure the armature is the active object for posing
bpy.context.view_layer.objects.active = arm
arm.select_set(True)

for pb in arm.pose.bones:
    pb.rotation_mode = 'QUATERNION'

def q_world(name, axis, deg):
    pb = arm.pose.bones[name]
    rest_q = pb.bone.matrix_local.to_quaternion()
    q = Quaternion(Vector(axis), radians(deg))
    pb.rotation_quaternion = rest_q.inverted() @ q @ rest_q

def clear_pose():
    for pb in arm.pose.bones:
        pb.rotation_quaternion = Quaternion((1, 0, 0, 0))

def apply_pose(rotations):
    clear_pose()
    for name, axis, deg in rotations:
        q_world(name, axis, deg)

def key_all(frame):
    for pb in arm.pose.bones:
        pb.keyframe_insert(data_path='rotation_quaternion', frame=frame, group=pb.name)

def make_action(name, frames, poses, interpolation='BEZIER'):
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    arm.animation_data_create()
    arm.animation_data.action = action
    for frame, pose in zip(frames, poses):
        apply_pose(pose)
        bpy.context.scene.frame_set(frame)
        key_all(frame)
    for layer in action.layers:
        for strip in layer.strips:
            if hasattr(strip, 'channelbags'):
                for bag in strip.channelbags:
                    for fc in bag.fcurves:
                        for kp in fc.keyframe_points:
                            kp.interpolation = interpolation
    action.use_frame_range = True
    action.frame_start = frames[0]
    action.frame_end = frames[-1]
    print("ACTION", name, tuple(round(v,2) for v in action.frame_range))
    return action

# idle: relaxed arms, breathing, slow weight shift
idle_base = [
    ('LeftArm', (0, 1, 0), 20), ('RightArm', (0, 1, 0), -20),
    ('LeftForeArm', (0, 1, 0), 10), ('RightForeArm', (0, 1, 0), -10),
]
idle_breathe = idle_base + [
    ('Spine01', (0, 0, 1), 1.2), ('Spine02', (0, 0, 1), -0.8),
    ('neck', (0, 0, 1), 2.5), ('Head', (0, 0, 1), -2.0),
]
idle_shift = idle_base + [
    ('Hips', (0, 0, 1), -1.5), ('Spine', (0, 0, 1), 2.0),
    ('Head', (0, 0, 1), 1.2),
]
make_action('idle', [1, 31, 61, 91, 121], [idle_base, idle_breathe, idle_shift, idle_breathe, idle_base])

# jump: crouch / extend / land / recover
jump_crouch = [
    ('LeftUpLeg', (1, 0, 0), -48), ('RightUpLeg', (1, 0, 0), -48),
    ('LeftLeg', (1, 0, 0), 65), ('RightLeg', (1, 0, 0), 65),
    ('LeftFoot', (1, 0, 0), -18), ('RightFoot', (1, 0, 0), -18),
    ('Spine', (1, 0, 0), 10),
    ('LeftArm', (0, 1, 0), 8), ('RightArm', (0, 1, 0), -8),
]
jump_air = [
    ('LeftUpLeg', (1, 0, 0), -18), ('RightUpLeg', (1, 0, 0), -18),
    ('LeftLeg', (1, 0, 0), 35), ('RightLeg', (1, 0, 0), 35),
    ('LeftFoot', (1, 0, 0), -12), ('RightFoot', (1, 0, 0), -12),
    ('LeftArm', (0, 1, 0), -35), ('RightArm', (0, 1, 0), 35),
    ('Spine', (1, 0, 0), -5),
]
jump_land = jump_crouch
make_action('jump', [1, 6, 12, 20, 30], [idle_base, jump_crouch, jump_air, jump_land, idle_base])

# cast: arms out, torso coil, snap forward-ish
cast_pose = [
    ('LeftArm', (0, 1, 0), 12), ('RightArm', (0, 1, 0), -12),
    ('LeftForeArm', (0, 1, 0), -15), ('RightForeArm', (0, 1, 0), 15),
    ('Spine', (0, 0, 1), 14), ('Spine01', (0, 0, 1), 10),
    ('Head', (0, 0, 1), -12),
]
cast_power = [
    ('LeftArm', (0, 1, 0), 8), ('RightArm', (0, 1, 0), -8),
    ('LeftArm', (1, 0, 0), -40), ('RightArm', (1, 0, 0), -40),
    ('LeftForeArm', (1, 0, 0), -25), ('RightForeArm', (1, 0, 0), -25),
    ('Spine', (0, 0, 1), -10), ('Spine01', (0, 0, 1), -12),
    ('Head', (0, 0, 1), 8),
]
make_action('cast', [1, 6, 14, 24], [idle_base, cast_pose, cast_power, idle_base])

# export all actions as separate animations
mesh.select_set(True)
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.export_scene.gltf(
    filepath=DST,
    export_format='GLB',
    use_selection=True,
    export_apply=False,
    export_animations=True,
    export_animation_mode='ACTIONS',
    export_nla_strips=False,
    export_optimize_animation_size=True,
    export_force_sampling=True,
    export_frame_step=1,
    export_skins=True,
    export_morph=False,
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
)
print("EXPORTED", DST)
