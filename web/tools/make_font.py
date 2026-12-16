# Turns the game's bitmap lettering (FONT.PF, 26 by 26 pixel cells with soft grey edges) into web/assets/letters.ttf.
# The half-bright line of every letter is followed and stored as a smooth outline, so it stays sharp at any window size.
# Only letters that the script or the menus use are kept. Usage: python3 make_font.py <data_bin> <web>
import glob,os,struct,sys
SRC,WEB=sys.argv[1:3]; UNIT=100; EM=24*UNIT; DROP=0.12*EM     # 24 pixels to the em. Letters hang 12% below the line, like in other Japanese fonts
FILL=[0,0,0,0,0,.2,.2,.2,.2,.4,.4,.4,.6,.6,.8,1]              # brightness of each grey value; 0 to 4 are the black edge
SPECIAL={0x203c:0xe002,0x2665:0xe003,0x2049:0xe00a}           # the game keeps its own double signs and heart in a private corner of the font
PAIRS={'N\u00b2':0xe000,'S\u00b2':0xe001}                       # and two-character signs: these are drawn whenever the pair is written
def load(path):
    d=open(path,'rb').read(); out={}
    for o in struct.unpack_from('<%dI'%struct.unpack_from('<I',d,0x58)[0],d,0x5c):
        kind,=struct.unpack_from('<I',d,o+0x10); w,h=struct.unpack_from('<2h',d,o+0x1c); bmp,ranges,table,_,index,_,metric=struct.unpack_from('<7I',d,o+0x2c); size=((w*h*4+7>>3)+15)&~15
        for r in range(ranges):
            a,b,i0,g0=struct.unpack_from('<4i',d,o+table+16*r)
            for c in range(a,b+1):
                k,=struct.unpack_from('<H',d,o+index+2*(i0+c-a))
                if k!=0xffff and c not in out: k+=g0; out[c]=(w,h,d[o+bmp+size*k:o+bmp+size*(k+1)],struct.unpack_from('<8h',d,o+metric+(16*k if kind&8 else 0)))
    return out
def outline(w,h,b,iso=.5):
    v=[[0]*(w+2) for _ in range(h+2)]
    for i in range(w*h): v[i//w+1][i%w+1]=FILL[b[i>>1]>>(4*(i&1))&15]
    nxt={}; at={}
    for y in range(h+1):
        for x in range(w+1):
            c=[(x,y),(x+1,y),(x+1,y+1),(x,y+1)]; z=[v[q][p] for p,q in c]; inside=[t>=iso for t in z]; cross=[]
            for i in range(4):
                j=(i+1)%4
                if inside[i]==inside[j]: continue
                key=(i%2,min(c[i][0],c[j][0]),min(c[i][1],c[j][1])); t=(iso-z[i])/(z[j]-z[i]); at[key]=(c[i][0]+(c[j][0]-c[i][0])*t-.5,c[i][1]+(c[j][1]-c[i][1])*t-.5); cross.append((key,inside[j]))
            n=len(cross)
            for i,(key,enter) in enumerate(cross):                # leaving the letter on one side, the edge runs to where it is entered again
                if not enter: nxt[key]=cross[(i+(1 if sum(z)/4>=iso else n-1))%n][0]
    out=[]
    while nxt:
        s=k=next(iter(nxt)); line=[]
        while k in nxt: line.append(at[k]); k=nxt.pop(k)
        assert k==s; out.append(line)
    return out
def glyph(g):
    w,h,b,m=g; paths=[]
    for line in outline(w,h,b):
        p=[(round((x-m[0])*UNIT),round((m[1]-y)*UNIT-DROP)) for x,y in line]; p=[q for i,q in enumerate(p) if q!=p[i-1]]
        if len(p)>2: paths.append(p)
    if not paths: return b'',m[6]*UNIT,0,0,(0,0,0,0)
    X=[x for p in paths for x,_ in p]; Y=[y for p in paths for _,y in p]; box=(min(X),min(Y),max(X),max(Y)); ends=[]; n=-1
    for p in paths: n+=len(p); ends.append(n)
    flags=bytearray(); dx=bytearray(); dy=bytearray(); px=py=0
    for p in paths:                                               # every point is a control point, so the outline is a smooth curve between them
        for x,y in p:
            f=0
            for d,short,same,buf in ((x-px,2,16,dx),(y-py,4,32,dy)):
                if d==0: f|=same
                elif -256<d<256: f|=short|(same if d>0 else 0); buf.append(abs(d))
                else: buf+=struct.pack('>h',d)
            flags.append(f); px,py=x,y
    out=struct.pack('>5h',len(paths),*box)+struct.pack('>%dH'%len(ends),*ends)+struct.pack('>H',0)+flags+dx+dy
    return out+b'\0'*(-len(out)%4),m[6]*UNIT,n+1,len(paths),box
letters=load(SRC+'/files/FONT.PF'); w,h,b,m=letters[0xe001]; letters[0xb2]=(w,h,bytes(v if i%13>7 else 0 for i,v in enumerate(b)),(17,*m[1:6],8,m[7])); want={0xb2,*SPECIAL}|set(range(0x20,0x7f))|set(range(0x3000,0x3100))|set(range(0xff01,0xff5f))
for f in [SRC+'/script/SOE.txt',WEB+'/data/vars.json',*glob.glob(WEB+'/js/*.js')]: want|={ord(c) for c in open(f,encoding='utf-8').read()}
have=sorted(c for c in want if SPECIAL.get(c,c) in letters and c<0x10000); G=[(b'',EM,0,0,(0,0,0,0))]+[glyph(letters[SPECIAL.get(c,c)]) for c in have]+[glyph(letters[c]) for c in PAIRS.values()]
glyf=b''.join(g[0] for g in G); loca=[0]
for g in G: loca.append(loca[-1]+len(g[0]))
boxes=[g[4] for g in G if g[2]]; B=(min(b[0] for b in boxes),min(b[1] for b in boxes),max(b[2] for b in boxes),max(b[3] for b in boxes)); up,down=round(EM-DROP),round(-DROP); name='Game letters'
groups=[]
for i,c in enumerate(have,1):
    if groups and groups[-1][1]==c-1: groups[-1][1]=c
    else: groups.append([c,c,i])
cmap=struct.pack('>HHHHI',0,1,3,10,12)+struct.pack('>HHIII',12,0,16+12*len(groups),0,len(groups))+b''.join(struct.pack('>3I',*g) for g in groups)
place=lambda c: have.index(ord(c))+1
firsts=sorted((place(p[0]),place(p[1]),len(have)+1+i) for i,p in enumerate(PAIRS)); k=len(firsts); sets=b''.join(struct.pack('>5H',1,4,new,2,second) for _,second,new in firsts)
liga=struct.pack('>3H%dH'%k,1,6+2*k+10*k,k,*[6+2*k+10*i for i in range(k)])+sets+struct.pack('>2H%dH'%k,1,k,*[f for f,_,_ in firsts])
gsub=struct.pack('>2H3H',1,0,10,30,44)+struct.pack('>H4s5H',1,b'DFLT',8,4,0,0,0xffff)+struct.pack('>2H',1,0)+struct.pack('>H4s4H',1,b'ccmp',8,0,1,0)+struct.pack('>6H',1,4,4,0,1,8)+liga
names=[(1,name),(2,'Regular'),(3,name),(4,name),(5,'Version 1'),(6,'GameLetters')]; text=b''; records=b''
for i,t in names: t=t.encode('utf-16-be'); records+=struct.pack('>6H',3,1,0x409,i,len(t),len(text)); text+=t
T={'GSUB':gsub,'head':struct.pack('>IIIIHHQQ4hHHhhh',0x10000,0x10000,0,0x5f0f3cf5,0,EM,0,0,*B,0,8,2,1,0),
 'hhea':struct.pack('>I3hH11hH',0x10000,up,down,0,max(g[1] for g in G),B[0],0,B[2],1,0,0,0,0,0,0,0,len(G)),
 'maxp':struct.pack('>I14H',0x10000,len(G),max(g[2] for g in G),max(g[3] for g in G),0,0,2,0,0,0,0,0,0,0,0),
 'OS/2':struct.pack('>HhHHH11h10s4I4sHHH3hHHII2h3H',4,EM,400,5,0,*[EM//10]*10,0,bytes(10),1|1<<30,1<<17,0,0,b'GAME',0x40,have[0],have[-1],up,down,0,up,-down,1<<17,0,EM//2,round(EM*.7),0,32,1),
 'hmtx':b''.join(struct.pack('>Hh',g[1],g[4][0]) for g in G),'cmap':cmap,'loca':struct.pack('>%dI'%len(loca),*loca),'glyf':glyf,'name':struct.pack('>3H',0,len(names),6+12*len(names))+records+text,'post':struct.pack('>IIhhIIIII',0x30000,0,-EM//10,EM//20,0,0,0,0,0)}
pad=lambda b: b+b'\0'*(-len(b)%4); total=lambda b: sum(struct.unpack('>%dI'%(len(pad(b))//4),pad(b)))&0xffffffff
n=len(T); k=n.bit_length()-1; body=b''; heads=b''; at={}
for tag in sorted(T): at[tag]=12+16*n+len(body); heads+=struct.pack('>4s3I',tag.encode(),total(T[tag]),at[tag],len(T[tag])); body+=pad(T[tag])
font=bytearray(struct.pack('>IHHHH',0x10000,n,16<<k,k,16*n-(16<<k))+heads+body); struct.pack_into('>I',font,at['head']+8,(0xb1b0afba-total(bytes(font)))&0xffffffff)
open(WEB+'/assets/letters.ttf','wb').write(font); script={ord(c) for c in open(SRC+'/script/SOE.txt',encoding='utf-8').read()}; print('letters',len(have),'bytes',len(font),'in the script but not in the game font:',''.join(map(chr,sorted(c for c in script if c>0x7f and c not in have))) or 'none')
