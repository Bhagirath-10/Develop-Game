"""Outfit / head / prop styles for characters (uses lib_outfit + lib_scene)."""
import bpy, math, numpy as np, mathutils
import lib_scene as L, lib_outfit as O
V = mathutils.Vector
GOLD_B = ((0.50, 0.27, 0.035), (0.72, 0.46, 0.09))
STYLES = {
    'warrior': dict(dhoti=(0.55, 0.47, 0.34), border=((0.16, 0.012, 0.012), (0.55, 0.30, 0.04)), sash=(0.22, 0.012, 0.012), utt=(0.40, 0.11, 0.012),
                    metal='gold', bracer='leather', belt=True, necklace=False, gear='bow', hem=0.36, turban=(0.46, 0.13, 0.015)),
    'royal': dict(dhoti=(0.26, 0.008, 0.016), border=GOLD_B, sash=(0.55, 0.31, 0.03), utt=(0.60, 0.54, 0.42), metal='gold', bracer='gold',
                  belt=False, necklace=True, gear=None, hem=0.27, silk=True, turban=(0.30, 0.01, 0.02), crown=True),
    'forest': dict(dhoti=(0.17, 0.085, 0.03), border=None, sash=(0.06, 0.03, 0.014), utt=None, strap=True, metal=None, bracer='leather',
                   belt=True, necklace=False, gear='bow', hem=0.50, turban=(0.20, 0.11, 0.05)),
    'night': dict(dhoti=(0.010, 0.014, 0.045), border=((0.02, 0.02, 0.03), (0.12, 0.12, 0.16)), sash=(0.03, 0.03, 0.045), utt=(0.012, 0.016, 0.04),
                  metal='steel', bracer='leather', belt=True, necklace=False, gear='bow', hem=0.36, turban=(0.02, 0.025, 0.06)),
    'guard': dict(dhoti=(0.36, 0.13, 0.03), border=((0.05, 0.02, 0.01), (0.5, 0.3, 0.05)), sash=(0.03, 0.06, 0.22), utt=None, strap=True, metal='steel',
                  bracer='leather', belt=True, necklace=False, gear='spear', hem=0.40),
    'minister': dict(dhoti=(0.56, 0.50, 0.40), border=((0.20, 0.02, 0.015), (0.55, 0.32, 0.05)), sash=(0.46, 0.13, 0.015), utt=(0.50, 0.45, 0.36), uttw=0.085,
                     metal=None, bracer=None, belt=False, necklace=True, bead=True, gear=None, hem=0.20),
    'guru': dict(dhoti=(0.60, 0.56, 0.48), border=None, sash=(0.50, 0.20, 0.03), utt=(0.50, 0.20, 0.03), uttw=0.07, metal=None, bracer=None, belt=False,
                 necklace=True, bead=True, gear='bow', hem=0.24),
    'queen': dict(dhoti=(0.012, 0.10, 0.07), border=GOLD_B, sash=(0.30, 0.012, 0.03), utt=None, blouse=(0.30, 0.012, 0.03), metal='gold', bracer=None,
                  belt=False, gold_belt=True, slim_waist=True, bangles=True, necklace=True, one_necklace=True, gear=None, hem=0.07, silk=True),
    'prince': dict(dhoti=(0.12, 0.012, 0.03), border=GOLD_B, sash=(0.02, 0.09, 0.05), utt=(0.55, 0.31, 0.03), metal='gold', bracer='gold', belt=False,
                   necklace=True, gear='mace', hem=0.27, silk=True),
}

def _metal(kind):
    if kind == 'steel': return O.mat_gold('Steel', (0.20, 0.20, 0.22), 0.35)
    return O.mat_gold('Gold', (0.83, 0.56, 0.18), 0.30)

def _circ_fill(R):
    """Fill the NaNs of a closed loop of values from their neighbours."""
    K = len(R); ok = ~np.isnan(R); ks = np.arange(K)
    if not ok.any(): return None
    return np.interp(ks, np.r_[ks[ok] - K, ks[ok], ks[ok] + K], np.r_[R[ok], R[ok], R[ok]])

def _circ_smooth(R, w=2, it=1):
    for _ in range(it): R = np.mean([np.roll(R, s) for s in range(-w, w + 1)], axis=0)
    return R

def necklace(body, rig, mat, drop=0.5, r=0.008, name='necklace', K=96, beads=False):
    """Neck chain lying on the skin the way a real chain hangs: round the base of the neck at the sides and back
    (on the trapezius right next to the neck, never out on the shoulder tops) and lower on the collarbones / upper
    chest at the front, the more so the larger `drop` is.
    For each direction round the neck: measure the neck's own radius there (a ray from the neck's centre outwards), go a
    little further out (a few mm at the back and sides, more at the front), and drop a ray straight down onto the skin:
    where it lands is where the chain rests.  The loop is then smoothed (a chain under its own weight bridges small dips),
    kept on the skin and made into a round tube of radius r.  Works for CharMorph and MPFB bodies (posed mesh)."""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); eb = body.evaluated_get(dg); me = eb.to_mesh()
    tree = BVHTree.FromPolygons([body.matrix_world @ v.co for v in me.vertices], [p.vertices[:] for p in me.polygons]); eb.to_mesh_clear()
    _, nh, nt_ = O.bone_world(rig, 'DEF-spine.004'); nh = O.P3(nh); up = O.P3(nt_) - nh; up /= np.linalg.norm(up)
    c = nh + up * 0.040                                       # inside the neck, a little above its base
    ex, ey = np.array([1.0, 0, 0]), np.array([0, -1.0, 0])     # ey: forwards (bodies face -Y)
    ang = 2 * math.pi * np.arange(K) / K
    D = np.c_[np.cos(ang), -np.sin(ang), np.zeros(K)]         # horizontal directions; sin > 0 = front
    front = np.clip(np.sin(ang), 0, None)                     # 1 straight ahead, 0 at the sides and back
    # 1. the neck's radius in each direction, a ray from inside the neck outwards (first skin it meets)
    Rn = np.full(K, np.nan)
    for k in range(K):
        hit = tree.ray_cast(V(c), V(D[k]), 0.16)
        if hit[0] is not None: Rn[k] = (O.P3(hit[0]) - c) @ D[k]
    Rn[(Rn < 0.02) | (Rn > 0.11)] = np.nan
    Rn = _circ_fill(Rn)
    if Rn is None: print('necklace', name, 'no neck found'); return None
    Rn = _circ_smooth(Rn, 3, 2)
    # 2. how far out from the neck the chain lies: close at the back and sides, further out (so lower) at the front
    gap = 0.010 + (0.020 + 0.040 * drop) * front ** 1.5
    def drop_onto(Rr):
        Z = np.full(K, np.nan); NZ = np.ones(K)
        for k in range(K):
            p0 = c + D[k] * Rr[k] + np.array([0, 0, 0.010 - 0.030 * front[k]])     # below the chin at the front
            hit = tree.ray_cast(V(p0), V((0, 0, -1)), 0.25)
            if hit[0] is not None and c[2] - 0.20 < hit[0].z < c[2] + 0.005:
                Z[k] = hit[0].z; NZ[k] = abs(hit[1].z) if hit[1] is not None else 1.0
        return Z, NZ
    Rr = _circ_smooth(Rn + gap, 3, 2)
    Z, NZ = drop_onto(Rr); Z = _circ_fill(Z)
    if Z is None: print('necklace', name, 'no body hit'); return None
    # a ring of radius r resting on a slope sits higher than the point below its centre: r / cos(slope)
    Zr = Z + (r + 0.0012) / np.clip(NZ, 0.45, 1.0)
    # a chain hangs smoothly and bridges dips (between the collarbones, the pit of the throat): smooth the height
    # and keep it on or above the skin
    Zs = Zr.copy()
    for _ in range(4): Zs = np.maximum(_circ_smooth(Zs, 3), Zr)
    Zs = np.maximum(_circ_smooth(Zs, 2, 2), Zr)
    pts = [np.array([c[0] + D[k, 0] * Rr[k], c[1] + D[k, 1] * Rr[k], Zs[k]]) for k in range(K)]
    R = Rr
    if beads:                                                 # a mala: round beads strung along the loop, not a tube
        import bmesh
        P_ = np.array(pts + [pts[0]]); d_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P_, axis=0), axis=1))]
        nb = max(12, int(d_[-1] / (2.05 * r))); bm = bmesh.new(); rng = np.random.default_rng(len(pts))
        for sv in np.linspace(0, d_[-1], nb, endpoint=False):
            p_ = [np.interp(sv, d_, P_[:, j]) for j in range(3)]
            g = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r * rng.uniform(0.9, 1.05))
            bmesh.ops.translate(bm, vec=V(p_), verts=g['verts'])
        me_ = bpy.data.meshes.new(name); bm.to_mesh(me_); bm.free()
        for pl in me_.polygons: pl.use_smooth = True
        ob = bpy.data.objects.new(name, me_); bpy.context.scene.collection.objects.link(ob); me_.materials.append(mat)
        print('necklace %s: %d beads' % (name, nb)); return ob
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.resolution_u = 2
    sp = cu.splines.new('POLY'); sp.points.add(K - 1); sp.use_cyclic_u = True
    for k, p_ in enumerate(pts): sp.points[k].co = (*p_, 1.0)
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob); cu.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH'); ob = bpy.context.object; bpy.ops.object.shade_smooth()     # a mesh, like the other parts (glTF)
    print('necklace %s: radius %.3f..%.3f m' % (name, R.min(), R.max()))
    return ob

def circlet(body, rig, mat, name='circlet'):
    co = O.posed_co(body); hd = co[O.head_mask(body)]
    _, h, t = O.bone_world(rig, 'DEF-spine.006'); h = O.P3(h); t = O.P3(t); ax = t - h; Lh = np.linalg.norm(ax); ax /= Lh
    fr = np.cross(np.array([1.0, 0, 0]), ax)
    n = ax + fr * math.tan(math.radians(-10)); 
    band = O.wrap_band(hd, h + ax * (0.78 * Lh), n, (1, 0, 0), [-0.014, -0.005, 0.005, 0.014], [0.014, 0.019, 0.019, 0.014], mat, name, K=72, thick=0.003, slab=0.012)
    # front jewel
    p = V(h + ax * (0.80 * Lh)) + V((0, -0.118, 0.012))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.016, location=p); j = bpy.context.object; j.scale = (0.8, 0.5, 1.4)
    m = bpy.data.materials.new('Ruby'); m.use_nodes = True; pr = m.node_tree.nodes['Principled BSDF']
    pr.inputs['Base Color'].default_value = (0.35, 0.005, 0.01, 1); pr.inputs['Roughness'].default_value = 0.08
    j.data.materials.append(m); bpy.ops.object.shade_smooth()
    return [band, j]

def blindfold(body, rig, mat=None, name='blindfold'):
    """Cloth band tied over both eyes and round the head (Gandhari's silk blindfold), with a knot and two tails at the back.
    Placed from the posed eyelid vertices, so it fits CharMorph and MPFB heads."""
    co = O.posed_co(body); hd = co[O.head_mask(body)]
    lid = co[O.group_sum(body, ('lid',)) > 0.5]
    # the band is tied OVER the hair: wrap it round the head and the long hair together
    for o in bpy.data.objects:
        if o.type == 'CURVES' and o.name.startswith('hair_long') and len(o.data.points):
            a = np.zeros(len(o.data.points) * 3, np.float32); o.data.position_data.foreach_get('vector', a)
            M = np.array(o.matrix_world); P = a.reshape(-1, 3)[::5] @ M[:3, :3].T + M[:3, 3]
            hd = np.r_[hd, P]
    _, h, t = O.bone_world(rig, 'DEF-spine.006'); h = O.P3(h); t = O.P3(t); ax = t - h; Lh = np.linalg.norm(ax); ax /= Lh
    if len(lid) >= 8: eye = lid.mean(0)
    else: eye = h + ax * (0.42 * Lh)
    mat = mat or O.mat_cloth('BlindfoldSilk', (0.60, 0.52, 0.38), rough=0.55, weave=1600, sheen=0.25, fold=0.25)
    # the band is a little higher at the back, where the knot sits on the skull
    fr = np.cross(np.array([1.0, 0, 0]), ax); n = ax + fr * math.tan(math.radians(12)); n /= np.linalg.norm(n)
    band = O.wrap_band(hd, eye + ax * 0.002, n, (1, 0, 0), [-0.016, -0.008, 0.0, 0.008, 0.016], [0.004, 0.0065, 0.007, 0.0065, 0.004],
                       mat, name, K=96, slab=0.006, thick=0.0025, jitter=0.0006, wave=(0.0008, 7), disp=0.003, disp_scale=0.015)
    out = [band] if band else []
    # knot and tails at the back of the head
    back = hd[np.abs((hd - eye) @ n) < 0.01]
    if len(back):
        bk = back[np.argmax(back[:, 1])] + np.array([0, 0.012, 0.0])
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.018, location=V(bk)); k = bpy.context.object
        k.name = name + '_knot'; k.scale = (1.3, 0.75, 0.9); k.data.materials.append(mat); bpy.ops.object.shade_smooth(); out.append(k)
        for sgn in (-1, 1):
            a = bk + np.array([sgn * 0.010, 0.004, -0.008]); b = a + np.array([sgn * 0.018, 0.012, -0.11])
            bpy.ops.mesh.primitive_cube_add(size=1, location=V((a + b) / 2)); tl = bpy.context.object; tl.name = name + '_tail'
            d = b - a; tl.scale = (0.026, 0.002, np.linalg.norm(d))
            tl.rotation_euler = V((0, 0, 1)).rotation_difference(V(d / np.linalg.norm(d))).to_euler()
            bv = tl.modifiers.new('bevel', 'BEVEL'); bv.width = 0.0008; tl.data.materials.append(mat); out.append(tl)
    print('blindfold: band %s, eye z %.3f' % ('ok' if band else 'MISSING', eye[2]))
    return out

def mace(rig, mat, hand='R', name='mace'):
    _, h, t = O.bone_world(rig, f'DEF-hand.{hand}')
    p = (h + t) / 2; base = V((p.x, p.y - 0.04, 0.13))
    wood = O.mat_wood('MaceShaft', (0.07, 0.035, 0.015))
    sh = O.cyl(base, V((base.x, base.y, p.z + 0.10)), 0.02, wood, name, 12)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.13, location=base); hd = bpy.context.object
    hd.scale = (1, 1, 1.15); hd.data.materials.append(mat); bpy.ops.object.shade_smooth()
    out = [sh, hd]
    for i in range(8):
        a = i / 8 * 2 * math.pi
        out.append(O.cyl(base + V((math.cos(a) * 0.125, math.sin(a) * 0.125, -0.11)), base + V((math.cos(a) * 0.125, math.sin(a) * 0.125, 0.11)), 0.012, mat, name + '_rib', 8))
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.035, depth=0.07, location=(base.x, base.y, p.z + 0.13)); c = bpy.context.object; c.data.materials.append(mat); out.append(c)
    return out

def _drop_islands(bm, keep_frac=0.2):
    """Delete the small loose parts of a bmesh (everything but the islands with at least keep_frac of the largest one)."""
    import bmesh
    seen = set(); islands = []
    for v0 in bm.verts:
        if v0 in seen: continue
        st = [v0]; isl = []; seen.add(v0)
        while st:
            v = st.pop(); isl.append(v)
            for e in v.link_edges:
                o = e.other_vert(v)
                if o not in seen: seen.add(o); st.append(o)
        islands.append(isl)
    if len(islands) < 2: return
    big = max(len(i) for i in islands)
    dead = [v for i in islands if len(i) < keep_frac * big for v in i]
    if dead: bmesh.ops.delete(bm, geom=dead, context='VERTS'); print('blouse: dropped loose verts', len(dead))

def blouse(body, rig, mat, name='blouse', offset=0.0035, sleeve=0.42, gold=None):
    """Fitted short-sleeved blouse: the posed body surface cut by clean planes (under bust, neckline, sleeves), pushed out a little."""
    import bmesh
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new(); bm.from_object(body, dg); bm.transform(body.matrix_world); bm.verts.ensure_lookup_table()
    n0 = len(bm.verts)
    armw = O.group_sum(body, ('upper_arm', 'forearm', 'hand', 'f_', 'thumb', 'palm'))
    low = O.group_sum(body, ('forearm', 'hand', 'f_', 'thumb', 'palm', 'thigh', 'shin', 'foot', 'toe'))
    if len(armw) != n0: bm.free(); print('blouse: vertex count differs, skipped'); return None
    co = np.array([v.co[:] for v in bm.verts])
    _, nk, _ = O.bone_world(rig, 'DEF-spine.004'); _, c3, _ = O.bone_world(rig, 'DEF-spine.003')
    tors = (armw < 0.2) & (np.abs(co[:, 0] - nk.x) < 0.16) & (co[:, 2] > c3.z - 0.12) & (co[:, 2] < nk.z - 0.04)
    apex = co[tors][np.argmin(co[tors][:, 1])]                      # most forward point of the chest
    z_lo = apex[2] - 0.085
    fr = co[(armw < 0.2) & (np.abs(co[:, 0] - nk.x) < 0.03) & (np.abs(co[:, 2] - (nk.z - 0.02)) < 0.02)]
    y_front = fr[:, 1].min() if len(fr) else apex[1] + 0.05
    al = bm.verts.layers.float.new('armw')
    for v in bm.verts: v[al] = armw[v.index]
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if low[v.index] > 0.5], context='VERTS')
    def cut(geom, p, n, outer):
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=V(p), plane_no=V(n).normalized(), clear_outer=outer, clear_inner=not outer)
    allg = lambda: bm.verts[:] + bm.edges[:] + bm.faces[:]
    cut(allg(), (0, 0, z_lo), (0, 0, 1), False)                                   # keep above the under-bust line
    cut(allg(), (nk.x, y_front, nk.z - 0.055), (0, -0.85, 1), True)               # scooped neckline, higher at the back
    for sd in ('L', 'R'):
        _, h, _ = O.bone_world(rig, f'DEF-upper_arm.{sd}'); _, _, t = O.bone_world(rig, f'DEF-upper_arm.{sd}.001')
        ax = t - h; p = h + ax * sleeve; sx = 1 if sd == 'L' else -1
        g = [f for f in bm.faces if all(v[al] > 0.45 for v in f.verts) and sx * (f.calc_center_median().x - nk.x) > 0]
        ge = list({e for f in g for e in f.edges}); gv = list({v for f in g for v in f.verts})
        r = bmesh.ops.bisect_plane(bm, geom=g + ge + gv, plane_co=p, plane_no=ax.normalized())
        axn = ax.normalized()
        dead = [v for v in bm.verts if v[al] > 0.45 and sx * (v.co.x - nk.x) > 0 and (v.co - p).dot(axn) > 1e-5]
        bmesh.ops.delete(bm, geom=dead, context='VERTS')
    if body.get('body_backend') == 'mpfb':
        _drop_islands(bm)                                                   # MPFB arm weights leave slivers at the sleeve cuts
        # cloth does not follow small body details (nipples, navel, ribs): smooth the shape, keep the cut edges, sit further out
        # smooth the shape, then push each point back out by a SMOOTHED copy of the distance it moved: large curves
        # (shoulders) come back, small bumps do not, and the cloth never sinks into the body
        bm.normal_update(); bm.verts.index_update(); vs_ = bm.verts[:]
        orig = np.array([v.co[:] for v in vs_]); nrm = np.array([v.normal[:] for v in vs_])
        inner = [v for v in vs_ if not v.is_boundary]
        for _ in range(14): bmesh.ops.smooth_vert(bm, verts=inner, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        sm = np.array([v.co[:] for v in vs_]); d = np.einsum('ij,ij->i', orig - sm, nrm)
        nb = [[e.other_vert(v).index for e in v.link_edges] for v in vs_]
        ds = np.minimum(d, np.percentile(d, 80))                              # peaks do not spread into the push-out
        for _ in range(10): ds = np.array([0.5 * ds[i] + 0.5 * (ds[nb[i]].mean() if nb[i] else ds[i]) for i in range(len(vs_))])
        ds = np.maximum(ds, d - 0.011)                                        # small peaks (under 11 mm) are smoothed away
        for i, v in enumerate(vs_): v.co = V(sm[i] + nrm[i] * max(ds[i], 0.0))
        offset = max(offset, 0.0075); print('blouse: smoothed, push-out mm max %.1f, cut peaks over %.1f' % (ds.max() * 1000, np.percentile(d, 80) * 1000))
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * offset
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat)
    for pl in me.polygons: pl.use_smooth = True
    s_ = ob.modifiers.new('sol', 'SOLIDIFY'); s_.thickness = 0.003; s_.offset = 1.0
    ss = ob.modifiers.new('sub', 'SUBSURF'); ss.levels = 1; ss.render_levels = 2
    print('blouse verts', len(me.vertices), 'z_lo', round(z_lo, 3))
    hide_under(body, ob)
    return ob

def hide_under(body, cloth, reach=0.03, erode=2, group='cm_hidden'):
    """Hide the body skin a tight garment covers (as games do), so the body never pokes through the cloth.
    A body point is covered when a ray from it, outwards along its normal, meets the cloth within `reach`; the covered
    area is then shrunk by `erode` rings so no gap opens at the garment's edges."""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    ec = cloth.evaluated_get(dg); cm = ec.to_mesh()
    tree = BVHTree.FromPolygons([cloth.matrix_world @ v.co for v in cm.vertices], [p.vertices[:] for p in cm.polygons]); ec.to_mesh_clear()
    eb = body.evaluated_get(dg); me = eb.to_mesh()
    if len(me.vertices) != len(body.data.vertices): eb.to_mesh_clear(); print('hide_under: vertex count differs, skipped'); return 0
    R = body.matrix_world.to_3x3()
    cov = np.zeros(len(me.vertices), bool)
    for v in me.vertices:
        p = body.matrix_world @ v.co; n = (R @ v.normal).normalized()
        cov[v.index] = tree.ray_cast(p - n * 0.002, n, reach)[0] is not None
    eb.to_mesh_clear()
    nb = [[] for _ in body.data.vertices]
    for e in body.data.edges: a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    for _ in range(erode): cov = np.array([c and all(cov[j] for j in nb[i]) for i, c in enumerate(cov)])
    old = body.vertex_groups.get(group)
    vg = old or body.vertex_groups.new(name=group)
    idx = [int(i) for i in np.nonzero(cov)[0]]
    if idx: vg.add(idx, 1.0, 'REPLACE')
    mk = body.modifiers.get('cm_hide') or body.modifiers.new('cm_hide', 'MASK')
    mk.vertex_group = group; mk.invert_vertex_group = True
    mk.show_viewport = False; mk.show_render = True                    # later steps read the whole body; only the render hides it
    names = [m.name for m in body.modifiers]
    arm = max((i for i, m in enumerate(body.modifiers) if m.type == 'ARMATURE'), default=-1)
    body.modifiers.move(names.index('cm_hide'), arm + 1)                 # after the armature, before smoothing
    print('hide_under %s: %d body points hidden' % (cloth.name, len(idx)))
    return len(idx)

def dress(body, rig, st, sim=True, seed=3):
    """Lower garment, sash, shoulder cloth, ornaments and gear from a style dict."""
    co = O.posed_co(body)
    arm = O.group_sum(body, ('upper_arm', 'forearm', 'hand', 'f_', 'thumb', 'palm'))
    silk = st.get('silk', False)
    ck = dict(rough=0.62, sheen=0.15, weave=1800, bump=0.15) if silk else dict(weave=1400)
    cloth = O.mat_cloth('Dhoti', st['dhoti'], border=st.get('border'), fold=0.3, **ck)
    sash = O.mat_cloth('Sash', st['sash'], weave=700, fold=0.5)
    leather = O.mat_leather(); metal = _metal(st.get('metal')) if st.get('metal') else None
    obs = []
    torso = co[arm < 0.35]
    _, s1h, s1t = O.bone_world(rig, 'DEF-spine.001'); up = O.P3(s1t - s1h); up /= np.linalg.norm(up); waist = O.P3(s1h)
    if st.get('slim_waist'):
        obs.append(O.wrap_band(torso, waist - up * 0.012, up, (1, 0, 0), np.linspace(-0.035, 0.035, 5), [0.016, 0.019, 0.019, 0.013, 0.005],
                               sash, 'waist_sash', jitter=0.002, wave=(0.001, 9), disp=0.003, disp_scale=0.02, thick=0.003))
    else:
        obs.append(O.wrap_band(torso, waist, up, (1, 0, 0), np.linspace(-0.06, 0.06, 7), [0.022, 0.030, 0.033, 0.030, 0.033, 0.030, 0.022],
                               sash, 'waist_sash', jitter=0.003, wave=(0.0015, 9), disp=0.006, disp_scale=0.02, thick=0.003))
    if st.get('belt'):
        obs.append(O.wrap_band(torso, waist + up * 0.004, up, (1, 0, 0), [-0.017, -0.006, 0.006, 0.017], 0.038, leather, 'belt', thick=0.004, sub=1))
    if st.get('blouse'):
        obs.append(blouse(body, rig, O.mat_cloth('Choli', st['blouse'], rough=0.62, sheen=0.15, weave=1800, bump=0.12, fold=0.15)))
    if st.get('gold_belt'):
        gm = metal or _metal('gold')
        obs.append(O.wrap_band(torso, waist - up * 0.012, up, (1, 0, 0), [-0.014, -0.005, 0.005, 0.014], [0.021, 0.025, 0.025, 0.021], gm, 'kamarband', thick=0.003, sub=1))
    if st.get('bangles') and metal:
        for s in ('L', 'R'):
            fa = co[O.group_sum(body, (f'forearm.{s}',)) > 0.5]
            _, h, _ = O.bone_world(rig, f'DEF-forearm.{s}'); _, _, t = O.bone_world(rig, f'DEF-forearm.{s}.001')
            h = O.P3(h); t = O.P3(t); ax = t - h
            for tt in (0.80, 0.86, 0.92):
                obs.append(O.wrap_band(fa, h + ax * tt, ax, (0, 1, 0), [-0.005, 0.0, 0.005], [0.003, 0.006, 0.003], metal, f'bangle_{s}', K=48, thick=0.002, slab=0.012))
    if st.get('chest'):
        _, c3h, c3t = O.bone_world(rig, 'DEF-spine.003'); cu = O.P3(c3t - c3h); cu /= np.linalg.norm(cu)
        obs.append(O.wrap_band(torso, O.P3(c3h) + cu * 0.045, cu, (1, 0, 0), np.linspace(-0.08, 0.08, 8), 0.006, O.mat_cloth('Choli', st['chest'], rough=0.62, sheen=0.15, weave=1800, bump=0.15, fold=0.3), 'choli', thick=0.003, slab=0.014))
    if st.get('utt'):
        obs.append(O.torso_sash(body, rig, O.mat_cloth('Uttariya', st['utt'], weave=700, fold=0.5), width=st.get('uttw', 0.05)))
    if st.get('strap'):
        obs.append(O.torso_sash(body, rig, leather, 'strap', width=0.022))
    for s in ('L', 'R'):
        if metal:
            ua = co[O.group_sum(body, (f'upper_arm.{s}',)) > 0.5]
            _, h, _ = O.bone_world(rig, f'DEF-upper_arm.{s}'); _, _, t = O.bone_world(rig, f'DEF-upper_arm.{s}.001')
            h = O.P3(h); t = O.P3(t); ax = t - h
            obs.append(O.wrap_band(ua, h + ax * 0.50, ax, (0, 1, 0), [-0.020, -0.012, 0.0, 0.012, 0.020], [0.002, 0.006, 0.0085, 0.006, 0.002], metal, f'armlet_{s}', K=48, thick=0.003, slab=0.016))
        if st.get('bracer'):
            fa = co[O.group_sum(body, (f'forearm.{s}',)) > 0.5]
            _, h, _ = O.bone_world(rig, f'DEF-forearm.{s}'); _, _, t = O.bone_world(rig, f'DEF-forearm.{s}.001')
            h = O.P3(h); t = O.P3(t); ax = t - h; Lf = np.linalg.norm(ax)
            bm = metal if (st['bracer'] == 'gold' and metal) else leather
            obs.append(O.wrap_band(fa, h + ax * 0.70, ax, (0, 1, 0), np.linspace(-0.22, 0.22, 7) * Lf, 0.004, bm, f'bracer_{s}', K=48, thick=0.003, slab=0.018))
            if metal:
                for tt in (0.47, 0.93):
                    obs.append(O.wrap_band(fa, h + ax * tt, ax, (0, 1, 0), [-0.007, 0.0, 0.007], [0.006, 0.009, 0.006], metal, f'bracer_rim_{s}', K=48, thick=0.002, slab=0.018))
    if st.get('necklace'):
        if st.get('bead'):
            bead = O.mat_leather('Rudraksha', (0.10, 0.035, 0.015), 0.6)
            obs.append(necklace(body, rig, bead, drop=0.9, r=0.0065, name='mala', K=160, beads=True))
        else:
            obs.append(necklace(body, rig, metal or _metal('gold'), drop=0.5, r=0.009))
            if not st.get('one_necklace'): obs.append(necklace(body, rig, metal or _metal('gold'), drop=1.0, r=0.006, name='necklace2'))
    kw = dict(z_top=float(waist[2]) + 0.01, z_hem=st.get('hem', 0.36), seed=seed)
    obs.append(O.sim_dhoti(body, rig, cloth, **kw) if sim else O.dhoti(body, rig, cloth, **kw))
    g = st.get('gear')
    if g == 'bow': O.back_gear(rig)
    elif g == 'spear': O.spear(rig)
    elif g == 'mace': mace(rig, metal or _metal('gold'))
    return [o for o in obs if o]

def moustache_group(body, name='cm_moustache'):
    me = body.data
    wl = L.vg_weights(body, 'DEF-lip.T.L'); co = np.array([v.co[:] for v in me.vertices])
    lc = (co * wl[:, None]).sum(0) / wl.sum(); dy, dz = lc[1] + 0.152, lc[2] - 1.535
    vg = body.vertex_groups.get(name) or body.vertex_groups.new(name=name); n = 0
    for v in me.vertices:
        x, y, z = v.co; y -= dy; z -= dz; ax = abs(x); w = 0.0
        if ax < 0.038 and 1.5385 < z < 1.548 and y < -0.134: w = 1.0
        if ax < 0.030 and y > -0.136: w = 0.0
        if w: vg.add([v.index], w, 'REPLACE'); n += 1
    print(name, n)
    return vg

def _rng(cid, what):
    import hashlib
    return np.random.default_rng(int(hashlib.md5(('%s:%s' % (what, cid)).encode()).hexdigest()[:12], 16))

def facial_hair_plan(cid, beard, years=30, style='', head_kind=''):
    """Seeded look of a man's beard / moustache (same id -> same face).  Lengths, density and shape follow age and
    station: young men wear thin or neat moustaches, warriors and kings often a full or upturned one, old men a
    drooping or full one; full beards range from close-trimmed to a fist's length; sages' beards are long."""
    r = _rng(cid, 'beard'); u = r.random
    d = dict(kind=beard)
    if beard == 'moustache':
        if style == 'rakshasa': opts = (('full', 0.6), ('droop', 0.4))
        elif years < 25: opts = (('thin', 0.5), ('trim', 0.5))
        elif years >= 60: opts = (('droop', 0.4), ('full', 0.4), ('trim', 0.2))
        else: opts = (('curl', 0.32), ('full', 0.28), ('trim', 0.22), ('droop', 0.18))
        k = r.choice(len(opts), p=np.array([p for _, p in opts]) / sum(p for _, p in opts)); st = opts[k][0]
        base = dict(thin=0.012, trim=0.012, full=0.017, curl=0.020, droop=0.022)[st]
        d.update(m_style=st, m_len=base * (0.85 + 0.35 * u()), m_density=(0.75 + 0.5 * u()) * (1.4 if style == 'rakshasa' else 1.0),
                 m_spread=0.85 + 0.25 * u())
    elif beard == 'full':
        age_k = 0.8 + 0.5 * min(1.0, max(0.0, (years - 25) / 40))
        d.update(normal=0.0028 * age_k * (0.6 + 0.9 * u()) * (1.5 if style == 'rakshasa' else 1.0), count=int(2800 + 1600 * u()),
                 clump=0.35 * u(), rough=0.002 + 0.004 * u() + (0.006 if style == 'rakshasa' else 0.0), down=0.6 + 0.8 * u())
        if u() < 0.5: d.update(m_style=('full', 'curl', 'droop')[int(u() * 3)], m_len=0.016 + 0.008 * u(), m_density=0.8 + 0.4 * u(), m_spread=1.0)
    elif beard == 'stubble':
        d.update(normal=0.0012 * (0.7 + 0.6 * u()), count=int(1800 + 1400 * u()))
    elif beard == 'long':
        d.update(length=(0.10 + 0.10 * u()) * (1.35 if years >= 80 or head_kind == 'jata' else 1.0), taper=0.3 + 0.5 * u(),
                 width=0.85 + 0.35 * u(), curl=0.5 * u(), m_len=0.028 + 0.015 * u())
    return d

def head(body, rig, kind='short', beard='full', hair_col=None, turban_col=(0.46, 0.13, 0.015), l1='Caucasian', cid='', years=30,
         grey=0.0, style=''):
    """kind: short | turban | crown | bald | jata (an ascetic's matted locks piled on the head) | wild (long uncombed hair);
    beard: full | stubble | moustache | long | none (shape, length and density seeded by the character id: facial_hair_plan)"""
    hm = L.hair_mat('Hair', color=hair_col) if hair_col else L.hair_mat('Hair')
    bm = L.hair_mat('Beard', color=hair_col) if hair_col else L.hair_mat('Beard', melanin=0.97)
    scalp = body.vertex_groups['hair_' + l1]
    fh = facial_hair_plan(cid, beard, years, style, kind); print('facial hair', cid, fh)
    seed = int(_rng(cid, 'hair').integers(1, 2 ** 31))
    if kind in ('short', 'crown'):
        L.add_hair(body, scalp, 'hair', count=4500, length=1.0, normal=0.020, align=(0, 0.016, -0.004), children=45, mat=hm, rough=0.004, radius=0.00013, clump=0.35, len_group=L.hair_length_group(body))
    elif kind == 'turban':
        L.add_hair(body, scalp, 'hair', count=3000, length=1.0, normal=0.008, align=(0, 0.004, -0.008), children=20, mat=hm, rough=0.004, radius=0.00014)
    elif kind == 'jata':
        L.jata(body, rig, grey=grey, seed=seed)
    elif kind == 'wild':
        L.long_hair(body, rig, kind='loose', wild=True, length=0.20 + 0.08 * _rng(cid, 'hairlen').random(), grey=grey, seed=seed, n=26000,
                    name='hair_wild')
    if beard == 'full':
        dn = fh['down']
        L.add_hair(body, L.beard_group(body), 'beard', count=fh['count'], length=1.0, normal=fh['normal'], align=(0, -0.001, -fh['normal'] * dn), children=8,
                   mat=bm, seed=seed % 1000 + 7, rough=fh['rough'], radius=0.00012, len_rand=0.5, clump=fh['clump'])
    elif beard == 'stubble':
        L.add_hair(body, L.beard_group(body), 'beard', count=fh['count'], length=1.0, normal=fh['normal'], align=(0, 0, -0.0008), children=5, mat=bm, seed=seed % 1000 + 7, rough=0.002, radius=0.00011, len_rand=0.5)
    elif beard == 'long':
        L.beard_curves(body, rig, length=fh['length'], grey=grey, seed=seed + 1, taper=fh['taper'], width=fh['width'], curl=fh['curl'],
                       moustache_len=fh['m_len'], color=None if grey > 0 else (hair_col or None))
    if fh.get('m_style'):
        L.moustache_curves(body, rig, moustache_group(body), style=fh['m_style'], length=fh['m_len'], density=fh['m_density'],
                           grey=grey, seed=seed + 2, spread=fh['m_spread'])
    obs = []
    if kind == 'turban':
        tm = O.mat_cloth('Turban', turban_col, weave=2600, fold=0.6, bump=0.5)
        base = O.turban(body, rig, tm)
        for o in base:
            if o.name.split('.')[0] != 'turban_0': bpy.data.objects.remove(o)
        obs.append(O.rope_turban(body, rig, tm, turns=8.5, r_rope=0.019))
    elif kind == 'crown':
        obs += circlet(body, rig, _metal('gold'))
    return obs

CHARS = {
    'hero': dict(src='heroB.blend', skin=(0.30, 0.125, 0.065), style='warrior', head='short', beard='full'),
    'minister': dict(src='minister.blend', skin=(0.33, 0.145, 0.08), style='minister', head='turban', beard='long', hair_col=(0.15, 0.145, 0.14), age=1.0),
    'guard': dict(src='guard.blend', skin=(0.27, 0.115, 0.06), style='guard', head='turban', beard='moustache', turban_col=(0.30, 0.03, 0.03)),
    'prince': dict(src='prince.blend', skin=(0.34, 0.15, 0.08), style='prince', head='crown', beard='moustache'),
    'queen': dict(src='queen.blend', obj='mb_female', skin=(0.36, 0.16, 0.09), style='queen', head='own', beard='none', crown=True),
    'guru': dict(src='guru.blend', skin=(0.31, 0.135, 0.07), style='guru', head='turban', beard='long', hair_col=(0.34, 0.33, 0.32), turban_col=(0.55, 0.52, 0.45), age=0.8),
}

def clear_face_hair(body, rig, half=0.062):
    """Shrink the few fitted hair strands that fall across the face (they read as dark scratches in close-ups)."""
    _, h, t = O.bone_world(rig, 'DEF-spine.006')
    n = 0
    for i, ps in enumerate(body.particle_systems):
        if not ps.is_edited: continue
        body.particle_systems.active_index = i
        with bpy.context.temp_override(object=body): bpy.ops.particle.disconnect_hair()
        try:
            for p in ps.particles:
                k = len(p.hair_keys); a = np.zeros(k * 3, np.float32); p.hair_keys.foreach_get('co_local', a); a = a.reshape(-1, 3)
                hit = (np.abs(a[:, 0] - h.x) < half) & (a[:, 1] < h.y - 0.08) & (a[:, 2] > h.z - 0.02) & (a[:, 2] < h.z + 0.125)
                if hit.any():
                    d = a[1] - a[0]; L_ = np.linalg.norm(d) or 1.0
                    for j in range(1, k): a[j] = a[0] + d / L_ * 0.0005 * j
                    p.hair_keys.foreach_set('co_local', a.reshape(-1)); n += 1
        finally:
            with bpy.context.temp_override(object=body): bpy.ops.particle.connect_hair()
    print('clear_face_hair: strands shrunk', n)

def build(body, rig, spec, style=None, head_kind=None, beard=None, sim=True):
    L.hide_helpers(); L.fix_eyes()
    L.tune_skin(body, spec['skin'], rough=0.44, bump=1.0)
    if spec.get('age') is not None:
        for s in body.material_slots:
            for n in s.material.node_tree.nodes:
                if n.name == 'skin_age': n.outputs[0].default_value = spec['age']
    dress(body, rig, STYLES[style or spec['style']], sim=sim)
    kw = {}
    if spec.get('hair_col'): kw['hair_col'] = spec['hair_col']
    if spec.get('turban_col'): kw['turban_col'] = spec['turban_col']
    stt = STYLES[style or spec['style']]
    if stt.get('turban'): kw['turban_col'] = stt['turban']
    head(body, rig, head_kind or spec['head'], beard or spec['beard'], cid=spec.get('id', ''), years=spec.get('years', 30),
         grey=spec.get('grey', 0.0), style=spec.get('style_name', ''), **kw)
    if (head_kind or spec['head']) == 'own': clear_face_hair(body, rig)
    if spec.get('crown') or (stt.get('crown') and (head_kind or spec['head']) == 'short'): circlet(body, rig, _metal('gold'))
    if spec.get('blindfold'): blindfold(body, rig)
    L.hide_helpers()
