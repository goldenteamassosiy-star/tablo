"""Posed footballers from the CC0 MakeHuman base mesh, rig and weights."""
import json, numpy as np
D='/home/user/art/mhrepo/makehuman/data/'
V=[];F=[];FG=[];g=''
for l in open('/home/user/art/mh/base.obj'):
    p=l.split()
    if not p: continue
    if p[0]=='v': V.append([float(x) for x in p[1:4]])
    elif p[0]=='g': g=p[1]
    elif p[0]=='f': F.append([int(x.split('/')[0])-1 for x in p[1:]]); FG.append(g)
V=np.array(V)
def target(n,k=1):
    for l in open(D+'targets/macrodetails/'+n+'.target'):
        if l[0]=='#': continue
        p=l.split()
        if len(p)==4: V[int(p[0])]+=k*np.array([float(x) for x in p[1:]])
target('caucasian-male-young',.5);target('asian-male-young',.5);target('universal-male-young-averagemuscle-averageweight',.6);target('universal-male-young-maxmuscle-averageweight',.4)
S=json.load(open(D+'rigs/default.mhskel'));W=json.load(open(D+'rigs/default_weights.mhw'))['weights']
B=S['bones'];names=[]
def order(n):
    if n in names: return
    if B[n]['parent']: order(B[n]['parent'])
    names.append(n)
for n in B: order(n)
ix={n:i for i,n in enumerate(names)}
WM=np.zeros((len(V),len(names)))
for n,vs in W.items():
    for v,w in vs: WM[v,ix[n]]=w
WM/=np.maximum(WM.sum(1,keepdims=True),1e-9)
J={n:V[S['joints'][B[n]['head']]].mean(0) for n in names}
def rot(ax,deg):
    a=np.radians(deg);c,s=np.cos(a),np.sin(a)
    return {'x':np.array([[1,0,0],[0,c,-s],[0,s,c]]),'y':np.array([[c,0,s],[0,1,0],[-s,0,c]]),'z':np.array([[c,-s,0],[s,c,0],[0,0,1]])}[ax]
def skin(verts,joints,pose):
    G={}
    for n in names:
        R=np.eye(3)
        for ax,d in pose.get(n,()): R=rot(ax,d)@R
        L=np.eye(4);L[:3,:3]=R;L[:3,3]=joints[n]-R@joints[n]
        p=B[n]['parent'];G[n]=(G[p]@L) if p else L
    M=np.array([G[n] for n in names]);T=np.einsum('vb,bij->vij',WM,M)
    out=np.einsum('vij,vj->vi',T[:,:3,:3],verts)+T[:,:3,3]
    return out,{n:G[n][:3,:3]@joints[n]+G[n][:3,3] for n in names}
# neutral stance: arms hanging straight, so swings are simple x rotations
def armdeg(s):
    a,b=J['upperarm01.'+s],J['wrist.'+s];return np.degrees(np.arctan2(b[1]-a[1],abs(b[0]-a[0])))
aL=armdeg('L');d=-(84+aL)
fing={f'finger{i}-{j}.{s}':[('z',(-1 if s=='L' else 1)*28)] for i in range(2,6) for j in(1,2,3) for s in'LR'}
fing={k:v for k,v in fing.items() if k in B}
N,NJ=skin(V,J,{'upperarm01.L':[('z',d)],'upperarm01.R':[('z',-d)],**fing})
dom=np.array([names[i] for i in WM.argmax(1)])
y=N[:,1];top=y[[i for f,q in zip(F,FG) if q=='body' for i in f]].max();knee=NJ['lowerleg01.L'][1];hip=NJ['upperleg01.L'][1];neck=NJ['neck01'][1];elbow=NJ['lowerarm01.L'][1];ank=NJ['foot.L'][1]
arm=np.array([n.startswith(('upperarm','lowerarm','wrist','meta','finger')) for n in dom])
leg=np.array([n.startswith(('upperleg','lowerleg','foot','toe')) for n in dom])
headb=np.array([n.startswith(('head','neck')) or n in('jaw',) for n in dom])
shoulder=NJ['upperarm01.L'][1]
slv=elbow+(shoulder-elbow)*.22; hem=hip-.45; sh=knee+(hip-knee)*.24
R={}
R['shirt']=(~arm&~leg|(leg&(y>hem)))&(y>hem)&(y<neck+.12)&~(headb&(y>neck+.35))|(arm&(y>slv)&np.array([n.startswith('upperarm') for n in dom]))
R['shorts']=((~arm)&(y>sh)&(y<hip+1.3))
R['socks']=leg&(y<knee-.35)&(y>ank-.55)
R['boots']=leg&(y<ank+.12)
eye=J['eye.L'][1] if 'eye.L' in J else top-1.1
R['hair']=(y>eye+.1)&(~arm)&(((y-eye)>1.0*np.clip((N[:,2]-np.median(N[headb][:,2]))/.8,-1.2,.62)+.02))
body=[f for f,q in zip(F,FG) if q=='body'];eyes=[f for f,q in zip(F,FG) if q in('helper-l-eye','helper-r-eye')]
def normals(v,faces):
    n=np.zeros_like(v)
    for f in faces:
        a=np.cross(v[f[1]]-v[f[0]],v[f[-1]]-v[f[0]])
        for i in f:n[i]+=a
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
rng=np.random.default_rng(4)
def offs(k):
    if k=='shirt':
        t=np.clip((shoulder-y)/(shoulder-hem),0,1);o=.13+.30*t;o=np.where(arm,.13+.24*np.clip((shoulder-y)/(shoulder-slv),0,1),o)
        return o
    if k=='shorts': return .16+.42*np.clip((hip+1-y)/(hip+1-sh),0,1)
    if k=='hair': return np.where(R['hair'],.02+.11*np.clip((y-eye-.35)/.9,0,1),0)+.018*np.sin(N[:,0]*23)*np.sin(N[:,2]*19+y*17)
    return np.full(len(y),{'socks':.09,'boots':.14,'hair':.10}[k])
def footballer(pose):
    """returns parts {name:(verts,faces,rest)}, metres, z up, facing -y, lowest boot at z=0"""
    P,PJ=skin(N,NJ,pose);nn=normals(P,body);out={}
    def pack(v,faces):
        u=sorted({i for f in faces for i in f});m={a:b for b,a in enumerate(u)};q=v[u]
        return np.stack([q[:,0],-q[:,2],q[:,1]],1)*.1,[[m[i] for i in f] for f in faces],np.stack([N[u,0],-N[u,2],N[u,1]],1)*.1
    hid=R['shirt']&(y>hem+.3)&(y<neck-.2)&~arm
    out['skin']=pack(P,[f for f in body if not all(hid[i] for i in f)]);out['eyes']=pack(P,eyes)
    for k in R:
        o=offs(k)
        if k in('shirt','shorts'):   # soft folds
            q=N*1.0;w=np.sin(q[:,1]*3.1+2.2*np.sin(q[:,0]*1.7+q[:,2]))*np.sin(q[:,0]*2.3-q[:,1]*1.1+1.3*q[:,2]);o=o+.055*w*np.clip(o/.25,0,1.5)
        out[k]=pack(P+nn*o[:,None],[f for f in body if all(R[k][i] for i in f)])
    lo=min(out['boots'][0][:,2].min(),out['skin'][0][:,2].min())
    for k in out:
        v,f,r=out[k];out[k]=(v-np.array([0,0,lo]),f,r)
    return out
def P(lh,lk,rh,rk,la,le,ra,re,lean=12,twist=10,head=0,lout=8,rout=8,lf=0,rf=0,habd=(0,0)):
    """hip flex (+fwd), knee flex, arm swing (+fwd), elbow flex, degrees"""
    sp={f'spine0{i}':[('x',lean/5),('y',twist/5)] for i in range(1,6)}
    return {**sp,'neck02':[('x',-lean*.5),('y',-twist*.8+head)],
     'upperleg01.L':[('z',habd[0]),('x',-lh)],'upperleg01.R':[('z',-habd[1]),('x',-rh)],'lowerleg01.L':[('x',lk)],'lowerleg01.R':[('x',rk)],
     'foot.L':[('x',lf)],'foot.R':[('x',rf)],
     'upperarm01.L':[('x',-la),('z',lout)],'upperarm01.R':[('x',-ra),('z',-rout)],'lowerarm01.L':[('x',-le)],'lowerarm01.R':[('x',-re)]}
POSES={'sprint':P(62,72,-24,38,-38,82,46,95,16,14,0,14,14,-4,34),
 'sprint2':P(-28,58,55,58,48,95,-40,78,18,-14,10,16,16,34,-4),
 'dribble':P(48,58,-18,22,-40,48,14,52,16,14,-6,42,44,-2,26),
 'jog':P(30,42,-14,32,-22,72,28,78,8,8,20,12,12,0,18),
 'ready':P(24,38,18,34,14,45,8,50,18,0,15,30,30,10,12,(9,9)),
 'stand':P(5,8,2,4,4,18,2,22,3,4,25,10,10,0,0,(5,5))}

if __name__=='__main__':
    print('eye',eye,'top',top,'neck',neck,'hairverts',R['hair'].sum(),'y',y[R['hair']].min(),y[R['hair']].max());print({n:int((R['hair']&(dom==n)).sum()) for n in set(dom[R['hair']])})
