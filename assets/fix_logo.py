# Swaps the two words in the logo banner so it reads "نور الإسلام" (right-to-left).
import cv2, numpy as np
src = cv2.imread('assets/logo-source.png', cv2.IMREAD_UNCHANGED)
bgr, alpha = src[:, :, :3].copy(), src[:, :, 3]
OX, OY = 100, 640  # band crop origin used while measuring
def box(x0, y0, x1, y1): return (OX + x0, OY + y0, OX + x1, OY + y1)
WHITE = box(425, 55, 990, 258)   # الاسلام (currently right)
YELLOW = box(45, 55, 390, 252)   # نور (currently left)

b, g, r = [bgr[:, :, i].astype(int) for i in range(3)]
white_px = (np.minimum(np.minimum(r, g), b) > 175)
yellow_px = (r > 190) & (g > 140) & (b < 150) & (r - b > 90)

def word_mask(color_px, bx):
    m = np.zeros(color_px.shape, np.uint8)
    x0, y0, x1, y1 = bx
    m[y0:y1, x0:x1] = color_px[y0:y1, x0:x1].astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m)
    for i in range(1, n):  # drop specks (frame highlights etc.), keep real letters and dots
        if stats[i, cv2.CC_STAT_AREA] < 450:
            m[lab == i] = 0
    return cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))

white_px[OY + 222:, OX + 468:OX + 640] = False   # keep the gold arch ornament out of the word
mw, my = word_mask(white_px, WHITE), word_mask(yellow_px, YELLOW)
plate = cv2.inpaint(bgr, cv2.bitwise_or(mw, my), 9, cv2.INPAINT_TELEA)

def bbox(m):
    ys, xs = np.where(m > 0)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
wx0, wy0, wx1, wy1 = bbox(mw)
yx0, yy0, yx1, yy1 = bbox(my)
gap = wx0 - yx1
L, R = yx0, wx1
print('white', (wx0, wx1), 'yellow', (yx0, yx1), 'gap', gap)

out = plate.copy().astype(np.float32)
def paste(mask, bb, dx):
    x0, y0, x1, y1 = bb
    a = cv2.GaussianBlur(mask[y0:y1, x0:x1].astype(np.float32) / 255, (0, 0), 2.0)[..., None]
    sprite = bgr[y0:y1, x0:x1].astype(np.float32)
    tx = x0 + dx
    region = out[y0:y1, tx:tx + (x1 - x0)]
    out[y0:y1, tx:tx + (x1 - x0)] = region * (1 - a) + sprite * a
# white word goes to the far left, yellow word to the far right
paste(mw, (wx0, wy0, wx1, wy1), L - wx0)
paste(my, (yx0, yy0, yx1, yy1), (R - (yx1 - yx0)) - yx0)
res = np.dstack([np.clip(out, 0, 255).astype(np.uint8), alpha])
cv2.imwrite('assets/logo.png', res)
