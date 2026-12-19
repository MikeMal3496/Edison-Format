# Builds and renders the "Mountain pass" duel backdrop in Blender (headless):
#   blender -b -P art/arena/build_mountains.py -- <out.png> [width] [samples]
# An original painted landscape: a flat stone plateau where the board sits, snow-capped ranges stepping back into
# haze, and a low warm sun. Stylised like a painting: colours banded by height and slope, soft aerial perspective.
# A still image, so it costs nothing at runtime. Seeded: re-running gives the same picture.
import bpy
import math
import random
import sys

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/mountains.png'
WIDTH = int(argv[1]) if len(argv) > 1 else 1920
SAMPLES = int(argv[2]) if len(argv) > 2 else 48
random.seed(2010)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def hexc(h, a=1.0):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (a,)


def ramp(nt, interp, stops):
    r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.interpolation = interp
    els = r.color_ramp.elements
    for i, (pos, col) in enumerate(stops):
        e = els[i] if i < 2 else els.new(pos)
        e.position = pos
        e.color = col
    return r


def terrain_material(name, seed, haze):
    """Painted mountain surface: grass / rock / snow chosen by height and slope, posterised, with stroke noise.
    `haze` (0..1) mixes toward the sky colour for distant ranges (aerial perspective, painted rather than volumetric)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    n.clear()
    out = n.new('ShaderNodeOutputMaterial')
    bsdf = n.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = 0.9
    geo = n.new('ShaderNodeNewGeometry')
    sep = n.new('ShaderNodeSeparateXYZ')
    l.new(geo.outputs['Position'], sep.inputs[0])
    # slope: normal.z (1 = flat)
    sepn = n.new('ShaderNodeSeparateXYZ')
    l.new(geo.outputs['Normal'], sepn.inputs[0])
    # brush noise to break the bands
    tc = n.new('ShaderNodeTexCoord')
    noise = n.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 0.35
    noise.inputs['Detail'].default_value = 4.0
    noise.noise_dimensions = '4D'
    noise.inputs[1].default_value = seed  # W
    l.new(tc.outputs['Object'], noise.inputs['Vector'])
    # height term, normalised, plus noise
    hmul = n.new('ShaderNodeMapRange')
    hmul.inputs['From Min'].default_value = 0.0
    hmul.inputs['From Max'].default_value = 14.0
    l.new(sep.outputs['Z'], hmul.inputs['Value'])
    nmix = n.new('ShaderNodeMath')
    nmix.operation = 'MULTIPLY_ADD'
    nmix.inputs[1].default_value = 0.12
    l.new(noise.outputs['Fac'], nmix.inputs[0])
    l.new(hmul.outputs['Result'], nmix.inputs[2])
    # snow wants flat-ish and high: add slope bonus
    slope = n.new('ShaderNodeMapRange')
    slope.inputs['From Min'].default_value = 0.55
    slope.inputs['From Max'].default_value = 0.95
    slope.inputs['To Min'].default_value = -0.42
    slope.inputs['To Max'].default_value = 0.1
    l.new(sepn.outputs['Z'], slope.inputs['Value'])
    tot = n.new('ShaderNodeMath')
    tot.operation = 'ADD'
    l.new(nmix.outputs[0], tot.inputs[0])
    l.new(slope.outputs['Result'], tot.inputs[1])
    bands = ramp(nt, 'CONSTANT', [
        (0.0, hexc('#2f4a3a')), (0.16, hexc('#3f6248')), (0.28, hexc('#55606a')), (0.42, hexc('#6f7886')),
        (0.56, hexc('#8a8f9e')), (0.68, hexc('#cfd8e6')), (0.8, hexc('#eef3fa')),
    ])
    l.new(tot.outputs[0], bands.inputs['Fac'])
    # rock strata: tilted wave bands darken the rock (not the snow)
    strata = n.new('ShaderNodeTexWave')
    strata.wave_type = 'BANDS'
    strata.bands_direction = 'Z'
    strata.inputs['Scale'].default_value = 0.06
    strata.inputs['Distortion'].default_value = 6.0
    strata.inputs['Detail'].default_value = 3.0
    l.new(tc.outputs['Object'], strata.inputs['Vector'])
    sr = ramp(nt, 'CONSTANT', [(0.0, (0.72, 0.72, 0.74, 1)), (0.45, (0.9, 0.9, 0.92, 1)), (0.7, (1, 1, 1, 1))])
    l.new(strata.outputs['Fac'], sr.inputs['Fac'])
    rockmask = n.new('ShaderNodeMath')
    rockmask.operation = 'LESS_THAN'
    rockmask.inputs[1].default_value = 0.66
    l.new(tot.outputs[0], rockmask.inputs[0])
    smix = n.new('ShaderNodeMix')
    smix.data_type = 'RGBA'
    smix.blend_type = 'MULTIPLY'
    l.new(rockmask.outputs[0], smix.inputs['Factor'])
    l.new(bands.outputs['Color'], smix.inputs[6])
    l.new(sr.outputs['Color'], smix.inputs[7])
    # painted relief: bump from the craggy noise
    bn = n.new('ShaderNodeTexNoise')
    bn.inputs['Scale'].default_value = 1.2
    bn.inputs['Detail'].default_value = 6.0
    l.new(tc.outputs['Object'], bn.inputs['Vector'])
    bump = n.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.35 * (1 - haze)
    l.new(bn.outputs['Fac'], bump.inputs['Height'])
    l.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    sky = n.new('ShaderNodeMix')
    sky.data_type = 'RGBA'
    sky.inputs['Factor'].default_value = haze
    l.new(smix.outputs[2], sky.inputs[6])
    sky.inputs[7].default_value = hexc('#8fa6c8')
    l.new(sky.outputs[2], bsdf.inputs['Base Color'])
    l.new(bsdf.outputs[0], out.inputs[0])
    return m


def mountains(name, size, res, height, loc, seed, haze, falloff=0.35, sharp=1.6):
    """A displaced grid: fractal ridges, raised toward the middle of its depth so each range reads as a wall."""
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=res, y_subdivisions=res // 3, size=1, location=(0, 0, 0))
    ob = bpy.context.object
    ob.name = name
    ob.scale = (size[0], size[1], 1)
    bpy.ops.object.transform_apply(scale=True)
    rnd = random.Random(seed)
    peaks = [(rnd.uniform(-size[0] / 2, size[0] / 2), rnd.uniform(-size[1] * 0.2, size[1] * 0.2), rnd.uniform(0.55, 1.0), rnd.uniform(size[0] * 0.09, size[0] * 0.2)) for _ in range(14)]
    for v in ob.data.vertices:
        x, y = v.co.x, v.co.y
        z = 0.0
        for px, py, ph, pr in peaks:
            d = math.hypot((x - px) / pr, (y - py) / (pr * 0.7))
            z = max(z, ph * max(0.0, 1 - d) ** sharp)
        # ridged fractal
        f = 0.0
        amp, freq = 0.35, 0.18
        for o in range(5):
            f += amp * (1 - abs(math.sin(x * freq + seed + o * 1.7) * math.cos(y * freq * 1.3 + o * 2.1)))
            amp *= 0.5
            freq *= 2.03
        edge = 1 - min(1.0, abs(y) / (size[1] / 2)) ** 2
        v.co.z = height * (z + falloff * f * z + 0.08 * f) * edge
    ob.location = loc
    # craggy detail: cloud noise displacement, scaled to the range's height, fading out on the low ground
    tex = bpy.data.textures.new(name + 'Crag', 'CLOUDS')
    tex.noise_scale = size[0] / 30
    tex.noise_depth = 4
    tex.noise_basis = 'VORONOI_F2'
    vg = ob.vertex_groups.new(name='crag')
    for v in ob.data.vertices:
        vg.add([v.index], min(1.0, v.co.z / (height * 0.25)), 'REPLACE')
    mod = ob.modifiers.new('Crag', 'DISPLACE')
    mod.texture = tex
    mod.texture_coords = 'LOCAL'
    mod.strength = height * 0.22
    mod.mid_level = 0.4
    mod.vertex_group = 'crag'
    sub = ob.modifiers.new('Smooth', 'SMOOTH')
    sub.factor = 0.5
    sub.iterations = 2
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(terrain_material(name + 'Mat', seed, haze))
    return ob


# ------------------------------------------------------------------ scene

# distant to near: each range hazier the further back
mountains('Far', (300, 70), 300, 42, (0, 170, -0.8), 3, 0.6, sharp=1.15)
mountains('Mid', (220, 55), 280, 26, (0, 105, -0.8), 11, 0.36, sharp=1.25)
mountains('Near', (170, 40), 260, 14, (0, 60, -0.8), 23, 0.12, sharp=1.35)

# the plateau: a flat painted stone ground where the board sits
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 60, 0))
ground = bpy.context.object
ground.scale = (400, 200, 1)
bpy.ops.object.transform_apply(scale=True)
gm = bpy.data.materials.new('Ground')
gm.use_nodes = True
nt = gm.node_tree
bsdf = nt.nodes['Principled BSDF']
bsdf.inputs['Roughness'].default_value = 0.95
gtc = nt.nodes.new('ShaderNodeTexCoord')
patch = nt.nodes.new('ShaderNodeTexNoise')
patch.inputs['Scale'].default_value = 0.08
patch.inputs['Detail'].default_value = 5.0
nt.links.new(gtc.outputs['Object'], patch.inputs['Vector'])
stroke = nt.nodes.new('ShaderNodeTexWave')
stroke.inputs['Scale'].default_value = 0.12
stroke.inputs['Distortion'].default_value = 4.0
stroke.inputs['Detail'].default_value = 2.0
nt.links.new(gtc.outputs['Object'], stroke.inputs['Vector'])
gsum = nt.nodes.new('ShaderNodeMath')
gsum.operation = 'MULTIPLY_ADD'
gsum.inputs[1].default_value = 0.05
nt.links.new(stroke.outputs['Fac'], gsum.inputs[0])
nt.links.new(patch.outputs['Fac'], gsum.inputs[2])
gr = ramp(nt, 'CONSTANT', [(0.0, hexc('#2c4a33')), (0.42, hexc('#3a5e3f')), (0.5, hexc('#4d7049')), (0.58, hexc('#5d7a52')), (0.64, hexc('#6b6f68')), (0.7, hexc('#858a84'))])
nt.links.new(gsum.outputs[0], gr.inputs['Fac'])
nt.links.new(gr.outputs['Color'], bsdf.inputs['Base Color'])
gb = nt.nodes.new('ShaderNodeBump')
gb.inputs['Strength'].default_value = 0.08
nt.links.new(stroke.outputs['Fac'], gb.inputs['Height'])
nt.links.new(gb.outputs['Normal'], bsdf.inputs['Normal'])
ground.data.materials.append(gm)

# scattered boulders and pines on the plateau's edges (away from the middle, where the board covers it)
rock_m = terrain_material('Rock', 41, 0.05)
def flat(name, col):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = hexc(col)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1.0
    return m


pine_ms = [flat('Pine1', '#1f3a2c'), flat('Pine2', '#264634'), flat('Pine3', '#2d4f3a')]
trunk_m = flat('Trunk', '#3b2a1e')
rnd = random.Random(7)
for i in range(70):
    side = -1 if i % 2 else 1
    x = side * rnd.uniform(16, 60)
    y = rnd.uniform(12, 45)
    if rnd.random() < 0.6:
        h = rnd.uniform(3.0, 8.0)
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=h * 0.035, depth=h * 0.3, location=(x, y, h * 0.15))
        bpy.context.object.data.materials.append(trunk_m)
        for t in range(3):
            th = h * (0.5 - t * 0.1)
            bpy.ops.mesh.primitive_cone_add(vertices=9, radius1=h * (0.3 - t * 0.07), depth=th, location=(x, y, h * (0.2 + t * 0.22) + th / 2))
            o = bpy.context.object
            o.rotation_euler = (0, 0, rnd.uniform(0, 6.3))
            o.data.materials.append(pine_ms[i % len(pine_ms)])
    else:
        r = rnd.uniform(0.8, 2.6)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r, location=(x, y, r * 0.35))
        o = bpy.context.object
        o.scale = (1, rnd.uniform(0.7, 1.2), rnd.uniform(0.5, 0.8))
        o.rotation_euler = (0, 0, rnd.uniform(0, 6.3))
        o.data.materials.append(rock_m)

# mist: soft translucent bands lying between the ranges (cheap painted haze)
def mist(y, z, h, alpha):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, y, z), rotation=(math.radians(90), 0, 0))
    o = bpy.context.object
    o.scale = (420, h, 1)
    m = bpy.data.materials.new('Mist')
    m.use_nodes = True
    m.blend_method = 'BLEND'
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexc('#c9d3e3')
    b.inputs['Emission Color'].default_value = hexc('#c9d3e3')
    b.inputs['Emission Strength'].default_value = 0.6
    tcm = t.nodes.new('ShaderNodeTexCoord')
    sp = t.nodes.new('ShaderNodeSeparateXYZ')
    t.links.new(tcm.outputs['Generated'], sp.inputs[0])
    mn = t.nodes.new('ShaderNodeTexNoise')
    mn.inputs['Scale'].default_value = 3.0
    t.links.new(tcm.outputs['Generated'], mn.inputs['Vector'])
    r = ramp(t, 'LINEAR', [(0.0, (alpha, alpha, alpha, 1)), (1.0, (0, 0, 0, 1))])
    mm = t.nodes.new('ShaderNodeMath')
    mm.operation = 'MULTIPLY_ADD'
    mm.inputs[1].default_value = 0.5
    t.links.new(mn.outputs['Fac'], mm.inputs[0])
    t.links.new(sp.outputs['Y'], mm.inputs[2])
    t.links.new(mm.outputs[0], r.inputs['Fac'])
    t.links.new(r.outputs['Color'], b.inputs['Alpha'])
    o.data.materials.append(m)
    o.visible_shadow = False


mist(135, 4, 14, 0.75)
mist(80, 3, 10, 0.55)


# sky: painted gradient, warm at the horizon
world = bpy.data.worlds.new('Sky')
scene.world = world
world.use_nodes = True
wn = world.node_tree
bg = wn.nodes['Background']
grad_tc = wn.nodes.new('ShaderNodeTexCoord')
sepw = wn.nodes.new('ShaderNodeSeparateXYZ')
wn.links.new(grad_tc.outputs['Generated'], sepw.inputs[0])
wr = ramp(wn, 'LINEAR', [(0.0, hexc('#f2c58e')), (0.06, hexc('#d9c6b4')), (0.2, hexc('#8ea3c6')), (0.6, hexc('#2c3e66'))])
wn.links.new(sepw.outputs['Z'], wr.inputs['Fac'])
wn.links.new(wr.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = 1.0

# low warm sun from behind-left, cool fill
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(62), 0, math.radians(-35)))
sun = bpy.context.object.data
sun.energy = 3.2
sun.color = (1.0, 0.86, 0.68)
sun.angle = math.radians(3)

# camera: standing on the plateau, looking a little down so the ground fills the lower half
bpy.ops.object.camera_add(location=(0, -30, 11), rotation=(math.radians(80), 0, 0))
cam = bpy.context.object
cam.data.lens = 26
scene.camera = cam

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.resolution_x = WIDTH
scene.render.resolution_y = int(WIDTH * 9 / 16)
scene.render.film_transparent = False
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('wrote', OUT)
