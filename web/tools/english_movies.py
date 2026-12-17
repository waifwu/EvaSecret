# Redraws the Japanese title cards of the story movies in English, into web/assets/movie/en, frame for frame.
# Each card is measured on its frame at rest (where the lines sit, how big, how they line up, the colour of ink and ground); the English is set
# in the same place, then every frame of the card gets the same fade, blur, shift and zoom the Japanese has there. Footage is left as it is.
# The words come from data_bin/translation/art-movies.json. Usage: python3 english_movies.py <data_bin> <web> [video ...]
# Frame numbers are those of a plain decode (ffmpeg -fps_mode passthrough), counted from 0. Needs ffmpeg, Pillow, numpy and scipy.
import json,os,re,subprocess,sys
import numpy as np
from scipy import ndimage as nd, signal as sg
from lettering import SS,mask,small,fit,measure
FF='/opt/homebrew/bin/ffmpeg'; W,H=640,448; FRAME=W*H*3//2
SRC,WEB=sys.argv[1:3] if __name__=='__main__' else (None,None)
def probe(path):
    """Frame rate, time base, and the frame after which the source leaves out one time slot (its first frame is shown twice as long)."""
    q=lambda *a: subprocess.run(['/opt/homebrew/bin/ffprobe','-v','error','-select_streams','v']+list(a)+[path],capture_output=True,text=True).stdout.split()
    rate,tb=q('-show_entries','stream=r_frame_rate,time_base','-of','csv=p=0')[0].split(','); pts=[int(p) for p in q('-show_entries','frame=pts','-of','csv=p=0')]
    step=min(b-a for a,b in zip(pts,pts[1:])); jump=[i for i,(a,b) in enumerate(zip(pts,pts[1:])) if b-a!=step]
    assert len(jump)<=1 and all(b-a in(step,2*step) for a,b in zip(pts,pts[1:])),path
    return rate,tb.split('/')[1],(jump[0]+1 if jump else None),len(pts)
def read(path):
    raw=subprocess.run([FF,'-v','error','-i',path,'-fps_mode','passthrough','-f','rawvideo','-pix_fmt','yuv420p','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,np.uint8).reshape(-1,FRAME).copy()
def planes(f): return f[:W*H].reshape(H,W),f[W*H:W*H*5//4].reshape(H//2,W//2),f[W*H*5//4:].reshape(H//2,W//2)
def encode(frames,src,out,swap=None):
    """Writes the frames with the source's timing, colour tags and untouched audio. swap: {frame number: picture file} put in place of those frames."""
    rate,tb,jump,n=probe(src); assert n==len(frames)
    pts=f'setpts=(N+gte(N\\,{jump}))/(FRAME_RATE*TB)' if jump else 'setpts=N/(FRAME_RATE*TB)'
    tmp=out+'.part.mp4'
    p=subprocess.Popen([FF,'-v','error','-y','-f','rawvideo','-pix_fmt','yuv420p','-s',f'{W}x{H}','-framerate',rate,'-i','-','-i',src,'-map','0:v','-map','1:a?','-c:a','copy',
        '-vf',pts+',setsar=1','-fps_mode','passthrough','-c:v','libx264','-preset','slow','-crf','16','-pix_fmt','yuv420p','-colorspace','fcc','-color_primaries','bt470bg','-color_trc','bt470bg',
        '-color_range','tv','-video_track_timescale',tb,'-movflags','+faststart',tmp],stdin=subprocess.PIPE)
    for i,f in enumerate(frames):
        if swap and i in swap:   # a full picture from another step (the logo): converted the way ffmpeg reads this source
            f=np.frombuffer(subprocess.run([FF,'-v','error','-i',swap[i],'-vf','scale=out_color_matrix=fcc:out_range=tv','-f','rawvideo','-pix_fmt','yuv420p','-'],capture_output=True,check=True).stdout,np.uint8)
        p.stdin.write(f.tobytes())
    p.stdin.close(); assert p.wait()==0; os.replace(tmp,out)

# ---- measuring a card
def ground(y,keep):
    """Level of the plain ground: the commonest value among pixels outside `keep`."""
    v=y[~keep] if (~keep).any() else y.ravel(); return float(np.median(v))
def reference(Y,frames):
    """The card at rest: the frame that most of its frames show unchanged, and among those the sharpest."""
    S=[Y[i][::4,::4].astype(np.int16) for i in frames]; same=[sum(np.abs(a-b).mean()<1.5 for b in S) for a in S]
    return max(frames,key=lambda i: (same[frames.index(i)],np.abs(np.diff(Y[i].astype(np.float32),axis=1)).sum()))
def layout(T):
    """Lines and bars of the lettering in an alpha picture. Lines: (y0, y1, x0, x1) of the letters; bars: (y0, y1, x0, x1)."""
    B=T>.45; lab,n=nd.label(B,np.ones((3,3))); bars=[]; text=B.copy()
    for k,s in enumerate(nd.find_objects(lab)):
        h,w=s[0].stop-s[0].start,s[1].stop-s[1].start
        if h<=14 and w>=50 and w>6*h: bars.append((s[0].start,s[0].stop,s[1].start,s[1].stop)); text[lab==k+1]=0
    rows=np.where(text.any(1))[0]; bands=[]
    for y in rows:
        if bands and y-bands[-1][1]<=3: bands[-1][1]=y
        else: bands.append([y,y])
    big=max(b-a for a,b in bands)
    merged=[]   # a band much lower than the others (a dash, the dots of a kana) belongs to its neighbour
    for a,b in bands:
        if merged and (b-a<.3*big or merged[-1][1]-merged[-1][0]<.3*big) and a-merged[-1][1]<.12*big: merged[-1][1]=b
        else: merged.append([a,b])
    lines=[]
    for a,b in merged:
        xs=np.where(text[a:b+1].any(0))[0]; lines.append((a,b+1,int(xs.min()),int(xs.max())+1))
    return lines,bars
def alignment(lines):
    if len(lines)==1: return 'c'
    x0=np.std([l[2] for l in lines]); x1=np.std([l[3] for l in lines]); xc=np.std([(l[2]+l[3])/2 for l in lines])
    return min((x0,'l'),(x1,'r'),(xc,'c'))[1]

# ---- setting the English
def pieces(text,x,y,face,cap,sq,align):
    """Items for one line; `^2` is set as a small raised figure, as in N² ."""
    parts=re.split(r'\^(\w+)',text); sizes=[(p,cap if i%2==0 else cap*.55) for i,p in enumerate(parts) if p]
    w=sum(measure(p,face,c,sq) for p,c in sizes); left=x-{'l':0,'c':.5,'r':1}[align]*w; out=[]
    for p,c in sizes: out.append((p,left,y-(cap-c) if c<cap else y,face,c,sq,'l',0)); left+=measure(p,face,c,sq)
    return out,left-w,left
def english(card,T,report):
    """The English lettering for a card as alpha at frame size, laid over the Japanese of the alpha picture T."""
    lines,bars=layout(T); al=card.get('align') or alignment(lines); rows=card['en']; face=card.get('face','serif'); k=card.get('cap',.72); sq=card.get('squeeze',.8)
    x0=min(l[2] for l in lines+bars); x1=max(l[3] for l in lines+bars); top=min(l[0] for l in lines); bot=max(l[1] for l in lines); n,m=len(rows),len(lines)
    ax={'l':min(l[2] for l in lines),'r':max(l[3] for l in lines),'c':(x0+x1)/2}[al]; hs=[l[1]-l[0] for l in lines]; h=np.mean(hs)
    ja=card['ja'].split('/'); latin=[bool(re.fullmatch(r'[0-9A-Z%. ]+',j)) for j in ja] if len(ja)==m else [False]*m
    if n==m:   # line for line; figures and capitals keep their height, and lines of one size stay one size
        caps=[(1 if q else k)*x for x,q in zip(hs,latin)]; mids=[(l[0]+l[1])/2 for l in lines]; group=[min(j for j in range(m) if abs(hs[j]-hs[i])<.12*hs[i] and latin[j]==latin[i]) for i in range(m)]
    elif n>m: c=k*h*min(1,1.5*m/n); caps=[c]*n; mids=[(top+bot)/2+(i-(n-1)/2)*(1.3*c+4) for i in range(n)]; group=[0]*n
    else: c=min(k*h,.8*(bot-top)/n); caps=[c]*n; mids=[top+(i+.5)*(bot-top)/n for i in range(n)]; group=[0]*n
    caps=[c*s for c,s in zip(caps,card.get('size',[1]*n))]
    room={'l':W-22-ax,'r':ax-22,'c':2*min(ax-22,W-22-ax)}[al]; wide=min(room,max(1.8*(x1-x0),(x1-x0)+3*max(caps))); plan=[]
    for i,(t,c,mid) in enumerate(zip(rows,caps,mids)):
        bar=t.startswith('-- ')*-1 or t.endswith(' --')*1; t=t.strip(' -') if bar else t; jp=lines[min(i,m-1)]; lim=wide; b=gap=None
        if bar:   # the bar keeps its gap to the letters and, where it can, its far end
            b=min(bars,key=lambda q: abs((q[0]+q[1])/2-mid)); gap=max((b[2]-jp[3]) if bar>0 else (jp[2]-b[3]),c*.3); lim-=gap+1.6*c
        plan.append([t,c,mid,bar,b,gap]+list(fit(t.replace('^',''),face,c,lim,sq,card.get('least',.62)))+[lim])
    for i,p in enumerate(plan):   # one size for the lines of one size
        c=min(q[6] for j,q in enumerate(plan) if group[j]==group[i]); p[6],p[7]=fit(p[0].replace('^',''),face,c,p[8],sq,card.get('least',.62))
        if p[6]<p[1]*.98 or p[7]<.66: report.append(f"{card['video']} {p[0]}: squeeze {p[7]:.2f}, capitals {p[6]:.1f} of {p[1]:.1f}")
    items=[]; big=mask((W,H),[],None)
    for t,c,mid,bar,b,gap,cc,s,lim in plan:
        it,l,r=pieces(t,ax,mid+cc/2,face,cc,s,al); items+=it
        if bar: x,y=((r+gap,min(W-22,max(b[3],r+gap+1.6*c))) if bar>0 else (max(22,min(b[2],l-gap-1.6*c)),l-gap)); Yy,Xx=np.ogrid[:H*SS,:W*SS]; big[:]=np.maximum(big,((Xx+.5)/SS>=x)&((Xx+.5)/SS<=y)&((Yy+.5)/SS>=b[0])&((Yy+.5)/SS<=b[1]))
    big[:]=np.maximum(big,mask((W,H),items,card.get('bold')))
    return nd.gaussian_filter(small(big),card.get('soft',.6))

# ---- following the Japanese frame by frame
def warp(A,s,dx,dy,c0,sx,sy):
    """A zoomed by s (or by s = (across, down)) about c0 (x, y), moved by dx, dy and blurred by sx, sy."""
    zx,zy=s if isinstance(s,tuple) else (s,s)
    if zx!=1 or zy!=1 or dx or dy: A=nd.affine_transform(A,[1/zy,1/zx],[c0[1]-(c0[1]+dy)/zy,c0[0]-(c0[0]+dx)/zx],order=1)
    return nd.gaussian_filter(A,(sy,sx)) if sx or sy else A
def moments(A):
    w=np.clip(A,0,None); m=w.sum()
    if m<=0: return 0,(0,0),(1,1)
    y,x=np.mgrid[:A.shape[0],:A.shape[1]]; cx=(w*x).sum()/m; cy=(w*y).sum()/m
    return m,(cx,cy),(np.sqrt((w*(x-cx)**2).sum()/m),np.sqrt((w*(y-cy)**2).sum()/m))
def follow(T,D):
    """How the picture D (ink above the ground) was made from T: gain, zoom, shift and blur, and how well that explains it (0 is perfect)."""
    q=4; t=T[::q,::q]; d=D[::q,::q]; _,c0,s0=moments(t); m,c1,s1=moments(d)
    def fit(s,dx,dy,sx,sy):
        M=warp(t,s,dx/q,dy/q,c0,sx/q,sy/q); n=(M*M).sum(); g=(M*d).sum()/n if n else 0; return ((d-g*M)**2).sum()/max((d*d).sum(),1e-6),g
    best=(fit(1,0,0,0,0)[0],1,0,0,0,0)
    if best[0]>.002:
        dx,dy=(c1[0]-c0[0])*q,(c1[1]-c0[1])*q; S=[1]+[x for x in np.arange(.85,1.18,.01) if abs(x-1)>.005]; sig=[0,1,2,3,4,6,8,11,15,20,27,36]
        cand=[]
        for s in S:
            e=fit(s,dx,dy,0,0)[0]; cand.append((e,s,dx,dy,0,0))
        best=min(cand+[best])
        for _ in range(2):
            _,s,dx,dy,_,_=best; best=min([best]+[(fit(s,dx,dy,a,b)[0],s,dx,dy,a,b) for a in sig for b in sig])
            _,s,dx,dy,a,b=best; best=min([best]+[(fit(x,dx,dy,a,b)[0],x,dx,dy,a,b) for x in np.arange(s-.03,s+.031,.005)])
            _,s,dx,dy,a,b=best; best=min([best]+[(fit(s,dx+u,dy+v,a,b)[0],s,dx+u,dy+v,a,b) for u in (-4,-2,0,2,4) for v in (-4,-2,0,2,4)])
    if best[0]>.03:   # streaked cards are also stretched downwards
        _,z,dx,dy,a,b=best; sb=best
        for _ in range(2):
            sb=min([sb]+[(fit((x,x*k),dx,dy,a,b)[0],(x,x*k),dx,dy,a,b) for x in np.arange(z-.06,z+.061,.02) for k in np.arange(.4,1.61,.05)],key=lambda t:t[0])
            _,z2,dx,dy,a,b=sb; sb=min([sb]+[(fit(z2,dx,dy,u,v)[0],z2,dx,dy,u,v) for u in sig for v in sig+[48]],key=lambda t:t[0])
            _,z2,dx,dy,a,b=sb; sb=min([sb]+[(fit(z2,dx+u,dy+v,a,b)[0],z2,dx+u,dy+v,a,b) for u in (-8,-4,0,4,8) for v in (-16,-8,-4,0,4,8,16)],key=lambda t:t[0])
            z=z2[0] if isinstance(z2,tuple) else z2
        best=sb
    e,s,dx,dy,a,b=best
    c=(c0[0]*q,c0[1]*q); M=warp(T,s,dx,dy,c,a,b); n=(M*M).sum(); g=(M*D).sum()/n if n else 0; tf=(s,dx,dy,c,a,b,None)
    if e>.03:   # a smear that no blur explains (streaks, double copies): measure its kernel instead
        K=smear(warp(T,s,dx,dy,c,0,0),D); M=sg.fftconvolve(warp(T,s,dx,dy,c,0,0),K,'same'); r=((D-M)**2).sum()/max((D*D).sum(),1e-6)
        if r<e: e,g,tf=r,1,(s,dx,dy,c,0,0,K)
    return e,g,tf
def smear(A,B,ry=110,rx=28):
    """The kernel K, at most 2ry+1 by 2rx+1, with A convolved by K nearest to B."""
    P=(A.shape[0]+2*ry,A.shape[1]+2*rx); FA=np.fft.rfft2(A,P); FB=np.fft.rfft2(B,P)
    K=np.fft.irfft2(np.conj(FA)*FB/(np.abs(FA)**2+1e-3*np.mean(np.abs(FA)**2)),P)
    K=np.roll(K,(ry,rx),(0,1))[:2*ry+1,:2*rx+1]; K=np.clip(K,0,None)
    lag=lambda F: np.roll(np.fft.irfft2(F,P),(ry,rx),(0,1))[:2*ry+1,:2*rx+1]
    for _ in range(40):   # projected gradient steps keep it non-negative and close
        R=sg.fftconvolve(A,K,'same')-B; G=lag(np.conj(FA)*np.fft.rfft2(R,P)); H=sg.fftconvolve(A,G,'same'); t=(R*H).sum()/max((H*H).sum(),1e-9); K=np.clip(K-t*G,0,None)
    return K
def render(A,s,dx,dy,c,sx,sy,K):
    """A as the frame shows it: zoomed, moved and blurred, or smeared by the kernel K."""
    return sg.fftconvolve(warp(A,s,dx,dy,c,0,0),K,'same') if K is not None else warp(A,s,dx,dy,c,sx,sy)
def card(Y,U,V,frames,spec,report,ref=None):
    """Replaces the Japanese of one card in the planes Y, U, V (arrays of frames) by the English of spec."""
    r=ref if ref is not None else spec.get('ref',reference(Y,frames)); y=Y[r].astype(np.float32)
    keep0=np.abs(y-np.median(y))>30; zone=nd.binary_dilation(keep0,iterations=26)
    g0=ground(y,zone); ink=np.percentile(y[keep0],99.5 if y[keep0].mean()>g0 else .5)
    T=np.clip((y-g0)/(ink-g0),0,1); T[~zone]=0; E=english(spec,T,report)
    cu,cv=[float(np.median(P[r][(T[::2,::2]>.9)])) for P in (U,V)]; gu,gv=[float(np.median(P[r][~zone[::2,::2]])) for P in (U,V)]
    zone=nd.binary_dilation(zone|(E>.02),iterations=30); log=[]
    for i in frames:
        y=Y[i].astype(np.float32); g=ground(y,zone); z=zone; own=nd.binary_dilation(np.abs(y-g)>12,iterations=12)
        if (own&~zone).mean()<.1: z=zone|own   # letters thrown outside the card's usual place (a glitch frame) still count as letters
        D=(y-g)*z; err,gain,tf=follow(T,D/(ink-g0))
        MT=render(T,*tf)*gain; ME=render(E,*tf)*gain; plain=spec.get("plain") or (np.abs(y[~z]-g)<8).mean()>.985
        u,v=U[i].astype(np.float32),V[i].astype(np.float32); hu,hv=float(np.median(u[~zone[::2,::2]])),float(np.median(v[~zone[::2,::2]]))
        h=lambda A: A.reshape(H//2,2,W//2,2).mean((1,3))
        if plain: y2=g+ME*(ink-g0); u2=hu+h(ME)*(cu-gu); v2=hv+h(ME)*(cv-gv)
        else:
            y2=y+(ME-MT)*(ink-g0); u2=u+h(ME-MT)*(cu-gu); v2=v+h(ME-MT)*(cv-gv)
            left=((D/(ink-g0)>.3)&(ME<.02)&((y2-g)/(ink-g0)>.3)).sum()/max(1,((D/(ink-g0)>.3)).sum())   # Japanese ink still standing
            report.append(f"{spec['video']} frame {i} over footage: fit {err:.3f}, Japanese left {left:.3f}")
        Y[i]=np.clip(np.round(y2),0,255); U[i]=np.clip(np.round(u2),0,255); V[i]=np.clip(np.round(v2),0,255); log.append((i,round(float(err),4),round(float(gain if tf[6] is None else tf[6].sum()),3),bool(plain)))
    return r,log

# ---- a still of the game shown in the footage: lay on what its English version changes
def picture(path):
    """A picture file as Y, U, V planes, converted the way ffmpeg reads these movies."""
    raw=subprocess.run([FF,'-v','error','-i',path,'-vf','scale=out_color_matrix=fcc:out_range=tv','-f','rawvideo','-pix_fmt','yuv420p','-'],capture_output=True,check=True).stdout
    return [p.astype(np.float32) for p in planes(np.frombuffer(raw,np.uint8))]
def grade(m,y):
    """The tone curve taking the picture's values m to the frame's values y (a table over 0..255)."""
    k=np.clip(np.round(m),0,255).astype(int).ravel(); y=y.ravel(); n=np.bincount(k,minlength=256); t=np.bincount(k,y,256)/np.maximum(n,1)
    have=n>20; t=np.interp(np.arange(256),np.arange(256)[have],t[have]) if have.any() else np.arange(256.)
    return np.maximum.accumulate(t)
def still(Y,U,V,frames,spec,report):
    """Frames showing the still spec['still']: where its English version differs, the English still, placed, focused and graded as the frame shows it, replaces the frame."""
    O=picture(f"{SRC}/images/{spec['still']}.png"); E=picture(f"{SRC}/redrawn/images/en/{spec['still']}.png"); o,e=O[0],E[0]; inner=(slice(16,-16),slice(16,-16)); at=(1,0,0,0)
    def err(t,y):
        m=warp(o,t[0],t[1],t[2],(W/2,H/2),t[3],t[3]); return np.abs(y-np.interp(m,np.arange(256),grade(m[inner],y[inner])))[inner].mean()
    for n,i in enumerate(frames):
        y=Y[i].astype(np.float32); step=[.5,.5,.5]
        grid=[(s,x,z,b) for s in (.99,1,1.01) for x in np.arange(-3,3.1,.5) for z in np.arange(-3,3.1,.5) for b in (0,.5,1,1.5,2)] if n==0 else \
             [(at[0]+ds,at[1]+x,at[2]+z,max(0,at[3]+b)) for ds in (-.005,0,.005) for x in (-.5,0,.5) for z in (-.5,0,.5) for b in (-.5,0,.5)]
        at=min(grid,key=lambda t: err(t,y)); s,dx,dy,b=at; ok=err(at,y)
        k=nd.gaussian_filter(nd.binary_dilation(warp(np.abs(e-o),s,dx,dy,(W/2,H/2),0,0)>6,iterations=3).astype(np.float32),1.5)   # where the English differs, the graded still replaces the frame
        for P,A,B,sc in ((Y,o,e,1),(U,O[1],E[1],2),(V,O[2],E[2],2)):
            c=(W/2/sc,H/2/sc); m=warp(A,s,dx/sc,dy/sc,c,b/sc,b/sc); me=warp(B,s,dx/sc,dy/sc,c,b/sc,b/sc); f=P[i].astype(np.float32); kk=k if sc==1 else k.reshape(H//2,2,W//2,2).mean((1,3))
            g=grade(m[8:-8,8:-8],f[8:-8,8:-8]); P[i]=np.clip(np.round(f*(1-kk)+np.interp(me,np.arange(256),g)*kk),0,255)
        report.append(f"{spec['video']} frame {i}: still {spec['still']} at zoom {s:.3f}, shift {dx:+.1f},{dy:+.1f}, blur {b:.1f}, left over {ok:.2f}")

def cards(video):
    """The cards of one video, from art-movies.json: (first frame, last frame, entry)."""
    return [(c['frames'][0],c['frames'][1],c) for c in TEXT['cards'] if c['video']==video]
def card_frames(video,frames=None,report=None):
    """Yields (frame number, YUV frame) for every frame that a card changes. For EVA_OP this is what a later step lays the logo over."""
    src=f'{WEB}/assets/movie/{video}.mp4'; F=read(src) if frames is None else frames; P=[planes(f) for f in F]
    Y,U,V=[np.stack([p[k] for p in P]) for k in range(3)]
    for a,b,c in cards(video):
        if 'still' in c: still(Y,U,V,list(range(a,b+1)),c,report if report is not None else [])
        else:
            r,log=card(Y,U,V,list(range(a,b+1)),c,report if report is not None else [])
            if report is not None: report.append(f"{video} {a}-{b} ref {r} {c['ja']}: worst fit {max(l[1] for l in log)}")
        for i in range(a,b+1): yield i,np.concatenate([Y[i].ravel(),U[i].ravel(),V[i].ravel()])
def build(video,report):
    src=f'{WEB}/assets/movie/{video}.mp4'; F=read(src)
    for i,f in list(card_frames(video,F.copy(),report)): F[i]=f
    out=f'{WEB}/assets/movie/en/{video}.mp4'; encode(F,src,out); swap={}
    logo=f'{WEB}/assets/movie/en/logo_op'
    if video=='EVA_OP' and os.path.isdir(logo):   # the logo, redrawn by its own step, as full frames named by frame number
        swap={int(n[:-4]):f'{logo}/{n}' for n in os.listdir(logo) if re.fullmatch(r'\d{5}\.png',n)}
        if swap: encode(F,src,f'{WEB}/assets/movie/en/{video}.mp4',swap); report.append(f'{video}: {len(swap)} logo frames laid in')
    return out

if __name__=='__main__':
    TEXT=json.load(open(SRC+'/translation/art-movies.json',encoding='utf-8')); os.makedirs(WEB+'/assets/movie/en',exist_ok=True); report=[]
    for v in sorted({c['video'] for c in TEXT['cards']}):
        if not sys.argv[3:] or v in sys.argv[3:]: print(build(v,report),flush=True)
    print('\n'.join(report))
else: TEXT=None
