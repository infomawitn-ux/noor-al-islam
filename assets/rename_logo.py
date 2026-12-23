# Replaces the words in the logo banner with a rendered word (black-on-transparent PNG, argv[1]).
import sys, cv2, numpy as np
src = cv2.imread('assets/logo-source-noor.png', cv2.IMREAD_UNCHANGED)
bgr, alpha = src[:, :, :3].copy(), src[:, :, 3]
X0, Y0, X1, Y1 = 60, 760, 1194, 1036            # banner interior around the words
crop = bgr[Y0:Y1, X0:X1]
dark = (crop[:, :, 2] < 200).astype(np.uint8)
n, lab, stats, _ = cv2.connectedComponentsWithStats(dark)
mask = np.zeros(dark.shape, np.uint8)
for i in range(1, n):
    x, y, w, h, area = stats[i]
    if x > 0 and x + w < dark.shape[1] and y > 0 and area > 150:   # letters, not the banner frame
        mask[lab == i] = 255
mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
bgr[Y0:Y1, X0:X1] = cv2.inpaint(crop, mask, 9, cv2.INPAINT_TELEA)

word = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED)[:, :, 3]
ys, xs = np.where(word > 8)
word = word[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
scale = min(820 / word.shape[1], 225 / word.shape[0])
word = cv2.resize(word, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
h, w = word.shape
cx, cy = 627, 900
x, y = cx - w // 2, cy - h // 2
# the same top-to-bottom blue as the original lettering (BGR)
top, bot = np.array([150, 75, 8], np.float32), np.array([185, 105, 10], np.float32)
grad = top + (bot - top) * np.linspace(0, 1, h)[:, None, None]
a = (word.astype(np.float32) / 255)[..., None]
bgr[y:y + h, x:x + w] = np.clip(bgr[y:y + h, x:x + w] * (1 - a) + grad * a, 0, 255).astype(np.uint8)
out = np.dstack([bgr, alpha])
cv2.imwrite('assets/logo-source.png', out); cv2.imwrite('assets/logo.png', out)
