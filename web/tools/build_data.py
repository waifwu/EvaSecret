# Builds web/data/{vars,images,voices,album,script}: the tables the player needs. Usage: python3 build_data.py <data_bin> <web>
import csv,json,os,struct,sys,shutil
SRC,WEB=sys.argv[1:3]; sys.path.insert(0,os.path.join(SRC,'tools')); import afs,g2
tsv=lambda p: list(csv.DictReader(open(p,encoding='utf-8'),delimiter='\t',quoting=csv.QUOTE_NONE))
out=lambda n,x: json.dump(x,open(os.path.join(WEB,'data',n),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
unq=lambda s: s.replace('\\\\','\\')
V=[]; C=[]
for r in tsv(SRC+'/script/variables.tsv'):
    d=dict(name=r['name'],scope=int(r['scope']),type=r['type'],at=int(r['number']),size=int(r['array_size']))
    if d['scope']==2: C.append(d|dict(values=[])); continue
    if r['initial_value']: d['init']=r['initial_value']
    V.append(d)
by={c['name']:c for c in C}
for r in tsv(SRC+'/script/constants.tsv'):
    v=by[r['table']]['values']; assert int(r['index'])==len(v); v.append(int(r['value']) if r['type']=='int' else unq(r['value'] or ''))
assert all(len(c['values'])<=c['size'] for c in C)
out('vars.json',dict(vars=V,consts=C))
def anims(d):   # sprite animations: lists of [op, operands...]; section type 3
    for i in range(struct.unpack_from('<I',d,8)[0]):
        t,sz,o,_=struct.unpack_from('<IIII',d,16+16*i)
        if t!=3: continue
        assert d[o:o+4]==b'ANM\0'; n=struct.unpack_from('<I',d,o+12)[0]; A=[]; N={0:0,1:0,2:0,3:2,4:1,5:0,6:2,7:3,8:2,9:5,11:0,12:0}
        for k in range(n):
            count,p=struct.unpack_from('<II',d,o+16+8*k); p+=o; ops=[]
            while count:   # a few animations are empty
                c=struct.unpack_from('<I',d,p)[0]; assert c in N,(c,k); a=list(struct.unpack_from(f'<{N[c]}i',d,p+4)); ops.append([c]+a); p+=4+4*N[c]
                if c in(0,2) or p>=o+sz: break
            A.append(ops)
        return A
I={}
for r in tsv(SRC+'/images.tsv'):
    k=r['source'][:-4].upper(); e=I.setdefault(k,dict(f=[])); assert int(r['frame'])==len(e['f']); e['f'].append([r['image'],int(r['width']),int(r['height']),int(r['left']),int(r['top'])])
bad=[]
for k,e in I.items():
    try: a=anims(open(f'{SRC}/files/{k}.SPD','rb').read())
    except (AssertionError,struct.error) as x: bad.append((k,str(x))); a=None
    if a: e['a']=a
out('images.json',I)
key=lambda f: os.path.splitext(f.replace('\\','/').split('/')[-1].strip())[0].upper()   # picture album: [picture that unlocks it, small picture, full picture]
rows=[[key(x) for x in l.split(',')[:3]] for l in open(SRC+'/files/ALBUM.TXT',encoding='cp932').read().splitlines() if l.strip()]
assert all(k in I for r in rows for k in r); out('album.json',rows); print('album',len(rows))
v=[n for n,_,_ in afs.entries(SRC+'/files/VOICE.AFS')]; print('voices',len(v),v[:3]); out('voices.json',[os.path.splitext(x)[0] for x in v])
shutil.copyfile(SRC+'/files/SOE.G2',WEB+'/data/SOE.G2'); print('vars',len(V),'tables',len(C),'images',len(I),'animated',sum('a' in e for e in I.values()),'unread animations',len(bad),bad[:8])
