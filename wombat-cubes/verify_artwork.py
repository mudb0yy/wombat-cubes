"""Verify a rendered Short actually shows the artwork.

For each beat this locates the character's on-screen bounding box (using the
same camera math as Root.tsx), then checks that region for:
  - colourfulness: the AI artwork is a detailed illustration with many
    distinct tones; the code-drawn colon/sky/ground behind it is a handful
    of flat colours. A high-colour character region means real artwork.
  - a scale-matched template correlation: the artwork (visible bbox) is
    resized to the SAME size as the located region before correlating, so
    the match is invariant to the camera dolly scale.

Run:  python3 verify_artwork.py out/wombat-final-4K.mp4
"""
import math
import subprocess
import sys
import numpy as np
from PIL import Image

MP4 = sys.argv[1] if len(sys.argv) > 1 else "out/wombat-final-4K.mp4"
RAW = "images/wombat-cubes/raw"

FRAME_W, FRAME_H = 540, 960          # grab resolution (0.5x of 1080x1920)
GROUND_Y = 1520                       # composition-space ground line
TARGET_VISIBLE_H = 640                # composition-space visible artwork height
FOCAL = 1000                          # camera focal length (Root.tsx F)

# Beat times, the artwork that must be on screen, and its visible-bbox aspect
# (w/h) so we can place the character region. Aspects come from sprites.ts.
#
# Each sample time is placed ~0.5-0.6s AFTER its beat start so it lands past
# the 0.35s "swap pop" (squash/stretch). Sampling mid-pop used to give false
# negatives (corr 0.11-0.18) because the character is deliberately deformed;
# ~0.6s later it has settled and correlates 0.92-0.97. The beat5 samples walk
# the final section: corneredStool from "uneven sections" (14.58), through
# "develops corners" (16.1), the cube-drop (18.64) and the landed-cube payoff
# (20.32). corneredStool and finalCube share beat5_final_cube.png. NOTE the
# beat schedule keeps colonSqueeze on screen through "squeeze" (12.58) until
# "uneven sections" (14.58), so no beat5 sample may land before ~14.93.
BEATS = [
    (0.50, "frame0_wombat_with_cube.png", 2022 / 1951),
    (3.40, "beat1_wombat_shrug.png", 730 / 813),
    (4.40, "beat2_xray_colon.png", 880 / 1141),
    (11.10, "beat3_colon_squeeze.png", 1023 / 504),
    (15.10, "beat5_final_cube.png", 773 / 793),
    (16.70, "beat5_final_cube.png", 773 / 793),
    (19.20, "beat5_final_cube.png", 773 / 793),
    (20.90, "beat5_final_cube.png", 773 / 793),
]

# Camera keys (t, z) mirroring CAM_KEYS in Root.tsx (y is 0 everywhere now).
CAM_KEYS = [
    (0.0, 150), (2.84, 260), (3.86, 380), (10.52, 540), (12.58, 500),
    (14.58, 360), (16.1, 260), (18.64, 160), (20.32, 150),
]


def ease_in_out_cubic(t):
    return 4 * t * t * t if t < 0.5 else 1 - math.pow(-2 * t + 2, 3) / 2


def clamp01(v):
    return max(0.0, min(1.0, v))


def camera_z(t):
    """Replicates cameraAt() log-space z interpolation."""
    if t <= CAM_KEYS[0][0]:
        return CAM_KEYS[0][1]
    if t >= CAM_KEYS[-1][0]:
        return CAM_KEYS[-1][1]
    i = 0
    while i < len(CAM_KEYS) - 2 and t > CAM_KEYS[i + 1][0]:
        i += 1
    (ta, za), (tb, zb) = CAM_KEYS[i], CAM_KEYS[i + 1]
    u = ease_in_out_cubic(clamp01((t - ta) / (tb - ta)))
    return math.exp(math.log(za) + (math.log(zb) - math.log(za)) * u)


def character_box(t, aspect):
    """Character bounding box in grab-resolution pixels, or None."""
    z = camera_z(t)
    d = 1000 - z
    if d <= 0:
        return None
    k = FOCAL / d
    # Composition space: feet at GROUND_Y, visible height 640*k, width follows
    # the artwork aspect. Grab resolution is 0.5x.
    h = TARGET_VISIBLE_H * k * 0.5
    w = h * aspect
    cx = FRAME_W / 2
    bottom = GROUND_Y * 0.5
    top = bottom - h
    left = cx - w / 2
    right = cx + w / 2
    # Clamp to the frame.
    x0 = int(max(0, left))
    x1 = int(min(FRAME_W, right))
    y0 = int(max(0, top))
    y1 = int(min(FRAME_H, bottom))
    if x1 - x0 < 8 or y1 - y0 < 8:
        return None
    # Horizontal fraction of the artwork that is actually on-frame. Wide
    # artworks (beat3 colon, aspect ~2) render wider than the frame, so the
    # template must be cropped to this slice before correlating.
    fl = clamp01((x0 - left) / w) if w > 0 else 0.0
    fr = clamp01((x1 - left) / w) if w > 0 else 1.0
    # Vertical fraction (artwork is never taller than the frame here, but be safe).
    ft = clamp01((y0 - top) / h) if h > 0 else 0.0
    fb = clamp01((y1 - top) / h) if h > 0 else 1.0
    return (x0, y0, x1, y1), k, (fl, ft, fr, fb)


def grab(t):
    out = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", str(t), "-i", MP4,
         "-frames:v", "1", "-vf", f"scale={FRAME_W}:{FRAME_H}", "-f", "rawvideo",
         "-pix_fmt", "rgb24", "-"],
        capture_output=True,
    ).stdout
    if len(out) < FRAME_W * FRAME_H * 3:
        return None
    return np.frombuffer(out, np.uint8).reshape(FRAME_H, FRAME_W, 3).astype(np.float32)


def art_crop(path):
    """The artwork's opaque content as (RGB array, alpha mask).

    The bounding box of a cut-out often carries large transparent margins
    (beat5 is ~43% transparent). Those margins must NOT be compared as dark
    pixels — in the rendered frame they show the bright set behind them, which
    would anti-correlate. The alpha mask lets the correlation ignore them."""
    im = Image.open(path).convert("RGBA")
    a = np.array(im.split()[-1])
    ys, xs = np.where(a > 128)
    if len(xs) == 0:
        return None
    cropped = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    rgb = np.array(cropped.convert("RGB")).astype(np.float32)
    alpha = np.array(cropped.split()[-1]).astype(np.float32)
    return rgb, alpha


def colourfulness(arr):
    """Distinct quantised colours in an RGB array."""
    small = arr[::2, ::2].reshape(-1, 3).astype(np.uint8)
    q = (small // 22).astype(np.int32)
    keys = q[:, 0] * 4096 + q[:, 1] * 64 + q[:, 2]
    return len(np.unique(keys))


def correlation(region, art, alpha, crop, size=96):
    """Alpha-masked normalised correlation between the region and the artwork.

    `crop` is (left, top, right, bottom) fractions of the artwork that are
    actually on-frame; the template (and its alpha) are cropped to that slice
    first so wide artworks that render wider than the frame still correlate.
    Only pixels where the artwork is opaque are compared, so transparent
    margins (which show the bright set in the frame) cannot drag the score
    negative. Both are resized to the same size (scale-invariant)."""
    fl, ft, fr, fb = crop
    h, w = art.shape[:2]
    y0, y1 = int(ft * h), max(int(ft * h) + 1, int(fb * h))
    x0, x1 = int(fl * w), max(int(fl * w) + 1, int(fr * w))
    art = art[y0:y1, x0:x1]
    alpha = alpha[y0:y1, x0:x1]
    r = np.array(Image.fromarray(region.astype(np.uint8)).resize((size, size)),
                 dtype=np.float32)
    a = np.array(Image.fromarray(art.astype(np.uint8)).resize((size, size)),
                 dtype=np.float32)
    m = np.array(Image.fromarray(alpha.astype(np.uint8)).resize((size, size)),
                 dtype=np.float32) > 100
    if m.sum() < 100:
        return -1.0
    rv = r.reshape(-1)[np.repeat(m.reshape(-1), 3)]
    av = a.reshape(-1)[np.repeat(m.reshape(-1), 3)]
    rv = rv - rv.mean()
    av = av - av.mean()
    rn = np.linalg.norm(rv)
    an = np.linalg.norm(av)
    if rn == 0 or an == 0:
        return -1.0
    return float((rv * av).sum() / (rn * an))


print(f"Verifying artwork in {MP4}\n")
print(f"{'time':>6}  {'artwork':<32} {'k':>5} {'reg-col':>7} {'corr':>6} {'frame-col':>9}  verdict")
print("-" * 84)

failures = []
for t, art, aspect in BEATS:
    frame = grab(t)
    if frame is None:
        print(f"{t:>6.2f}  {art:<32} {'n/a':>5}  COULD NOT GRAB")
        failures.append((t, art, "grab failed"))
        continue

    box = character_box(t, aspect)
    art_arr = art_crop(f"{RAW}/{art}")  # (rgb, alpha) or None
    frame_colours = colourfulness(frame)

    if box is None or art_arr is None:
        print(f"{t:>6.2f}  {art:<32} {'n/a':>5} {'n/a':>7} {'n/a':>6} {frame_colours:>9}c  NO REGION")
        failures.append((t, art, "no region"))
        continue

    (x0, y0, x1, y1), k, crop = box
    region = frame[y0:y1, x0:x1]
    reg_colours = colourfulness(region)
    art_rgb, art_alpha = art_arr
    corr = correlation(region, art_rgb, art_alpha, crop)

    ok_colours = reg_colours > 90
    ok_corr = corr > 0.30
    verdict = "OK" if (ok_colours and ok_corr) else "NO ARTWORK"
    print(f"{t:>6.2f}  {art:<32} {k:>5.2f} {reg_colours:>7}c {corr:>6.3f} {frame_colours:>8}c  {verdict}")
    if not (ok_colours and ok_corr):
        failures.append((t, art, verdict))

print()
if failures:
    print(f"FAILED: {len(failures)} of {len(BEATS)} beat frames")
    for t, art, v in failures:
        print(f"   t={t} {art}: {v}")
    sys.exit(1)
print(f"PASSED: all {len(BEATS)} beat frames show their artwork")
