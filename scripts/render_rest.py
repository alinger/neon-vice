import bpy
from mathutils import Vector, Matrix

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

scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.film_transparent = True
world = bpy.data.worlds.new('World')
world.color = (0.05, 0.05, 0.05)
scene.world = world
light_data = bpy.data.lights.new('Key', 'AREA')
light_data.energy = 600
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
scene.render.filepath = r"F:\ai-project\games\neon-vice\assets\models\preview_rest.png"
bpy.ops.render.render(write_still=True)
print("rendered rest")
