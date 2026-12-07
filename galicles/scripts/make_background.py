import random, math, numpy as np
from scipy.spatial import Voronoi
random.seed(5); np.random.seed(5)
W,H=1400,900
# jittered points: cells larger near top, elongated a bit horizontally
pts=[]
for _ in range(95):
    pts.append((random.uniform(0,W), random.uniform(0,H)))
P=np.array([(x+dx*W,y+dy*H) for x,y in pts for dx in (-1,0,1) for dy in (-1,0,1)])
P[:,1]*=1.0
vor=Voronoi(P)
def jag(a,b):
    (x0,y0),(x1,y1)=a,b; L=math.hypot(x1-x0,y1-y0); n=max(3,int(L/14))
    nx,ny=-(y1-y0)/L,(x1-x0)/L; out=[]
    for i in range(n+1):
        t=i/n; off=0 if i in (0,n) else random.gauss(0,2.4)+3.5*math.sin(t*math.pi)*random.choice((-1,1))*0.4
        out.append(f"{x0+(x1-x0)*t+nx*off:.1f},{y0+(y1-y0)*t+ny*off:.1f}")
    return "M"+"L".join(out)
core=[];halo=[]
for (i,j) in vor.ridge_vertices:
    if i<0 or j<0: continue
    a,b=vor.vertices[i],vor.vertices[j]
    mx,my=(a[0]+b[0])/2,(a[1]+b[1])/2
    if not (-60<mx<W+60 and -60<my<H+60): continue
    d=jag(a,b); op=random.uniform(.10,.28); w=random.uniform(.8,1.8)
    core.append(f'<path d="{d}" stroke-opacity="{op:.2f}" stroke-width="{w:.1f}"/>')
    halo.append(f'<path d="{d}" stroke-opacity="{op*0.35:.2f}" stroke-width="{w*4:.1f}"/>')
    # occasional secondary hairline crack branching off
    if random.random()<.25:
        t=random.uniform(.3,.7); sx,sy=a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t
        ang=math.atan2(b[1]-a[1],b[0]-a[0])+random.choice((-1,1))*random.uniform(.8,1.4); L=random.uniform(25,70)
        core.append(f'<path d="{jag((sx,sy),(sx+L*math.cos(ang),sy+L*math.sin(ang)))}" stroke-opacity="{op*0.6:.2f}" stroke-width=".7"/>')
# soft horizontal pressure streaks like in the photo
streaks=[]
for y in (180,560):
    for dy in (0,):
        streaks.append(f'<path d="M-50 {y} C 300 {y-30}, 700 {y+25}, 1450 {y-10}" stroke-width="{random.uniform(18,30):.0f}" stroke-opacity=".07"/>')
svg=(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
     '<filter id="b1"><feGaussianBlur stdDeviation="2.2"/></filter><filter id="b2"><feGaussianBlur stdDeviation="9"/></filter><filter id="b0"><feGaussianBlur stdDeviation=".35"/></filter>'
     f'<g fill="none" stroke="#e8f6ff" stroke-linecap="round" stroke-linejoin="round">'
     f'<g filter="url(#b2)">{"".join(streaks)}</g><g filter="url(#b1)">{"".join(halo)}</g><g filter="url(#b0)">{"".join(core)}</g></g></svg>')
open(__import__('sys').argv[1] if len(__import__('sys').argv) > 1 else 'bg_ice.svg','w').write(svg); print(len(svg))
