# Makes the 2x pictures: every PNG master, the game's own (data_bin/images) and those drawn for this player (data_bin/redrawn), upscaled to
# twice its size by waifu2x (the cunet model, no noise removal), into data_bin/2x laid out like <web>/assets: data_bin/images/X.png becomes
# data_bin/2x/images/X.png, data_bin/redrawn/images/en/X.png becomes data_bin/2x/images/en/X.png. pack_images.py then makes the player's WebP.
# Only what is missing or older than its master is made, so after a picture is redrawn, running this again upscales just that one.
# A picture's colour is upscaled with its transparent part filled from the nearest visible pixel, so no dark rim comes in from outside, and its
# transparency on its own, as a grey picture. Where the master is fully see-through or fully solid all around a pixel, so is the result.
# Each result is shrunk back to the master's size and compared with it, to catch a broken run.
# Usage: uv run --with pillow --with numpy --with scipy python3 upscale.py <data_bin> [waifu2x folder]
# The waifu2x folder is waifu2x-ncnn-vulkan's release, by default the one in <data_bin>/upscalers/waifu2x.
import glob, os, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = sys.argv[1]; OUT = os.path.join(SRC, '2x')
W2X = sys.argv[2] if len(sys.argv) > 2 else max(glob.glob(os.path.join(SRC, 'upscalers', 'waifu2x', 'waifu2x-ncnn-vulkan-*')), default=None)
if not W2X or not os.path.exists(os.path.join(W2X, 'waifu2x-ncnn-vulkan')): sys.exit('waifu2x-ncnn-vulkan was not found: give its folder')
MODEL = [os.path.join(W2X, 'waifu2x-ncnn-vulkan'), '-m', os.path.join(W2X, 'models-cunet'), '-n', '0', '-s', '2', '-f', 'png']
BATCH, LEAST, SMALL = 160, 16, 30.0  # pictures given to waifu2x at once; the least size it is given (smaller ones are padded); the faithfulness in dB below which a result is reported

def masters():
    for root, to in ((os.path.join(SRC, 'images'), os.path.join(OUT, 'images')), (os.path.join(SRC, 'redrawn'), OUT)):
        for d, _, files in os.walk(root):
            for f in sorted(files):
                if f.lower().endswith('.png'): yield os.path.join(d, f), os.path.normpath(os.path.join(to, os.path.relpath(d, root), f))

def read(png):
    a = np.asarray(Image.open(png).convert('RGBA')).copy(); hidden = a[..., 3] == 0
    if hidden.any() and not hidden.all(): _, (iy, ix) = ndimage.distance_transform_edt(hidden, return_indices=True); a[..., :3] = a[iy, ix, :3]
    return a

# The parts waifu2x is given: the colour, and the transparency if there is any, each padded with its own edge to at least LEAST each way.
def prepare(job, work):
    n, (png, _) = job; a = read(png); h, w = a.shape[:2]; pad = ((0, max(0, LEAST - h)), (0, max(0, LEAST - w)), (0, 0))
    if a[..., 3].max() == 0 or (a == a[0, 0]).all(): return n, a, False  # nothing to see, or one colour: doubled as it is
    Image.fromarray(np.pad(a[..., :3], pad, mode='edge')).save(os.path.join(work, 'rgb', f'{n}.png'), compress_level=1)
    alpha = a[..., 3].min() < 255
    if alpha: Image.fromarray(np.pad(np.repeat(a[..., 3:], 3, axis=2), pad, mode='edge')).save(os.path.join(work, 'alpha', f'{n}.png'), compress_level=1)
    return n, a, True

def finish(job, a, modelled, work):
    n, (png, out) = job; h, w = a.shape[:2]; big = lambda x: x.repeat(2, axis=0).repeat(2, axis=1)
    if not modelled: b = big(a)
    else:
        b = np.empty((2 * h, 2 * w, 4), np.uint8); b[..., :3] = np.asarray(Image.open(os.path.join(work, 'rgb-2x', f'{n}.png')).convert('RGB'))[:2 * h, :2 * w]
        if a[..., 3].min() == 255: b[..., 3] = 255
        else:
            m = np.asarray(Image.open(os.path.join(work, 'alpha-2x', f'{n}.png')).convert('RGB'))[:2 * h, :2 * w].astype(np.uint16).sum(axis=2) // 3
            m[big(ndimage.maximum_filter(a[..., 3], 3, mode='nearest')) == 0] = 0; m[big(ndimage.minimum_filter(a[..., 3], 3, mode='nearest')) == 255] = 255; b[..., 3] = m
    b[b[..., 3] == 0, :3] = 0  # what cannot be seen is black, which packs smaller
    # Faithfulness: the result shrunk back by averaging each 2x2 square, against the master, both with their colour weighted by their transparency.
    flat = lambda x: np.concatenate([x[..., :3] * (x[..., 3:] / 255.0), x[..., 3:]], axis=2)
    small = flat(b.astype(np.float64)).reshape(h, 2, w, 2, 4).mean(axis=(1, 3)); err = ((small - flat(a.astype(np.float64))) ** 2).mean()
    db = 99.0 if err < 1e-9 else 10 * np.log10(255 ** 2 / err)
    os.makedirs(os.path.dirname(out), exist_ok=True); Image.fromarray(b).save(out + '.part.png', compress_level=6); os.replace(out + '.part.png', out)
    return out, db

def main():
    jobs = list(masters()); old = [j for j in jobs if not os.path.exists(j[1]) or os.path.getmtime(j[1]) < os.path.getmtime(j[0])]
    print(f'{len(jobs)} pictures, {len(old)} to upscale', flush=True); start = time.time(); faithful = []
    with ThreadPoolExecutor(os.cpu_count()) as pool:
        for at in range(0, len(old), BATCH):
            batch = list(enumerate(old[at:at + BATCH])); work = tempfile.mkdtemp(prefix='upscale-', dir=SRC)
            try:
                for d in ('rgb', 'alpha', 'rgb-2x', 'alpha-2x'): os.makedirs(os.path.join(work, d))
                ready = list(pool.map(lambda j: prepare(j, work), batch))
                for part in ('rgb', 'alpha'):
                    if os.listdir(os.path.join(work, part)): subprocess.run(MODEL + ['-i', os.path.join(work, part), '-o', os.path.join(work, part + '-2x')], check=True, capture_output=True)
                faithful += pool.map(lambda r: finish(batch[r[0]], r[1], r[2], work), ready)
            finally: shutil.rmtree(work, ignore_errors=True)
            done = min(at + BATCH, len(old)); print(f'{done} of {len(old)} upscaled, {time.time() - start:.0f} s', flush=True)
    low = sorted((db, out) for out, db in faithful if db < SMALL)
    if faithful: print(f'Shrunk back, they match their masters to {min(db for _, db in faithful):.1f} dB at worst, {np.median([db for _, db in faithful]):.1f} dB in the middle')
    if low: sys.exit('Less faithful than expected, look at these: ' + ', '.join(f'{os.path.relpath(o, OUT)} ({db:.1f} dB)' for db, o in low))

main()
