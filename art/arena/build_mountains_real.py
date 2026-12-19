# Renders the realistic "Mountain pass" duel backdrop in Blender (headless):
#   blender -b -P art/arena/build_mountains_real.py -- <assets_dir> <out.png> [width] [samples]
# Real terrain: the Teton Range, Wyoming, from USGS 3DEP elevation (public domain) via the AWS terrain tiles,
# stitched to <assets_dir>/dem.npy (metres). Photo-scanned CC0 materials and models from Poly Haven
# (polyhaven.com): rock_face_03, snow_02, aerial_grass_rock, fir_tree_01 and the kloofendal_48d_partly_cloudy_puresky sky, leafy_grass.
# The assets are downloaded at build time, not committed. A still image: costs nothing at runtime. Seeded.
import bpy
import math
import os
import random
import sys

import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
A = argv[0]
OUT = argv[1] if len(argv) > 1 else '/tmp/mountains_real.png'
WIDTH = int(argv[2]) if len(argv) > 2 else 1920
SAMPLES = int(argv[3]) if len(argv) > 3 else 64
random.seed(2010)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ------------------------------------------------------------------ terrain from the elevation model
U = 100.0          # metres per Blender unit
PIX = 27.6         # metres per DEM pixel (zoom 12 at 43.7 N)
STEP = 2           # use every 2nd sample: 640 x 512 grid
EXAG = 1.15        # a touch of vertical exaggeration, as landscape painters do
dem = np.load(os.path.join(A, 'dem.npy'))[::STEP, ::STEP].astype(np.float64)
rows, cols = dem.shape
base = dem.min()
xs = (np.arange(cols) - cols / 2) * PIX * STEP / U
ys = -(np.arange(rows) - rows / 2) * PIX * STEP / U
X, Y = np.meshgrid(xs, ys)
Z = (dem - base) * EXAG / U
verts = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
idx = np.arange(rows * cols).reshape(rows, cols)
quads = np.stack([idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel(), idx[1:, 1:].ravel(), idx[1:, :-1].ravel()], 1)
me = bpy.data.meshes.new('Terrain')
me.vertices.add(len(verts))
me.vertices.foreach_set('co', verts.ravel().astype(np.float32))
me.loops.add(quads.size)
me.loops.foreach_set('vertex_index', quads.ravel().astype(np.int32))
me.polygons.add(len(quads))
me.polygons.foreach_set('loop_start', (np.arange(len(quads)) * 4).astype(np.int32))
me.polygons.foreach_set('loop_total', np.full(len(quads), 4, np.int32))
me.update()
me.validate()
me.shade_smooth()
terrain = bpy.data.objects.new('Terrain', me)
scene.collection.objects.link(terrain)


def img(name, noncolor=False):
    for ext in ('jpg', 'png'):
        p = os.path.join(A, f'{name}.{ext}')
        if os.path.exists(p):
            im = bpy.data.images.load(p)
            if noncolor:
                im.colorspace_settings.name = 'Non-Color'
            return im
    raise FileNotFoundError(name)


def pbr_set(nt, prefix, vec, scale):
    """Box-projected photo-scanned texture set: returns (colour, roughness, normal) sockets."""
    n, l = nt.nodes, nt.links
    mp = n.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (scale, scale, scale)
    l.new(vec, mp.inputs['Vector'])
    out = []
    for m, nc in (('Diffuse', False), ('Rough', True), ('nor_gl', True)):
        t = n.new('ShaderNodeTexImage')
        t.image = img(f'{prefix}_{m}', nc)
        t.projection = 'BOX'
        t.projection_blend = 0.3
        l.new(mp.outputs['Vector'], t.inputs['Vector'])
        out.append(t.outputs['Color'])
    nm = n.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = 1.0
    l.new(out[2], nm.inputs['Color'])
    return out[0], out[1], nm.outputs['Normal']


def mix(nt, fac, a, b, kind='RGBA'):
    m = nt.nodes.new('ShaderNodeMix')
    m.data_type = kind
    nt.links.new(fac, m.inputs['Factor'])
    i = {'RGBA': (6, 7), 'FLOAT': (2, 3), 'VECTOR': (4, 5)}[kind]
    o = {'RGBA': 2, 'FLOAT': 0, 'VECTOR': 1}[kind]
    nt.links.new(a, m.inputs[i[0]])
    nt.links.new(b, m.inputs[i[1]])
    return m.outputs[o]


def band(nt, value, lo, hi):
    r = nt.nodes.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value = lo
    r.inputs['From Max'].default_value = hi
    r.interpolation_type = 'SMOOTHSTEP'
    nt.links.new(value, r.inputs['Value'])
    return r.outputs['Result']


# terrain material: grass/forest floor low and gentle, rock on steep faces, snow high on ledges
mat = bpy.data.materials.new('TerrainMat')
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes['Principled BSDF']
tc = nt.nodes.new('ShaderNodeTexCoord')
geo = nt.nodes.new('ShaderNodeNewGeometry')
pos = nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(geo.outputs['Position'], pos.inputs[0])
nrm = nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(geo.outputs['Normal'], nrm.inputs[0])
breakup = nt.nodes.new('ShaderNodeTexNoise')
breakup.inputs['Scale'].default_value = 0.35
breakup.inputs['Detail'].default_value = 8.0
nt.links.new(tc.outputs['Object'], breakup.inputs['Vector'])
# heights in units of 100 m above the valley floor (about 1950 m)
hn = nt.nodes.new('ShaderNodeMath')
hn.operation = 'MULTIPLY_ADD'
hn.inputs[1].default_value = 3.0
nt.links.new(breakup.outputs['Fac'], hn.inputs[0])
nt.links.new(pos.outputs['Z'], hn.inputs[2])
g_c0, g_r, g_n = pbr_set(nt, 'aerial_grass_rock', tc.outputs['Object'], 0.18)
gt = nt.nodes.new('ShaderNodeMix')
gt.data_type = 'RGBA'
gt.blend_type = 'MULTIPLY'
gt.inputs['Factor'].default_value = 1.0
nt.links.new(g_c0, gt.inputs[6])
gt.inputs[7].default_value = (0.32, 0.62, 0.2, 1)
l_c, l_r, l_n = pbr_set(nt, 'leafy_grass', tc.outputs['Object'], 2.5)
meadow = nt.nodes.new('ShaderNodeTexNoise')
meadow.inputs['Scale'].default_value = 0.25
meadow.inputs['Detail'].default_value = 4.0
nt.links.new(tc.outputs['Object'], meadow.inputs['Vector'])
mfac = band(nt, meadow.outputs['Fac'], 0.42, 0.58)
g_tex = mix(nt, mfac, gt.outputs[2], l_c)
lum = nt.nodes.new('ShaderNodeRGBToBW')
nt.links.new(g_tex, lum.inputs[0])
greens = nt.nodes.new('ShaderNodeValToRGB')
gre = greens.color_ramp.elements
gre[0].position, gre[0].color = 0.0, (0.008, 0.03, 0.004, 1)
gre[1].position, gre[1].color = 0.6, (0.1, 0.24, 0.03, 1)
e = gre.new(0.3)
e.color = (0.04, 0.13, 0.01, 1)
nt.links.new(lum.outputs[0], greens.inputs['Fac'])
# distant forest painted as colour: dark conifer green in patches on the lower slopes (trees there are sub-pixel)
fn = nt.nodes.new('ShaderNodeTexNoise')
fn.inputs['Scale'].default_value = 0.6
fn.inputs['Detail'].default_value = 6.0
nt.links.new(tc.outputs['Object'], fn.inputs['Vector'])
fpatch = band(nt, fn.outputs['Fac'], 0.47, 0.55)
fhigh = band(nt, hn.outputs[0], 11.0, 8.0)
fmask = nt.nodes.new('ShaderNodeMath')
fmask.operation = 'MULTIPLY'
nt.links.new(fpatch, fmask.inputs[0])
nt.links.new(fhigh, fmask.inputs[1])
fcol = nt.nodes.new('ShaderNodeMix')
fcol.data_type = 'RGBA'
fcol.blend_type = 'MULTIPLY'
fcol.inputs['Factor'].default_value = 1.0
nt.links.new(greens.outputs['Color'], fcol.inputs[6])
fcol.inputs[7].default_value = (0.28, 0.4, 0.3, 1)
g_c = mix(nt, fmask.outputs[0], greens.outputs['Color'], fcol.outputs[2])
g_r = mix(nt, mfac, g_r, l_r, 'RGBA')
g_n = mix(nt, mfac, g_n, l_n, 'VECTOR')
r_c1, r_r, r_n = pbr_set(nt, 'rock_face_03', tc.outputs['Object'], 0.35)
r_c2, _, _ = pbr_set(nt, 'rock_face_03', tc.outputs['Object'], 0.071)
macro = nt.nodes.new('ShaderNodeTexNoise')
macro.inputs['Scale'].default_value = 0.08
macro.inputs['Detail'].default_value = 3.0
nt.links.new(tc.outputs['Object'], macro.inputs['Vector'])
r_mix = mix(nt, macro.outputs['Fac'], r_c1, r_c2)
hsv = nt.nodes.new('ShaderNodeHueSaturation')
hsv.inputs['Saturation'].default_value = 0.25
hsv.inputs['Value'].default_value = 0.8
nt.links.new(r_mix, hsv.inputs['Color'])
r_c = hsv.outputs['Color']
s_c, s_r, s_n = pbr_set(nt, 'snow_02', tc.outputs['Object'], 0.5)
steep = band(nt, nrm.outputs['Z'], 0.9, 0.72)       # 1 on steep faces
high = band(nt, hn.outputs[0], 13.0, 17.0)           # alpine meadow gives way to rock up high
snowh = band(nt, hn.outputs[0], 21.0, 23.5)          # summer: snow only on the highest summits
flatish = band(nt, nrm.outputs['Z'], 0.6, 0.8)       # snow sticks to ledges
rockf = nt.nodes.new('ShaderNodeMath')
rockf.operation = 'MAXIMUM'
nt.links.new(steep, rockf.inputs[0])
nt.links.new(high, rockf.inputs[1])
snowf = nt.nodes.new('ShaderNodeMath')
snowf.operation = 'MULTIPLY'
nt.links.new(snowh, snowf.inputs[0])
nt.links.new(flatish, snowf.inputs[1])
c = mix(nt, snowf.outputs[0], mix(nt, rockf.outputs[0], g_c, r_c), s_c)
rgh = mix(nt, snowf.outputs[0], mix(nt, rockf.outputs[0], g_r, r_r, 'RGBA'), s_r, 'RGBA')
nn = mix(nt, snowf.outputs[0], mix(nt, rockf.outputs[0], g_n, r_n, 'VECTOR'), s_n, 'VECTOR')
nt.links.new(c, bsdf.inputs['Base Color'])
rsep = nt.nodes.new('ShaderNodeSeparateColor')
nt.links.new(rgh, rsep.inputs[0])
nt.links.new(rsep.outputs[0], bsdf.inputs['Roughness'])
nt.links.new(nn, bsdf.inputs['Normal'])
terrain.data.materials.append(mat)

# ------------------------------------------------------------------ camera: Jackson Hole, looking west at the range
peak_r, peak_c = np.unravel_index(dem.argmax(), dem.shape)
px, py = xs[peak_c], ys[peak_r]
cam_x, cam_y = px + 130.0, py - 25.0
ci = int(np.clip(np.searchsorted(xs, cam_x), 0, cols - 1))
cj = int(np.clip(np.argmin(np.abs(ys - cam_y)), 0, rows - 1))
cam_z = Z[cj, ci] + 2.6
bpy.ops.object.camera_add(location=(cam_x, cam_y, cam_z))
cam = bpy.context.object
dx, dy = px - cam_x, py - cam_y
cam.rotation_euler = (math.radians(87), 0, math.atan2(dy, dx) - math.pi / 2 - math.radians(4))
cam.data.lens = 24
cam.data.clip_end = 2000
scene.camera = cam

# ------------------------------------------------------------------ fir forest (instanced) on the gentle lower ground
bpy.ops.import_scene.gltf(filepath=os.path.join(A, 'fir_tree_01', 'fir_tree_01.gltf'))
firs = [o for o in bpy.context.selected_objects if o.type == 'MESH']
libs = []
for o in firs:
    # each variant in its own collection, origin at the foot of its trunk
    bpy.context.view_layer.objects.active = o
    for o2 in bpy.context.selected_objects:
        o2.select_set(False)
    o.select_set(True)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    vs = np.empty(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('co', vs)
    vs = vs.reshape(-1, 3)
    foot = np.array([(vs[:, 0].min() + vs[:, 0].max()) / 2, (vs[:, 1].min() + vs[:, 1].max()) / 2, vs[:, 2].min()])
    vs -= foot
    o.data.vertices.foreach_set('co', vs.ravel())
    o.data.update()
    o.location = (0, 0, 0)
    # kept out of the scene (only instanced): a hidden collection would hide its instances too
    lib = bpy.data.collections.new('Fir_' + o.name)
    for c0 in list(o.users_collection):
        c0.objects.unlink(o)
    lib.objects.link(o)
    libs.append((lib, float(vs[:, 2].max())))
for o in list(bpy.data.objects):
    if o.type == 'EMPTY' and not o.instance_collection:
        bpy.data.objects.remove(o)
print('fir heights', [round(h, 1) for _, h in libs])
gy, gx = np.gradient(Z, ys[0] - ys[1], xs[1] - xs[0])
slope = np.hypot(gx, gy)
rnd = random.Random(5)
dist = np.hypot(X - cam_x, Y - cam_y)
ahead = ((X - cam_x) * dx + (Y - cam_y) * dy) / math.hypot(dx, dy)
# forest: dense on the mountains' lower slopes (the real treeline is about 3000 m), thin clumps on the valley floor
foot = (Z > 0.9) & (Z < 12.5) & (slope < 0.85)
ok = np.argwhere((slope < 0.35) & (dist > 2.5) & (dist < 40))
ok = ok[(ahead[ok[:, 0], ok[:, 1]] > 1.0) & (dist[ok[:, 0], ok[:, 1]] < 200)]
placed = 0
for k in rnd.sample(range(len(ok)), min(len(ok), 14000)):
    j, i = ok[k]
    # clumps, not an even carpet
    onslope = Z[j, i] > 0.9
    if math.sin(X[j, i] * 0.55) * math.cos(Y[j, i] * 0.7) + rnd.uniform(-0.35, 0.35) < 0.45:
        continue
    for _ in range(4 if onslope else 3):
        e = bpy.data.objects.new('fir', None)
        e.instance_type = 'COLLECTION'
        lib, th = rnd.choice(libs)
        e.instance_collection = lib
        ox, oy = rnd.uniform(-0.55, 0.55), rnd.uniform(-0.55, 0.55)
        e.location = (X[j, i] + ox, Y[j, i] + oy, Z[j, i] - 0.02)
        s = rnd.uniform(0.16, 0.3) / th  # 16 to 30 m tall
        e.scale = (s, s, s)
        e.rotation_euler = (0, 0, rnd.uniform(0, 6.3))
        scene.collection.objects.link(e)
        placed += 1
print('firs', placed)

# ------------------------------------------------------------------ sky and sun
world = bpy.data.worlds.new('Sky')
scene.world = world
world.use_nodes = True
wn = world.node_tree
env = wn.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(os.path.join(A, 'sky_summer.hdr'))
wmap = wn.nodes.new('ShaderNodeMapping')
wtc = wn.nodes.new('ShaderNodeTexCoord')
wmap.inputs['Rotation'].default_value = (0, 0, math.radians(110))
wn.links.new(wtc.outputs['Generated'], wmap.inputs['Vector'])
wn.links.new(wmap.outputs['Vector'], env.inputs['Vector'])
wn.links.new(env.outputs['Color'], wn.nodes['Background'].inputs['Color'])
wn.nodes['Background'].inputs['Strength'].default_value = 0.7
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(62), 0, math.radians(-25)))
sun = bpy.context.object.data
sun.energy = 4.2
sun.color = (1.0, 0.88, 0.7)
sun.angle = math.radians(1.5)

# ------------------------------------------------------------------ render, with distance haze from the mist pass
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.resolution_x = WIDTH
scene.render.resolution_y = int(WIDTH * 9 / 16)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - High Contrast'
vl = scene.view_layers[0]
vl.use_pass_mist = True
world.mist_settings.start = 5
world.mist_settings.depth = 420
world.mist_settings.falloff = 'QUADRATIC'
scene.use_nodes = True
ct = scene.node_tree
ct.nodes.clear()
rl = ct.nodes.new('CompositorNodeRLayers')
comp = ct.nodes.new('CompositorNodeComposite')
mx = ct.nodes.new('CompositorNodeMixRGB')
mx.blend_type = 'MIX'
mx.inputs[2].default_value = (0.66, 0.76, 0.92, 1)
mf = ct.nodes.new('CompositorNodeMath')
mf.operation = 'MULTIPLY'
mf.inputs[1].default_value = 0.1
ct.links.new(rl.outputs['Mist'], mf.inputs[0])
ct.links.new(mf.outputs[0], mx.inputs[0])
ct.links.new(rl.outputs['Image'], mx.inputs[1])
hs = ct.nodes.new('CompositorNodeHueSat')
hs.inputs['Saturation'].default_value = 1.06
ct.links.new(mx.outputs[0], hs.inputs['Image'])
cb = ct.nodes.new('CompositorNodeColorBalance')
cb.correction_method = 'LIFT_GAMMA_GAIN'
cb.lift = (0.98, 0.99, 1.03)
cb.gamma = (1.0, 1.0, 0.98)
cb.gain = (1.04, 1.01, 0.96)
ct.links.new(hs.outputs[0], cb.inputs['Image'])
# vignette: an ellipse mask, blurred, multiplied in
ell = ct.nodes.new('CompositorNodeEllipseMask')
ell.width, ell.height = 1.25, 1.35
blur = ct.nodes.new('CompositorNodeBlur')
blur.filter_type = 'FAST_GAUSS'
blur.use_relative = True
blur.factor_x = blur.factor_y = 30
ct.links.new(ell.outputs[0], blur.inputs[0])
vr = ct.nodes.new('CompositorNodeMapRange')
vr.inputs['To Min'].default_value = 0.72
ct.links.new(blur.outputs[0], vr.inputs['Value'])
vm = ct.nodes.new('CompositorNodeMixRGB')
vm.blend_type = 'MULTIPLY'
vm.inputs[0].default_value = 1.0
ct.links.new(cb.outputs[0], vm.inputs[1])
ct.links.new(vr.outputs[0], vm.inputs[2])
ct.links.new(vm.outputs[0], comp.inputs[0])
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('wrote', OUT)
