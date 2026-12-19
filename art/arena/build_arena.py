# Builds and renders the duel arena backdrop in Blender (headless):
#   blender -b -P art/arena/build_arena.py -- <out.png> [width] [samples]
# An original "duel hall": a carved stone floor under the board, a bronze rim, pillars with braziers and an
# engraved emblem, all in a stylised painted look (banded colours, lit edges, dark crevices, stroke texture).
# The render is a still backdrop: it costs nothing at runtime. Seeded, so re-running gives the same picture.
import bpy
import math
import random
import sys

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/arena.png'
WIDTH = int(argv[1]) if len(argv) > 1 else 1920
SAMPLES = int(argv[2]) if len(argv) > 2 else 64
random.seed(2010)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ------------------------------------------------------------------ painted materials

def painted(name, colors, scale=3.0, rough=0.75, metal=0.0, edge=(1.0, 0.95, 0.85), edge_amt=0.55, stroke=0.12, bump=0.25, emission=None):
    """A stylised painted surface: noise posterised into colour bands, brush-stroke streaks, lit edges, dark crevices."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    n = nt.nodes
    l = nt.links
    n.clear()
    out = n.new('ShaderNodeOutputMaterial')
    bsdf = n.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    l.new(bsdf.outputs[0], out.inputs[0])
    tc = n.new('ShaderNodeTexCoord')
    info = n.new('ShaderNodeObjectInfo')
    # per-object offset so neighbouring tiles differ
    off = n.new('ShaderNodeVectorMath')
    off.operation = 'ADD'
    rnd = n.new('ShaderNodeCombineXYZ')
    mul = n.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    mul.inputs[1].default_value = 100.0
    l.new(info.outputs['Random'], mul.inputs[0])
    l.new(mul.outputs[0], rnd.inputs[0])
    l.new(mul.outputs[0], rnd.inputs[1])
    l.new(tc.outputs['Object'], off.inputs[0])
    l.new(rnd.outputs[0], off.inputs[1])
    noise = n.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = 3.0
    noise.inputs['Roughness'].default_value = 0.55
    l.new(off.outputs[0], noise.inputs['Vector'])
    ramp = n.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    els = ramp.color_ramp.elements
    for i, c in enumerate(colors):
        pos = i / len(colors)
        e = els[i] if i < 2 else els.new(pos)
        e.position = 0.32 + pos * 0.4 if i else 0.0
        e.color = (*c, 1.0)
    l.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    # brush strokes: stretched, distorted waves lighten and darken the bands a little
    wave = n.new('ShaderNodeTexWave')
    wave.inputs['Scale'].default_value = scale * 2.2
    wave.inputs['Distortion'].default_value = 9.0
    wave.inputs['Detail'].default_value = 4.0
    l.new(off.outputs[0], wave.inputs['Vector'])
    strokes = n.new('ShaderNodeMix')
    strokes.data_type = 'RGBA'
    strokes.blend_type = 'OVERLAY'
    strokes.inputs['Factor'].default_value = stroke
    # painted light: each stone lighter toward its top-left, as a painter would shade it
    sep = n.new('ShaderNodeSeparateXYZ')
    l.new(tc.outputs['Object'], sep.inputs[0])
    lit = n.new('ShaderNodeMath')
    lit.operation = 'SUBTRACT'
    l.new(sep.outputs['Y'], lit.inputs[0])
    l.new(sep.outputs['X'], lit.inputs[1])
    litr = n.new('ShaderNodeMapRange')
    litr.inputs['From Min'].default_value = -1.2
    litr.inputs['From Max'].default_value = 1.2
    litr.inputs['To Min'].default_value = 0.0
    litr.inputs['To Max'].default_value = 0.45
    l.new(lit.outputs[0], litr.inputs['Value'])
    shade = n.new('ShaderNodeMix')
    shade.data_type = 'RGBA'
    shade.blend_type = 'SOFT_LIGHT'
    shade.inputs[7].default_value = (1, 1, 1, 1)
    l.new(litr.outputs['Result'], shade.inputs['Factor'])
    l.new(ramp.outputs['Color'], shade.inputs[6])
    l.new(shade.outputs[2], strokes.inputs[6])
    l.new(wave.outputs['Color'], strokes.inputs[7])
    # dark crevices (ambient occlusion)
    ao = n.new('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value = 0.35
    aomix = n.new('ShaderNodeMix')
    aomix.data_type = 'RGBA'
    aomix.blend_type = 'MULTIPLY'
    aomix.inputs['Factor'].default_value = 0.85
    l.new(strokes.outputs[2], aomix.inputs[6])
    l.new(ao.outputs['AO'], aomix.inputs[7])
    # lit edges: where a rounded (bevel) normal parts from the true normal
    bev = n.new('ShaderNodeBevel')
    bev.inputs['Radius'].default_value = 0.07
    geo = n.new('ShaderNodeNewGeometry')
    dot = n.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    l.new(bev.outputs[0], dot.inputs[0])
    l.new(geo.outputs['Normal'], dot.inputs[1])
    inv = n.new('ShaderNodeMapRange')
    inv.inputs['From Min'].default_value = 0.985
    inv.inputs['From Max'].default_value = 0.9
    l.new(dot.outputs['Value'], inv.inputs['Value'])
    em = n.new('ShaderNodeMath')
    em.operation = 'MULTIPLY'
    em.inputs[1].default_value = edge_amt
    l.new(inv.outputs['Result'], em.inputs[0])
    edgemix = n.new('ShaderNodeMix')
    edgemix.data_type = 'RGBA'
    edgemix.blend_type = 'SCREEN'
    edgemix.inputs[7].default_value = (*edge, 1.0)
    l.new(em.outputs[0], edgemix.inputs['Factor'])
    l.new(aomix.outputs[2], edgemix.inputs[6])
    l.new(edgemix.outputs[2], bsdf.inputs['Base Color'])
    # a little surface relief from the same noise
    bmp = n.new('ShaderNodeBump')
    bmp.inputs['Strength'].default_value = bump
    l.new(noise.outputs['Fac'], bmp.inputs['Height'])
    l.new(bev.outputs[0], bmp.inputs['Normal'])
    l.new(bmp.outputs[0], bsdf.inputs['Normal'])
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*emission[0], 1.0)
        bsdf.inputs['Emission Strength'].default_value = emission[1]
    return m


def glow(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    n.clear()
    out = n.new('ShaderNodeOutputMaterial')
    e = n.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*color, 1.0)
    e.inputs['Strength'].default_value = strength
    m.node_tree.links.new(e.outputs[0], out.inputs[0])
    return m


def hexc(h):
    h = h.lstrip('#')
    return tuple((int(h[i:i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


STONE_PLAY = painted('stone-play', [hexc('#2b2f3a'), hexc('#343946'), hexc('#3c4250'), hexc('#2f3340')], scale=2.2, edge=hexc('#8fa0c0'), edge_amt=0.35, stroke=0.1)
STONE_OUT = painted('stone-out', [hexc('#3a3029'), hexc('#4a3d33'), hexc('#57483b'), hexc('#41352d')], scale=1.6, edge=hexc('#e8c79a'), edge_amt=0.6, stroke=0.16, bump=0.4)
STONE_DARK = painted('stone-dark', [hexc('#1c1a1c'), hexc('#262224'), hexc('#2e2a2b')], scale=2.5, edge=hexc('#a08a74'), edge_amt=0.45)
BRONZE = painted('bronze', [hexc('#6b4a22'), hexc('#8a6230'), hexc('#a97c3c'), hexc('#c99a52')], scale=6.0, rough=0.38, metal=0.65, edge=hexc('#ffe3a6'), edge_amt=0.9, stroke=0.08, bump=0.15)
GOLD_INLAY = painted('gold-inlay', [hexc('#a2742a'), hexc('#d6a447'), hexc('#f0c46a')], scale=8.0, rough=0.3, metal=0.8, edge=hexc('#fff2c8'), edge_amt=1.0, emission=(hexc('#ffb347'), 0.6))
FIRE = glow('fire', hexc('#ff8a2a'), 6.0)
EMBER = glow('ember', hexc('#ff4a10'), 3.5)
RUNE = glow('rune', hexc('#3f8cff'), 2.2)


# ------------------------------------------------------------------ geometry helpers

def box(name, size, loc, mat, bevel=0.04, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = 3
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def cyl(name, r, depth, loc, mat, verts=24, r2=None, bevel=0.03):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=depth, location=loc)
    o = bpy.context.object
    o.name = name
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = 2
        b.limit_method = 'ANGLE'
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


# ------------------------------------------------------------------ the hall

# play floor under the board: calm blue-grey slabs so the zones read
PW, PH = 12.0, 13.0
rows = 8
th = PH / rows
for j in range(rows):
    y = -PH / 2 + th * (j + 0.5)
    x = -PW / 2
    # staggered rows of slabs of uneven length, like a hand-laid floor
    widths = []
    while x < PW / 2 - 0.01:
        w = min(random.uniform(1.4, 2.6), PW / 2 - x)
        if PW / 2 - (x + w) < 0.6:
            w = PW / 2 - x
        widths.append((x, w))
        x += w
    for k, (x0, w) in enumerate(widths):
        box(f'slab{j}_{k}', (w - 0.06, th - 0.06, 0.3), (x0 + w / 2, y, -0.15 + random.uniform(-0.015, 0.015)), STONE_PLAY, bevel=0.035)

# engraved emblem in the middle (seen in the gap between the two mats)
bpy.ops.mesh.primitive_torus_add(major_radius=1.25, minor_radius=0.05, location=(0, 0, 0.04))
t = bpy.context.object
t.scale = (1, 1, 0.3)
t.data.materials.append(GOLD_INLAY)
bpy.ops.mesh.primitive_torus_add(major_radius=0.85, minor_radius=0.03, location=(0, 0, 0.04))
t = bpy.context.object
t.scale = (1, 1, 0.3)
t.data.materials.append(RUNE)
for k in range(8):
    a = k * math.pi / 4
    box(f'emblem-tick{k}', (0.32, 0.06, 0.04), (math.cos(a) * 1.55, math.sin(a) * 1.55, 0.0), GOLD_INLAY, bevel=0.01, rot=(0, 0, a))
box('midline-l', (PW / 2 - 1.6, 0.05, 0.03), (-(PW / 4 + 0.5), 0, 0.03), GOLD_INLAY, bevel=0.01)
box('midline-r', (PW / 2 - 1.6, 0.05, 0.03), (PW / 4 + 0.5, 0, 0.03), GOLD_INLAY, bevel=0.01)

# bronze rim around the play floor, with rivets
RW = 0.42
rim_h = 0.38
for sx in (-1, 1):
    box(f'rim-side{sx}', (RW, PH + RW * 2, rim_h), (sx * (PW / 2 + RW / 2), 0, rim_h / 2 - 0.12), BRONZE, bevel=0.06)
for sy in (-1, 1):
    box(f'rim-end{sy}', (PW + RW * 2, RW, rim_h), (0, sy * (PH / 2 + RW / 2), rim_h / 2 - 0.12), BRONZE, bevel=0.06)
for sx in (-1, 1):
    for k in range(13):
        y = -PH / 2 + 0.4 + k * (PH - 0.8) / 12
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.065, location=(sx * (PW / 2 + RW / 2), y, rim_h - 0.12))
        r = bpy.context.object
        r.data.materials.append(GOLD_INLAY)
        bpy.ops.object.shade_smooth()
    # glowing rune channel along the inner edge
    box(f'rune-strip{sx}', (0.05, PH - 0.3, 0.02), (sx * (PW / 2 - 0.12), 0, 0.005), RUNE, bevel=0)

# lower outer terrace: warm painted flagstones
OW, OH = 30, 20
hh = 1.25
j = 0
yy = -OH / 2
while yy < OH / 2:
    x = -OW / 2 - random.uniform(0, 1.2)
    while x < OW / 2:
        w = random.uniform(1.0, 2.1)
        cx, cy = x + w / 2, yy + hh / 2
        if not (abs(cx) < PW / 2 + RW + 0.3 + w / 2 and abs(cy) < PH / 2 + 1):
            box(f'flag{j}', (w - 0.1, hh - 0.1, 0.4), (cx, cy, -0.62 + random.uniform(-0.04, 0.04)), STONE_OUT, bevel=0.08, rot=(0, 0, random.uniform(-0.02, 0.02)))
        x += w
        j += 1
    yy += hh
# a step down from the rim to the terrace
for sx in (-1, 1):
    box(f'step{sx}', (0.7, PH + 1.6, 0.25), (sx * (PW / 2 + RW + 0.35), 0, -0.36), STONE_DARK, bevel=0.05)

# pillars with braziers, in the side bays
def pillar(x, y):
    box('pillar-base', (1.1, 1.1, 0.35), (x, y, -0.25), STONE_DARK, bevel=0.06)
    cyl('pillar-shaft', 0.38, 2.4, (x, y, 1.1), STONE_OUT, verts=12, bevel=0.04)
    box('pillar-cap', (0.95, 0.95, 0.22), (x, y, 2.4), STONE_DARK, bevel=0.05)
    cyl('bowl', 0.62, 0.42, (x, y, 2.72), BRONZE, verts=32, r2=0.34)
    cyl('bowl-rim', 0.66, 0.08, (x, y, 2.95), BRONZE, verts=32)
    for k in range(5):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=random.uniform(0.08, 0.16), location=(x + random.uniform(-0.25, 0.25), y + random.uniform(-0.25, 0.25), 3.02 + random.uniform(0, 0.12)))
        f = bpy.context.object
        f.scale = (1, 1, random.uniform(1.4, 2.2))
        f.data.materials.append(FIRE if k % 2 else EMBER)
    bpy.ops.object.light_add(type='POINT', location=(x, y, 3.6))
    L = bpy.context.object
    L.data.energy = 1500
    L.data.color = (1.0, 0.62, 0.3)
    L.data.shadow_soft_size = 0.6


for sx in (-1, 1):
    for sy in (-1, 1):
        pillar(sx * 7.9, sy * 3.3)

# glowing crystal clusters at the pillars' feet
CRYSTAL = painted('crystal', [hexc('#2a6cff'), hexc('#4fb0ff'), hexc('#9fe2ff')], scale=4, rough=0.15, edge=hexc('#e8f8ff'), edge_amt=1.0, emission=(hexc('#2f6fff'), 0.9))
for sx in (-1, 1):
    for sy in (-1, 1):
        for k in range(4):
            cx = sx * (7.9 + random.uniform(-0.9, 0.9)) + sx * 0.6
            cy = sy * 3.3 + random.uniform(-1.2, 1.2) - sy * 0.9
            bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=random.uniform(0.12, 0.24), radius2=0, depth=random.uniform(0.6, 1.2), location=(cx, cy, -0.1))
            c = bpy.context.object
            c.rotation_euler = (random.uniform(-0.5, 0.5), random.uniform(-0.5, 0.5), random.uniform(0, 3))
            c.data.materials.append(CRYSTAL)
        bpy.ops.object.light_add(type='POINT', location=(sx * 8.4, sy * 2.6, 0.6))
        cl = bpy.context.object
        cl.data.energy = 160
        cl.data.color = (0.35, 0.6, 1.0)

# carved wall blocks at the far sides
for sx in (-1, 1):
    for k in range(6):
        y = -9 + k * 3.6
        box('wall', (1.6, 3.3, 2.2 + (k % 2) * 0.4), (sx * 10.6, y, 0.4), STONE_DARK, bevel=0.12)
        box('wall-panel', (0.08, 2.2, 1.2), (sx * (10.6 - 0.82), y, 0.7), BRONZE, bevel=0.03)

# ------------------------------------------------------------------ light, world, camera

world = bpy.data.worlds.new('world')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (*hexc('#141826'), 1)
bg.inputs['Strength'].default_value = 0.35

bpy.ops.object.light_add(type='SUN', rotation=(math.radians(38), math.radians(-24), math.radians(28)))
sun = bpy.context.object
sun.data.energy = 1.4
sun.data.color = (1.0, 0.9, 0.78)
sun.data.angle = math.radians(8)
bpy.ops.object.light_add(type='AREA', location=(0, 0, 9))
top = bpy.context.object
top.data.energy = 900
top.data.size = 9
top.data.color = (0.72, 0.8, 1.0)

bpy.ops.object.camera_add(location=(0, -2.2, 19.5))
cam = bpy.context.object
cam.data.lens = 36
cam.rotation_euler = (math.radians(6.4), 0, 0)
scene.camera = cam

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.resolution_x = WIDTH
scene.render.resolution_y = round(WIDTH * 9 / 16)
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('WROTE', OUT)
