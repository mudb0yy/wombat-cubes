"""Verify a rendered Short actually shows the artwork.

Checks, per beat frame:
  - the frame is not a flat background (has real foreground detail)
  - the character artwork is present (via template match on the alpha bbox)

Run:  python3 verify_artwork.py out/wombat-final-4K.mp4
"""
import subprocess
import sys
import numpy as np
from PIL import Image

MP4 = sys.argv[1] if len(sys.argv) > 1 else "out/wombat-final-4K.mp4"
RAW = "images/wombat-cubes/raw"

# Beat times and the artwork that must be on screen at each.
BEATS = [
    (0.30, "frame0_wombat_with_cube.png"),
    (2.90, "beat1_wombat_shrug.png"),
    (4.00, "beat2_xray_colon.png"),
    (10.60, "beat3_colon_squeeze.png"),
    (14.70, "beat5_final_cube.png"),
    (16.20, "beat5_final_cube.png"),
    (19.00, "beat5_final_cube.png"),
    (20.60, "beat5_final_cube.png"),
]


def grab(t, w=540, h=960):
    out = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", str(t), "-i", MP4,
         "-frames:v", "1", "-vf", f"scale={w}:{h}", "-f", "rawvideo",
         "-pix_fmt", "rgb24", "-"],
        capture_output=True,
    ).stdout
    if len(out) < w * h * 3:
        return None
    return np.frombuffer(out, np.uint8).reshape(h, w, 3).astype(np.float32)


def art_signature(path, max_side=160):
    """Downscale the artwork's opaque content into a normalised template."""
    im = Image.open(path).convert("RGBA")
    a = np.array(im.split()[-1])
    ys, xs = np.where(a > 128)
    if len(xs) == 0:
        return None
    crop = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    crop.thumbnail((max_side, max_side))
    arr = np.array(crop.convert("RGB")).astype(np.float32)
    # Normalise brightness so lighting differences do not defeat the match.
    arr = arr - arr.mean()
    n = np.linalg.norm(arr)
    return arr / n if n > 0 else None


def match_score(frame, template):
    """Best normalised-correlation of the template over a coarse frame grid."""
    th, tw = template.shape[:2]
    if th > frame.shape[0] or tw > frame.shape[1]:
        return -1.0
    t = template - template.mean()
    tn = np.linalg.norm(t)
    if tn == 0:
        return -1.0
    best = -1.0
    step_y = max(1, frame.shape[0] // 12)
    step_x = max(1, frame.shape[1] // 12)
    for y in range(0, frame.shape[0] - th, step_y):
        for x in range(0, frame.shape[1] - tw, step_x):
            patch = frame[y:y + th, x:x + tw]
            p = patch - patch.mean()
            pn = np.linalg.norm(p)
            if pn == 0:
                continue
            best = max(best, float((p * t).sum() / (pn * tn)))
    return best


def colourfulness(frame):
    """How many distinct saturated colours the frame contains.

    The code-drawn background (sky gradient + flat tan bands + the salmon
    colon shape) is a handful of colours. The AI artwork is a detailed
    illustration with hundreds of distinct tones. This separates "the
    artwork is on screen" from "something is on screen".
    """
    h, w = frame.shape[:2]
    small = frame[::4, ::4].reshape(-1, 3).astype(np.uint8)
    # Quantise to 12 levels per channel and count unique colours.
    q = (small // 22).astype(np.int32)
    keys = q[:, 0] * 4096 + q[:, 1] * 64 + q[:, 2]
    return len(np.unique(keys))


print(f"Verifying artwork in {MP4}\n")
print(f"{'time':>6}  {'artwork':<32} {'match':>7}  {'detail':>7}  verdict")
print("-" * 76)

failures = []
for t, art in BEATS:
    frame = grab(t)
    if frame is None:
        print(f"{t:>6.2f}  {art:<32} {'n/a':>7}  {'n/a':>7}  COULD NOT GRAB")
        failures.append((t, art, "grab failed"))
        continue

    # "detail" = how much the frame deviates from a flat colour (non-background)
    detail = float(frame.std())
    colours = colourfulness(frame)
    sig = art_signature(f"{RAW}/{art}")
    score = match_score(frame, sig) if sig is not None else -1.0

    ok_art = score > 0.30
    ok_detail = detail > 12.0
    ok_colours = colours > 120
    verdict = "OK" if (ok_art and ok_detail and ok_colours) else (
        "NO ARTWORK" if not (ok_art and ok_colours) else "FLAT/BLANK")

    print(f"{t:>6.2f}  {art:<32} {score:>7.3f}  {detail:>7.1f}  {colours:>5}c  {verdict}")
    if not (ok_art and ok_detail and ok_colours):
        failures.append((t, art, verdict))

print()
if failures:
    print(f"FAILED: {len(failures)} of {len(BEATS)} beat frames")
    for t, art, v in failures:
        print(f"   t={t} {art}: {v}")
    sys.exit(1)
print(f"PASSED: all {len(BEATS)} beat frames show their artwork")
