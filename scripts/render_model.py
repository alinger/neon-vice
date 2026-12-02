import bpy
from mathutils import Vector

path = r"F:\ai-project\games\neon-vice\assets\models\cyborg-rigged.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
for o in list(bpy.data.objects):
    if o.name == 'Icosphere':
        bpy.data.objects.remove(o, do_unlink=True)

scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.film_transparent = True
world = bpy.data.worlds.new('World')
world.color = (0.05, 0.05, 0.05)
scene.world = world
light_data = bpy.data.lights.new('Key', 'AREA')
light_data.energy = 800
light_data.size = 4
light = bpy.data.objects.new('Key', light_data)
scene.collection.objects.link(light)
light.location = (2, -3, 4)
look_at = lambda obj, target: setattr(obj, 'rotation_euler', (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler())
look_at(light, (0,0,1.2))

# camera
cam_data = bpy.data.cameras.new('Cam')
cam = bpy.data.objects.new('Cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()

# front view from -Y
cam.location = (0, -4.0, 1.5)
look_at(cam, (0, 0, 1.1))
cam_data.lens = 45
scene.render.filepath = r"F:\ai-project\games\neon-vice\assets\models\preview_front.png"
bpy.ops.render.render(write_still=True)

# back view from +Y
cam.location = (0, 4.0, 1.5)
look_at(cam, (0, 0, 1.1))
scene.render.filepath = r"F:\ai-project\games\neon-vice\assets\models\preview_back.png"
bpy.ops.render.render(write_still=True)

# side view from +X
cam.location = (4.0, 0, 1.5)
look_at(cam, (0, 0, 1.1))
scene.render.filepath = r"F:\ai-project\games\neon-vice\assets\models\preview_side.png"
bpy.ops.render.render(write_still=True)
print("rendered")
