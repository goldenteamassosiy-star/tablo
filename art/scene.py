import bpy, sys, math, os, random, numpy as np
sys.path.insert(0,'/home/user/art'); import human
from mathutils import Vector
a=dict(x.split('=') for x in sys.argv[1:]);SHOT=a.get('shot','run');W=int(a.get('w',640));H=int(a.get('h',360));SPP=int(a.get('spp',24));OUT=a.get('out','/home/user/art/o.png')
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;C=bpy.context.collection
def mat(n,col=(.8,.8,.8),rough=.6,**kw):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough
    for k,v in kw.items():
        k=k.replace('_',' ')
        if k in b.inputs: b.inputs[k].default_value=v
    return m
def bs(m): return next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
def mesh(n,v,f,m=None,smooth=True,sub=0,coll=C):
    me=bpy.data.meshes.new(n);me.from_pydata([tuple(map(float,x)) for x in v],[],f);me.update()
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new(n,me);coll.objects.link(o)
    if m: me.materials.append(m)
    if sub: s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=sub
    return o
def box(n,c,s,m):
    x,y,z=c;a,b,d=[q/2 for q in s];v=[(x+i*a,y+j*b,z+k*d) for i in(-1,1) for j in(-1,1) for k in(-1,1)]
    return mesh(n,v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,False)
def nodes(m): return m.node_tree.nodes,m.node_tree.links
# ---- grass: colour comes from world position, so mowing stripes and lines cover every blade
def grass(n,blade):
    m=mat(n,rough=.55);N,L=nodes(m);b=bs(m);g=N.new('ShaderNodeNewGeometry');sp=N.new('ShaderNodeSeparateXYZ');L.new(g.outputs['Position'],sp.inputs[0])
    def ma(op,x,y=0):
        q=N.new('ShaderNodeMath');q.operation=op
        for i,z in enumerate((x,y)):
            if isinstance(z,(int,float)): q.inputs[i].default_value=z
            else: L.new(z,q.inputs[i])
        return q.outputs[0]
    X,Y=sp.outputs[0],sp.outputs[1]
    stripe=ma('GREATER_THAN',ma('SINE',ma('MULTIPLY',X,math.pi/5.5)),0)
    no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=.9;no.inputs['Detail'].default_value=8;L.new(g.outputs['Position'],no.inputs['Vector'])
    r=N.new('ShaderNodeMix');r.data_type='RGBA';ci=[i for i in r.inputs if i.type=='RGBA'];co=[i for i in r.outputs if i.type=='RGBA'][0]
    ci[0].default_value=(.034,.092,.014,1);ci[1].default_value=(.064,.150,.022,1);L.new(ma('ADD',ma('MULTIPLY',stripe,.62),ma('MULTIPLY',ma('SUBTRACT',no.outputs[0],.3),.7)),r.inputs[0])
    def band(v,c,w=.06): return ma('LESS_THAN',ma('ABSOLUTE',ma('SUBTRACT',v,c)),w)
    rad=ma('SQRT',ma('ADD',ma('MULTIPLY',X,X),ma('MULTIPLY',Y,Y)))
    ln=ma('MAXIMUM',ma('MAXIMUM',band(X,0),band(rad,9.15)),ma('MAXIMUM',band(Y,34),ma('MAXIMUM',band(X,52.5),band(X,-52.5))))
    if SHOT=='net': ln=ma('MAXIMUM',ln,band(X,47))
    w=N.new('ShaderNodeMix');w.data_type='RGBA';wi=[i for i in w.inputs if i.type=='RGBA'];wi[1].default_value=(.75,.77,.72,1);L.new(co,wi[0]);L.new(ma('MULTIPLY',ln,.9),w.inputs[0]);L.new([i for i in w.outputs if i.type=='RGBA'][0],b.inputs['Base Color'])
    if blade:
        tr=N.new('ShaderNodeBsdfTranslucent');mx=N.new('ShaderNodeMixShader');mx.inputs[0].default_value=.35;L.new([i for i in w.outputs if i.type=='RGBA'][0],tr.inputs[0]);out=next(x for x in N if x.type=='OUTPUT_MATERIAL');L.new(b.outputs[0],mx.inputs[1]);L.new(tr.outputs[0],mx.inputs[2]);L.new(mx.outputs[0],out.inputs[0])
    return m
G=grass('ground',False);GB=grass('blade',True)
def lawn(cx,cy,x0,x1,y0,y1,dens=2600,hgt=.032):
    rng=np.random.default_rng(1);col=bpy.data.collections.new('g');me=[]
    for k in range(3):
        n=dens;p=rng.uniform(-.5,.5,(n,2));th=rng.uniform(0,2*np.pi,n);h=hgt*rng.uniform(.6,1.25,n);w=.0022;be=rng.uniform(.1,.75,n)*h;d=np.stack([np.cos(th),np.sin(th)],1);s=np.stack([-d[:,1],d[:,0]],1)*w
        v=np.zeros((n,5,3));v[:,0,:2]=p-s;v[:,1,:2]=p+s;v[:,2,:2]=p+s*.8+d*be[:,None]*.3;v[:,3,:2]=p-s*.8+d*be[:,None]*.3;v[:,2,2]=v[:,3,2]=h*.6;v[:,4,:2]=p+d*be[:,None];v[:,4,2]=h
        f=[];[f.extend([(i*5,i*5+1,i*5+2,i*5+3),(i*5+3,i*5+2,i*5+4)]) for i in range(n)]
        o=mesh('patch',v.reshape(-1,3),f,GB);me.append(o.data);bpy.data.objects.remove(o)
    for x in np.arange(x0,x1):
        for y in np.arange(y0,y1):
            o=bpy.data.objects.new('p',me[rng.integers(3)]);o.location=(x+.5,y+.5,0);o.rotation_euler[2]=rng.integers(4)*math.pi/2;C.objects.link(o)
mesh('pitch',[(-75,-60,0),(75,-60,0),(75,60,0),(-75,60,0)],[(0,1,2,3)],G)
# ---- ball: truncated icosahedron panels with real seams
def ball(loc,r=.11,rot=(0,0,0)):
    ph=(1+5**.5)/2;ico=np.array([(0,s,t*ph) for s in(-1,1) for t in(-1,1)]);ico=np.concatenate([ico,ico[:,[2,0,1]],ico[:,[1,2,0]]]);ico/=np.linalg.norm(ico[0])
    tri=[(i,j,k) for i in range(12) for j in range(i) for k in range(j) if min(ico[i]@ico[j],ico[j]@ico[k],ico[i]@ico[k])>.4]
    hexs=np.array([ico[list(t)].sum(0) for t in tri]);hexs/=np.linalg.norm(hexs,axis=1,keepdims=True)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=8 if SHOT=='ballseq' else 7,radius=1);o=bpy.context.object;me=o.data;v=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',v);v=v.reshape(-1,3)
    hp=.9393/ .9150  # face plane distances of the solid, pent vs hex
    d=np.concatenate([v@ico.T/hp*1.0,v@hexs.T],1);s=np.sort(d,1);pent=d.argmax(1)<12
    seam=np.exp(-((s[:,-1]-s[:,-2])/.012)**2);fall=1-.022*seam
    me.vertices.foreach_set('co',(v*fall[:,None]).ravel());me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    at=me.color_attributes.new('c','FLOAT_COLOR','POINT');c=np.ones((len(v),4));c[:,:3]=(.86,.87,.85);c[pent,:3]=(.012,.014,.018)
    dh=np.abs(d[:,12:].max(1)-.985);lime=False&(~pent)&((d[:,12:].argmax(1)%4)==0)&(dh<.006);c[lime,:3]=(.62,.9,.03);c[:,:3]*=(1-.75*seam)[:,None];at.data.foreach_set('color',c.ravel())
    m=mat('ball',rough=.34,Coat_Weight=.25,Coat_Roughness=.25);N,L=nodes(m);q=N.new('ShaderNodeVertexColor');q.layer_name='c';L.new(q.outputs[0],bs(m).inputs['Base Color'])
    t=N.new('ShaderNodeTexVoronoi');t.inputs['Scale'].default_value=70;tc=N.new('ShaderNodeTexCoord');L.new(tc.outputs['Object'],t.inputs['Vector']);bu=N.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.10;bu.inputs['Distance'].default_value=.01;L.new(t.outputs[0],bu.inputs['Height']);L.new(bu.outputs[0],bs(m).inputs['Normal'])
    me.materials.append(m);o.scale=(r,)*3;o.location=loc;o.rotation_euler=rot;return o
# ---- players
SK=[(.40,.20,.12),(.31,.15,.085),(.45,.24,.15)]
def fabric(n,c):
    m=mat(n,c,.78,Sheen_Weight=.08,Specular_IOR_Level=.2);N,L=nodes(m);t=N.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=9;t.inputs['Detail'].default_value=5;tc=N.new('ShaderNodeTexCoord');L.new(tc.outputs['Object'],t.inputs['Vector']);bu=N.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.55;bu.inputs['Distance'].default_value=.02;L.new(t.outputs[0],bu.inputs['Height']);L.new(bu.outputs[0],bs(m).inputs['Normal']);return m
KIT={'red':(fabric('rs',(.42,.006,.016)),fabric('rh',(.80,.80,.80)),fabric('rk',(.50,.012,.025)),(1,1,1)),
     'blue':(fabric('bs',(.012,.055,.36)),fabric('bh',(.012,.05,.33)),fabric('bk',(.8,.8,.8)),(1,1,1)),
     'ref':(fabric('ks',(.62,.78,.03)),fabric('kh',(.02,.02,.025)),fabric('kk',(.02,.02,.025)),(0,0,0))}
SKM=[mat('skin%d'%i,c,.5,Subsurface_Weight=.12,Subsurface_Scale=.01) for i,c in enumerate(SK)];HAIR=mat('hair',(.008,.006,.005),.95,Specular_IOR_Level=.05);EYE=mat('eye',(.10,.09,.08),.2)
BOOT=[mat('boot%d'%i,c,.3) for i,c in enumerate([(.7,.9,.05),(.85,.85,.85),(.02,.02,.02)])]
tr=mat('trim',(.85,.85,.85),.7)
def player(kit,pose,loc,yaw,num='',lift=0,h=1.0,tilt=0,k=0):
    parts=human.footballer(human.POSES[pose] if isinstance(pose,str) else pose);root=bpy.data.objects.new('pl',None);C.objects.link(root)
    ks=KIT[kit];M={'skin':SKM[k%3],'eyes':EYE,'shirt':ks[0],'shorts':ks[1],'socks':ks[2],'boots':BOOT[k%3],'hair':HAIR}
    for n,(v,f,rest) in parts.items():
        o=mesh(n,v,f,M[n],True,1 if SHOT!='ballseq' else 0);o.parent=root
        if n in('shirt','shorts'):
            s=o.modifiers.new('t','SOLIDIFY');s.thickness=.004;s.offset=-1
        if n=='shirt' and num:
            # number printed on the back, projected from the rest pose
            uv=o.data.uv_layers.new(name='n');yc=rest[:,1].mean()
            for l in o.data.loops: q=rest[l.vertex_index];uv.data[l.index].uv=(.5-(q[0])/.44*-1*-1 if q[1]<yc else .5+(q[0])/.44,(q[2]-parts['shirt'][2][:,2].min())/(np.ptp(parts['shirt'][2][:,2])))
            from PIL import Image,ImageDraw,ImageFont
            pth=f'/home/user/art/n{kit}{num}.png';im=Image.new('L',(512,768),0);dr=ImageDraw.Draw(im);ft=ImageFont.truetype('/home/user/art/num.ttf',330);bb=dr.textbbox((0,0),num,font=ft);dr.text(((512-bb[2]-bb[0])/2,120),num,font=ft,fill=255);im.save(pth)
            m=ks[0].copy();N,L=nodes(m);t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(pth);t.extension='CLIP';u=N.new('ShaderNodeUVMap');u.uv_map='n';L.new(u.outputs[0],t.inputs[0]);x=N.new('ShaderNodeMix');x.data_type='RGBA';ii=[i for i in x.inputs if i.type=='RGBA'];ii[0].default_value=bs(m).inputs['Base Color'].default_value;ii[1].default_value=(*[.85*c for c in ks[3]],1);L.new(t.outputs[0],x.inputs[0]);L.new([i for i in x.outputs if i.type=='RGBA'][0],bs(m).inputs['Base Color']);o.data.materials.append(m)
            yy=rest[:,1]
            for p in o.data.polygons:
                q=rest[list(p.vertices)].mean(0)
                if abs(q[0])<.19 and q[1]>yc: p.material_index=1
    root.location=(*loc,.012+lift);root.rotation_euler=(tilt,0,yaw);root.scale=(h*1.08,)*3;return root
# ---- stadium
random.seed(3)
conc=mat('conc',(.32,.32,.33),.85);steel=mat('steel',(.75,.77,.8),.35,Metallic=.6);dark=mat('dark',(.03,.03,.035),.7);seat=[mat('s%d'%i,c,.5) for i,c in enumerate([(.02,.09,.32),(.65,.66,.68)])]
def fan_mesh():
    v=[];f=[]
    def ell(c,s,seg=8,ri=5):
        b=len(v)
        for i in range(ri+1):
            for j in range(seg):
                t=math.pi*i/ri;p=2*math.pi*j/seg;v.append((c[0]+s[0]*math.sin(t)*math.cos(p),c[1]+s[1]*math.sin(t)*math.sin(p),c[2]+s[2]*math.cos(t)))
        for i in range(ri):
            for j in range(seg): f.append((b+i*seg+j,b+i*seg+(j+1)%seg,b+(i+1)*seg+(j+1)%seg,b+(i+1)*seg+j))
        return ri*seg
    a1=ell((0,0,.36),(.23,.14,.34));a2=ell((0,-.02,.83),(.095,.11,.13));a3=ell((-.24,-.10,.42),(.06,.12,.22))+ell((.24,-.10,.42),(.06,.12,.22));a4=ell((0,.015,.88),(.102,.112,.11))
    return v,f,[a1,a2,a3,a4]
fv,ff,fc=fan_mesh();cl=[(.36,.03,.035),(.45,.44,.42),(.06,.065,.08),(.05,.08,.18),(.03,.03,.035),(.22,.2,.17),(.10,.13,.17),(.30,.05,.05)];CM=[mat('c%d'%i,c,.8) for i,c in enumerate(cl)]
fans=[]
for i in range(16):
    o=mesh('fan',fv,ff,CM[i%8]);me=o.data;me.materials.append(SKM[i%3]);me.materials.append(HAIR);k=0
    for n,mi in zip(fc,(0,1,0,2)):
        for p in range(k,k+n): me.polygons[p].material_index=mi
        k+=n
    fans.append(me);bpy.data.objects.remove(o)
sv=[(-.22,-.2,0),(.22,-.2,0),(.22,.18,0),(-.22,.18,0),(.22,.24,.42),(-.22,.24,.42)];sm=[]
for m in seat: o=mesh('seat',sv,[(0,1,2,3),(3,2,4,5)],m,False);sm.append(o.data);bpy.data.objects.remove(o)
def stand(M,length,rows,y0,z0,fill=.93,dz=.42,dy=.82):
    """M maps local (along, back, up) to world"""
    for r in range(rows):
        y=y0+r*dy;z=z0+r*dz
        b=box('st',(0,y+dy/2,z/2+dz/4),(length,dy,z+dz/2),conc);b.matrix_world=M
        for x in np.arange(-length/2+.3,length/2,.53):
            if abs((x%12)-6)>5.5: continue
            p=random.random()<fill;o=bpy.data.objects.new('i',random.choice(fans) if p else sm[(int(x/12)+r//6)%2]);C.objects.link(o)
            q=random.uniform(.9,1.1) if p else 1;o.matrix_world=M@Matrix.Translation((x+random.uniform(-.05,.05)*p,y+.4,z+dz/2+(random.choice((0,0,.35)) if p else .1)))@Matrix.Rotation(random.uniform(-.35,.35)*p,4,'Z')@Matrix.Scale(q,4)
from mathutils import Matrix
from PIL import Image,ImageDraw,ImageFont
def led(M,length,y,txts,h=.95):
    im=Image.new('RGB',(4096,64),'#0b0c0e');d=ImageDraw.Draw(im);ft=ImageFont.truetype('/home/user/art/num.ttf',44);n=8;w=4096//n
    for i in range(n):
        c=[('#d6ff3d','#0b0c0e'),('#0b0c0e','#ffffff'),('#ffffff','#0b0c0e')][i%3];d.rectangle([i*w,0,i*w+w,64],fill=c[0]);d.text((i*w+w/2,32),txts[i%len(txts)],font=ft,fill=c[1],anchor='mm')
    p='/home/user/art/led.png';im.save(p);me=mesh('led',[(-length/2,y,.05),(length/2,y,.05),(length/2,y+.15,h),(-length/2,y+.15,h)],[(0,1,2,3)],None,False);uv=me.data.uv_layers.new()
    for l,c in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]): l.uv=c
    m=mat('led',rough=.4);N,L=nodes(m);t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(p);L.new(t.outputs[0],bs(m).inputs['Base Color']);L.new(t.outputs[0],bs(m).inputs['Emission Color']);bs(m).inputs['Emission Strength'].default_value=1.3;me.data.materials.append(m);me.matrix_world=M
def roof(M,length,y0,y1,z):
    o=box('roof',(0,(y0+y1)/2,z),(length,y1-y0,.5),steel);o.matrix_world=M;o=box('fas',(0,y0,z-.3),(length,.35,1.4),mat('w',(.85,.86,.88),.4));o.matrix_world=M;o=box('bk',(0,y1,z/2),(length,.5,z),dark);o.matrix_world=M
    for x in np.arange(-length/2+3,length/2,9): o=box('tr',(x,(y0+y1)/2,z-1),(.25,y1-y0,.9),steel);o.matrix_world=M
def side(M,length,rows,fill=.93):
    led(M,length*.86,0,['TABLO','GOL!','JONLI EFIR','FUTBOL']);stand(M,length,rows,3.2,.9,fill);n=rows*.82+4;b=box('pr',(0,n+.6,rows*.42+2.0),(length,.3,1.5),dark);b.matrix_world=M;stand(M,length,int(rows*.8),n+.8,rows*.42+3.6,fill);y1=n+.8+rows*.8*.82;roof(M,length,y1*.38,y1+2,rows*.76+13)
far=Matrix.Translation((0,39,0));right=Matrix.Translation((60,0,0))@Matrix.Rotation(-math.pi/2,4,'Z');left=Matrix.Translation((-60,0,0))@Matrix.Rotation(math.pi/2,4,'Z')
# ---- light
def light(elev,az,strength=.32,sun=3.6):
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;N=w.node_tree.nodes;L=w.node_tree.links;b=next(x for x in N if x.type=='BACKGROUND');s=N.new('ShaderNodeTexSky')
    for k,v in dict(sun_disc=False,sun_elevation=math.radians(elev),sun_rotation=math.radians(az)).items():
        try:setattr(s,k,v)
        except Exception as e:print(k,e)
    L.new(s.outputs[0],b.inputs[0]);b.inputs[1].default_value=strength
    l=bpy.data.lights.new('sun','SUN');l.energy=sun;l.angle=.009;l.color=(1,.83,.62);o=bpy.data.objects.new('sun',l);C.objects.link(o)
    e,z=math.radians(elev),math.radians(az);d=Vector((math.sin(z)*math.cos(e),math.cos(z)*math.cos(e),math.sin(e)));o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
def cam(p,t,lens,focus,f):
    c=bpy.data.cameras.new('c');c.lens=lens;c.dof.use_dof=f>0;c.dof.focus_distance=(Vector(focus)-Vector(p)).length;c.dof.aperture_fstop=f or 8;c.clip_end=600;o=bpy.data.objects.new('c',c);C.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();sc.camera=o;return o
sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=SPP;cy.use_denoising=True;cy.use_adaptive_sampling=True;cy.adaptive_threshold=.02;cy.max_bounces=6;cy.transparent_max_bounces=8;sc.render.resolution_x=W;sc.render.resolution_y=H;sc.render.use_persistent_data=True;sc.render.threads_mode='FIXED';sc.render.threads=4
sc.view_settings.view_transform='AgX'
try: sc.view_settings.look='AgX - Medium High Contrast'
except Exception as e: print(e)
sc.view_settings.exposure=float(a.get('ev',0))
