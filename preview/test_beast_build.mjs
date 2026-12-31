// builds one animal of pipeline/animals.py on this machine and makes three pictures of it (Env: BEAST=mongoose)
import { execSync } from 'node:child_process'; import fs from 'node:fs';
const id = process.env.BEAST || 'mongoose', run = (c) => execSync(c, { stdio: 'inherit', shell: '/bin/bash', cwd: '..', maxBuffer: 1e9 });
run('sudo apt-get update -qq; sudo apt-get install -y -qq --no-install-recommends libxrender1 libxxf86vm1 libxfixes3 libxi6 libxkbcommon0 libsm6 libgl1 libegl1');
run('PY=$(ls -d /opt/hostedtoolcache/Python/3.11*/x64/bin/python | tail -1); $PY -m venv /tmp/v; /tmp/v/bin/pip install -q -r requirements.txt');
run(`/tmp/v/bin/python pipeline/animals.py ${id} 2>&1 | grep -v -E '^(Fra:|Saved:| Time:)' | tail -60`);
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('/tmp/look.py', `
import bpy, sys, math
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='pipeline/out/animals/${id}/${id}.glb')
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=False; sc.render.resolution_x=900; sc.render.resolution_y=560
for o in sc.objects:
    if 'LOD1' in o.name: o.hide_render=True
    if o.type=='ARMATURE': arm=o
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0.75,0.8,0.9,1); w.node_tree.nodes['Background'].inputs[1].default_value=0.7
bpy.ops.mesh.primitive_plane_add(size=6); m=bpy.data.materials.new('g'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(0.35,0.3,0.22,1); bpy.context.object.data.materials.append(m)
l=bpy.data.lights.new('s','SUN'); l.energy=3; lo=bpy.data.objects.new('s',l); lo.rotation_euler=(0.7,0.3,0.6); sc.collection.objects.link(lo)
c=bpy.data.cameras.new('c'); c.lens=60; co=bpy.data.objects.new('c',c); sc.collection.objects.link(co); sc.camera=co
from mathutils import Vector
def shot(name,p,t):
    co.location=p; co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.render.filepath='/tmp/pic_'+name+'.png'; bpy.ops.render.render(write_still=True)
acts={a.name:a for a in bpy.data.actions}; print(sorted(acts))
def pose(n,f):
    for k,a in acts.items():
        if k.split('_')[0].split('.')[0].split('|')[-1]==n or n in k:
            arm.animation_data_create(); arm.animation_data.action=a
            try: arm.animation_data.action_slot=a.slots[0]
            except Exception: pass
            break
    sc.frame_set(f)
pose('idle',1); shot('gold',(1.0,-0.75,0.4),(0,0,0.1)); shot('brown',(-1.0,-0.75,0.4),(0,0,0.1)); shot('front',(0.15,-1.1,0.35),(0,-0.1,0.12))
pose('run',4); shot('run',(1.2,-0.2,0.3),(0,0,0.1)); pose('sniff',40); shot('sniff',(1.2,-0.3,0.3),(0,0,0.1))
`);
run('/tmp/v/bin/python /tmp/look.py 2>&1 | grep -v -E "^(Fra:|Saved:| Time:)" | tail -20; cp /tmp/pic_*.png preview/out/; ls -la pipeline/out/animals/' + id);
if (!fs.existsSync(`../pipeline/out/animals/${id}/${id}.glb`)) { console.log('FAILED: no file'); process.exit(1); } console.log('PASSED');
