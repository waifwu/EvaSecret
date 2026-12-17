# Makes the pictures the player shows, lossless WebP in <web>/assets, from the PNG masters: data_bin/images (the game's own) and data_bin/redrawn (everything drawn
# for this player, in folders laid out like <web>/assets). Only what is missing or older than its master is made. Every picture is decoded again and compared with its master.
# Usage: python3 pack_images.py <data_bin> <web>     Needs cwebp and dwebp (brew install webp) and ffmpeg.
import os,subprocess,sys
from concurrent.futures import ThreadPoolExecutor
SRC,WEB=sys.argv[1:3]; ASSETS=WEB+'/assets'
run=lambda *a: subprocess.run(a,capture_output=True,check=True).stdout
def masters():
    for root,to in ((SRC+'/images',ASSETS+'/images'),(SRC+'/redrawn',ASSETS)):
        for d,_,files in os.walk(root):
            for f in files:
                if f.endswith('.png'): yield f'{d}/{f}',os.path.normpath(f'{to}/{os.path.relpath(d,root)}/{f[:-4]}.webp')
def pack(job):
    png,webp=job; part=webp+'.part'; os.makedirs(os.path.dirname(webp),exist_ok=True)
    run('cwebp','-quiet','-lossless','-exact','-z','9',png,'-o',part)
    seen=run('dwebp','-quiet','-pam',part,'-o','-').split(b'ENDHDR\n',1)[1]
    if seen!=run('ffmpeg','-v','error','-nostdin','-i',png,'-f','rawvideo','-pix_fmt','rgba','-'): os.remove(part); return png
    os.replace(part,webp)
jobs=list(masters()); old=[j for j in jobs if not os.path.exists(j[1]) or os.path.getmtime(j[1])<os.path.getmtime(j[0])]
with ThreadPoolExecutor(os.cpu_count()) as pool: bad=[p for p in pool.map(pack,old) if p]
size=lambda i: sum(os.path.getsize(j[i]) for j in jobs if os.path.exists(j[i]))/1e6
print(f'{len(jobs)} pictures, {len(old)-len(bad)} made now, each the same as its master: {size(0):.1f} MB of PNG, {size(1):.1f} MB of WebP')
if bad: sys.exit('Not made, as they came out different: '+', '.join(bad))
