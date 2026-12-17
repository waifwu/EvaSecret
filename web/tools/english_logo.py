# English lettering for the title screens, result badge, opening and eyecatch.
# The original SECRET OF sits behind the three tall strokes of EVANGELION.
# Pictures go to data_bin/redrawn as PNG masters; pack_images.py then makes the player's WebP.
# Usage: python3 english_logo.py <data_bin> <web>     Needs Pillow, numpy, scipy and ffmpeg.
import os,shutil,subprocess,sys,tempfile
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage as nd,optimize
from lettering import SS,small,over,mask,measure as text_width,grow,load,save
SRC,WEB=sys.argv[1:3]; IMG=SRC+'/images/'; OUT=SRC+'/redrawn/images/en/'; MOV=WEB+'/assets/movie/'
FF=shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg'; TMP=tempfile.mkdtemp(); os.makedirs(OUT,exist_ok=True); os.makedirs(MOV+'en/logo_op',exist_ok=True)

# ---- the new lettering, in the pixels of TITLE_BG ----
# Coordinates in TITLE_BG. The left strokes lean in from the left, the right
# strokes from the right. Each contour after the first cuts out a counter.
GLYPHS = [
    # E, V, A, N
    [[(88,113),(150,130),(179,128),(173,139),(154,141),(160,151),
      (180,149),(175,158),(164,160),(169,171),(186,168),(193,179),
      (118,197),(135,176),(155,173),(141,141),(104,135)]],
    [[(178,57),(200,81),(208,153),(221,125),(238,111),(204,189),(176,62)]],
    [[(214,185),(244,118),(256,125),(264,179),(258,206),(250,166),
      (234,167),(228,179)], [(238,157),(246,136),(249,156)]],
    [[(269,193),(269,124),(280,117),(305,158),(304,52),(306,48),
      (326,59),(311,208),(280,141),(280,179)]],
    # G, E, L
    [[(329,139),(344,126),(378,118),(367,138),(356,142),(362,130),
      (346,135),(340,141),(332,168),(338,174),(351,167),(354,156),
      (340,158),(347,148),(368,145),(361,173),(331,188),(319,175)]],
    [[(383,125),(423,113),(412,128),(394,132),(389,146),(409,143),
      (399,154),(386,156),(380,175),(401,165),(392,181),(356,216),
      (365,189)]],
    [[(423,128),(443,114),(414,173),(433,167),(425,179),(395,191)]],
    # I, O, N
    [[(476,78),(505,64),(438,190),(418,210)]],
    [[(478,139),(496,124),(513,121),(518,133),(493,169),
      (471,182),(456,176),(458,167)],
     [(486,141),(500,133),(504,134),(484,164),(469,171)]],
    [[(484,194),(528,125),(540,117),(532,155),(552,139),(558,140),
      (512,184),(520,154),(501,181)]],
]

def typeset(A,size,text,x,y,cap,width,track=0,bold=None):
    sx,sy,tx,ty=A
    stretch=width*sx/text_width(text,'serif',cap*sy,track=track*sx)
    return mask(size,[(text,x*sx+tx,y*sy+ty,'serif',cap*sy,stretch,'c',track*sx)],bold)

def draw(A,size):
    sx,sy,tx,ty=A
    im=Image.new('L',tuple(v*SS for v in size))
    pen=ImageDraw.Draw(im)
    for glyph in GLYPHS:
        for i,outline in enumerate(glyph):
            pen.polygon([((sx*x+tx)*SS,(sy*y+ty)*SS) for x,y in outline],fill=0 if i else 255)
    neon=typeset(A,size,'NEON',255,106,25,88,.8,.018)
    neon+=typeset(A,size,'GENESIS',383,106,25,114,.8,.018)
    return np.asarray(im,dtype=np.float32)/255,neon

# ---- the old logo, found in TITLE_BG ----
REF=load(IMG+'TITLE_BG.png'); r,g,b=(REF[...,i] for i in range(3)); LUM=REF[...,:3].mean(2); Y,X=np.mgrid[:448,:640]
KATA=np.clip((r-np.minimum(g,b)-60)/100,0,1)                                              # the katakana
KANJI=np.clip((LUM-170)/40,0,1)*(np.abs(r-b)<14)*((Y>72)&(Y<112)&(X>215)&(X<425))           # 新世紀
SERIF=((b>r+15)&(LUM<110)&(Y>118)&(Y<172)&(X>95)&(X<560)).astype(np.float32)               # the serif EVANGELION behind
SUB=((g>.72*r)&(LUM>70)&(Y>214)&(Y<248)&(X>160)&(X<480)).astype(np.float32)                 # the line below
dark=(LUM<36)&(Y<72)&(X>110)&(X<530); lab,n=nd.label(dark); big_=np.isin(lab,[i+1 for i,o in enumerate(nd.find_objects(lab)) if o[0].start>=20 and (lab[o]==i+1).sum()>30])
big_=nd.binary_dilation(big_,iterations=2)&(LUM<40)
SECRET=np.clip((60-LUM)/30,0,1)*big_*(KATA<.1)                                             # the dark fill of SECRET OF
OLD=np.maximum.reduce([KATA,KANJI,SERIF,SUB])
BAND=69          # rows of TITLE_BG above which everything but the old spikes is kept
AFFINE={'TITLE_BG':(1,1,0,0),'TITLE_02':(1.09569,1.02334,-28.362,59.817),'RS02':(.589145,.555648,-46.384,-9.689),'TITLE_DM':(1.10222,1.02305,-34.284,42.445),
        'OP':(1,.93339,3,103.583),'INS':(1.23577,1.15060,-68.393,73.290)}   # where each picture has the logo, found by matching its edges with TITLE_BG
_rs=AFFINE['RS02']; SECSIL=(nd.map_coordinates(load(IMG+'RS02.png')[...,3]/255,[Y*_rs[1]+_rs[3],X*_rs[0]+_rs[2]],order=1)>.5)&(Y<=BAND+1)&(KATA<.1)  # SECRET OF with its tube
FIX=np.zeros((448,640),bool)   # bits of the old outline caught beside SECRET OF: under the F, in the F, in the S. Drawn again there.
for x0,y0,x1,y1 in ((480,55,518,74),(479,35,491,44),(138,50,161,63)): FIX[y0:y1,x0:x1]=True
SECRET=SECRET*nd.binary_dilation(SECSIL,iterations=1); FIX&=nd.distance_transform_edt(SECRET<.5)>4.5; SECSIL&=~FIX   # dark counters are not letters
def warp(a,A,size):
    sx,sy,tx,ty=A; W,H=size; y,x=np.mgrid[:H,:W]; return nd.map_coordinates(a,[(y-ty)/sy,(x-tx)/sx],order=1,cval=0)
def up(a): return (nd.zoom(a,SS,order=1)>.5).astype(np.float32)
RAMP=np.array([[50,220,209,0],[100,220,207,0],[120,220,196,0],[140,220,163,0],[146,220,142,32],[158,208,86,60],[170,194,9,72],[182,204,60,77],[194,217,112,83],[212,220,185,80]],float)
TUBE=np.array([[0,118,118,126],[.6,118,118,126],[.75,135,137,142],[1.25,155,160,163],[1.75,152,158,160],[2.25,133,142,145],[2.75,112,123,126],[3.25,89,102,106],[3.75,68,83,86],[4.25,50,60,63],[5,40,47,49]],float)
def ring(base,big,prof,scale,reach=(4,4.75)):
    """Paints the band around a large mask, its colour by distance (in TITLE_BG pixels) from the letters."""
    d=nd.distance_transform_edt(big<.5)/SS/scale; col=np.stack([np.interp(d,prof[:,0],prof[:,c]) for c in (1,2,3)],-1)
    cov=np.clip((reach[1]-d)/(reach[1]-reach[0]),0,1); h,w=big.shape
    col=(col*cov[...,None]).reshape(h//SS,SS,w//SS,SS,3).mean((1,3)); cov=small(cov); over(base,cov,col/np.maximum(cov,1e-6)[...,None])
def rows(A,H,table):
    sx,sy,tx,ty=A; yc=(np.arange(H)-ty)/sy; return np.stack([np.interp(yc,table[:,0],table[:,c]) for c in (1,2,3)],1)[:,None,:]

def keyline(layer,big,r,colour):
    """A fine ink line separating the face from the silver edge."""
    over(layer,grow(big,r),colour)

def caption(layer,A):
    H,W=layer.shape[:2]
    sx,sy,tx,ty=A
    sub=typeset(A,(W,H),'—  SECRET OF EVANGELION  —',320,237.5,12.4,290,1.65,.018)
    if A==AFFINE['TITLE_02']:
        keyline(layer,sub,1.3,(12,5,4))
        colour=(225,225,213)
    else:
        u=(np.arange(W)-tx)/sx
        tones=np.array([[175,180,196,167],[255,207,185,154],[310,217,184,113],[390,209,205,145],[465,205,209,161]])
        colour=np.stack([np.interp(u,tones[:,0],tones[:,c]) for c in (1,2,3)],1)
        if A==AFFINE['OP']: colour=colour*1.15
        if A==AFFINE['RS02']: colour=colour*.64
    over(layer,small(sub),colour)

def logo(A,size,look=None):
    """Silver rim shared by the four overlapping layers of the title."""
    W,H=size; s=(A[0]+A[1])/2
    hb,nb=draw(A,size)
    sec=up(warp(SECRET,A,size))
    serif=typeset(A,size,'EVANGELION',323,157,35,417,0,.01)
    L=np.zeros((H,W,4),np.float32)
    ring(L,np.maximum.reduce([hb,nb,sec,serif]),TUBE,s)
    over(L,small(sec),(30,27,28))
    over(L,small(serif),(24,22,48))
    keyline(L,hb,1.2*s,(33,23,39))
    over(L,small(hb),rows(A,H,RAMP))
    keyline(L,nb,1.2*s,(48,40,49))
    over(L,small(nb),(218,218,218))
    if look is not None: L[...,:3]=np.clip(np.concatenate([L[...,:3],np.ones((H,W,1))],2)@look,0,255)
    caption(L,A)
    return L,hb,nb
def keep(A,size,hb,nb):
    """Where the original picture stays: the rows of SECRET OF, except under the new strokes and their tube, and where an old stroke had no new one over it."""
    s=(A[0]+A[1])/2; grow=lambda m,r: nd.distance_transform_edt(~m)<=r
    new=grow(small(np.maximum(hb,nb))>.5,4.9*s); old=grow(warp(OLD,A,size)>.5,5.4*s); band=warp((Y<=BAND).astype(np.float32),A,size)>.5
    sec=nd.binary_dilation(warp(SECSIL.astype(np.float32),A,size)>.5,iterations=max(1,round(s)))
    return nd.gaussian_filter((band&sec&~new&~(old&~new)&~(warp(FIX.astype(np.float32),A,size)>.5)).astype(np.float32),.5)*band
def colours(A,img):
    """A colour change from TITLE_BG's logo to this picture's, fitted on the strokes and tubes of the old logo."""
    size=img.shape[1],img.shape[0]; inside=warp(nd.binary_erosion(nd.binary_dilation(OLD>.5,iterations=3)|(SECRET>.5),iterations=1).astype(np.float32),A,size)>.9
    ref=np.stack([warp(REF[...,c],A,size) for c in range(3)],2)
    if img.shape[2]==4: inside&=img[...,3]>250
    Xm=np.concatenate([ref[inside],np.ones((inside.sum(),1))],1); return np.linalg.lstsq(Xm,img[inside][:,:3],rcond=None)[0]
def finish(base,orig,A,look=None):
    """Lays the new logo over a cleaned background and puts SECRET OF back from the original."""
    size=base.shape[1],base.shape[0]; L,hb,nb=logo(A,size,look); over(base,L[...,3]/255,L[...,:3]); w=keep(A,size,hb,nb)[...,None]
    base[:]=base*(1-w)+orig*w; return base,L

# ---- backgrounds without the old logo ----
def fill(V,known,levels=7):
    """Fills the unknown pixels smoothly from the known ones (a push-pull pyramid)."""
    P=[(V*known[...,None],known.astype(np.float32))]
    for _ in range(levels): v,w=P[-1]; P.append((nd.gaussian_filter(v,(1,1,0))[::2,::2],nd.gaussian_filter(w,1)[::2,::2]))
    est=P[-1][0]/np.maximum(P[-1][1],1e-6)[...,None]
    for v,w in reversed(P[:-1]):
        u=nd.zoom(est,(v.shape[0]/est.shape[0],v.shape[1]/est.shape[1],1),order=1); k=np.clip(w*4,0,1)[...,None]; est=k*v/np.maximum(w,1e-6)[...,None]+(1-k)*u
    return est
def hole(A,size,img,grow=3):
    """Pixels of the whole old logo in a picture, with its tube and a margin."""
    o=warp(np.maximum(OLD,SECRET),A,size)>.02; return nd.binary_dilation(o,iterations=round(grow*(A[0]+A[1])/2))
def moon_plate(img,known,moon):
    """TITLE_BG: a disc with a soft edge and a glow, coloured by a smooth surface, plus the grain of the moon in the opening movie, plus what the fit misses."""
    y,x=np.mgrid[:448,:640]; sel=known&(y<330)&(x>60)&(x<580)&((x+y)%2==0); Xs,Ys,V=x[sel].astype(float),y[sel].astype(float),img[sel][:,:3]
    def basis(p,X,Yy):
        cx,cy,R,w,L1=p; rr=np.hypot(X-cx,Yy-cy); D=1/(1+np.exp((rr-R)/w)); u,v=(X-320)/150,(Yy-110)/150
        return np.stack([D,D*u,D*v,D*u*u,D*v*v,D*u*v,(1-D)*np.exp(-np.maximum(rr-R,0)/L1),np.ones_like(D)],-1),D,rr
    def res(p): Bm=basis(p,Xs,Ys)[0]; return (Bm@np.linalg.lstsq(Bm,V,rcond=None)[0]-V).ravel()
    p=optimize.least_squares(res,[318,100,150,2,10],loss='soft_l1',f_scale=10,bounds=([280,60,120,.3,1],[360,160,200,10,60])).x
    Bm=basis(p,Xs,Ys)[0]; k=np.linalg.lstsq(Bm,V,rcond=None)[0]; Bf,D,rr=basis(p,x.astype(float),y.astype(float)); model=Bf@k
    cx,cy,R=p[:3]; s=151.85/R; W=np.stack([nd.map_coordinates(moon[...,c],[(y-cy)*s+217.51,(x-cx)*s+319.54],order=3) for c in range(3)],2)
    rel=lambda a: (nd.gaussian_filter(a.mean(2),.7)-nd.gaussian_filter(a.mean(2),5))/np.maximum(nd.gaussian_filter(a.mean(2),5),8)
    tw=rel(W)*D; reg=known&(rr<R-8); mad=lambda v: np.median(np.abs(v-np.median(v))); tex=model*(mad(rel(img[...,:3])[reg])/mad(tw[rr<R-8])*tw)[...,None]
    out=img.copy(); out[...,:3]=np.where(known[...,None],img[...,:3],model+tex+fill(img[...,:3]-model-tex,known)); return out
def rowcopy(img,known,y0,y1):
    """Fills unknown pixels in rows y0..y1 from the same row further along, else from rows a little lower (the sea keeps its perspective along a row)."""
    H,W=known.shape; out=img.copy(); acc=np.zeros_like(img); a_=np.zeros((H,W),np.float32)
    for dy,dx in [(0,d) for d in (160,-160,200,-200,320,-320)]+[(d,0) for d in (36,48,60,72)]+[(d,e) for d in (36,48) for e in (160,-160)]:
        src=np.roll(img,(-dy,-dx),(0,1)); ok=np.roll(known,(-dy,-dx),(0,1)); Yy,Xx=np.mgrid[:H,:W]; ok&=(Yy+dy<H)&(Xx+dx>=0)&(Xx+dx<W)
        w=np.clip(nd.distance_transform_edt(ok)/6,0,1)*(1-a_); acc+=src*w[...,None]; a_+=w   # each copy takes over softly where the ones before it end
    sel=(~known)&(np.arange(H)[:,None]>=y0)&(np.arange(H)[:,None]<y1); out[sel]=acc[sel]/np.maximum(a_[sel],1e-6)[...,None]
    return out
# ---- the pictures ----
# ---- the copyright line under the title: カラー is "khara", 制作委員会 is "Committee" ----
LINE=(384,424); MENLO='/System/Library/Fonts/Menlo.ttc'
GLOW=[-9,0,.3,.8,1.2,1.8,2.4,3,3.7,4.6,5.6,6.6]   # distance from the letter, and the colour (times its strength) and strength measured there
TINT=[[7,10,17,255],[7,10,17,255],[32,69,146,254],[53,108,222,246],[46,84,172,214],[36,60,122,184],[25,38,76,152],[16,24,48,130],[8,12,24,108],[3,4,8,92],[.7,1,2,70],[0,0,0,61]]
WORDS=[('khara',154.2,8.6,148.2,195.2,419),('khara',430.2,8.6,424.2,471.2,416.5),('Committee',513.4,7.35,506.6,592,420)]   # word, first letter, pitch, from, to, down to
def line_letters(text,x0,pitch):
    """The letters in the line's own look: dark, with a bright blue edge that fades out. Colour times strength, and strength."""
    y0,y1=LINE; n=8; f=ImageFont.truetype(MENLO,148); big=np.zeros(((y1-y0)*n,640*n),bool)
    for i,c in enumerate(text):
        im=Image.new('L',(400,400)); ImageDraw.Draw(im).text((200,250),c,font=f,fill=255,anchor='ms'); ys,xs=np.where(np.asarray(im.resize((262,400),Image.LANCZOS))>127)
        big[ys+round((412.4-y0)*n-250),xs+round((x0+pitch*i)*n-131)]=1
    d=nd.distance_transform_edt(nd.distance_transform_edt(~big)>.28*n)/n; out=np.stack([np.interp(d,GLOW,[t[i] for t in TINT]) for i in range(4)],-1); return out.reshape(y1-y0,n,640,n,4).mean((1,3))
def copyright_line(out,img):
    """Puts the words into `out`; the ground's strength under the old ones is a smooth surface through the pixels without lettering."""
    y0,y1=LINE; a=img[370:446].astype(np.float32); blue=a[...,:3].max(2)*a[...,3]/255; yy,xx=np.mgrid[370:446,0:640]
    clear=~nd.binary_dilation(blue>=.6,iterations=2)&~((yy>388)&(yy<438)&(xx>64)&(xx<582)&(a[...,3]>170))
    B=np.stack([((xx-320)/320)**i*((yy-408)/38)**j for i in range(9) for j in range(4)],-1); c,*_=np.linalg.lstsq(B[clear],a[...,3][clear],rcond=None); ground=(B@c)[y0-370:y1-370]
    r=out[y0:y1].astype(np.float32); r[...,:3]*=r[...,3:]/255; X=np.arange(640); Y=np.arange(y0,y1)
    for text,x,pitch,a0,a1,low in WORDS:
        n=line_letters(text,x,pitch); n[...,3]=255*(1-(1-np.clip((n[...,3]-61)/194,0,1))*(1-ground/255))
        k=(np.clip(np.minimum(X-a0,a1-X)/2.5+.5,0,1)[None]*np.clip((low+1-Y)/2,0,1)[:,None])[...,None]; r=r*(1-k)+n*k
    r[...,:3]*=255/np.maximum(r[...,3:],1); out[y0:y1]=np.clip(r,0,255); return out
def title_bg():
    img=load(IMG+'TITLE_BG.png'); A=AFFINE['TITLE_BG']; size=(640,448)
    known=~(hole(A,size,img,11)|((Y<250)&(X>60)&(X<590)&(((g>=r-8)&(LUM>55))|(r-b>110)&(g>90))))
    known[300:]=True; base=moon_plate(img,known,frames(MOV+'EVA_OP.mp4',[278])[278].astype(np.float32))
    band=(Y<=BAND+2)&~nd.binary_dilation((OLD>.02)|FIX,iterations=8); base[band]=img[band]
    out,_=finish(base,img,A); out=copyright_line(out,img); save(out,OUT+'TITLE_BG.png'); return img,out
def title_02():
    """The red sky is the same in every column; the sea is copied along its own rows; the orange glow goes by distance from the logo's edge, measured and redrawn."""
    img=load(IMG+'TITLE_02.png'); A=AFFINE['TITLE_02']; size=(640,448); sil=hole(A,size,img,5); look=colours(A,img); sea0=266
    far=~nd.binary_dilation(sil,iterations=40); sky=np.array([np.median(img[y][far[y]][:,:3],0) for y in range(448)])
    d=nd.distance_transform_edt(~sil); sub=nd.binary_dilation(warp(SUB,A,size)>.02,iterations=3); ok=(Y<sea0-6)&~sub
    glow=np.array([(img[...,:3]-sky[:,None])[ok&(d>lo)&(d<=lo+1)].mean(0) for lo in range(32)]); glow[-4:]=0
    G=lambda d: np.stack([np.interp(d,np.arange(32)+.5,glow[:,c],right=0) for c in range(3)],-1)
    # The water starts only a few rows below the lowest strokes. Extend
    # the horizon from its two clean ends and feather in the original waves.
    base=img.copy()
    horizon=np.median(img[:286,:50,:3],axis=1)
    base[:286,:,:3]=horizon[:,None]
    lost=(X>152)&(X<494)&(Y<310)
    waves=rowcopy(img,~lost,270,314)
    edge=np.clip(np.minimum(X-152,494-X)/10,0,1)*np.clip((310-Y)/5,0,1)
    water=img*(1-edge[...,None])+waves*edge[...,None]
    mix=np.clip((Y-275)/11,0,1)[...,None]
    base=base*(1-mix)+water*mix
    L,hb,nb=logo(A,size,look)
    mark=(L[...,3]>=128)&(Y<286)
    dist=nd.distance_transform_edt(~mark)
    base[...,:3]+=G(dist)*np.clip((300-Y)/22,0,1)[...,None]
    # The caption casts a much softer glow than the steel rim.
    soft=nd.gaussian_filter(((L[...,3]>128)&(Y>=286)).astype(float),(7,9))
    base[...,:3]+=soft[...,None]*(190,86,56)
    over(base,L[...,3]/255,L[...,:3])
    w=keep(A,size,hb,nb)[...,None]
    out=base*(1-w)+img*w
    save(out,OUT+'TITLE_02.png')
    return img,out
def rs02():
    img=load(IMG+'RS02.png'); A=AFFINE['RS02']; size=(288,128); look=colours(A,img)
    base=np.zeros_like(img); L,hb,nb=logo(A,size,look)
    L[...,3]=nd.gaussian_filter(L[...,3],.45); over(base,L[...,3]/255,L[...,:3]); w=keep(A,size,hb,nb)[...,None]
    out=base*(1-w)+img*w; save(out,OUT+'RS02.png'); return img,out

def launch():
    """The web start screen has a black background and no sprite size limit."""
    x,y=72,20
    size=(500,224)
    A=(1,1,-x,-y)
    layer,hb,nb=logo(A,size)
    original=REF[y:y+size[1],x:x+size[0]]
    w=keep(A,size,hb,nb)[...,None]
    # Transfer coverage too. Several dark strokes merge with the sky when
    # extracting SECRET OF, leaving holes if only the RGB values are copied.
    layer+=w*(original-layer)
    save(layer,SRC+'/redrawn/title-en.png')

# ---- movies ----
def frames(path,want):
    """Decodes the frames numbered in want (from 0) of a movie."""
    d=tempfile.mkdtemp(dir=TMP); lo,hi=min(want),max(want)
    subprocess.run([FF,'-v','error','-i',path,'-vf',f'select=between(n\\,{lo}\\,{hi})','-fps_mode','passthrough','-start_number',str(lo),d+'/%05d.png'],check=True)
    return {n:np.asarray(Image.open(f'{d}/{n:05d}.png').convert('RGB')) for n in want}
def measure(img,A,m,width=6,avoid=None):
    """The colours round a part of the old logo in a picture, by distance from it in TITLE_BG pixels."""
    size=img.shape[1],img.shape[0]; s=(A[0]+A[1])/2; big=up(warp(m,A,size)); d=small(nd.distance_transform_edt(big<.5).astype(np.float32))/SS/s
    ok=(d<width)&(small(big)<.01)
    if avoid is not None: ok&=~nd.binary_dilation(warp(avoid,A,size)>.1,iterations=round(8*s))
    t=[(lo+.125,)+tuple(img[ok&(d>=lo)&(d<lo+.25)][:,:3].mean(0)) for lo in np.arange(0,width,.25) if (ok&(d>=lo)&(d<lo+.25)).sum()>5]
    return np.array(t)
def ramp(img,A,m):
    """The fill of a part of the old logo in a picture, row by row of TITLE_BG."""
    size=img.shape[1],img.shape[0]; sx,sy,tx,ty=A; inner=nd.binary_erosion(warp(m,A,size)>.9,iterations=1); yc=(np.arange(size[1])-ty)/sy
    t=[(yc[y],)+tuple(img[y][inner[y]][:,:3].mean(0)) for y in range(size[1]) if inner[y].sum()>3]; t=np.array(t)
    for c in (1,2,3): t[:,c]=nd.median_filter(t[:,c],5)
    return t
def ins_logo(A,img):
    """INS000 draws the logo in silver: chrome strokes edged in black, 新世紀 black edged in white. Both measured in its last frame."""
    size=(640,448); s=(A[0]+A[1])/2; hb,nb=draw(A,size); others=np.maximum.reduce([KANJI,SERIF,SECRET])
    chrome=ramp(img,A,KATA); edge=measure(img,A,KATA,4,others); white=measure(img,A,KANJI,4,np.maximum.reduce([KATA,SERIF,SECRET]))
    ink=img[nd.binary_erosion(warp(KANJI,A,size)>.9,iterations=1)][:,:3].mean(0)
    serif=typeset(A,size,'EVANGELION',323,157,35,417,0,.01)
    L=np.zeros((448,640,4),np.float32)
    over(L,small(serif),(227,218,230))
    ring(L,hb,edge,s,(edge[-1,0]-.4,edge[-1,0]+.2)); over(L,small(hb),rows(A,448,chrome))
    ring(L,nb,white,s,(white[-1,0]-.4,white[-1,0]+.2))
    over(L,small(nb),ink); return L,np.maximum(hb,serif),nb
class Layers:
    """One version of the INS000 logo split in layers: 新世紀 or NEON GENESIS, the big word, SECRET OF (from the intro), and its streaks and halo."""
    def __init__(s,I,fills,intro):
        s.I,s.intro,s.f=I,intro,fills; acc=np.zeros((448,640),np.float32); s.R={}
        for k in ('ink','hero','sec'): s.R[k]=np.clip(fills[k],0,1)*(1-acc); acc+=s.R[k]
        s.a=acc; d={k:nd.distance_transform_edt(fills[k]<.5) for k in fills}; tent=lambda d,K: [np.interp(d,K,np.eye(len(K))[j]) for j in range(len(K)-1)]
        s.B=np.stack([nd.uniform_filter1d(nd.gaussian_filter(m,(0,1)),n,axis=0) for m in (fills['hero'],fills['sec']) for n in (61,121,181)]+
            [nd.uniform_filter1d(nd.gaussian_filter(m,(1,0)),n,axis=1) for m in (fills['hero'],fills['sec']) for n in (61,121,181,241)]+
            tent(d['hero'],[0,1,2,3,4,6,8,11,15,20,26,32])+tent(d['sec'],[0,1,2,3,5,8,12,16]),-1); s.near=(d['sec']<8)&(d['hero']>12)&(d['ink']>8)
    def crisp(s,P):
        src={'ink':s.I,'hero':s.I,'sec':s.intro}
        return sum(s.R[k][...,None]*(src[k]*(1-P[k][0])+P[k][1]) for k in s.R)+(1-P['hero'][0])*s.I*(1-s.a)[...,None]
    def frame(s,P,k,show_intro):
        o=s.crisp(P)+(s.B@k.T)*(1-s.a)[...,None]; t=np.clip((s.intro.mean(2)-10)/200,0,1)*(np.arange(448)[:,None]>=180)*show_intro
        return o*(1-t[...,None])+s.intro*t[...,None]
def ins000():
    """The eyecatch. Its logo slams in over frames 15 to 21: each part flashes toward white and fades back, under streaks and a halo cast by its
    shape. Each frame is taken apart in those layers (colours, streak lengths, halo by distance, all measured on it) and built again with the English logo."""
    src=MOV+'INS000.mp4'; F={k:v.astype(np.float32) for k,v in frames(src,list(range(49))).items()}; still,intro=F[30],F[14]; A=AFFINE['INS']; size=(640,448)
    L,hb,nb=ins_logo(A,still); E=np.zeros((448,640,4),np.float32); E[...,3]=255; over(E,L[...,3]/255,L[...,:3])
    w=keep(A,size,hb,nb)[...,None]; E=E[...,:3]*(1-w)+still*w; yy=np.arange(448)[:,None]
    sec=np.clip((intro.mean(2)-10)/200,0,1)*(yy<180)
    O=Layers(still,{'ink':warp(KANJI,A,size)*(yy<210),'hero':warp(np.maximum(KATA,SERIF),A,size)*(yy<300),'sec':sec},intro)
    N=Layers(E,{'ink':small(nb),'hero':small(hb),'sec':sec},intro)
    inner={k:nd.binary_erosion(v>.9,iterations=2) for k,v in O.f.items()}; one=sum(inner.values())==1; out={}
    for n in range(49):
        f=F[n]
        if n<15 or n>=46: out[n]=f; continue
        if np.abs(f-still).mean()<.5: out[n]=E; continue
        P={}
        for k in inner:   # each part: f = I*(1-u) + v on its inside
            m=inner[k]&one; x=(intro if k=='sec' else still)[m]; M=np.zeros((x.size,4)); M[:,0]=-x.ravel()
            for c in range(3): M[c::3,1+c]=1
            u=np.linalg.lstsq(M,(f[m]-x).ravel(),rcond=None)[0]; P[k]=(u[0],u[1:])
        R=f-O.crisp(P); bg=np.flatnonzero(((O.a<.02)&(O.f['ink']<.02)).ravel())[::2]; G=O.B.reshape(-1,O.B.shape[-1])[bg]; ns=14
        lo=np.r_[np.zeros(ns),-np.inf*np.ones(G.shape[1]-ns)]; k=np.array([optimize.lsq_linear(G,R[...,c].ravel()[bg],bounds=(lo,np.inf)).x for c in range(3)])
        mo=O.frame(P,k,n==15); z=nd.gaussian_filter((O.near&N.near).astype(np.float32),2)[...,None]   # SECRET OF straight from the original where nothing else reaches
        out[n]=N.frame(P,k,n==15)+(f-mo)*z
    d=tempfile.mkdtemp(dir=TMP)
    for n,f in out.items(): Image.fromarray(np.clip(np.round(f),0,255).astype(np.uint8)).save(f'{d}/{n:05d}.png')
    encode(d+'/%05d.png',src,MOV+'en/INS000.mp4',24000/1001); return F,out
def encode(pattern,src,dst,rate):
    subprocess.run([FF,'-v','error','-y','-framerate',str(rate),'-i',pattern,'-i',src,'-map','0:v','-map','1:a','-c:a','copy','-c:v','libx264','-crf','16','-preset','slow',
        '-pix_fmt','yuv420p','-x264-params','colorprim=bt470bg:transfer=bt470bg:colormatrix=fcc:range=tv','-color_range','tv','-colorspace','fcc','-color_trc','bt470bg','-color_primaries','bt470bg','-vf','setsar=1','-movflags','+faststart',dst],check=True)
def eva_op():
    """The opening shows the logo over the moon in frames 279 to 327: it fades in over the moon of frame 278, holds, and the whole picture fades out."""
    src=MOV+'EVA_OP.mp4'; n=list(range(278,328)); F={k:v.astype(np.float32) for k,v in frames(src,n).items()}; A=AFFINE['OP']; moon,hold=F[278],F[300]
    base=np.concatenate([moon,np.full((448,640,1),255,np.float32)],2); orig=np.concatenate([hold,np.full((448,640,1),255,np.float32)],2)
    E,_=finish(base,orig,A,colours(A,hold)); E=E[...,:3]; dl=hold-moon; m=np.abs(dl).sum(2)>30
    for k in n[1:]:
        f=F[k]
        if k<=290: t=((f-moon)[m]*dl[m]).sum()/(dl[m]**2).sum(); e=moon+t*(E-moon)
        else: c=(f*hold).sum()/(hold*hold).sum(); e=c*E
        Image.fromarray(np.clip(np.round(e),0,255).astype(np.uint8)).save(MOV+f'en/logo_op/{k:05d}.png')
    return F,E

if __name__=='__main__':
    for f in (title_bg,title_02,rs02,launch,eva_op,ins000): f(); print(f.__name__)
    shutil.rmtree(TMP)
