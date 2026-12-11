import bpy, random, math, sys
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
OUT = "/private/tmp/claude-501/s/070347190206/scratchpad/frames/f_"
FS = int(argv[0]) if len(argv) > 0 else 1
FE = int(argv[1]) if len(argv) > 1 else 84
RX = int(argv[2]) if len(argv) > 2 else 1280
RY = int(argv[3]) if len(argv) > 3 else 720
random.seed(7)
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
try: sc.eevee.taa_render_samples = 16
except Exception: pass
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = RX, RY, 100
sc.render.fps = 24
sc.frame_start, sc.frame_end = FS, FE
sc.render.filepath = OUT
sc.render.image_settings.file_format = 'PNG'
try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
except Exception:
    try: sc.view_settings.view_transform = 'Filmic'
    except Exception: pass

# world: dark gradient
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
nt = w.node_tree; bg = nt.nodes.get("Background")
try:
    tc = nt.nodes.new("ShaderNodeTexCoord"); sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0]); nt.links.new(sep.outputs[2], ramp.inputs[0])
    ramp.color_ramp.elements[0].position = 0.45; ramp.color_ramp.elements[0].color = (0.02, 0.01, 0.05, 1)
    ramp.color_ramp.elements[1].position = 0.65; ramp.color_ramp.elements[1].color = (0, 0, 0, 1)
    nt.links.new(ramp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.0
except Exception:
    bg.inputs[0].default_value = (0, 0, 0, 1)

def emis(name, col, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes; n.clear()
    e = n.new("ShaderNodeEmission"); o = n.new("ShaderNodeOutputMaterial")
    e.inputs[0].default_value = (*col, 1); e.inputs[1].default_value = strength
    m.node_tree.links.new(e.outputs[0], o.inputs[0]); return m, e

def tower_mat(name, col, strength):
    # dark body with emissive edges via mix on facing -> simple: principled with emission
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (0.01, 0.01, 0.02, 1)
    p.inputs["Roughness"].default_value = 0.3
    try:
        p.inputs["Emission Color"].default_value = (*col, 1)
        p.inputs["Emission Strength"].default_value = strength
    except Exception: pass
    return m, p

CY = (0.0, 0.85, 1.0); MG = (1.0, 0.05, 0.75); GD = (1.0, 0.6, 0.08)
mats = [tower_mat("cy", CY, 1.0)[0], tower_mat("mg", MG, 1.0)[0], tower_mat("gd", GD, 1.0)[0]]
redm, redp = tower_mat("red", (1.0, 0.02, 0.02), 2.0)
try:
    for f, s in [(FS, 1.0), (FS+12, 5.0), (FS+24, 1.0), (FS+36, 5.0), (FS+48, 1.0), (FS+60, 5.0), (FS+72, 1.0), (FS+84, 5.0)]:
        redp.inputs["Emission Strength"].default_value = s
        redp.inputs["Emission Strength"].keyframe_insert("default_value", frame=f)
except Exception as ex: print("pulse fail", ex)

# ground
bpy.ops.mesh.primitive_plane_add(size=200)
g = bpy.context.object; gm = bpy.data.materials.new("ground"); gm.use_nodes = True
gp = gm.node_tree.nodes.get("Principled BSDF")
gp.inputs["Base Color"].default_value = (0.005, 0.005, 0.01, 1); gp.inputs["Roughness"].default_value = 0.15
g.data.materials.append(gm)

def box(x, y, h, wdt, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, h/2))
    o = bpy.context.object; o.scale = (wdt, wdt, h); o.data.materials.append(mat); return o

towers = []
for i in range(-4, 4):
    for j in range(-4, 4):
        if random.random() < 0.12: continue
        x = i*4 + random.uniform(-0.8, 0.8); y = j*4 + random.uniform(-0.8, 0.8)
        if abs(x-2) < 2.5 and abs(y-2) < 2.5: continue
        if abs(x+6) < 4 and abs(y-2) < 4: continue
        h = random.choice([1, 2, 3, 4, 6, 8]) * random.uniform(0.6, 1.4)
        r = random.random(); m = mats[2] if r < 0.12 else (mats[0] if r < 0.6 else mats[1])
        towers.append(box(x, y, h, random.uniform(0.8, 1.6), m))
# red leaky tower
red = box(2, 2, 14, 1.8, redm)
# domed cyan tower
domed = box(-6, 2, 12, 1.6, mats[0])
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=5, location=(-6, 2, 0))
dome = bpy.context.object; dome.scale = (1, 1, 1.6)
dm, _ = emis("dome", CY, 2.0); dome.data.materials.append(dm)
try:
    mod = dome.modifiers.new("wf", 'WIREFRAME'); mod.thickness = 0.05
except Exception as ex: print("wf fail", ex)
# faint shell
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=4.95, location=(-6, 2, 0))
shell = bpy.context.object; shell.scale = (1, 1, 1.6)
try:
    sm = bpy.data.materials.new("shell"); sm.use_nodes = True
    n = sm.node_tree.nodes; n.clear()
    e = n.new("ShaderNodeEmission"); e.inputs[0].default_value = (*CY, 1); e.inputs[1].default_value = 0.6
    t = n.new("ShaderNodeBsdfTransparent"); mx = n.new("ShaderNodeMixShader"); o = n.new("ShaderNodeOutputMaterial")
    mx.inputs[0].default_value = 0.85
    sm.node_tree.links.new(e.outputs[0], mx.inputs[1]); sm.node_tree.links.new(t.outputs[0], mx.inputs[2])
    sm.node_tree.links.new(mx.outputs[0], o.inputs[0])
    try: sm.surface_render_method = 'BLENDED'
    except Exception:
        try: sm.blend_method = 'BLEND'
        except Exception: pass
    shell.data.materials.append(sm)
except Exception as ex: print("shell fail", ex)

# bridges
bm, _ = emis("bridge", (0.6, 0.9, 1.0), 3.0)
def beam(a, b, z):
    ax, ay = a; bx, by = b
    dx, dy = bx-ax, by-ay; L = math.hypot(dx, dy)
    bpy.ops.mesh.primitive_cube_add(size=1, location=((ax+bx)/2, (ay+by)/2, z))
    o = bpy.context.object; o.scale = (L, 0.08, 0.08); o.rotation_euler[2] = math.atan2(dy, dx)
    o.data.materials.append(bm)
beam((2, 2), (-6, 2), 9)
tall = sorted(towers, key=lambda o: -o.scale[2])[:6]
for k in range(0, 6, 2):
    a, b = tall[k], tall[k+1]
    beam(a.location[:2], b.location[:2], min(a.scale[2], b.scale[2]) * 0.8)

# camera
tgt = bpy.data.objects.new("tgt", None); sc.collection.objects.link(tgt)
cd = bpy.data.cameras.new("cam"); cd.lens = 28; cam = bpy.data.objects.new("cam", cd)
sc.collection.objects.link(cam); sc.camera = cam
c = cam.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
N = 84
for f, loc, tl in [(1, (40, -45, 38), (0, 0, 0)), (30, (26, -32, 24), (-1, 1, 3)),
                   (60, (14, -22, 13), (-2, 2, 5)), (N, (9, -20, 8), (-2, 2, 6))]:
    cam.location = loc; cam.keyframe_insert("location", frame=f)
    tgt.location = tl; tgt.keyframe_insert("location", frame=f)

# optional glare
try:
    tree = bpy.data.node_groups.new("comp", 'CompositorNodeTree')
    sc.compositing_node_group = tree
    rl = tree.nodes.new("CompositorNodeRLayers")
    gl = tree.nodes.new("CompositorNodeGlare")
    out = tree.nodes.new("NodeGroupOutput")
    tree.interface.new_socket("Image", in_out='OUTPUT', socket_type='NodeSocketColor')
    try: gl.inputs["Type"].default_value = 'Bloom'
    except Exception:
        try: gl.glare_type = 'BLOOM'
        except Exception: pass
    try: gl.inputs["Strength"].default_value = 0.8
    except Exception: pass
    tree.links.new(rl.outputs["Image"], gl.inputs["Image"])
    tree.links.new(gl.outputs["Image"], out.inputs[0])
    print("GLARE OK")
except Exception as ex:
    print("glare fail", ex)
    try: sc.compositing_node_group = None
    except Exception: pass

bpy.ops.render.render(animation=True)
