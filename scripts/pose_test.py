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

def rot_world(name, axis, deg):
    pb = arm.pose.bones[name]
    rest_q = pb.bone.matrix_local.to_quaternion()
    axis_local = rest_q.inverted() @ Vector(axis)
    pb.rotation_mode = 'QUATERNION'
    pb.rotation_quaternion = Quaternion(axis_local, radians(deg))

scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.film_transparent = True
world = bpy.data.worlds.new('World')
world.color = (0.05, 0.05, 0.05)
scene.world = world
light_data = bpy.data.lights.new('Key', 'AREA')
light_data.energy = 700
light_data.size = 4
light = bpy.data.objects.new('Key', light_data)
scene.collection.objects.link(light)
light.location = (2, -3, 4)
light.rotation_euler = (Vector((0,0,1.2)) - light.location).to_track_quat('-Z', 'Y').to_euler()

cam_data = bpy.data.cameras.new('Cam')
cam = bpy.data.objects.new('Cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = (0, -4.0, 1.5)
cam.rotation_euler = (Vector((0, 0, 1.1)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam_data.lens = 45

def shot(name, left_arm, right_arm, left_fore, right_fore):
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    rot_world('LeftArm', (0, 1, 0), left_arm)
    rot_world('RightArm', (0, 1, 0), right_arm)
    rot_world('LeftForeArm', (0, 1, 0), left_fore)
    rot_world('RightForeArm', (0, 1, 0), right_fore)
    bpy.context.view_layer.update()
    scene.render.filepath = rf"F:\ai-project\games\neon-vice\assets\models\pose_{name}.png"
    bpy.ops.render.render(write_still=True)

shot('a', 20, -20, 10, -10)
shot('b', 40, -40, 20, -20)
shot('c', 60, -60, 30, -30)
print('done')
