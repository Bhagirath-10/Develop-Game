"""Imports the prepared Blender pipeline assets into the Unreal project and builds the test map (doc 17, "Asset flow").

Run inside the Unreal editor (Python plugin), after unreal/Scripts/prepare_assets.py made the bundle:

    UnrealEditor-Cmd <repo>/unreal/Rathayuga.uproject -run=pythonscript -script=<repo>/unreal/Scripts/import_assets.py
        -unattended -nullrhi -nosplash -nosound
    (or in the editor: Tools > Execute Python Script...)

Environment:
    RATHAYUGA_BUNDLE   folder with bundle.json (default <project>/Saved/RathayugaImport/bundle)
    RATHAYUGA_NO_MAP   1 = import only, do not rebuild the map

What it makes (everything under /Game/Rathayuga/Imported is generated and git-ignored):
    Imported/Textures/              default textures, the shared PBR sets, bark and leaf pictures
    Imported/Materials/             M_RY_Surface, M_RY_TerrainLayer, M_RY_Foliage and one instance per bundle material
    Imported/World/<tile>/          ground, town and collider meshes + DA_<tile> (URathayugaTileData)
    Imported/Trees/, Props/<id>/, Animals/<id>/, Characters/<hero>/ + Characters/DA_Hero (URathayugaHeroData)
    Maps/L_Hastinapura              environment, tile streamer, the tiles of the bundle, PlayerStart at the school of arms

Idempotent: every run deletes /Game/Rathayuga/Imported and the map and makes them again from the bundle.
The glTF files go through Unreal's own importer (Interchange in 5.5) with AssetImportTask; the script measures the
ground of the first tile to learn the importer's axes and scale and stores that correction in the data assets, so the
game places everything right whatever the importer does with glTF axes (RathayugaCoords.h explains the axes).
A report goes to <project>/Saved/RathayugaImport/report.json (CI reads it).
"""
import json
import math
import os
import struct
import sys
import time
import traceback
import zlib

try:
    import unreal  # only inside the Unreal editor
except ImportError:  # the pure helpers below are tested by tests/test_unreal.py without Unreal
    unreal = None

ROOT = '/Game/Rathayuga/Imported'
MAP_PATH = '/Game/Rathayuga/Maps/L_Hastinapura'
HERO_DA = ROOT + '/Characters/DA_Hero'
TILE_SIZE_CM = 100000.0
ORIGIN_KM = (8, 8)
PHONE_CULL_NOTE = 'phones use 0.4 x these distances (ARathayugaTileActor::PhoneCullScale)'
LAYER_LIFT_CM = 2.0          # each ground layer floats this much above the one below (no z-fighting)


# ---------------------------------------------------------------- pure helpers (no Unreal needed)

def tile_origin_cm(tx, ty, origin=ORIGIN_KM):
    """Unreal position of a tile's south-west corner: X = east, Y = -north, centimetres from the origin (8, 8) km."""
    return ((tx - origin[0]) * TILE_SIZE_CM, -(ty - origin[1]) * TILE_SIZE_CM, 0.0)


def world_to_ue_cm(x_km, y_km, z_m, origin=ORIGIN_KM):
    return ((x_km - origin[0]) * TILE_SIZE_CM, -(y_km - origin[1]) * TILE_SIZE_CM, z_m * 100.0)


def compute_import_fix(bmin, bmax):
    """The correction from the importer's axes to the expected ones, measured on a tile's ground.

    Expected (RathayugaCoords.h): a tile's ground spans X 0 .. 100000 and Y -100000 .. 0 cm, heights small on Z.
    Returns dict(yaw_deg, scale, ok, message). The importer may use metres or centimetres (scale 100 or 1) and may turn
    glTF forward (+Z) to any horizontal axis (yaw in steps of 90 degrees). A correct importer never mirrors."""
    sx, sy, sz = (bmax[0] - bmin[0]), (bmax[1] - bmin[1]), (bmax[2] - bmin[2])
    size = max(sx, sy)
    if size <= 0:
        return dict(yaw_deg=0.0, scale=1.0, ok=False, message='empty ground mesh')
    if sz > 0.5 * size:
        return dict(yaw_deg=0.0, scale=1.0, ok=False, message='the ground is not flat on Z (size %.0f x %.0f x %.0f): unexpected importer axes' % (sx, sy, sz))
    raw = TILE_SIZE_CM / size
    scale = min((1.0, 100.0, 0.01), key=lambda c: abs(math.log(raw / c)))
    cx, cy = 0.5 * (bmin[0] + bmax[0]) * scale, 0.5 * (bmin[1] + bmax[1]) * scale
    if math.hypot(cx, cy) < 0.2 * TILE_SIZE_CM:
        return dict(yaw_deg=0.0, scale=scale, ok=False,
                    message='the importer moved the ground to its own centre (pivot); turn off pivot / recentring in the glTF import settings')
    have = math.degrees(math.atan2(cy, cx))
    want = math.degrees(math.atan2(-0.5, 0.5))                 # -45: centre at (+X, -Y)
    yaw = round((want - have) / 90.0) * 90.0
    yaw = (yaw + 180.0) % 360.0 - 180.0
    if yaw == -180.0:
        yaw = 180.0
    return dict(yaw_deg=float(yaw), scale=float(scale), ok=True,
                message='importer correction: yaw %.0f deg, scale %g' % (yaw, scale))


def png_bytes(width, height, rgba):
    """A tiny RGBA PNG (pure Python), for the default textures."""
    raw = b''.join(b'\x00' + bytes(rgba) * width for _ in range(height))

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xFFFFFFFF)

    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def safe_name(text):
    out = ''.join(c if c.isalnum() or c == '_' else '_' for c in text)
    return out or 'unnamed'


def pick_clip(asset_names, clip):
    """The animation asset of a clip: exact name, else the shortest name ending in _<clip> (walk, not crouch_walk)."""
    if clip in asset_names:
        return clip
    ends = [n for n in asset_names if n.endswith('_' + clip) or n.endswith('-' + clip)]
    return min(ends, key=len) if ends else None


def load_bundle(bundle_dir):
    with open(os.path.join(bundle_dir, 'bundle.json')) as f:
        return json.load(f)


# ---------------------------------------------------------------- Unreal side

class Importer:
    def __init__(self, bundle_dir):
        self.dir = bundle_dir
        self.bundle = load_bundle(bundle_dir)
        self.tools = unreal.AssetToolsHelpers.get_asset_tools()
        self.eal = unreal.EditorAssetLibrary
        self.mel = unreal.MaterialEditingLibrary
        self.report = {'ok': False, 'bundle': bundle_dir, 'tiles': [], 'hero': False, 'warnings': [], 'errors': [],
                       'fix': None, 'map': False, 'seconds': 0.0}
        self.textures = {}
        self.masters = {}
        self.instances = {}
        self.fix = None
        self.props = {}
        self.animals = {}
        self.trees = {}
        self.lod_tool = None

    # ---- logging
    def log(self, text):
        unreal.log('[Rathayuga import] ' + text)

    def warn(self, text):
        unreal.log_warning('[Rathayuga import] ' + text)
        self.report['warnings'].append(text)

    def error(self, text):
        unreal.log_error('[Rathayuga import] ' + text)
        self.report['errors'].append(text)

    # ---- generic import
    def import_file(self, path, folder):
        """Imports one file into an empty folder; returns the loaded assets of that folder."""
        if not os.path.exists(path):
            self.warn('missing file %s' % path)
            return []
        task = unreal.AssetImportTask()
        task.set_editor_property('filename', path)
        task.set_editor_property('destination_path', folder)
        task.set_editor_property('automated', True)
        task.set_editor_property('replace_existing', True)
        task.set_editor_property('save', True)
        self.tools.import_asset_tasks([task])
        assets = []
        for p in self.eal.list_assets(folder, recursive=True, include_folder=False):
            a = self.eal.load_asset(p.split('.')[0])
            if a is not None:
                assets.append(a)
        if not assets:
            self.warn('importing %s made nothing' % path)
        return assets

    @staticmethod
    def first_of(assets, cls):
        for a in assets:
            if isinstance(a, cls):
                return a
        return None

    def delete_others(self, assets, keep_classes):
        for a in assets:
            if not any(isinstance(a, c) for c in keep_classes):
                self.eal.delete_asset(a.get_path_name().split('.')[0])

    # ---- textures
    def texture(self, rel, kind='base'):
        """rel: path inside the bundle (or ':white' / ':linear' / ':normal' for the generated defaults)."""
        key = (rel, kind)
        if key in self.textures:
            return self.textures[key]
        if rel.startswith(':'):
            path = os.path.join(self.dir, '_defaults', rel[1:] + '.png')
            os.makedirs(os.path.dirname(path), exist_ok=True)
            colour = {'white': (255, 255, 255, 255), 'linear': (255, 255, 255, 255), 'normal': (128, 128, 255, 255)}[rel[1:]]
            with open(path, 'wb') as f:
                f.write(png_bytes(4, 4, colour))
            folder = ROOT + '/Textures/Defaults/' + rel[1:]
        else:
            path = os.path.join(self.dir, rel)
            folder = ROOT + '/Textures/' + safe_name(os.path.splitext(rel)[0]) + ('_' + kind if kind != 'base' else '')
        tex = self.first_of(self.import_file(path, folder), unreal.Texture2D)
        if tex is None:
            self.warn('texture %s not imported' % rel)
            self.textures[key] = None
            return None
        if kind in ('normal',) or rel == ':normal':
            tex.set_editor_property('compression_settings', unreal.TextureCompressionSettings.TC_NORMALMAP)
            tex.set_editor_property('srgb', False)
            if rel != ':normal':
                tex.set_editor_property('flip_green_channel', True)     # glTF normal maps are +Y (OpenGL)
        elif kind == 'orm' or rel == ':linear':
            tex.set_editor_property('srgb', False)
            tex.set_editor_property('compression_settings', unreal.TextureCompressionSettings.TC_MASKS)
        self.eal.save_loaded_asset(tex)
        self.textures[key] = tex
        return tex

    # ---- master materials
    def prop(self, expr, output, name, required=True):
        """Connect an expression to a material input, finding the input's Python name even where it differs between
        engine builds (MP_WORLD_POSITION_OFFSET was missing in the first 5.5 import). An optional input that cannot be
        found is skipped with a warning; the inputs this build does have are logged once."""
        enum = unreal.MaterialProperty
        member = getattr(enum, name, None)
        if member is None:
            want = name.lower().replace('mp_', '', 1).replace('_', '')
            for cand in dir(enum):
                if cand.startswith('_'):
                    continue
                if cand.lower().replace('mp_', '', 1).replace('_', '') == want:
                    member = getattr(enum, cand)
                    break
        if member is None:
            if not getattr(self, '_props_logged', False):
                self._props_logged = True
                self.log('material inputs in this engine build: %s' % ', '.join(c for c in dir(enum) if not c.startswith('_')))
            if required:
                raise AttributeError('material input %s not found in this engine build' % name)
            self.warn('material input %s not in this engine build: skipped' % name)
            return False
        unreal.MaterialEditingLibrary.connect_material_property(expr, output, member)
        return True

    def _expr(self, mat, cls, x, y, **props):
        e = self.mel.create_material_expression(mat, cls, x, y)
        for k, v in props.items():
            e.set_editor_property(k, v)
        return e

    def make_master(self, name, kind):
        path = ROOT + '/Materials/' + name
        mat = self.tools.create_asset(name, ROOT + '/Materials', unreal.Material, unreal.MaterialFactoryNew())
        E = self._expr
        mel = self.mel
        uv = E(mat, unreal.MaterialExpressionTextureCoordinate, -1400, 0)
        tiling = E(mat, unreal.MaterialExpressionVectorParameter, -1400, 120, parameter_name='UVTiling',
                   default_value=unreal.LinearColor(1, 1, 1, 1))
        mask = E(mat, unreal.MaterialExpressionComponentMask, -1200, 120, r=True, g=True, b=False, a=False)
        mel.connect_material_expressions(tiling, '', mask, '')
        uvm = E(mat, unreal.MaterialExpressionMultiply, -1000, 40)
        mel.connect_material_expressions(uv, '', uvm, 'A')
        mel.connect_material_expressions(mask, '', uvm, 'B')

        base = E(mat, unreal.MaterialExpressionTextureSampleParameter2D, -800, -300, parameter_name='BaseColorTex',
                 texture=self.texture(':white'), sampler_type=unreal.MaterialSamplerType.SAMPLERTYPE_COLOR)
        mel.connect_material_expressions(uvm, '', base, 'UVs')
        factor = E(mat, unreal.MaterialExpressionVectorParameter, -800, -500, parameter_name='BaseColorFactor',
                   default_value=unreal.LinearColor(1, 1, 1, 1))
        tint = E(mat, unreal.MaterialExpressionMultiply, -500, -400)
        mel.connect_material_expressions(base, 'RGB', tint, 'A')
        mel.connect_material_expressions(factor, '', tint, 'B')
        rough = E(mat, unreal.MaterialExpressionScalarParameter, -800, 300, parameter_name='RoughnessFactor', default_value=1.0)
        metal = E(mat, unreal.MaterialExpressionScalarParameter, -800, 400, parameter_name='MetallicFactor', default_value=0.0)

        if kind == 'foliage':
            self.prop(tint, '', 'MP_BASE_COLOR')
            self.prop(base, 'A', 'MP_OPACITY_MASK')
            self.prop(rough, '', 'MP_ROUGHNESS')
            mat.set_editor_property('blend_mode', unreal.BlendMode.BLEND_MASKED)
            mat.set_editor_property('opacity_mask_clip_value', 0.45)
        else:
            vcol = E(mat, unreal.MaterialExpressionVertexColor, -500, -200)
            col = E(mat, unreal.MaterialExpressionMultiply, -250, -300)
            mel.connect_material_expressions(tint, '', col, 'A')
            mel.connect_material_expressions(vcol, '', col, 'B')
            self.prop(col, '', 'MP_BASE_COLOR')
            normal = E(mat, unreal.MaterialExpressionTextureSampleParameter2D, -800, 0, parameter_name='NormalTex',
                       texture=self.texture(':normal'), sampler_type=unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
            mel.connect_material_expressions(uvm, '', normal, 'UVs')
            self.prop(normal, 'RGB', 'MP_NORMAL')
            orm = E(mat, unreal.MaterialExpressionTextureSampleParameter2D, -800, 150, parameter_name='ORMTex',
                    texture=self.texture(':linear'), sampler_type=unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
            mel.connect_material_expressions(uvm, '', orm, 'UVs')
            self.prop(orm, 'R', 'MP_AMBIENT_OCCLUSION')
            r = E(mat, unreal.MaterialExpressionMultiply, -250, 250)
            mel.connect_material_expressions(orm, 'G', r, 'A')
            mel.connect_material_expressions(rough, '', r, 'B')
            self.prop(r, '', 'MP_ROUGHNESS')
            m = E(mat, unreal.MaterialExpressionMultiply, -250, 400)
            mel.connect_material_expressions(orm, 'B', m, 'A')
            mel.connect_material_expressions(metal, '', m, 'B')
            self.prop(m, '', 'MP_METALLIC')
            if kind == 'terrain_layer':
                # Layers over the base ground: vertex alpha says how much shows (dithered: soft edges with TSR),
                # lifted a little along the normal so they never fight with the layer below.
                # DitherTemporalAA is not exposed to Python in every engine build: then the alpha goes in as is
                # (harder layer edges, no error)
                dither_cls = getattr(unreal, 'MaterialExpressionDitherTemporalAA', None)
                if dither_cls is not None:
                    dither = E(mat, dither_cls, -250, -100)
                    mel.connect_material_expressions(vcol, 'A', dither, 'Alpha')
                    self.prop(dither, '', 'MP_OPACITY_MASK')
                else:
                    self.warn('material %s: no DitherTemporalAA in this engine build, layer edges not dithered' % name)
                    self.prop(vcol, 'A', 'MP_OPACITY_MASK')
                mat.set_editor_property('blend_mode', unreal.BlendMode.BLEND_MASKED)
                mat.set_editor_property('opacity_mask_clip_value', 0.3333)
                lift = E(mat, unreal.MaterialExpressionScalarParameter, -500, 550, parameter_name='LayerLiftCm', default_value=LAYER_LIFT_CM)
                nrm = E(mat, unreal.MaterialExpressionVertexNormalWS, -500, 650)
                wpo = E(mat, unreal.MaterialExpressionMultiply, -250, 600)
                mel.connect_material_expressions(nrm, '', wpo, 'A')
                mel.connect_material_expressions(lift, '', wpo, 'B')
                self.prop(wpo, '', 'MP_WORLD_POSITION_OFFSET', required=False)
        mat.set_editor_property('two_sided', True)
        for flag in ('used_with_instanced_static_meshes', 'used_with_nanite', 'used_with_static_lighting'):
            try:
                mat.set_editor_property(flag, True)
            except Exception as exc:  # property names differ a little between engine versions
                self.warn('material %s: cannot set %s (%s)' % (name, flag, exc))
        mel.recompile_material(mat)
        self.eal.save_asset(path)
        self.masters[kind] = mat
        return mat

    def material_instance(self, key, params):
        if key in self.instances:
            return self.instances[key]
        kind = params.get('kind', 'surface')
        master = self.masters.get(kind) or self.masters['surface']
        name = 'MI_' + safe_name(key)
        mi = self.tools.create_asset(name, ROOT + '/Materials/Instances', unreal.MaterialInstanceConstant,
                                     unreal.MaterialInstanceConstantFactoryNew())
        mi.set_editor_property('parent', master)
        mel = self.mel
        bc = params.get('base_color', [1, 1, 1, 1])
        mel.set_material_instance_vector_parameter_value(mi, 'BaseColorFactor', unreal.LinearColor(bc[0], bc[1], bc[2], bc[3] if len(bc) > 3 else 1.0))
        mel.set_material_instance_scalar_parameter_value(mi, 'RoughnessFactor', float(params.get('roughness', 1.0)))
        mel.set_material_instance_scalar_parameter_value(mi, 'MetallicFactor', float(params.get('metallic', 0.0)))
        t = params.get('uv_tiling', [1, 1])
        mel.set_material_instance_vector_parameter_value(mi, 'UVTiling', unreal.LinearColor(t[0], t[1], 0, 0))
        tex = params.get('textures', {})
        for slot, pname, kind_name in (('base', 'BaseColorTex', 'base'), ('normal', 'NormalTex', 'normal'), ('orm', 'ORMTex', 'orm')):
            if tex.get(slot):
                texture = self.texture(tex[slot], kind_name)
                if texture is not None:
                    mel.set_material_instance_texture_parameter_value(mi, pname, texture)
        if kind == 'terrain_layer':
            mel.set_material_instance_scalar_parameter_value(mi, 'LayerLiftCm', LAYER_LIFT_CM * max(1, int(params.get('layer', 1))))
        mel.update_material_instance(mi)
        self.eal.save_loaded_asset(mi)
        self.instances[key] = mi
        return mi

    def make_materials(self):
        for kind, name in (('surface', 'M_RY_Surface'), ('terrain_layer', 'M_RY_TerrainLayer'), ('foliage', 'M_RY_Foliage')):
            self.make_master(name, kind)
        for key, params in self.bundle.get('materials', {}).items():
            self.material_instance(key, params)
        self.log('%d materials' % len(self.instances))

    # ---- static meshes
    def static_mesh(self, rel, folder, slots=None, nanite=False, complex_collision=False):
        """Imports one prepared single-mesh .glb; puts our material instances into its slots."""
        if not rel:
            return None
        assets = self.import_file(os.path.join(self.dir, rel), folder)
        mesh = self.first_of(assets, unreal.StaticMesh)
        if mesh is None:
            self.error('no static mesh from %s' % rel)
            return None
        if slots:
            keys = list(slots.values())
            names = list(slots.keys())
            static_materials = mesh.get_editor_property('static_materials')
            for i, sm in enumerate(static_materials):
                slot_name = str(sm.get_editor_property('material_slot_name'))
                key = slots.get(slot_name)
                if key is None:
                    # Slot names may carry a prefix or suffix: match by the glTF material name, else by order.
                    key = next((slots[n] for n in names if n and (slot_name.endswith(n) or n in slot_name)), None)
                    if key is None and i < len(keys):
                        key = keys[i]
                mi = self.instances.get(key) if key else None
                if mi is not None:
                    mesh.set_material(i, mi)
            self.delete_others(assets, (unreal.StaticMesh,))
        if nanite:
            try:
                ns = mesh.get_editor_property('nanite_settings')
                ns.set_editor_property('enabled', True)
                mesh.set_editor_property('nanite_settings', ns)
            except Exception as exc:
                self.warn('Nanite not set on %s (%s)' % (rel, exc))
        if complex_collision:
            body = mesh.get_editor_property('body_setup')
            if body is not None:
                body.set_editor_property('collision_trace_flag', unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
        self.eal.save_loaded_asset(mesh)
        return mesh

    def measure_fix(self, mesh):
        box = mesh.get_bounding_box()
        bmin = (box.min.x, box.min.y, box.min.z)
        bmax = (box.max.x, box.max.y, box.max.z)
        fix = compute_import_fix(bmin, bmax)
        fix['bounds'] = [list(bmin), list(bmax)]
        (self.log if fix['ok'] else self.error)(fix['message'])
        return fix

    # ---- trees, props, animals, hero
    def import_trees(self):
        trees = (self.bundle.get('trees') or {}).get('models', {})
        for k, parts in trees.items():
            for part, rec in parts.items():
                mesh = self.static_mesh(rec['file'], '%s/Trees/tree%s_%s' % (ROOT, k, part), rec.get('slots'), nanite=False)
                if mesh is not None:
                    self.trees[(int(k), part)] = mesh
        self.log('%d tree meshes' % len(self.trees))

    @staticmethod
    def lod_tools():
        """Ways to copy a mesh into another mesh's LOD slot, best first: [(name, object with set_lod_from_static_mesh)].

        Under -run=pythonscript the editor subsystem lookup can return None (its module is loaded after the editor's
        subsystems were made), so a free instance of the subsystem class (the call keeps no state in it) and the old
        static library are tried as well. Names are looked up with getattr so that preflight() does not report the
        old library on engines that dropped it."""
        tools = []
        cls = getattr(unreal, 'StaticMeshEditorSubsystem', None)
        if cls is not None:
            try:
                sub = unreal.get_editor_subsystem(cls)
            except Exception:
                sub = None
            if sub is not None:
                tools.append(('editor subsystem', sub))
            try:
                tools.append(('own StaticMeshEditorSubsystem instance', cls()))
            except Exception:
                pass
        lib = getattr(unreal, 'EditorStaticMeshLibrary', None)
        if lib is not None and hasattr(lib, 'set_lod_from_static_mesh'):
            tools.append(('EditorStaticMeshLibrary', lib))
        return [(n, t) for n, t in tools if hasattr(t, 'set_lod_from_static_mesh')]

    def set_lod1(self, mesh, lod):
        """Copies lod into LOD1 of mesh with the first tool that works (remembered for the next props). False when
        none works; then LOD1 is skipped for every prop with one warning."""
        if self.lod_tool is False:
            return False
        tried = []
        candidates = [self.lod_tool] if self.lod_tool else self.lod_tools()
        for name, tool in candidates:
            try:
                result = tool.set_lod_from_static_mesh(mesh, 1, lod, 0, True)
            except Exception as exc:
                tried.append('%s: %s' % (name, exc))
                continue
            if result is None or result >= 0:
                if self.lod_tool is None:
                    self.log('prop LOD1 set with the %s' % name)
                self.lod_tool = (name, tool)
                return True
            tried.append('%s: returned %s' % (name, result))
        if self.lod_tool is None:
            self.warn('prop LOD1 is skipped for every prop: no way to set it in this engine run (%s)' % ('; '.join(tried) or 'nothing found'))
            self.lod_tool = False
        else:
            self.warn('prop %s: LOD1 not set (%s)' % (mesh.get_name(), '; '.join(tried)))
        return False

    def import_props(self):
        self.lod_tool = None          # None: not tried yet, False: nothing works, else (name, tool)
        lod_done = lod_skipped = 0
        for pid, rec in self.bundle.get('props', {}).items():
            folder = '%s/Props/%s' % (ROOT, safe_name(pid))
            mesh = self.first_of(self.import_file(os.path.join(self.dir, rec['file']), folder), unreal.StaticMesh)
            if mesh is None:
                self.warn('prop %s not imported' % pid)
                continue
            if rec.get('lod1') and self.lod_tool is not False:
                lod_assets = self.import_file(os.path.join(self.dir, rec['lod1']), folder + '/LOD1')
                lod = self.first_of(lod_assets, unreal.StaticMesh)
                if lod is not None and self.set_lod1(mesh, lod):
                    lod_done += 1
                else:
                    lod_skipped += 1
                self.eal.delete_directory(folder + '/LOD1')
            elif rec.get('lod1'):
                lod_skipped += 1
            if rec.get('blocks'):
                body = mesh.get_editor_property('body_setup')
                if body is not None:
                    body.set_editor_property('collision_trace_flag', unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
            self.eal.save_loaded_asset(mesh)
            self.props[pid] = mesh
        self.log('%d props (LOD1 set on %d, skipped on %d)' % (len(self.props), lod_done, lod_skipped))
        self.report['prop_lod1'] = {'set': lod_done, 'skipped': lod_skipped,
                                    'tool': self.lod_tool[0] if self.lod_tool else None}

    def skeletal(self, rel, folder):
        assets = self.import_file(os.path.join(self.dir, rel), folder)
        mesh = self.first_of(assets, unreal.SkeletalMesh)
        anims = {a.get_name(): a for a in assets if isinstance(a, unreal.AnimSequence)}
        return mesh, anims

    def import_animals(self):
        for aid, rec in self.bundle.get('animals', {}).items():
            mesh, anims = self.skeletal(rec['file'], '%s/Animals/%s' % (ROOT, safe_name(aid)))
            if mesh is None:
                self.warn('animal %s not imported' % aid)
                continue
            self.animals[aid] = (mesh, anims)
        self.log('%d animals' % len(self.animals))

    def import_hero(self):
        hero = self.bundle.get('hero')
        if not hero:
            self.warn('no hero in the bundle')
            return
        mesh, anims = self.skeletal(hero['file'], '%s/Characters/%s' % (ROOT, safe_name(hero['id'])))
        if mesh is None:
            self.error('hero %s not imported' % hero['id'])
            return
        factory = unreal.DataAssetFactory()
        factory.set_editor_property('data_asset_class', unreal.RathayugaHeroData)
        da = self.tools.create_asset('DA_Hero', ROOT + '/Characters', unreal.RathayugaHeroData, factory)
        clips = []
        for name, info in hero.get('clips', {}).items():
            asset_name = pick_clip(list(anims), name)
            if asset_name is None:
                self.warn('hero clip %s not found among %s' % (name, sorted(anims)))
                continue
            clip = unreal.RathayugaClip()
            clip.set_editor_property('name', name)
            clip.set_editor_property('anim', anims[asset_name])
            clip.set_editor_property('speed_mps', float(info.get('speed', 0.0)))
            clip.set_editor_property('loop', bool(info.get('loop', True)))
            clips.append(clip)
        fix = self.fix or {'yaw_deg': 0.0, 'scale': 1.0}
        da.set_editor_property('character_id', hero['id'])
        da.set_editor_property('mesh', mesh)
        da.set_editor_property('clips', clips)
        # The .glb faces glTF +Z; with the expected axes that is Unreal +Y and the capsule faces +X: -90.
        da.set_editor_property('mesh_yaw_deg', float(fix['yaw_deg']) - 90.0)
        da.set_editor_property('mesh_scale', float(fix['scale']))
        da.set_editor_property('height_m', float(hero.get('height_m', 1.76)))
        self.eal.save_loaded_asset(da)
        self.report['hero'] = True
        self.log('hero %s: %d clips' % (hero['id'], len(clips)))

    # ---- tiles
    def instanced(self, mesh, placements, scales, cull_m, collision, kind, shadow=True):
        rec = unreal.RathayugaInstancedMesh()
        rec.set_editor_property('kind', kind)
        rec.set_editor_property('mesh', mesh)
        rec.set_editor_property('placements', [unreal.Vector4(p[0], p[1], p[2], p[3]) for p in placements])
        rec.set_editor_property('scales', [float(s) for s in scales])
        rec.set_editor_property('cull_distance_m', float(cull_m))
        rec.set_editor_property('cast_shadow', shadow)
        rec.set_editor_property('collision', bool(collision))
        return rec

    def import_tile(self, tile):
        tid = tile['id']
        folder = '%s/World/%s' % (ROOT, tid)
        terrain = self.static_mesh(tile['terrain']['file'], folder + '/Terrain', tile['terrain'].get('slots'), complex_collision=True)
        if terrain is None:
            self.error('tile %s: no ground' % tid)
            return None
        if self.fix is None:
            self.fix = self.measure_fix(terrain)
            self.report['fix'] = self.fix
        static = self.static_mesh((tile.get('static') or {}).get('file'), folder + '/Town', (tile.get('static') or {}).get('slots'), nanite=True)
        collision = self.static_mesh((tile.get('collision') or {}).get('file'), folder + '/Collision', None, complex_collision=True)

        factory = unreal.DataAssetFactory()
        factory.set_editor_property('data_asset_class', unreal.RathayugaTileData)
        da = self.tools.create_asset('DA_' + tid, folder, unreal.RathayugaTileData, factory)
        da.set_editor_property('tile_id', tid)
        da.set_editor_property('tile_x', int(tile['x']))
        da.set_editor_property('tile_y', int(tile['y']))
        da.set_editor_property('terrain_meshes', [terrain])
        da.set_editor_property('static_meshes', [static] if static else [])
        da.set_editor_property('collision_meshes', [collision] if collision else [])
        cull = tile.get('cull_m', {})
        trees = []
        for t in tile.get('trees', []):
            for part in ('trunk', 'leaves'):
                mesh = self.trees.get((int(t['model']), part))
                if mesh is not None:
                    trees.append(self.instanced(mesh, t['placements'], t['scales'], cull.get('trees', 1500.0), False, 'tree'))
        props = []
        for p in tile.get('props', []):
            mesh = self.props.get(p['id'])
            if mesh is not None:
                props.append(self.instanced(mesh, p['placements'], [], cull.get('props', 250.0), p.get('blocks', False), 'prop'))
        animals = []
        for a in tile.get('animals', []):
            got = self.animals.get(a['id'])
            if got is None:
                continue
            mesh, anims = got
            spawn = unreal.RathayugaAnimalSpawn()
            spawn.set_editor_property('mesh', mesh)
            name = pick_clip(list(anims), a.get('clip', 'idle')) or pick_clip(list(anims), 'idle')
            if name:
                spawn.set_editor_property('anim', anims[name])
            p = a['placement']
            spawn.set_editor_property('placement', unreal.Vector4(p[0], p[1], p[2], p[3]))
            animals.append(spawn)
        da.set_editor_property('trees', trees)
        da.set_editor_property('props', props)
        da.set_editor_property('animals', animals)
        fix = self.fix or {'yaw_deg': 0.0, 'scale': 1.0}
        da.set_editor_property('import_fix_yaw_deg', float(fix['yaw_deg']))
        da.set_editor_property('import_fix_mirror_y', False)
        da.set_editor_property('import_fix_scale', float(fix['scale']))
        da.set_editor_property('source', 'bundle %s, %s' % (self.dir, time.strftime('%Y-%m-%d %H:%M')))
        self.eal.save_loaded_asset(da)
        self.report['tiles'].append({'id': tid, 'trees': len(trees), 'props': len(props), 'animals': len(animals),
                                     'static': static is not None, 'collision': collision is not None})
        self.log('tile %s: ground, town %s, colliders %s, %d tree sets, %d prop sets, %d animals' % (
            tid, static is not None, collision is not None, len(trees), len(props), len(animals)))
        return da

    # ---- the map
    def spawn(self, cls, location, rotation=None):
        sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
        rot = rotation or unreal.Rotator(0.0, 0.0, 0.0)
        actor = sub.spawn_actor_from_class(cls, unreal.Vector(*location), rot)
        if actor is None:
            raise RuntimeError('cannot spawn %s' % cls)
        return actor

    def build_map(self, tile_assets):
        if self.eal.does_asset_exist(MAP_PATH):
            self.eal.delete_asset(MAP_PATH)
        world = unreal.EditorLoadingAndSavingUtils.new_blank_map(False)
        self.spawn(unreal.RathayugaEnvironment, (0.0, 0.0, 0.0))
        self.spawn(unreal.RathayugaTileStreamer, (0.0, 0.0, 0.0))
        for tile, da in tile_assets:
            actor = self.spawn(unreal.RathayugaTileActor, tile_origin_cm(tile['x'], tile['y']))
            actor.set_editor_property('tile_data', da)
            actor.set_actor_label('Tile_' + tile['id'])
        start = self.bundle.get('start') or {}
        x, y, z = world_to_ue_cm(start.get('x_km', 8.68), start.get('y_km', 9.28), (start.get('z_m') or 150.0) + 1.2)
        ps = self.spawn(unreal.PlayerStart, (x, y, z), unreal.Rotator(0.0, 0.0, -90.0))   # yaw -90: facing north
        ps.set_actor_label('PlayerStart_SchoolOfArms')
        if not unreal.EditorLoadingAndSavingUtils.save_map(world, MAP_PATH):
            raise RuntimeError('map not saved')
        self.report['map'] = True
        self.log('map %s saved' % MAP_PATH)

    # ---- all
    def preflight(self):
        """Log every engine class and enum member this script names (written as the module name, a dot and the
        class, optionally a dot and an upper-case member) that this engine build does not have, all at once (each
        missing name otherwise stops one whole CI run)."""
        import re
        try:
            src = open(__file__, encoding='utf-8').read()
        except Exception:
            return
        missing = []
        for cls, member in sorted(set(re.findall(r'unreal\.([A-Z]\w*)(?:\.([A-Z][A-Z0-9_]+)\b)?', src))):
            obj = getattr(unreal, cls, None)
            if obj is None:
                missing.append(cls)
            elif member and getattr(obj, member, None) is None:
                missing.append('%s.%s' % (cls, member))
        if missing:
            self.warn('names this engine build does not have: %s' % ', '.join(missing))
        else:
            self.log('preflight: every engine name the import uses exists')

    def run(self):
        t0 = time.time()
        self.preflight()
        if os.environ.get('RATHAYUGA_NO_MAP') != '1':
            unreal.EditorLoadingAndSavingUtils.new_blank_map(False)          # let go of the old map before deleting
        for path in (ROOT,):
            if self.eal.does_directory_exist(path):
                self.eal.delete_directory(path)
        self.make_materials()
        self.import_trees()
        self.import_props()
        self.import_animals()
        done = []
        for tile in self.bundle.get('tiles', []):   # the first tile's ground also tells the importer's axes
            da = self.import_tile(tile)
            if da:
                done.append((tile, da))
        self.import_hero()
        if os.environ.get('RATHAYUGA_NO_MAP') != '1':
            try:
                self.build_map(done)
            except Exception as exc:
                self.warn('map not built: %s' % exc)
        self.report['seconds'] = round(time.time() - t0, 1)
        self.report['ok'] = bool(done) and not self.report['errors'] and bool(self.fix and self.fix.get('ok'))
        return self.report


def project_saved_dir():
    return unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_saved_dir())


def main():
    bundle_dir = os.environ.get('RATHAYUGA_BUNDLE') or os.path.join(project_saved_dir(), 'RathayugaImport', 'bundle')
    out = os.path.join(project_saved_dir(), 'RathayugaImport', 'report.json')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    report = {'ok': False, 'errors': []}
    try:
        report = Importer(bundle_dir).run()
    except Exception:
        report['errors'].append(traceback.format_exc())
        unreal.log_error('[Rathayuga import] failed:\n' + traceback.format_exc())
    with open(out, 'w') as f:
        json.dump(report, f, indent=1)
    unreal.log('[Rathayuga import] %s, report %s' % ('OK' if report.get('ok') else 'FAILED', out))
    return report


if __name__ == '__main__' and unreal is not None:
    main()
