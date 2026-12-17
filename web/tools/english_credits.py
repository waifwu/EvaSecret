# Redraws the ending credits (movie EVA_ED) in English, into web/assets/movie/en/EVA_ED.mp4: same frames, same timing, the original sound untouched.
# The original scrolls white vertical columns rightward over a still picture. Here each column group becomes a horizontal block (role small above, names below),
# blocks are stacked top-down into columns that pass the screen when their Japanese did, at the same speed, with the same fade.
# The words come from data_bin/translation/art-credits.json. Usage: python3 english_credits.py <data_bin> <web>   (needs ffmpeg on the PATH)
import json,os,subprocess,sys
import numpy as np
from scipy import ndimage as nd
from lettering import SS,mask,measure
SRC,WEB=sys.argv[1:3]; IN=WEB+'/assets/movie/EVA_ED.mp4'; OUT=WEB+'/assets/movie/en/EVA_ED.mp4'; os.makedirs(os.path.dirname(OUT),exist_ok=True)
W,H=640,448; T=json.load(open(SRC+'/translation/art-credits.json',encoding='utf-8'))['credits']
# Measured on the original: the strip moves 1.479038 px a frame, 1.529435 from frame 5589.3 on; the lettering fades in over frames 400-582,
# the picture is still from frame 230 to 6896 (frames 250-380 have no lettering), and fades to black from 6897.
def scroll(f): return 1.479038*f-635.848 if f<5589.3 else 1.529435*f-917.531
def fade(f): return min(1,max(0,(f-400.5)/181))
FIRST,LAST,DARK=395,6900,6897  # frames FIRST to LAST, and any later one the English still crosses, are drawn anew; from DARK on darkened as the original is
PEAK,SOFT=.95,.5               # the white of the lettering at its fullest, and its softness (px)
ROLE,NAME,TOP,BOTTOM,GAP,SPREAD,FILL=10,14,62,396,22,96,230  # a column of few credits spreads them down to about FILL, as the Japanese columns reach
STYLE={"role":("serif",ROLE,1,16,str.upper),"character":("serif",ROLE,1,16,str.upper),"name":("serif",NAME,0,21,str)}

def block(lines):
    """Lines of one credit: (text, face, cap, track, top of its line) and the block's width and height."""
    out=[];y=0;prev=None
    for l in lines:
        face,cap,track,step,case=STYLE[l[0]]; text=case(l[2])
        if prev=='name' and l[0]=='role': y+=5
        out.append((text,face,cap,track,y)); y+=step; prev=l[0]
    return out,max(measure(t,f,c,track=k) for t,f,c,k,_ in out),y-(4 if prev=='name' else 4)
cells=[(c['x'],*block(c['lines'])) for c in T]
# Stacks: consecutive credits go one under the other while they fit the band and their own places lie within SPREAD of each other.
stacks=[]
for c in cells:
    s=stacks[-1] if stacks else None
    if s and sum(d[3] for d in s)+GAP*len(s)+c[3]<=BOTTOM-TOP and s[0][0]-c[0]<=2*SPREAD: s.append(c)
    else: stacks.append([c])
place=[(max(d[0] for d in s)+min(d[0] for d in s))/2 for s in stacks]; wide=[max(d[2] for d in s) for s in stacks]
for _ in range(500):  # push apart neighbours that would touch, keeping later credits to the left
    for i in range(len(stacks)-1):
        need=(wide[i]+wide[i+1])/2+26-(place[i]-place[i+1])
        if need>0: place[i]+=need/2; place[i+1]-=need/2
assert all(place[i]-place[i+1]>=(wide[i]+wide[i+1])/2+25.9 for i in range(len(stacks)-1))
late=max(abs(p-d[0]) for p,s in zip(place,stacks) for d in s); print(f'{len(cells)} credits in {len(stacks)} columns; at most {late/1.479:.0f} frames from the original')
# The whole strip of lettering, SS times finer across than the picture: x on screen = u + scroll(f).
U0=int(min(place)-300); UW=int(max(place)+300)-U0; strip=np.zeros((H,UW*SS),np.float32)
for p,s in zip(place,stacks):
    y=TOP; gap=min(44,max(GAP,(FILL-sum(d[3] for d in s))/max(1,len(s)-1)))
    for x,items,w,h in s:
        left=int(p-U0-w/2-20); cw=int(w+40)
        big=mask((cw,H),[(t,p-U0-left,y+top+cap,face,cap,1,'c',k) for t,face,cap,k,top in items])
        strip[:,left*SS:(left+cw)*SS]=np.maximum(strip[:,left*SS:(left+cw)*SS],big.reshape(H,SS,-1).mean(1)); y+=h+gap
strip=nd.gaussian_filter1d(strip,SOFT,axis=0)
def lettering(f):
    o=-int(round((scroll(f)+U0)*SS)); a=np.zeros(W*SS,np.float32)[None].repeat(H,0)
    lo,hi=max(0,-o),min(W*SS,UW*SS-o)
    if hi>lo: a[:,lo:hi]=strip[:,lo+o:hi+o]
    return nd.gaussian_filter1d(a.reshape(H,W,SS).mean(2),SOFT,axis=1)

dec=subprocess.Popen(['ffmpeg','-v','error','-i',IN,'-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
enc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-framerate','30000/1001','-i','-','-i',IN,'-map','0:v','-map','1:a','-c:a','copy',
    '-vf','setpts=N+gt(N\\,0),scale=out_color_matrix=fcc:out_range=tv,format=yuv420p,setparams=range=tv:colorspace=fcc:color_trc=bt470bg:color_primaries=bt470bg,setsar=1','-fps_mode','passthrough','-video_track_timescale','30000',
    '-c:v','libx264','-preset','slow','-crf','16','-color_range','tv','-colorspace','fcc','-color_trc','bt470bg','-color_primaries','bt470bg','-movflags','+faststart',OUT],stdin=subprocess.PIPE)
plate=np.zeros((H,W,3),np.float64); n=0; f=k=0; edge=np.r_[0:55,410:H]
while True:
    raw=dec.stdout.read(W*H*3)
    if len(raw)<W*H*3: break
    frame=np.frombuffer(raw,np.uint8).reshape(H,W,3)
    if 250<=f<=380: plate+=frame; n+=1
    if f>=FIRST:
        a=lettering(f)*PEAK*fade(f)
        if f<=LAST or a.max()>0:
            pic=plate/n; g=(frame[edge]*pic[edge]).sum()/(pic[edge]**2).sum() if f>=DARK else 1
            frame=np.clip(g*(pic*(1-a[...,None])+255*a[...,None])+.5,0,255).astype(np.uint8)
    enc.stdin.write(frame.tobytes()); f+=1+(f==0); k+=1  # f counts frame times: the second frame comes two times after the first, as in the original
enc.stdin.close(); enc.wait(); dec.wait(); print(f'{k} frames written to {OUT}')
