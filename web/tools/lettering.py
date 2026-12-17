# Draws English lettering the way the game's own art does it: the same faces, outlines, fills and glows, at the game's own resolution.
# Used by the english_*.py scripts. Needs Pillow, numpy and scipy, and the fonts that come with macOS.
import json,sys
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage as nd
SS=8  # letters are drawn eight times as large and then reduced
SUP='/System/Library/Fonts/Supplemental/'
FACES={ # chosen by laying them over the Latin letters in the game's art
 'serif':(SUP+'Times New Roman Bold.ttf',0,.026),              # "A.T." and the figures on the cards, "BAR" on the place signs
 'text':(SUP+'Times New Roman.ttf',0,.03),                     # the voices in the prologue
 'round':('/System/Library/Fonts/ヒラギノ角ゴシック W5.ttc',0,0), # "BAR" on the place plates
 'gothic':('/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc',0,0),
 'narrow':('/System/Library/Fonts/HelveticaNeue.ttc',4,0),      # "SYSTEM MENU"
 'title':(SUP+'Arial Bold.ttf',0,0),                           # "NEW GAME" and "EXTRA MODE"
 'mincho':('/System/Library/Fonts/ヒラギノ明朝 ProN.ttc',2,.06), # the Japanese on the mode menu's buttons: W6, thickened, is the nearest a Mac has
}
PLAIN=ImageFont.Layout.BASIC  # Pillow's other way of spacing letters, used where it finds one more library, gives slightly different widths
_fonts={}
def face(name,cap):
    """The font whose capitals are `cap` pixels high once reduced."""
    k=(name,cap)
    if k not in _fonts:
        path,i,_=FACES[name]; t=ImageFont.truetype(path,1000,index=i,layout_engine=PLAIN); b=t.getbbox('H',anchor='ls'); _fonts[k]=ImageFont.truetype(path,max(1,round(1000*cap*SS/-b[1])),index=i,layout_engine=PLAIN)
    return _fonts[k]
def started():
    """What a script was started with: <data_bin> <web> [names ...]. With --es among them it draws Spanish, with --ja Japanese, otherwise English."""
    flags={'--es':'es','--ja':'ja'}; given=[a for a in sys.argv[1:] if a not in flags]
    return given[0],given[1],given[2:],next((flags[a] for a in sys.argv[1:] if a in flags),'en')
def wording(src,name,lang):
    """The words to draw: art.json and its like for English, art_es.json for Spanish."""
    return json.load(open(f'{src}/translation/{name}{"" if lang=="en" else "_"+lang}.json',encoding='utf-8'))
def rise(text,name):
    """How far accents stand above the capitals, as a part of their height. 0 for a text without any."""
    f=face(name,100); r=f.getbbox(text,anchor='ls')[1]/f.getbbox('H',anchor='ls')[1]-1; return r if r>.1 else 0
def measure(text,name,cap,squeeze=1,track=0):
    f=face(name,cap); return (f.getlength(text)/SS+track*(len(text)-1))*squeeze
def fit(text,name,cap,width,squeeze=1,least=.6,track=0):
    """The squeeze at which the text fits `width`. Below `least` the letters get smaller instead."""
    w=measure(text,name,cap,1,track); s=min(squeeze,width/w)
    if s<least: cap*=s/least; s=least
    return cap,s
def mask(size,items,bold=None):
    """Coverage of the lettering on a picture of `size`, at SS times its resolution. items: (text,x,baseline,face,cap,squeeze,align,track)."""
    W,H=size; out=np.zeros((H*SS,W*SS),np.float32)
    for text,x,y,name,cap,sq,align,track in items:
        f=face(name,cap); b=(FACES[name][2] if bold is None else bold)*cap*SS; pad=int(cap*SS); w=int(f.getlength(text)+track*SS*len(text))+2*pad; h=int(cap*SS*2.2)
        im=Image.new('L',(w,h)); d=ImageDraw.Draw(im); base=int(cap*SS*1.5)
        if track:
            px=pad
            for i,c in enumerate(text): d.text((px,base),c,font=f,fill=255,anchor='ls',stroke_width=round(b)); px+=f.getlength(text[:i+1])-f.getlength(text[:i])+track*SS
            adv=px-pad-track*SS
        else: d.text((pad,base),text,font=f,fill=255,anchor='ls',stroke_width=round(b)); adv=f.getlength(text)
        im=im.resize((max(1,round(w*sq)),h),Image.BOX); a=np.asarray(im,np.float32)/255
        left=x*SS-pad*sq-{'l':0,'c':.5,'r':1}[align]*adv*sq; top=y*SS-base; X,Y=round(left),round(top)
        x0,y0,x1,y1=max(0,X),max(0,Y),min(W*SS,X+a.shape[1]),min(H*SS,Y+h)
        if x1>x0 and y1>y0: out[y0:y1,x0:x1]=np.maximum(out[y0:y1,x0:x1],a[y0-Y:y1-Y,x0-X:x1-X])
    return out
def small(a): h,w=a.shape; return a.reshape(h//SS,SS,w//SS,SS).mean((1,3))
def grow(big,r):
    """The lettering with an edge of `r` pixels around it."""
    return small((nd.distance_transform_edt(big<.5)<=r*SS).astype(np.float32))
def over(base,cover,colour):
    """Paints `colour` (3 values, or a picture of them) over an RGBA float picture with straight alpha."""
    a=base[...,3]/255; n=cover+a*(1-cover); c=np.broadcast_to(np.asarray(colour,np.float32),base.shape[:2]+(3,)); k=np.where(n>0,n,1)[...,None]
    base[...,:3]=np.where(n[...,None]>0,(c*cover[...,None]+base[...,:3]*(a*(1-cover))[...,None])/k,base[...,:3]); base[...,3]=n*255
def ramp(w,x0,x1,c0,c1):
    t=np.clip((np.arange(w)-x0)/max(1,x1-x0),0,1)[None,:,None]; return np.asarray(c0,np.float32)*(1-t)+np.asarray(c1,np.float32)*t
def letter(base,items,fill,edge=None,glow=None,bold=None):
    """edge: list of (radius, blur, colour, strength), painted first to last under the fill."""
    big=mask((base.shape[1],base.shape[0]),items,bold)
    for r,blur,colour,strength in edge or []:
        m=grow(big,r) if r else small(big); m=nd.gaussian_filter(m,blur) if blur else m; over(base,np.clip(m*strength,0,1),colour)
    m=small(big); over(base,m,fill); return m
def load(path): return np.asarray(Image.open(path).convert('RGBA'),np.float32).copy()
def save(a,path): Image.fromarray(np.clip(np.round(a),0,255).astype(np.uint8),'RGBA').save(path,optimize=True)
