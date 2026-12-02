import bpy
import math
from mathutils import Vector

DST = r"F:\ai-project\games\neon-vice\assets\models\hero-props.glb"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'


def material(name, base, metallic=0.0, roughness=0.5, emission=None, emission_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*base, 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if emission:
        if 'Emission Color' in bsdf.inputs:
            bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
            bsdf.inputs['Emission Strength'].default_value = emission_strength
    return m


MAT_WOOD = material('BenchWood', (0.17, 0.075, 0.035), 0.0, 0.55)
MAT_IRON = material('CastIron', (0.022, 0.024, 0.028), 0.82, 0.42)
MAT_RED = material('HydrantRed', (0.48, 0.035, 0.04), 0.32, 0.34)
MAT_BRASS = material('HydrantBrass', (0.42, 0.28, 0.10), 0.85, 0.24)
MAT_GREEN = material('CanGreen', (0.025, 0.055, 0.045), 0.7, 0.38)
MAT_BLACK = material('CanBlack', (0.012, 0.014, 0.016), 0.6, 0.32)
MAT_LAMP = material('LampMetal', (0.03, 0.032, 0.038), 0.8, 0.36)
MAT_GLOW = material('LampGlow', (1.0, 0.55, 0.22), 0.0, 0.4, (1.0, 0.5, 0.18), 3.0)


def empty(name):
    bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, 0, 0))
    o = bpy.context.object
    o.name = name
    return o


def parent(o, p):
    o.parent = p
    o.matrix_parent_inverse = p.matrix_world.inverted()


def set_mat(o, mat):
    o.data.materials.append(mat)


def bevel(o, width, segments=2):
    mod = o.modifiers.new('Bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def cube(name, loc, size, mat, b=0.01, rot=(0, 0, 0), parent_obj=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    set_mat(o, mat)
    if b > 0:
        bevel(o, b, 2)
    if parent_obj:
        parent(o, parent_obj)
    return o


def cyl(name, loc, radius, depth, mat, vertices=16, rot=(0, 0, 0), b=0.0, parent_obj=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    set_mat(o, mat)
    if b > 0:
        bevel(o, b, 1)
    if parent_obj:
        parent(o, parent_obj)
    return o


def sphere(name, loc, radius, mat, scale=(1, 1, 1), parent_obj=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=radius, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    set_mat(o, mat)
    if parent_obj:
        parent(o, parent_obj)
    return o


def torus(name, loc, major, minor, mat, rot=(0, 0, 0), parent_obj=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, location=loc, rotation=rot, major_segments=16, minor_segments=6)
    o = bpy.context.object
    o.name = name
    set_mat(o, mat)
    if parent_obj:
        parent(o, parent_obj)
    return o


def cone(name, loc, r1, r2, depth, mat, rot=(0, 0, 0), parent_obj=None):
    bpy.ops.mesh.primitive_cone_add(vertices=18, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    set_mat(o, mat)
    if parent_obj:
        parent(o, parent_obj)
    return o


# ---------------------------------------------------------------- bench
bench = empty('Bench')
for sx in (-0.92, 0.92):
    cube('BenchLegFront', (sx, -0.18, 0.22), (0.055, 0.055, 0.4), MAT_IRON, 0.012, parent_obj=bench)
    cube('BenchLegBack', (sx, 0.2, 0.38), (0.055, 0.055, 0.72), MAT_IRON, 0.012, parent_obj=bench)
    cube('BenchCross', (sx, 0.01, 0.38), (0.05, 0.5, 0.045), MAT_IRON, 0.01, parent_obj=bench)
    cyl('BenchFootF', (sx, -0.18, 0.025), 0.038, 0.05, MAT_IRON, 10, parent_obj=bench)
    cyl('BenchFootB', (sx, 0.2, 0.025), 0.038, 0.05, MAT_IRON, 10, parent_obj=bench)
for i in range(5):
    y = -0.27 + i * 0.135
    cube('BenchSeatSlat', (0, y, 0.45), (2.15, 0.115, 0.045), MAT_WOOD, 0.012, parent_obj=bench)
for j in range(4):
    z = 0.60 + j * 0.105
    cube('BenchBackSlat', (0, 0.245, z), (2.12, 0.04, 0.085), MAT_WOOD, 0.01, parent_obj=bench)
for sx in (-0.92, 0.92):
    cube('BenchArm', (sx, 0.03, 0.62), (0.045, 0.52, 0.045), MAT_IRON, 0.01, parent_obj=bench)

# ---------------------------------------------------------------- hydrant
hyd = empty('Hydrant')
cyl('HydrantBase', (0, 0, 0.025), 0.19, 0.05, MAT_RED, 18, parent_obj=hyd)
cyl('HydrantBody', (0, 0, 0.3), 0.13, 0.5, MAT_RED, 18, b=0.008, parent_obj=hyd)
sphere('HydrantDome', (0, 0, 0.56), 0.145, MAT_RED, (1, 1, 0.55), parent_obj=hyd)
cyl('HydrantTopNut', (0, 0, 0.64), 0.055, 0.06, MAT_BRASS, 10, parent_obj=hyd)
for sx in (-1, 1):
    cyl('HydrantNozzle', (sx * 0.16, 0, 0.34), 0.055, 0.14, MAT_RED, 12, rot=(0, math.pi / 2, 0), parent_obj=hyd)
    cyl('HydrantCap', (sx * 0.235, 0, 0.34), 0.062, 0.04, MAT_BRASS, 12, rot=(0, math.pi / 2, 0), parent_obj=hyd)
for i in range(6):
    a = i / 6 * math.pi * 2
    sphere('HydrantBolt', (math.cos(a) * 0.16, math.sin(a) * 0.16, 0.055), 0.012, MAT_BRASS, parent_obj=hyd)
cyl('HydrantFrontCap', (0, 0.15, 0.34), 0.06, 0.03, MAT_BRASS, 12, rot=(math.pi / 2, 0, 0), parent_obj=hyd)

# ---------------------------------------------------------------- trash can
can = empty('TrashCan')
cyl('CanBody', (0, 0, 0.4), 0.29, 0.78, MAT_GREEN, 20, b=0.006, parent_obj=can)
cyl('CanBase', (0, 0, 0.025), 0.31, 0.05, MAT_BLACK, 20, parent_obj=can)
for i in range(18):
    a = i / 18 * math.pi * 2
    cyl('CanRib', (math.cos(a) * 0.292, math.sin(a) * 0.292, 0.4), 0.009, 0.72, MAT_GREEN, 6, parent_obj=can)
torus('CanBandLow', (0, 0, 0.18), 0.296, 0.012, MAT_BLACK, parent_obj=can)
torus('CanBandHigh', (0, 0, 0.68), 0.296, 0.012, MAT_BLACK, parent_obj=can)
cyl('CanLid', (0, 0, 0.815), 0.315, 0.055, MAT_BLACK, 20, parent_obj=can)
sphere('CanLidDome', (0, 0, 0.85), 0.31, MAT_BLACK, (1, 1, 0.22), parent_obj=can)
torus('CanHandle', (0, 0, 0.9), 0.085, 0.012, MAT_IRON, rot=(math.pi / 2, 0, 0), parent_obj=can)

# ---------------------------------------------------------------- street lamp
lamp = empty('StreetLamp')
cyl('LampBase', (0, 0, 0.06), 0.2, 0.12, MAT_LAMP, 16, b=0.01, parent_obj=lamp)
cyl('LampBase2', (0, 0, 0.13), 0.16, 0.1, MAT_LAMP, 16, parent_obj=lamp)
cyl('LampPole', (0, 0, 2.18), 0.055, 4.1, MAT_LAMP, 14, parent_obj=lamp)
torus('LampRing1', (0, 0, 0.32), 0.09, 0.012, MAT_LAMP, parent_obj=lamp)
torus('LampRing2', (0, 0, 3.9), 0.075, 0.012, MAT_LAMP, parent_obj=lamp)
sphere('LampElbow', (0, 0, 4.22), 0.075, MAT_LAMP, parent_obj=lamp)
cyl('LampArm', (0.62, 0, 4.22), 0.045, 1.2, MAT_LAMP, 12, rot=(0, math.pi / 2, 0), parent_obj=lamp)
sphere('LampJoint', (1.2, 0, 4.22), 0.06, MAT_LAMP, parent_obj=lamp)
cone('LampShade', (1.2, 0, 4.05), 0.3, 0.075, 0.2, MAT_LAMP, parent_obj=lamp)
cyl('LampCollar', (1.2, 0, 4.17), 0.09, 0.04, MAT_LAMP, 12, parent_obj=lamp)
sphere('LampBulb', (1.2, 0, 3.95), 0.095, MAT_GLOW, (1, 1, 0.8), parent_obj=lamp)
sphere('LampFinial', (0, 0, 4.3), 0.045, MAT_LAMP, parent_obj=lamp)

def join_group(root, name):
    children = [o for o in bpy.data.objects if o.parent == root and o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in children:
        o.select_set(True)
    bpy.context.view_layer.objects.active = children[0]
    bpy.ops.object.join()
    joined = bpy.context.object
    joined.name = name
    joined.parent = root
    return joined


join_group(bench, 'BenchMesh')
join_group(hyd, 'HydrantMesh')
join_group(can, 'TrashCanMesh')
join_group(lamp, 'StreetLampMesh')

bpy.ops.export_scene.gltf(
    filepath=DST,
    export_format='GLB',
    use_selection=False,
    export_apply=True,
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_cameras=False,
    export_lights=False,
)
print('EXPORTED', DST)
