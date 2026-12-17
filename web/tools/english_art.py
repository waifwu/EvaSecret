# Redraws the Japanese lettering in the game's pictures in English, into web/assets/images/en. Every picture keeps its size, so the player can swap one for the other.
# The words come from data_bin/translation/art.json. Usage: python3 english_art.py <data_bin> <web> [family ...]
import glob,json,os,re,sys
import numpy as np
from scipy import ndimage as nd
from lettering import SS,over,letter,fit,mask,measure,small,grow,ramp,load,save
SRC,WEB=sys.argv[1:3]; ONLY=set(sys.argv[3:]); OUT=WEB+'/assets/images/en/'; os.makedirs(OUT,exist_ok=True)
T=json.load(open(SRC+'/translation/art.json',encoding='utf-8')); INDEX=json.load(open(WEB+'/data/images.json')); report=[]
art=lambda n,f=0: load(f'{SRC}/images/{INDEX[n]["f"][f][0]}')
def done(a,n,f=0): save(a,OUT+INDEX[n]['f'][f][0])
def words(text,face,cap,width,squeeze,x,y,align='c',least=.6,track=0):
    c,s=fit(text,face,cap,width,squeeze,least,track)
    if c<cap*.999 or s<least+.04: report.append(f'{text}: squeeze {s:.2f}, capitals {c:.1f} of {cap}')
    return (text,x,y,face,c,s,align,track)
families={}
def family(f): families[f.__name__]=f; return f
def bar(big,x0,y0,x1,y1,r=0):
    """Adds a bar, with rounded corners if asked, to a large mask."""
    H,W=big.shape; y,x=np.ogrid[:H,:W]; x=(x+.5)/SS; y=(y+.5)/SS; dx=np.maximum(np.maximum(x0+r-x,x-x1+r),0); dy=np.maximum(np.maximum(y0+r-y,y-y1+r),0); big[:]=np.maximum(big,(dx*dx+dy*dy<=r*r) if r else ((x>=x0)&(x<=x1)&(y>=y0)&(y<=y1)))
def stamp(a,big,fill,edges):
    for r,blur,colour,k in edges:
        m=grow(big,r); m=nd.gaussian_filter(m,blur) if blur else m; over(a,np.clip(m*k,0,1),colour)
    over(a,small(big),fill)
BLACK=(0,0,0); HARD=[(2.1,.45,BLACK,1)]   # the hard black edge of the options and the chapter result

def honeycomb(h,w,r=22):
    """Thin lines of a honeycomb, as in the lit items of the mode menu."""
    y,x=np.mgrid[:h,:w].astype(np.float32); d=np.full((h,w),99.,np.float32); e=d.copy()
    for i in range(-2,int(w/(1.5*r))+3):
        for j in range(-2,int(h/(1.732*r))+3):
            q=np.hypot(x-i*1.5*r-9,y-(j+.5*(i%2))*1.732*r-4); near=q<d; e=np.where(near,d,np.minimum(e,q)); d=np.where(near,q,d)
    return np.clip(1.1-(e-d)/2,0,1)
# The Japanese buttons already have English legends and rules. Replace only
# the large face between the side markers. Keep the original lower strip in
# both states, including its glow and the black surround on the smaller keys.
def button_face(a,text,margin,cut,cap,base,width):
    h,w=a.shape[:2]
    a[:cut,margin:w-margin]=0
    return mask((w,h),[words(text.upper(),'serif',cap,width,1,w/2,base,least=.52,track=.6)],bold=.019)

def mode_button(f,text,lit,caption=None):
    """One button of the mode menu, made from frame `f`. Its caption under the rule stays, unless another one is given."""
    a=art('MODE01',f)
    h,w=a.shape[:2]
    if caption:
        a[48]=a[42]; a[49:]=0   # the glow of the rule is the same above and below
    if w>100:
        big=button_face(a,text,13,42,28,38,173)
    else:
        big=button_face(a,text,19,31,21,27,55)
    under=mask((w,h),[words(caption,'round',12.4,180,.87,w/2,63.2)],bold=.03) if caption else np.zeros_like(big)
    if not lit:
        stamp(a,big,(94,101,108),[(1.2,.4,(43,51,58),.75)])
        if caption: stamp(a,under,(82,84,88),[(.8,.4,(43,51,58),.6)])
    else:
        for radius,blur,k in ((1,1.7,.68),(.85,.35,1)):
            over(a,nd.gaussian_filter(grow(np.maximum(big,under),radius),blur)*k,(14,112,92))
        depth=small(nd.distance_transform_edt(big>.5).astype(np.float32))/SS
        t=np.clip((depth-.35)/1.1,0,1)[...,None]
        fill=np.array((139,185,176))*(1-t)+np.array((30,185,152))*t
        line=honeycomb(h,w)[...,None]*.6; pale=np.array((165,195,188))*line
        over(a,small(big),fill*(1-line)+pale)
        if caption: over(a,small(under),np.array((139,185,176))*(1-line)+pale)
    return a

@family
def mode():
    for f,(text,lit) in enumerate((t,l) for t in T['mode'] for l in (0,1)):
        done(mode_button(f,text,lit),'MODE01',f)

@family
def options():
    tones=[(83,96,109),(120,132,143),(185,124,28),(0,185,148)]
    for f in range(8):
        a=art('OPT01',f)
        a[:38,:166]=0
        a[38:40,3:166]=a[38:40,168:169]
        row=words(T['option rows'][f%4].upper(),'serif',26,159,.92,4,33,'l',least=.54,track=.6)
        letter(a,[row],(176,150,185) if f>=4 else tones[0],HARD,bold=.019)
        done(a,'OPT01',f)
    for first,colour in zip((9,16,22,28,34,35),tones+[tones[0],tones[3]]):
        for f,text in enumerate([T['back']] if first>=34 else T['option steps'],first):
            a=art('OPT01',f)
            big=button_face(a,text,13 if a.shape[1]>56 else 0,31,20,26,50)
            stamp(a,big,colour,HARD)
            done(a,'OPT01',f)

@family
def result():
    for f in range(4):
        a=art('RS01',f)
        big=button_face(a,T['result'][f//2],14,45,31,40,89)
        stamp(a,big,(93,110,125) if f in (1,3) else (24,218,120),HARD)
        done(a,'RS01',f)

def menu_plates(lit):
    """The plates of the system menu, and one without its lettering: a smooth surface through every point that no lettering comes near. One plate is stored with empty columns on its right."""
    W=[art('CS_MENU',4*lit+i) for i in range(4)]; F=[a[:,:144] for a in W]; h,w=32,144; y,x=np.mgrid[:h,:w]; inside=(y>=8)&(y<=25)&(x>=40)&(x<=138); rows=[]; vals=[]
    for a in F:
        txt=(np.abs(a[...,:3]-nd.median_filter(a[...,:3],(1,41,1))).sum(2)>26)&inside; xs=np.where(txt.any(0))[0]; far=inside&(x<xs.min()-12); rows.append(np.stack([x[far],y[far]],1)); vals.append(a[far].copy())
    edge=(y==8)&(x>=40)&(x<=136)
    P=np.concatenate(rows+[np.stack([x[edge],y[edge]],1)]).astype(float); V=np.concatenate(vals+[F[2][edge].copy()]); B=lambda p:np.stack([np.ones(len(p)),p[:,0]/100,(p[:,0]/100)**2,(p[:,0]/100)**3,p[:,1]/100],1)
    k=np.linalg.lstsq(B(P),V,rcond=None)[0]; return W,F,(B(np.stack([x.ravel(),y.ravel()],1).astype(float))@k).reshape(h,w,4)
def menu_words(a,plate,text,lit):
    y,x=np.mgrid[:32,:144]; wipe=(x>=26)&(x<=139)&(y>=8)&(y<=26)|(x>=78)&(x<=132)&(y==7); a[wipe]=plate[wipe]
    letter(a,[words(text,'narrow',11.5,92,1.04,134,22.5,'r',least=.8)],(185,185,185) if lit else (149,149,149),[(1.2,1.6,(0,70,76) if lit else (30,30,30),.55),(1,.35,(0,104,113) if lit else (51,51,51),.95)],bold=0)
@family
def system():
    for lit in (0,1):
        W,F,plate=menu_plates(lit)
        for i,text in enumerate(T['system menu']): menu_words(F[i],plate,text,lit); done(W[i],'CS_MENU',4*lit+i)
# The pause menu is not in the game. Its plates are those of the system menu, its title is made like "NEW GAME" and "EXTRA MODE". js/screens.js lists the same names in the same order.
PAUSE=['RESUME','START AUTO','STOP AUTO','FAST FORWARD','SKIP SCENE','TEXT LOG','HIDE TEXT','SAVE','LOAD','OPTION','JAPANESE TEXT','ENGLISH TEXT','FULL SCREEN','WINDOW','BACK TO TITLE','PAUSE','AUTO','SPANISH TEXT','START','LOADING','OPENING MOVIE']
@family
def pause():
    """PAUSE_00 is the title; then each name has a plain plate and a lit one."""
    put=lambda a,f: save(a,f'{WEB}/assets/images/PAUSE_{f:02d}.png')
    for lit in (0,1):
        W,F,plate=menu_plates(lit)
        for i,text in enumerate(PAUSE): a=F[2].copy(); menu_words(a,plate,text,lit); put(a,1+2*i+lit)
    put(title_plate('PAUSE',132),0)
def title_plate(text,w=None):
    """A title in an orange frame, made like "NEW GAME" and "EXTRA MODE"."""
    h=56; width=measure(text,'title',25.6,.71); x1=6+2+5+width+5+2 # a frame of 2 pixels, 5 from the letters
    w=w or int(np.ceil(x1))+8; big=mask((w,h),[(text,13,42.6,'title',25.6,.71,'l',0)]); out=np.zeros((h*SS,w*SS),np.float32); bar(out,6,11,x1,48,6); hole=np.zeros_like(out); bar(hole,8,13,x1-2,46,4); frame=np.where(hole>.5,0,out)
    glow=lambda m,near,loss: np.clip((near-loss*np.maximum(0,small(nd.distance_transform_edt(m<.5).astype(np.float32))/SS-.5))/255,0,1) # red, weaker by `loss` with every pixel
    g=1-(1-glow(frame,126,28))*(1-glow(big,145,66)); a=np.zeros((h,w,4),np.float32); a[...,0]=185+.277*np.minimum(255*g,160); a[...,3]=255*g
    comb=honeycomb(h+30,w+9,18.67)[30:,9:,None]; gold=np.array((255,156,0))*(1-comb)+np.array((255,236,0))*comb
    over(a,grow(big,.5)*.8,(255,10,0)); over(a,small(np.maximum(big,frame)),gold); return a
# The main page is not in the game either. It is laid out like the mode menu, with buttons and titles of the same make.
FRONT=[('PLAY','MAIN GAME'),('LOADING','PLEASE WAIT'),('ABOUT','THIS VERSION'),('DOWNLOADS','APPS'),('OTHER GAMES','MORE TO PLAY')]
@family
def front():
    put=lambda a,n: save(a,f'{WEB}/assets/images/FRONT_{n.replace(" ","_")}.png')
    for text,caption in FRONT:
        for lit in (0,) if text=='LOADING' else (0,1): put(mode_button(2+lit,text,lit,caption),text+(' LIT' if lit else ''))
    for text in ('ABOUT','DOWNLOADS','OTHER GAMES'): put(title_plate(text),text+' TITLE')
@family
def signs():
    """Place signs. The panel behind the letters is a honeycomb that repeats every 56 columns, so it can be put back exactly; only its fade to the left differs from sign to sign."""
    P=56; clean=art('TAG_02A'); X=np.arange(620); tile=X.copy()
    while (tile>=500).any(): tile=np.where(tile>=500,tile-P,tile)
    def fade(a): # how solid the panel itself is, column by column, from rows without letters or lines
        r=np.minimum.reduce([a[y,:,3] for y in (37,38,39,85,86,87)]); return r
    r0=fade(clean); line=np.clip((clean[36:88,:,3]-r0)/(255-r0),0,1)[:,tile]; back=clean[36:88,:,:3][:,tile]
    for n in sorted(INDEX):
        m=re.fullmatch(r'TAG_(\d\d)([ABF])',n)
        if not m or m[1] not in T['places']: continue
        a=art(n); t=a[42:80]; solid=(t[...,3]>250)&(t[...,:3].max(2)>120); xs=np.where(solid.any(0))[0]; x0,x1=xs.min(),xs.max(); ends=[]
        for lo,hi in ((x0,x0+10),(x1-10,x1)): q=t[:,lo:hi+1][solid[:,lo:hi+1]]; ends.append(np.median(q[q.sum(1)>=np.percentile(q.sum(1),60)],0)[:3])
        item=words(T['places'][m[1]],'serif',20.5,400,.86,x1+1,66,'r'); c,s=item[4],item[5]
        start=x1-measure(item[0],'serif',c,s); r=fade(a); panel=np.where(r>8)[0].min(); d=int(max(0,panel+62-start))
        if d: a[:,:,3]=np.concatenate([a[:,d:,3],np.repeat(a[:,-1:,3],d,1)],1); r=np.concatenate([r[d:],np.repeat(r[-1:],d)])
        a[36:88,:,:3]=back; a[36:88,:,3]=r+line*(255-r)
        letter(a,[item],ramp(620,start,x1,*ends),[(2.2,1.2,BLACK,.75),(1.5,.4,BLACK,.95)]); done(a,n)
@family
def plates():
    for k,text in T['places'].items():
        n='PLC0'+k
        if n in INDEX: a=art(n); a[12:36,8:202]=art('PLC045')[12:36,60:61]; letter(a,[words(text,'gothic',13.5,186,.94,199.5,31.5,'r',least=.7)],(255,255,255)); done(a,n)
def display_line(text,cap,width,squeeze,least):
    # Reserve space between serifs before fitting the line to its margin.
    track=cap*.042
    c,s=fit(text,'serif',cap,width,squeeze,least,track)
    return text,c,s,track

def lines(rows,width,squeeze,least=.6):
    return [display_line(t,c,width,squeeze,least) for t,c in rows]
def block(rows,x,y,ha,va,face='serif',gap=.3):
    """Sets lines of capitals as one block whose corner (or middle) is at x, y."""
    caps=[row[1] for row in rows]; gaps=[gap*min(p,q)+4 for p,q in zip(caps,caps[1:])]; h=sum(caps)+sum(gaps); top=y-{'t':0,'m':h/2,'b':h}[va]; out=[]
    for i,(t,c,s,track) in enumerate(rows): out.append((t,x,top+c,face,c,s,ha,track)); top+=c+(gaps[i] if i<len(gaps) else 0)
    return out
def chapter_layout(no,corner,at,title):
    x={'l':22,'r':618}
    y={'t':24,'b':426}
    vertical=no==13 and corner[0]=='t'
    if vertical:
        # The final cards have a vertical chapter number alongside the title.
        middle=x[corner[1]]+(33 if corner[1]=='l' else -33)
        label=[(c,middle,49+34*i,'serif',28,1,'c',0) for i,c in enumerate(T['chapter'])]
        label.append((str(no),middle,310,'serif',48,.85,'c',0))
    else:
        label=block([(f"{T['chapter']} {no}",55,.64,2.1)],x[corner[1]],y[corner[0]],corner[1],corner[0])
    # Leave the title flush with its corner. Narrow the measure only where
    # the chapter column would meet a line, leaving room for the last line.
    caps=[(t,c*1.25 if vertical else c) for t,c in title]
    lineset=lines(caps,596,.85,least=.55)
    body=block(lineset,x[at[1]],y[at[0]],at[1],at[0],gap=.18)
    if vertical:
        lineset=[display_line(t,c,504 if row[2]-c<326 else 596,.85,.55)
                 for (t,c),row in zip(caps,body)]
        body=block(lineset,x[at[1]],y[at[0]],at[1],at[0],gap=.18)
    return label+body

@family
def chapters():
    for k,(no,corner,at,title,chart) in T['chapters'].items():
        n='SB'+k
        a=art(n)
        ink=a[...,:3].max()
        a[...,:3]=0
        letter(a,chapter_layout(no,corner,at,title),(ink,)*3,bold=.019)
        done(a,n)
        n='SC_'+k
        a=art(n)
        big=a[...,3]>128
        ink=a[big][:,:3].max(0)
        right=np.where(big.any(0))[0].max()+1
        top=np.where(big.any(1))[0].min()+2
        a[:]=0
        # Keep the chapter and title baselines in the same bands as the
        # original, including three-line titles in a 168-pixel sprite.
        cap={1:47,2:43,3:31}[len(chart)]
        r=lines([(t.lstrip('~'),26 if t.startswith('~') else cap) for t in chart],
                min(right-8,307),.8,least=.48)
        rows=block([(f"{T['chapter']} {no}",27,.62,1)],right,top,'r','t')
        rows+=block(r,right,top+41,'r','t',gap=.1)
        letter(a,rows,ink,[(1.6,.8,BLACK,.5)],bold=.018)
        done(a,n)
@family
def cards():
    for n,rows in T['cards'].items():
        a=art(n); lum=a[...,:3].max(2); ink=lum.max(); ys,xs=np.where(lum>60); a[...,:3]=0; mid=(ys.min()+ys.max())/2
        dash=rows[0][0].startswith('-- '); rows=[[t.replace('-- ',''),c] for t,c in rows]; # Give short lines the original card's full height. Long titles
        # condense to fit the same margins without shrinking the short ones.
        if len(rows)==1 and not dash:
            rows=[(rows[0][0],max(rows[0][1],ys.max()-ys.min()-3))]
        L=lines(rows,476 if dash else 556 if n=='END' else 580,.89,least=.54)
        if n=='END': items=block(L,xs.max(),ys.max(),'r','b')
        elif dash: items=block(L,xs.max()+60,mid,'r','m')
        else: items=block(L,320,mid,'c','m')
        big=mask((640,448),items,bold=.018)
        if dash: first=np.where(big.any(0))[0].min()/SS; bar(big,xs.min()-60,mid-2.5,first-17,mid+2.5)
        over(a,small(big),(ink,)*3); done(a,n)
    for n,rows in T['voices'].items():
        a=art(n); lum=a[...,:3].max(2); ink=lum.max(); ys,xs=np.where(lum>60); a[...,:3]=0; L=[(t,)+fit(t,'text',19,560,.95) for t in rows]; y=(ys.min()+ys.max())/2; x={'TP_PR05':320}.get(n)
        letter(a,[(t,x or min(xs.min(),600-560*(n in('TP_PR04',))),yy+c,'text',c,s,'c' if x else 'l',0) for i,(t,c,s) in enumerate(L) for yy in [y-c/2+(i-(len(L)-1)/2)*32]],(ink,)*3); done(a,n)

PLATES=[(266.7,86.2,.615,.645),(263,119,.65,.65),(266.7,152.2,.615,.645),(277.5,185,.51,.66)]; ZOOM=(438,[(400,76,.95,1),(394,124,1,1),(400,176,.95,1)]); TABS={6:(.647,195,210),3:(.647,205.5,227.5),1:(.647,216,245),0:(.647,227,262.5)}; HEAD=526  # where the copies of the plates and of the menu lie
def fill(a,hole):
    """Closes a hole with what surrounds it, as smoothly as possible."""
    v=a[...,:3].copy(); i=nd.distance_transform_edt(hole,return_distances=False,return_indices=True); v[hole]=v[i[0],i[1]][hole]; y,x=np.where(hole)
    for _ in range(400): v[y,x]=(v[y-1,x]+v[y+1,x]+v[y,x-1]+v[y,np.minimum(x+1,v.shape[1]-1)])/4
    a[...,:3]=v
@family
def tutorial():
    """The tutorial shows small copies of the game's screen. All of them are one picture, darkened here and there by a plain factor, so the English goes into the brightest copy and from there into the others."""
    W=T['tutorial']; a=art('TU01A'); ink=art('TU01A').reshape(-1,4); ink=np.median(ink[(ink[:,1]>240)&(ink[:,3]>250)],0)[:3]; keep=a.copy(); a[15:80,20:284]=keep[17,20:21]
    letter(a,[words(W['badge'],'serif',37,236,.86,152,64,'c')],ink,[(2.4,.5,BLACK,1)]); tag=keep[76:,186:]; under=a[76:,186:]; under[:]=tag; done(a,'TU01A')
    def plates(a,rows):
        for x0,y0,s,t,key in rows:
            X0,Y0,X1,Y1=[int(round(v)) for v in (x0+6.5*s,y0+7*t,x0+201*s,y0+(34.8 if key=="40" else 33.4)*t)]; X1=min(X1,a.shape[1]); r=a[Y0:Y1,X0:X1]; lum=r[...,:3].sum(2); back=nd.percentile_filter(lum,25,(1,41)); far=lum-back; tone=np.median(r[far>=np.percentile(far,96)],0)[:3]
            y,x=np.ogrid[Y0:Y1,X0:X1]; free=(x>=x0+48*s)|(y>=y0+11.6*t); hole=np.zeros(a.shape[:2],bool)
            if key=='40': r[...,:3][np.broadcast_to(free,lum.shape)]=0   # the chosen plate is black
            else: hole[Y0:Y1,X0:X1]=free&((x>=x0+83*s) if key=='19' else nd.binary_dilation(far>22,np.ones((3,3)))); fill(a,hole)
            letter(a,[words(T['places'][key],'gothic',13.5*t,186*s,.94*s/t,x0+199.5*s,y0+31.5*t,'r',least=.55)],tone)
    full=art('TU03'); first=full.copy(); plates(full,[(*p,k) for p,k in zip(PLATES,('20','40','42','19'))]); done(full,'TU03')
    near=art('TU10'); zoom=near.copy(); edge=ZOOM[0]; cut=near[:,:edge]; plates(cut,[(*p,k) for p,k in zip(ZOOM[1],('20','40','42'))]); done(near,'TU10')
    band=art('TU04')[20:58,438:,:3].copy(); band[3:-3,28:]=band[3:-3,-2:-1]
    tabs={f:load(OUT+INDEX['CS_MENU']['f'][f][0])[:,:144] for f in (6,3,1,0)}; old={f:art('CS_MENU',f)[:,:144] for f in tabs}
    def shrink(p,s,ox,oy):
        q=p.copy(); q[...,:3]*=q[...,3:]/255; q=np.stack([nd.affine_transform(nd.gaussian_filter(q[...,c],.42*(1/s-1)),[1/s,1/s],offset=[(.5-oy)/s-.5,(.5-ox)/s-.5],output_shape=(448,640),order=1) for c in range(4)],2); return q
    for n in sorted(INDEX):
        if not re.fullmatch(r'TU\d\d(_\d)?',n) or n in('TU01','TU02'): continue
        a=near.copy() if n=='TU10' else full.copy() if n=='TU03' else art(n); raw=a.copy()
        if n not in ('TU03','TU10'):
            was,now=(zoom,near) if n in ('TU07','TU08','TU09','TU11','TU12') else (first,full); b=was[...,:3].sum(2); box=np.zeros(b.shape,bool)
            if n in W['captions']: y,x=np.where(np.abs(raw[...,:3]-(170,176,255)).sum(2)<24); box[y.min():y.max()+1,x.min():x.max()+1]=True
            sure=(b>60)&~box; k=np.where(sure,raw[...,:3].sum(2)/np.maximum(b,1),0); i=nd.distance_transform_edt(~sure,return_distances=False,return_indices=True); k1=nd.median_filter(k[i[0],i[1]],5)[...,None]
            moved=np.abs(now[...,:3]-was[...,:3]).sum(2)>0; g=moved&~box&(np.abs(raw[...,:3]-was[...,:3]*k1).max(2)<20)
            a[...,:3][g]=np.clip(now[...,:3]*k1,0,255)[g]
        if n in ('TU14','TU15'):
            free=first[208:240,296:324,:3].sum(2); dark=np.median((raw[208:240,296:324,:3].sum(2)/np.maximum(free,1))[free>60])   # beside the menu: how dark the screen behind it is here
            for (f,p) in tabs.items():   # the menu is drawn half transparent, letters apart
                P=TABS[f]; e,j=shrink(p,*P),shrink(old[f],*P); z=nd.binary_dilation(np.abs(e-j).max(2)>3,np.ones((3,3))); solid=(j[...,3]>250)&(j[...,:3].min(2)>125)&z; gain=np.median(raw[...,:3][solid]/j[...,:3][solid]); a[...,:3][z]=np.clip(e[...,:3]*gain+first[...,:3]*dark*(1-e[...,3:]/255),0,255)[z]
        if n in W['headers']:
            if 'Gauge' in W['headers'][n] or n=='TU06': a[22:56,420:438]=art('TU05')[22:56,420:438]
            elif 'Map' in W['headers'][n]: q=a[22:56,424:431,:3]; step=np.median(q[:,1:]-q[:,:-1],(0,1)); a[22:56,431:438,:3]=np.clip(q[:,-3:].mean(1,keepdims=True)+step*np.arange(2,9)[None,:,None],0,255)   # the fade of the bar goes on evenly
            a[20:58,438:,:3]=band
            letter(a,[words(W['headers'][n],'gothic',20,200,.95,HEAD,49.5,'c')],(181,181,181),[(1.4,.35,(22,44,80),.95)])
        if n in W['captions']:
            y,x=np.where((np.abs(raw[...,:3]-(170,176,255)).sum(2)<24)); x0,x1,y0,y1=x.min(),x.max()+1,y.min(),y.max()+1; a[y0+5:y1-5,x0+5:x1-5,:3]=0; L=W['captions'][n]; pitch=24; mid=(y0+y1)/2
            letter(a,[words(t,'gothic',14,x1-x0-24,.98,x0+11,mid+7+(i-(len(L)-1)/2)*pitch,'l') for i,t in enumerate(L)],(131,255,142))
        done(a,n)

if __name__=='__main__':
    for n,f in families.items():
        if not ONLY or n in ONLY: f(); print(n)
    print('\n'.join(['Tight:']+sorted(set(report))) if report else 'Everything fits.')
