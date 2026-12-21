// The page's icon: Misato's face, cut from the game's own face picture of her (FC03, the owner's pick), as the rest of the page's pictures come
// from the game's files. Made in the page, so the site carries no copy of it: the tab's icon, and the one a phone puts on its home screen. The
// first two games' sites have Rei's and Asuka's, so the three tell apart in a row of tabs.
const FACE = 'assets/2x/images/FC03.webp';
// From her fringe to her chin and no wider than her cheeks, so that it still reads at a tab's 16 pixels, and clear of her name lettered up the
// picture's right side. In the game's 160 x 160 pixels, whatever the size of the picture.
const CROP = { x: 46, y: 58, size: 61 }, SIDE = 160;

const link = rel => { let l = document.head.querySelector(`link[rel="${rel}"]`); if (!l) { l = document.createElement('link'); l.rel = rel; document.head.append(l); } return l; };
// Sets the icons once the face is in; a face that does not come leaves the page without one.
export async function setIcon() {
  const img = new Image(); img.fetchPriority = 'low'; img.src = FACE; await img.decode(); // after the main page's own pictures
  const k = img.naturalWidth / SIDE, made = n => {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(img, CROP.x * k, CROP.y * k, CROP.size * k, CROP.size * k, 0, 0, n, n); return c.toDataURL('image/png');
  };
  for (const [rel, n] of [['icon', 64], ['apple-touch-icon', 180]]) Object.assign(link(rel), { type: 'image/png', href: made(n) });
}
