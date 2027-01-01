"""Draws how a great work grows, state after state, for great_sheets.py. The tables are in monuments.py (GROW).

Blender -b --factory-startup --python-exit-code 1 -P art/great_grow.py -- WORK SIDE     into $TMPDIR/great/WORK_SIDE
Blender ... -- WORK 0 check     only asks if the table is whole: each part comes once, and what goes was there
Blender ... -- WORK SIDE looks  only its looks and answers again, in seconds
Blender ... -- WORK SIDE fresh  the same when the renders were thrown away: with its finished picture
Blender ... -- WORK SIDE table  only its table, when no picture changes
Blender ... -- WORK SIDE snow   where snow can lie on each state, and the finished work in winter: see great_snow.py
Blender ... -- kit SIDE         the poles, heaps and the crane that all works share

One Blender at a time: a work takes one to five minutes for each side.
"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, kit, models, monuments, street_light
from mathutils import Vector
name, side = sys.argv[sys.argv.index('--')+1:][:2]; side=int(side); check='check' in sys.argv
g = monuments.GROW[name]() if name != 'kit' else monuments.kit_table(); n = g.check(); print('PARTS', name, n)
if check: sys.exit()
OUT=f"{os.environ['TMPDIR']}/great/{name}_{side}"+('_snow' if 'snow' in sys.argv else ''); os.makedirs(OUT, exist_ok=True); 'looks' in sys.argv or 'table' in sys.argv or [os.remove(f'{OUT}/{f}') for f in os.listdir(OUT)]
PX=80/math.sqrt(2); BIG=4
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles
pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d in pr.devices: d.use=d.type=='METAL'
c.device='GPU'; c.use_denoising=False; c.max_bounces=3; c.diffuse_bounces=2; c.use_adaptive_sampling=False; c.pixel_filter_type='BOX'; c.filter_width=1
sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.use_persistent_data=True; sc.render.image_settings.compression=15
w=bpy.data.worlds.new('sky'); sc.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground'); o=nt.nodes.get('World Output') or nt.nodes.new('ShaderNodeOutputWorld'); nt.links.new(bg.outputs[0],o.inputs[0])
R2=math.sqrt(.5); left=Vector((-R2,-R2,0)); near=Vector((R2,-R2,0)); el=math.radians(47); sun_to=(left*.72+near*.69)*math.cos(el)+Vector((0,0,math.sin(el)))
L=bpy.data.lights.new('sun','SUN'); L.angle=.03; L.color=(1,.93,.8); lo=bpy.data.objects.new('sun',L); sc.collection.objects.link(lo); lo.rotation_euler=sun_to.to_track_quat('Z','Y').to_euler()
cd=bpy.data.cameras.new('cam'); cd.type='ORTHO'; cam=bpy.data.objects.new('cam',cd); sc.collection.objects.link(cam); sc.camera=cam; cd.clip_end=100; e=math.radians(30); back=near*math.cos(e)+Vector((0,0,math.sin(e)))
me=bpy.data.meshes.new('floor'); me.from_pydata([(-20,-20,0),(20,-20,0),(20,20,0),(-20,20,0)],[],[(0,1,2,3)]); floor=bpy.data.objects.new('floor',me); sc.collection.objects.link(floor); floor.is_shadow_catcher=True
contact=street_light.set_light(bg,L,'temple','public')
W,H,foot=round(g.size*80+80),round(g.size*40+190),round(g.size*20+20)
up=Vector((0,0,1))-back*back.z; up.normalize(); cd.sensor_fit='HORIZONTAL'
class All: p={}
for P in g.geo.values(): All.p.update(dict.fromkeys(P))
street_light.materials(All,contact)
ob={}; box={}; hull={}; turn=-math.pi/2*side; cs,sn=math.cos(turn),math.sin(turn)
for k,P in g.geo.items():
    ob[k]=[]; pts=[]
    for mt,(V,F) in P.items():
        mesh=bpy.data.meshes.new(mt); mesh.from_pydata(V,[],F); mesh.materials.append(kit.mat(mt)); q=bpy.data.objects.new(k,mesh); q.rotation_euler=(0,0,turn); sc.collection.objects.link(q); q.hide_render=True; ob[k].append(q); pts+=V
    pts=[(x*cs-y*sn,x*sn+y*cs,z) for x,y,z in pts]; flat=[(x-sun_to.x/sun_to.z*z,y-sun_to.y/sun_to.z*z,0) for x,y,z in pts]
    pr2=lambda q:(W/2+(q[0]+q[1])*40, H-foot+(q[0]-q[1])*20-q[2]*49)
    A=[pr2(q) for q in pts]+([pr2(q) for q in flat] if k not in g.aside else [])
    H2=sorted({(round(a,1),round(b,1)) for a,b in (pr2(q) for q in pts)})
    def chain(S):
        h=[]
        for q in S:
            while len(h)>1 and (h[-1][0]-h[-2][0])*(q[1]-h[-2][1])-(h[-1][1]-h[-2][1])*(q[0]-h[-2][0])<=0: h.pop()
            h.append(q)
        return h[:-1]
    hull[k]=chain(H2)+chain(H2[::-1]) if len(H2)>2 else H2
    box[k]=(min(a for a,_ in A),min(b for _,b in A),max(a for a,_ in A),max(b for _,b in A)) if A else None
json.dump(hull,open(f'{OUT}/hull.json','w'))
def shot(path,b=None,big=BIG,spp=20,wide=0):
    sc.render.resolution_x=(W+wide)*big; sc.render.resolution_y=H*big; sc.render.resolution_percentage=100; cd.ortho_scale=(W+wide)/PX; cam.location=back*20+up*((H/2-foot)/PX); cam.rotation_euler=back.to_track_quat('Z','Y').to_euler(); c.samples=spp; sc.render.filepath=path
    sc.render.use_border=b is not None; sc.render.use_crop_to_border=True
    if b: sc.render.border_min_x,sc.render.border_max_x=b[0]/W,b[2]/W; sc.render.border_min_y,sc.render.border_max_y=1-b[3]/H,1-b[1]/H
    bpy.ops.render.render(write_still=True)
def region(keys):
    B=[box[k] for k in keys if box[k]]
    if not B: return None
    return max(0,math.floor(min(b[0] for b in B)-10)),max(0,math.floor(min(b[1] for b in B)-10)),min(W,math.ceil(max(b[2] for b in B)+10)),min(H,math.ceil(max(b[3] for b in B)+10))
if 'snow' in sys.argv: # where snow can lie on each state, and how the finished work looks in winter: see great_snow.py
    import great_snow; great_snow.draw(sys.modules['__main__']); sys.exit()
if 'table' in sys.argv: # only the table is new: who stands where, heaps, rest. The pictures must need nothing
    old=json.load(open(f'{OUT}/log.json')); new=[(pi,si,list(a),list(t)) for pi,p in enumerate(g.parts) for si,(a,t) in enumerate(p.states)]; inside=lambda L:sorted(k for k in L if k not in g.aside); assert len(new)==len(old['rows'])
    for r,(pi,si,a,t) in zip(old['rows'],new): assert inside(r['adds'])==inside(a) and inside(r['takes'])==inside(t),(pi,si); r.update(part=pi,state=si,adds=a,takes=t)
    old.update(aside=g.aside,places=g.places,rest=g.rest(),shelter=g.shelter,points=g.points,race=g.race,parts=[dict(id=p.id,stage=p.stage,who=p.who,load=p.load,at=p.at,men=p.men,days=p.days,piece=p.piece,note=p.note,states=p.states) for p in g.parts]); json.dump(old,open(f'{OUT}/log.json','w')); print('done table',len(new)); sys.exit()
log=[]; beside=[]; floor.hide_render=True; again='looks' in sys.argv or 'fresh' in sys.argv # only the looks and the layers, on a work that is drawn already. fresh: also its finished picture, when the renders are gone
if again:
    for q in (q for k in g.final for q in ob[k]): q.hide_render=False
for j,k in enumerate(g.aside if name=='kit' else ()): # a piece of the kit, alone
    for q in ob[k]: q.hide_render=False
    b=region([k]); shot(f'{OUT}/a{j:03d}.png',b); beside.append(dict(key=k,file=f'a{j:03d}.png',box=b,side=g.aside[k][0],below=g.aside[k][1]))
    for q in ob[k]: q.hide_render=True
i=0; total=sum(len(p.states) for p in g.parts); since=0
for pi,p in enumerate(() if again else g.parts):
    for si,(adds,takes) in enumerate(p.states):
        work=[k for k in adds+takes if k not in g.aside]
        for ks,hide in ((adds,False),(takes,True)):
            for k in ks:
                if k not in g.aside:
                    for q in ob[k]: q.hide_render=hide
        row=dict(part=pi,state=si,adds=adds,takes=takes)
        if work and region(work):
            b=region(work); shot(f'{OUT}/w{i:04d}.png',b); row.update(file=f'w{i:04d}.png',box=b); since+=1
            if since>=max(1,total//12) or pi==len(g.parts)-1:
                since=0; floor.hide_render=False; vis=[q for k in ob if k not in g.aside for q in ob[k] if not q.hide_render]; [setattr(q,'visible_camera',False) for q in vis]; shot(f'{OUT}/s{i:04d}.png',None,1,96,160); [setattr(q,'visible_camera',True) for q in vis]; floor.hide_render=True; row['shade']=f's{i:04d}.png'
        log.append(row); i+=1
every=[q for k in ob for q in ob[k]]
if g.parts and (not again or 'fresh' in sys.argv): shot(f'{OUT}/finished.png')
race_day=g.looks.get(f'open {side}',dict(takes=[])); [setattr(q,'hide_render',True) for key in race_day['takes'] for q in ob[key]] # a giant: what is away on that day
for k,keys in g.layers.items(): # what a team can run behind: the same picture, only what is seen of these parts
    for q in every: q.is_holdout=True
    for key in keys:
        for q in ob[key]: q.is_holdout=False
    shot(f'{OUT}/l_{k}.png')
for q in every: q.is_holdout=False
[setattr(q,'hide_render',False) for key in race_day['takes'] for q in ob[key]]
for k,d in g.looks.items(): # the finished work at another moment. Some belong to one side: what is near there
    if d.get('side',side)!=side: continue
    [setattr(q,'hide_render',True) for key in d['takes'] for q in ob[key]]; [setattr(q,'hide_render',False) for key in d['adds'] for q in ob[key]]
    b=region(d['takes']+d['adds']); shot(f"{OUT}/k_{k.replace(' ','-')}.png",b); d['box']=b
    [setattr(q,'hide_render',False) for key in d['takes'] for q in ob[key]]; [setattr(q,'hide_render',True) for key in d['adds'] for q in ob[key]]
looks={k:dict(layer=d['layer'],box=d['box'],**{q:d[q] for q in ('since','side','over') if d.get(q) is not None}) for k,d in g.looks.items() if 'box' in d}
if 'fresh' in sys.argv: json.dump(dict(size=g.size,W=W,H=H,foot=foot,parts=[dict(id=p.id,states=p.states) for p in g.parts]),open(f'{OUT}/log.json','w'))
if again: old=json.load(open(f'{OUT}/log.json')); old.update(looks=looks,layers=list(g.layers)); json.dump(old,open(f'{OUT}/log.json','w')); print('done looks',len(looks)); sys.exit()
json.dump(dict(name=name,side=side,size=g.size,W=W,H=H,foot=foot,rows=log,beside=beside,aside=g.aside,places=g.places,rest=g.rest(),shelter=g.shelter,points=g.points,race=g.race,layers=list(g.layers),looks=looks,parts=[dict(id=p.id,stage=p.stage,who=p.who,load=p.load,at=p.at,men=p.men,days=p.days,piece=p.piece,note=p.note,states=p.states) for p in g.parts]),open(f'{OUT}/log.json','w')); print('done grow',i)
