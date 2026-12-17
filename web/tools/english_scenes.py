# Redraws the Japanese written inside the story pictures (letters, graffiti, documents, signs) in English, as PNG masters in data_bin/redrawn/images/en; pack_images.py then makes the player's WebP.
# The words and the hand-drawn strokes come from data_bin/translation/art-scenes.json. Usage: python3 english_scenes.py <data_bin> <web> [picture ...]
import json,os,sys
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
import lettering as L
from lettering import SS,face,small,over,load,save
SRC,WEB=sys.argv[1:3]; ONLY=set(sys.argv[3:]); OUT=SRC+'/redrawn/images/en/'; os.makedirs(OUT,exist_ok=True)
T=json.load(open(SRC+'/translation/art-scenes.json',encoding='utf-8')); INDEX=json.load(open(WEB+'/data/images.json'))
SUP=L.SUP; MIN='/System/Library/Fonts/ヒラギノ明朝 ProN.ttc'
L.FACES.update({'stamp':('/System/Library/Fonts/Avenir Next Condensed.ttc',0,0),'hand':(SUP+'Bradley Hand Bold.ttf',0,0),'bodoni':(SUP+'Bodoni 72.ttc',2,0),'bolditalic':(SUP+'Times New Roman Bold Italic.ttf',0,0),'mincho':(MIN,2,0),'mincho3':(MIN,0,0),'times':(SUP+'Times New Roman.ttf',0,0),'timesbold':(SUP+'Times New Roman Bold.ttf',0,0),
 'sans':('/System/Library/Fonts/ヒラギノ角ゴシック W5.ttc',0,0),'sans3':('/System/Library/Fonts/ヒラギノ角ゴシック W3.ttc',0,0)})
art=lambda n: load(f'{SRC}/images/{INDEX[n]["f"][0][0]}')
pictures={}
def picture(f): pictures[f.__name__.upper()]=f; return f

def seg(shape,text,name,cap,cx,cy,angle=0,sq=1,shear=0,track=0,bold=0,drop=0):
    """Coverage, at SS times the resolution of a picture of `shape`, of one line of text whose middle is at cx, cy:
    squeezed by sq, slanted by shear (x moves by shear*height upwards), turned clockwise by `angle` degrees, then sloped by drop (y moves by drop*x) with the letters kept upright."""
    f=face(name,cap); w=int(f.getlength(text)+track*SS*cap*len(text))+int(cap*SS*4); h=int(cap*SS*4); im=Image.new('L',(w,h)); d=ImageDraw.Draw(im)
    x=cap*SS*2; base=h/2+cap*SS/2
    for c in text: d.text((x,base),c,font=f,fill=255,anchor='ls',stroke_width=round(bold*cap*SS)); x+=f.getlength(c)+track*cap*SS
    mid=(cap*SS*2+x-track*cap*SS)/2
    t=np.radians(angle); R=np.array([[np.cos(t),-np.sin(t)],[np.sin(t),np.cos(t)]]); M=np.array([[1,0],[drop,1]])@R@np.array([[1,-shear],[0,1]])@np.diag([sq,1]); Mi=np.linalg.inv(M)
    H,W=shape[0]*SS,shape[1]*SS; X0,Y0=cx*SS,cy*SS; r=int(max(w,h)*.75*max(1,sq))
    bx0,by0=max(0,int(X0-r)),max(0,int(Y0-r)); bx1,by1=min(W,int(X0+r)),min(H,int(Y0+r)); out=np.zeros((H,W),np.float32)
    # output pixel p -> source pixel Mi@(p-X0)+(mid,h/2)
    a,b,c=Mi[0,0],Mi[0,1],mid-Mi[0,0]*(X0-bx0)-Mi[0,1]*(Y0-by0); dd,e,g=Mi[1,0],Mi[1,1],h/2-Mi[1,0]*(X0-bx0)-Mi[1,1]*(Y0-by0)
    piece=im.transform((bx1-bx0,by1-by0),Image.AFFINE,(a,b,c,dd,e,g),Image.BILINEAR); out[by0:by1,bx0:bx1]=np.asarray(piece,np.float32)/255; return out

def fill_from(a,hole,keep=None):
    """Fills `hole` (bool) with the colour of the nearest pixel outside it that is allowed (keep), as for flat cel paint."""
    ok=~hole if keep is None else (~hole&keep); i=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True); b=a.copy(); b[hole]=a[i[0],i[1]][hole]; return b

def membrane(a,hole):
    """Fills `hole` with the smoothest surface that meets the picture around it (Laplace's equation), so gradients of light run straight through."""
    from scipy.sparse import lil_matrix,csr_matrix
    from scipy.sparse.linalg import spsolve
    H,W=hole.shape; ys,xs=np.nonzero(hole); idx=-np.ones((H,W),int); idx[ys,xs]=np.arange(len(ys)); n=len(ys)
    rows,cols,vals=[],[],[]; rhs=np.zeros((n,a.shape[2]))
    for dy,dx in ((0,1),(0,-1),(1,0),(-1,0)):
        y2=np.clip(ys+dy,0,H-1); x2=np.clip(xs+dx,0,W-1); inside=hole[y2,x2]
        rows+=list(np.arange(n)[inside]); cols+=list(idx[y2,x2][inside]); vals+=[-1]*int(inside.sum()); rhs[~inside]+=a[y2,x2][~inside]
    rows+=list(range(n)); cols+=list(range(n)); vals+=[4]*n
    M=csr_matrix((vals,(rows,cols)),shape=(n,n)); b=a.copy(); sol=spsolve(M.tocsc(),rhs); b[ys,xs]=sol.reshape(n,-1); return b

def smooth_from(a,hole,sigma):
    """Fills `hole` with a smooth surface through the pixels around it (normalised convolution)."""
    w=(~hole).astype(np.float32); b=a.copy()
    for s in (sigma,sigma*2,sigma*4):
        num=np.stack([nd.gaussian_filter(a[...,k]*w,s) for k in range(a.shape[2])],-1); den=nd.gaussian_filter(w,s)[...,None]
        ok=hole&(den[...,0]>1e-3); b[ok]=(num/np.maximum(den,1e-6))[ok]; hole=hole&~ok
    return b

def paint(a,cover,colour):
    """Lays colour (rgb or a picture of it) over a with coverage `cover`, keeping a's alpha."""
    c=np.broadcast_to(np.asarray(colour,np.float32),a.shape[:2]+(3,)); a[...,:3]=a[...,:3]*(1-cover[...,None])+c*cover[...,None]

def done(name,a,box):
    """Saves the picture, after checking that it differs from the original only inside box (x0,y0,x1,y1) or a mask."""
    o=art(name); d=np.abs(np.round(a)-o).max(2)>0
    if isinstance(box,np.ndarray): d&=~box
    else: x0,y0,x1,y1=box; d[y0:y1,x0:x1]=False
    assert not d.any(),f'{name}: changed outside {box}: {np.argwhere(d).min(0)[::-1]} {np.argwhere(d).max(0)[::-1] if d.any() else 0}'; save(a,OUT+INDEX[name]['f'][0][0]); thumb(name,a,o)

def thumb(name,new,old):
    """The album thumbnail of an event picture: where the picture changed, it is reduced again the way the game reduced it
    (a soft blur, then one sample every 5.7 pixels, fitted on the pictures and thumbnails as they are), with its colours matched to the old thumbnail."""
    s=THUMB.get(name,'S'+name)
    if s not in INDEX: return
    t=load(f'{SRC}/images/{INDEX[s]["f"][0][0]}'); v,u=np.mgrid[0:80,0:104]+.5; X=5.71*u+16.2; Y=5.74*v-1
    take=lambda a:np.stack([nd.map_coordinates(nd.gaussian_filter(a[...,k],2.3),[Y,X],order=1,mode='nearest') for k in range(3)],-1)
    was,now=take(old),take(new); inner=t[5:85,3:107,:3]; moved=nd.map_coordinates(nd.gaussian_filter((np.abs(new-old)[...,:3].max(2)>0).astype(np.float32),4),[Y,X],order=1)
    w=np.clip(moved*8,0,1)[...,None]; keep=w[...,0]<.01
    fit=[np.polyfit(was[...,k][keep],inner[...,k][keep],1) for k in range(3)]; now=np.stack([np.polyval(fit[k],now[...,k]) for k in range(3)],-1)
    t[5:85,3:107,:3]=np.clip(inner*(1-w)+now*w,0,255); save(t,OUT+INDEX[s]['f'][0][0])
THUMB={'EV112X':'SEV112','EV112':None}

@picture
def ev004():
    """The threat letter: heavy slanted Didone capitals (Bodoni Bold, sheared to the slant of the "EVA" in the art) on flat grey paper, each piece on its own slope like the Japanese."""
    a=art('EV004'); l=a[...,:3].mean(2); lab,n=nd.label(l<120); boxes=nd.find_objects(lab); low=nd.minimum(l,lab,range(1,n+1))
    ink=np.isin(lab,[i+1 for i,s in enumerate(boxes) if low[i]<10 and s[0].start>=55 and s[0].stop<=320 and s[1].start>=100 and s[1].stop<=515 and s[0].stop-s[0].start<90])
    hole=nd.binary_dilation(ink,iterations=2); a=fill_from(a,hole,l>140)
    spans=[(226,350,86,10.5,22),(172,327,186,15,40),(346,505,209,3,40),(116,280,255,16.5,40),(308,480,287,5,40)]  # left, right, middle height, slope, tallest capitals
    big=0
    for t,(x0,x1,y,r,c) in zip(T['EV004'],spans):
        t=t.replace(' ','  '); c=min(c,(x1-x0)/((L.measure(t,'bodoni',1)+.06*len(t))*.7+.36)); big=big+seg(a.shape,t,'bodoni',c,(x0+x1)/2,y,0,.7,.36,.06,bold=.012,drop=np.tan(np.radians(r)))
    cover=nd.gaussian_filter(np.clip(small(big),0,1),.45)
    paint(a,cover,(0,0,0)); done('EV004',a,(100,55,530,320))

def blades(shape,strokes,rough=.0,seed=0):
    """Coverage, at SS times the resolution, of painted strokes: each a polyline of (x, y, width) that starts blunt, swells and ends in a point."""
    H,W=shape[0]*SS,shape[1]*SS; im=Image.new('L',(W,H)); d=ImageDraw.Draw(im); rng=np.random.default_rng(seed)
    for pts in strokes:
        p=np.asarray(pts,np.float32); seg=np.hypot(*np.diff(p[:,:2],axis=0).T); L=np.concatenate([[0],np.cumsum(seg)]); n=max(2,int(L[-1]*SS/1.5))
        t=np.linspace(0,L[-1],n); x=np.interp(t,L,p[:,0]); y=np.interp(t,L,p[:,1]); w=np.interp(t,L,p[:,2]); u=t/L[-1]
        r=w*np.clip(.6+4*u,0,1)*np.clip((1-u)/.35,0,1)**.7/2*(1+rough*rng.standard_normal(n).cumsum()/np.sqrt(n)*3)
        for X,Y,R in zip(x*SS,y*SS,np.maximum(r,0)*SS): d.ellipse((X-R,Y-R,X+R,Y+R),fill=255)
    return np.asarray(im,np.float32)/255

@picture
def ev005():
    """Graffiti in red paint on a riveted wall, half in a beam of light. The red paint hardly changes the red channel, which still shows the wall
    with its grain, seams, rivets and light; green and blue are put back from the wall's own colour around the paint. The English is painted
    with the old paint's darkening, measured against the brightness of the wall, and the same soft shadow around the strokes."""
    A=art('EV005'); a=A[...,:3]; R=a[...,0]; red=R-(a[...,1]+a[...,2])/2; ex=red-smooth_from(red[...,None],red>-2,6)[...,0]
    old=ex>2.5; hole=nd.binary_dilation(old,iterations=2); core=nd.binary_erosion(ex>8,iterations=1)
    k=np.clip(ex/np.maximum(smooth_from(np.where(core,ex,0)[...,None],~core,4)[...,0],8),0,1)*hole; G=nd.gaussian_filter(old.astype(np.float32),4)
    zone=nd.binary_dilation(old,iterations=12); bg=smooth_from(R[...,None],zone,8)[...,0]; ring=nd.binary_dilation(old,iterations=10)
    X=np.stack([k[ring],G[ring],np.ones(ring.sum())],1); fr=np.linalg.lstsq(X,R[ring]/bg[ring]-1,rcond=None)[0]  # what the paint and its shadow do to red
    wallR=R/(1+fr[0]*k+fr[1]*G); edge=hole&~nd.binary_erosion(old,iterations=2); line=edge&~seams(a.shape[:2],SEAMS5,2)&(np.abs(wallR-nd.median_filter(wallR,5))>2.5); wallR[line]=nd.median_filter(wallR,5)[line]  # the paint leaves a faint line along its edge
    tint=membrane(np.stack([a[...,1]/np.maximum(R,1),a[...,2]/np.maximum(R,1)],-1),hole); wall=np.stack([wallR,wallR*tint[...,0],wallR*tint[...,1]],-1)
    shade=1+fr[1]*G; m=a[core]/np.maximum(wall[core]*shade[core][:,None],1); lum=wall[core].mean(1)  # how dark the old paint made each channel, against the brightness of the wall
    edges=np.percentile(lum,np.linspace(0,100,9)); mid=(edges[1:]+edges[:-1])/2; curve=np.array([np.median(m[(lum>=lo)&(lum<=hi)],0) for lo,hi in zip(edges,edges[1:])])
    G5=T['EV005']['strokes']; rng=np.random.default_rng(5); strokes=[]
    for (x0,x1,y0,h,slope),line in zip(T_EV005_LINES,T['EV005']['lines']):
        h=min(h,(x1-x0)/sum(G5[c][0]*NARROW+.12 for c in line)); gap=.12*h; x=x0
        for ch in line:
            g=G5[ch]; kk=h*(1+.07*rng.standard_normal()); tilt=np.radians(3*rng.standard_normal()-4); yb=y0+slope*(x-x0)+2*rng.standard_normal()
            for st in g[1:]:
                pts=[]
                for px,py in st:
                    X_=px*kk*NARROW; Y_=(py-1)*kk; X_,Y_=X_*np.cos(tilt)-Y_*np.sin(tilt),X_*np.sin(tilt)+Y_*np.cos(tilt); pts.append((x+X_+rng.normal(0,.6),yb+Y_+rng.normal(0,.6),WIDTH5*(1.5 if ch=='.' else 1)))
                strokes.append(pts)
            x+=g[0]*kk*NARROW+gap
    new=nd.gaussian_filter(np.clip(small(blades(a.shape,strokes,.05)),0,1),.5); lumw=wall.mean(2)
    mm=np.stack([np.interp(lumw,mid,curve[:,c]) for c in range(3)],-1); sh=1+fr[1]*nd.gaussian_filter((new>.5).astype(np.float32),4)
    out=A.copy(); out[...,:3]=wall*(1-new[...,None]+new[...,None]*mm)*sh[...,None]
    changed=nd.binary_dilation(old|(new>0),iterations=14); out[...,:3]=np.where(changed[...,None],out[...,:3],a); done('EV005',out,changed)
SEAMS5=[(257.2,0,265,447),(437.2,0,498.6,447),(104.7,0,55,447),(0,233.8,639,186.4),(0,396.5,639,387.6),(0,73.6,639,3.6)]  # the joints between the wall panels, fitted
def seams(shape,lines,r):
    y,x=np.mgrid[:shape[0],:shape[1]]; m=np.zeros(shape,bool)
    for x0,y0,x1,y1 in lines: dx,dy=x1-x0,y1-y0; m|=np.abs((x-x0)*dy-(y-y0)*dx)/np.hypot(dx,dy)<=r+1  # the line and the light edge beside it
    return m
WIDTH5=9; NARROW=.6  # the old strokes are 8 to 10 pixels at their thickest; the letters are tall and narrow
T_EV005_LINES=[(118,584,120,48,-.12),(104,524,198,60,-.12),(146,412,268,64,-.1),(196,456,334,60,-.08),(268,628,410,68,-.12)]  # left, right, baseline, tallest capitals, slope of the line

def grain(a,hole,box,seed=0):
    """Fine noise with the strength of the paper's own grain around the hole, so a smooth fill does not look flat."""
    x0,y0,x1,y1=box; p=a[y0:y1,x0:x1,:3]; hf=p-np.stack([nd.gaussian_filter(p[...,k],1.5) for k in range(3)],-1); far=~nd.binary_dilation(hole,iterations=6)[y0:y1,x0:x1]
    sd=np.median(np.abs(hf[far]),0)*1.48  # robust: edges of lines and letters do not count
    n=nd.gaussian_filter(np.random.default_rng(seed).standard_normal(a.shape[:2]),.6); n/=n.std(); return n[...,None]*sd

@picture
def ev056():
    """The caption in pen on the white border of a photo: "2006" stays, the Japanese after it becomes English in a hand like it,
    with the same dark brown ink and the light rim that sharpening left round every line."""
    a=art('EV056'); box=(215,322,300,366); x0,y0,x1,y1=box; l=a[...,:3].mean(2); paper=nd.median_filter(l,9)
    ink=np.zeros(l.shape,bool); ink[y0:y1,x0:x1]=(np.abs(l-paper)>10)[y0:y1,x0:x1]; hole=nd.binary_dilation(ink,iterations=2)
    a[...,:3]=np.where(hole[...,None],smooth_from(a[...,:3],hole,2)+grain(a,hole,box),a[...,:3])
    big=seg(a.shape,T['EV056'],'hand',12.5,284,346.5,7.5,.93); c=nd.gaussian_filter(np.clip(small(big),0,1),.45); c=c+.35*(c-nd.gaussian_filter(c,1.2))
    paint(a,c,(25,8,1)); done('EV056',a,(200,315,365,385))

def unletter(a,box,thr=15,grow=2,within=None):
    """Takes light lettering off a dark sign inside box: the letters are found against the sign behind them (a grey opening)
    and filled with the smoothest surface that meets the sign around them."""
    x0,y0,x1,y1=box; l=a[...,:3].mean(2); bg=nd.grey_dilation(nd.grey_erosion(l,7),7); txt=np.zeros(l.shape,bool); txt[y0:y1,x0:x1]=(l-bg>thr)[y0:y1,x0:x1]
    hole=nd.binary_dilation(txt,iterations=grow); hole[:y0-1]=hole[y1+1:]=False; hole[:,:x0-1]=hole[:,x1+1:]=False
    if within is not None: hole&=within
    ink=np.percentile(a[...,:3][txt],98,axis=0); a[...,:3]=membrane(a[...,:3],hole) if within is None else np.where(hole[...,None],smooth_from(a[...,:3],hole|~within,1.5),a[...,:3]); return ink

def sign(a,ink,text,x,y,cap,width,align='l',name='gothic',soft=.5,sq=.92,clip=None,bold=.02):
    c,q=L.fit(text,name,cap,width,sq,.7); m=nd.gaussian_filter(np.clip(small(L.mask(a.shape[1::-1],[(text,x,y,name,c,q,align,0)],bold)),0,1),soft); paint(a,m if clip is None else m*clip,ink)

@picture
def bg_01():
    """A hospital corridor with two signs, the left one partly washed out by light. The words are set in the signs' own plain gothic."""
    a=art('BG_01'); t=T['BG_01']
    y,x=np.mgrid[:448,:640]; edge=163.7-(x-241.8)*.33-y  # the black head of the left sign ends in a slant where the light falls on it
    dark=(edge>1.2)&(y>140)&(x>241); band=np.clip(edge-.3,0,1)*(y>140)
    ink=unletter(a,(242,140,320,164),within=dark); sign(a,ink,t['header'],249,154.5,8,90,clip=band)
    ink=unletter(a,(257,165,301,180),thr=4); sign(a,ink,t['faint'],263,177,8,40,soft=.7)
    ink=unletter(a,(326,165,381,177)); sign(a,ink,t['ward'],377,176.5,8.5,50,'r')
    ink=unletter(a,(310,185,394,223)); sign(a,ink,t['radiology'],314,199.5,8.5,74); sign(a,ink,t['xray'],314,216,8.5,74)
    ink=unletter(a,(438,161,483,181)); sign(a,ink,t['smoking'],480,176.5,8.5,37,'r')
    done('BG_01',a,(240,135,490,225))

@picture
def ins_p009():
    """A plan on paper, filmed at a slant: the old lines come off the paper, the English goes on at the same slant in Times Bold with the
    picture's soft edge, light rim and the blue channel's offset, and the red TOP SECRET stamp is laid back over everything as it was."""
    A=art('INS_P009'); a=A[...,:3]; l=a.mean(2); red=a[...,0]-a[...,1]; t=np.radians(16.35); c=np.array([320,224.])
    y,x=np.mgrid[:448,:640].astype(np.float32); xr=np.cos(t)*(x-c[0])-np.sin(t)*(y-c[1])+c[0]; yr=np.sin(t)*(x-c[0])+np.cos(t)*(y-c[1])+c[1]  # along and across the lines
    img=lambda u,v:(np.cos(t)*(u-c[0])+np.sin(t)*(v-c[1])+c[0],-np.sin(t)*(u-c[0])+np.cos(t)*(v-c[1])+c[1])
    paper=nd.grey_erosion(nd.grey_dilation(l,21),21); rule=(yr>178)&(yr<193)&(xr>95)&(xr<541)
    text=(paper-l>22)&(red<35)&(yr>84)&(yr<292)&(xr>85)&(xr<560)&~rule; hole=nd.binary_dilation(text,iterations=4)&~rule&(yr<298)
    inbox=(x>=418)&(x<=542)&(y>=160)&(y<=275); stamp=(red>25)&inbox; lab,n=nd.label(stamp,np.ones((3,3))); stamp=np.isin(lab,1+np.nonzero(nd.sum(stamp,lab,range(1,n+1))>=12)[0])
    dirty=stamp&(a[...,0]<95)&nd.binary_dilation(text,iterations=2); stamp&=~dirty; text|=dirty; hole=(hole|dirty)&~stamp  # where the old lines crossed the stamp
    wall=membrane(a,hole|stamp); wall=np.where((hole|stamp)[...,None],wall+grain(A,hole|stamp,(60,60,600,330)),a)
    L._fonts.clear(); sc=nd.gaussian_filter(small(seg(a.shape,'TOP SECRET','stamp',25.5,481.3,219.9,-41.9,.81)),.7)  # the stamp's letters, for where the old lines covered them
    deep=np.median((a/np.maximum(wall,1))[stamp&(red>60)],0); ratio=np.where(stamp[...,None],a/np.maximum(wall,1),1)  # how much the stamp darkens the paper
    under=text&inbox&(sc>.05); ratio=np.where(under[...,None],1-sc[...,None]*(1-deep),ratio)
    rows=[(T['INS_P009'][0],316,173,'timesbold',58,412,.03),(T['INS_P009'][1],118,242,'timesbold',18,385,.012),(T['INS_P009'][2],118,272,'timesbold',18,345,.012)]  # the lines below run just under the edge of the stamp, as the Japanese did
    big=0
    for text_,u,v,name,cap,width,bold in rows:
        cap,sq=L.fit(text_,name,cap,width,.9,.68); u=u if cap>30 else u+L.measure(text_,name,cap,sq)/2; X,Y=img(u,v-cap/2); big=big+seg(a.shape,text_,name,cap,X,Y,-16.35,sq,bold=bold)
    cv=nd.gaussian_filter(np.clip(small(big),0,1),.6); cb=nd.shift(cv,(0.5,.35),order=1); out=wall.copy()
    for k,cc in enumerate((cv,cv,cb)):
        cc=cc+.1*(cc-nd.gaussian_filter(cc,1.5)); out[...,k]=out[...,k]*(1-cc)+(8,3,0)[k]*cc
    out=np.clip(out*ratio,0,255); A[...,:3]=out; done('INS_P009',A,(40,20,620,360))

if __name__=='__main__':
    for n,f in pictures.items():
        if not ONLY or n in ONLY: f(); print(n)
