# Makes the pictures the player shows, WebP in <web>/assets/2x, from the PNG masters at twice the game's size in data_bin/2x, which upscale.py
# makes from the game's own (data_bin/images) and those drawn for this player (data_bin/redrawn). The site has no others.
# They are upscaled guesses, so they are kept at quality 90: with their colour at half resolution, as WebP keeps it, they lose nothing the
# game's own pictures had. Their transparency is exact, and their colour, weighted by it, has to match the master's to within LEAST dB; those
# that do not, about one in twelve, mostly small pieces in strong colours, are lossless, decoded again and compared with their master.
# Only what is missing or older than its master is made.
# Usage: python3 pack_images.py <data_bin> <web>     Needs cwebp and dwebp (brew install webp) and ffmpeg.
import os,re,subprocess,sys
from concurrent.futures import ThreadPoolExecutor
SRC,WEB=sys.argv[1:3]; ASSETS=WEB+'/assets'; LEAST=36
run=lambda *a: subprocess.run(a,capture_output=True,check=True).stdout
def masters():
    root,to=SRC+'/2x',ASSETS+'/2x'
    for d,_,files in os.walk(root):
        for f in files:
            if f.endswith('.png'): yield f'{d}/{f}',os.path.normpath(f'{to}/{os.path.relpath(d,root)}/{f[:-4]}.webp'),True
def same(png,part):
    seen=run('dwebp','-quiet','-pam',part,'-o','-').split(b'ENDHDR\n',1)[1]
    return seen==run('ffmpeg','-v','error','-nostdin','-i',png,'-f','rawvideo','-pix_fmt','rgba','-')
def close(png,part):
    pam=part+'.pam'; run('dwebp','-quiet','-pam',part,'-o',pam)
    try: said=subprocess.run(['ffmpeg','-nostdin','-i',png,'-i',pam,'-lavfi','[0:v]format=rgba,premultiply=inplace=1[a];[1:v]format=rgba,premultiply=inplace=1[b];[a][b]psnr','-f','null','-'],capture_output=True,text=True,check=True).stderr
    finally: os.remove(pam)
    m=re.search(r'PSNR r:\S+ g:\S+ b:\S+ a:(\S+) average:(\S+)',said)
    return m and m[1]=='inf' and (m[2]=='inf' or float(m[2])>=LEAST)
def pack(job):
    png,webp,lossy=job; part=webp+'.part'; os.makedirs(os.path.dirname(webp),exist_ok=True)
    if lossy:
        run('cwebp','-quiet','-q','90','-sharp_yuv','-alpha_q','100',png,'-o',part)
        if close(png,part): os.replace(part,webp); return
    run('cwebp','-quiet','-lossless','-exact','-z','9',png,'-o',part)
    if not same(png,part): os.remove(part); return png
    os.replace(part,webp)
jobs=list(masters()); old=[j for j in jobs if not os.path.exists(j[1]) or os.path.getmtime(j[1])<os.path.getmtime(j[0])]
with ThreadPoolExecutor(os.cpu_count()) as pool: bad=[p for p in pool.map(pack,old) if p]
size=lambda i: sum(os.path.getsize(j[i]) for j in jobs if os.path.exists(j[i]))/1e6
print(f'{len(jobs)} pictures, {len(old)-len(bad)} made now, each as its master: {size(0):.1f} MB of PNG to {size(1):.1f} MB of WebP')
if bad: sys.exit('Not made, as they came out different: '+', '.join(bad))
