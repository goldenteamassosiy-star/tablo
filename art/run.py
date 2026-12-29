from scene import *
import time
if SHOT=='run':
    D=math.pi/2
    ball((.62,-7.6,.128),rot=(.5,.3,.9))
    player('red','dribble',(-1.15,-5.3),D-.95,'10',.0,1.0,0,0);player('blue','sprint2',(-3.1,-3.0),D-.75,'4',.03,1.03,0,1);player('blue','sprint',(3.3,-1.2),-D+.75,'6',.02,1.02,0,2)
    player('red','sprint',(6.4,6.5),D-.9,'9',.02,1,0,1);player('blue','jog',(-8,9),D-.6,'8',0,1,0,0);player('red','jog',(-10,3),D-.7,'7',0,.98,0,2);player('ref','jog',(1.4,11),D-1.2,'',0,1,0,1);player('blue','stand',(12,5),-D,'2',0,1,0,0)
    side(far,130,22);side(right,90,20);side(left,90,20)
    lawn(0,0,-26,26,-12,38);light(33,72,.24,6.6);CAMP=(.95,-10.35,.36);CAMT=(.35,-5.6,1.12);cam(CAMP,CAMT,27,(.62,-7.6,.12),.55)
if SHOT=='net':
    # goal on the right touchline seen from behind and beside the net, ball stretching it
    post=mat('post',(.9,.9,.9),.3);gx=52.5
    def tube(p,q,r,m,n=16):
        p,q=Vector(p),Vector(q);bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=(q-p).length,location=(p+q)/2);o=bpy.context.object;o.rotation_euler=(q-p).to_track_quat('Z','Y').to_euler();o.data.materials.append(m)
        for f in o.data.polygons:f.use_smooth=True
    for y in(-3.66,3.66): tube((gx,y,0),(gx,y,2.44),.06,post,32)
    tube((gx,-3.72,2.44),(gx,3.72,2.44),.06,post,32)
    hit=np.array([gx+2.25,-1.15,1.55]);n=mat('net',(.88,.88,.88),.6);cu=bpy.data.curves.new('n','CURVE');cu.dimensions='3D';cu.bevel_depth=.0022;cu.bevel_resolution=1
    def bulge(p):
        p=np.array(p,float);d=np.hypot(p[1]-hit[1],p[2]-hit[2]);p[0]+=.62*np.exp(-(d/.55)**1.25)+.05*math.sin(p[1]*2.1)*math.sin(p[2]*2.6);return p
    def back(y,z): return bulge((gx+2.0,y,z))
    def line(ps):
        s=cu.splines.new('POLY');s.points.add(len(ps)-1)
        for a_,p in zip(s.points,ps):a_.co=(*p,1)
    st=.12
    for z in np.arange(0,2.45,st): line([back(y,z) for y in np.arange(-3.66,3.67,.04)])
    for y in np.arange(-3.66,3.67,st): line([back(y,z) for z in np.arange(0,2.45,.04)]);line([(gx+t*2,y,2.44-.05*math.sin(t*3.14)) for t in np.linspace(0,1,14)])
    for t in np.arange(0,1.01,.06): line([(gx+t*2,y,2.44-.05*math.sin(t*3.14)) for y in np.arange(-3.66,3.67,.12)])
    for y in(-3.66,3.66):
        for z in np.arange(0,2.45,st): line([(gx,y,z),(gx+2,y,z)])
        for t in np.arange(0,1.01,.06): line([(gx+t*2,y,0),(gx+t*2,y,2.44)])
    cu.materials.append(n);C.objects.link(bpy.data.objects.new('net',cu))
    b=back(hit[1],hit[2]);ball((b[0]-.115,b[1],b[2]),rot=(.9,.3,1.4))
    D=math.pi/2
    player('red','sprint',(44.6,.4),D-.2,'10',.04,1,0,0);player('blue','sprint2',(46.6,2.3),D,'4',.02,1.02,0,1);player('blue','ready',(48.8,-2.6),D+2.7,'1',0,1.03,0,2);player('red','sprint2',(38.5,-3.5),D,'9',.02,1,0,1)
    side(left,90,22);side(far,130,20)
    lawn(0,0,30,57,-14,14);light(27,60,.34,5.2);CAMP=(56.9,-3.4,1.25);CAMT=(52.0,.15,1.62);cam(CAMP,CAMT,30,tuple(b),1.8)
if SHOT=='ballseq':
    bpy.data.objects.remove(bpy.data.objects['pitch']);bl=ball((0,0,0),1);light(42,-150,.16,4.0);cam((0,-7,.4),(0,0,0),100,(0,0,0),0);sc.render.film_transparent=True;sc.render.image_settings.color_mode='RGBA'
    mesh('fl',[(-9,-9,-2.6),(9,-9,-2.6),(9,9,-2.6),(-9,9,-2.6)],[(0,1,2,3)],mat('gg',(.03,.10,.015),.9)).visible_camera=False
    n=int(a.get('n',48))
    for i in range(n):
        bl.rotation_mode='XYZ';bl.rotation_euler=(.35,.2,2*math.pi*i/n);sc.render.filepath=f'/home/user/art/seq/{i:02d}.png';bpy.ops.render.render(write_still=True)
    sys.exit()
if SHOT=='head':
    player('red','dribble',(0,0),math.pi/2-.6,'10');light(31,-152,.30,5.2);cam((.4,-2.6,1.75),(.1,0,1.55),60,(0,0,1.6),0)
o=sc.camera
if 'dolly' in a:
    n=int(a['dolly']);os.makedirs('/home/user/art/dolly',exist_ok=True);cy.seed=1
    for i in range(n):
        u=i/(n-1);x=-.05+u*1.9;p=Vector((x,-10.45+.35*math.sin(u*3.14),.30+.16*u));o.location=p;o.rotation_euler=(Vector(CAMT)-p).to_track_quat('-Z','Y').to_euler();o.data.dof.focus_distance=(Vector((.62,-7.6,.12))-p).length;sc.render.filepath=f'/home/user/art/dolly/{i:03d}.png';bpy.ops.render.render(write_still=True)
    sys.exit()
t=time.time();sc.render.filepath=OUT;print('built',flush=True)
bpy.ops.render.render(write_still=True);print('render',time.time()-t)

